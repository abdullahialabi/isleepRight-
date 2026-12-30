import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  ...(Deno.env.get("ALLOWED_ORIGINS") || "").split(",").map((value) => value.trim()).filter(Boolean),
  "https://isleepright.com",
  "https://www.isleepright.com",
  "https://app.isleepright.com",
  "https://admin.isleepright.com",
  "https://isleepright.abdulmercury.workers.dev",
]);
const mockEnabled = Deno.env.get("PAYMENT_MODE") === "mock"
  && Deno.env.get("ALLOW_MOCK_PAYMENTS") === "true"
  && ["development", "staging", "test"].includes(Deno.env.get("APP_ENV") || "");

type PaymentAction = "create_checkout" | "verify_payment" | "mock_complete" | "request_refund";
type PaymentInput = {
  action?: PaymentAction;
  reservation_id?: string;
  payment_reference?: string;
  reference?: string;
  outcome?: "succeeded" | "failed";
};

function respond(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}

async function verifyPaystackTransaction(reference: string, secretKey: string) {
  const response = await fetch(
    "https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference),
    { headers: { Authorization: "Bearer " + secretKey, Accept: "application/json" } },
  );
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.status !== true || !body?.data) {
    throw new Error("Paystack could not verify this transaction");
  }
  return body.data;
}

function amountInMinorUnits(amount: string | number, currency: string) {
  const allowedCurrencies = new Set(
    (Deno.env.get("PAYSTACK_ALLOWED_CURRENCIES") || "NGN")
      .split(",").map((value) => value.trim().toUpperCase()).filter(Boolean),
  );
  if (!allowedCurrencies.has(currency.toUpperCase())) {
    throw new Error("This Paystack merchant account is not configured to charge " + currency + ". The Nigerian account defaults to NGN; USD requires separate activation. ZAR bookings need a South African payment provider.");
  }
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) throw new Error("Reservation amount is invalid");
  const minor = Math.round(value * 100);
  if (!Number.isSafeInteger(minor) || minor <= 0) throw new Error("Reservation amount is outside the supported payment range");
  if (Math.abs(value * 100 - minor) > 0.000001) throw new Error("Reservation amount has unsupported fractional precision");
  return minor;
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin") || "";
  if (!origin || !allowedOrigins.has(origin)) return new Response("Origin not allowed", { status: 403 });
  if (request.method === "OPTIONS") return new Response("ok", {
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
  if (request.method !== "POST") return respond({ error: "Method not allowed" }, 405, origin);

  const authorization = request.headers.get("Authorization");
  if (!authorization) return respond({ error: "Authentication required" }, 401, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !serviceKey) return respond({ error: "Server configuration is incomplete" }, 500, origin);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user?.email) return respond({ error: "A valid signed-in account with an email address is required" }, 401, origin);

  let input: PaymentInput;
  try { input = await request.json(); } catch { return respond({ error: "A valid JSON body is required" }, 400, origin); }
  if (!["create_checkout", "verify_payment", "mock_complete", "request_refund"].includes(input.action || "")) {
    return respond({ error: "Unsupported payment action" }, 400, origin);
  }

  const service = createClient(url, serviceKey, { auth: { persistSession: false } });
  const userId = authData.user.id;
  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY") || "";

  if (input.action === "create_checkout") {
    if (!input.reservation_id) return respond({ error: "Reservation ID is required" }, 400, origin);
    const { data: reservation, error } = await service.from("reservations")
      .select("id,guest_id,total_amount,currency,status,hold_expires_at,reservation_code")
      .eq("id", input.reservation_id).eq("guest_id", userId).maybeSingle();
    if (error) return respond({ error: "Could not retrieve reservation" }, 500, origin);
    if (!reservation) return respond({ error: "Reservation not found" }, 404, origin);
    if (reservation.status !== "awaiting_payment" || !reservation.hold_expires_at || new Date(reservation.hold_expires_at).getTime() <= Date.now()) {
      return respond({ error: "This reservation hold has expired or is no longer payable" }, 409, origin);
    }

    if (paystackSecret) {
      let amount: number;
      try { amount = amountInMinorUnits(reservation.total_amount, reservation.currency.trim()); }
      catch (error) { return respond({ error: error instanceof Error ? error.message : "Invalid payment amount" }, 422, origin); }

      const { data: existing, error: existingError } = await service.from("payment_records")
        .select("provider_reference,status,checkout_url,amount,currency")
        .eq("reservation_id", reservation.id).eq("provider", "paystack")
        .in("status", ["created", "pending"]).maybeSingle();
      if (existingError) return respond({ error: "Could not retrieve the existing payment attempt" }, 500, origin);
      if (existing?.status === "pending" && existing.checkout_url) {
        return respond({
          authorization_url: existing.checkout_url,
          payment_reference: existing.provider_reference,
          reservation_code: reservation.reservation_code,
          amount: reservation.total_amount,
          currency: reservation.currency,
          mode: "paystack",
        }, 200, origin);
      }

      const reference = existing?.provider_reference || "isr_" + reservation.id.replaceAll("-", "") + "_" + crypto.randomUUID().replaceAll("-", "");
      if (!existing) {
        const { error: insertError } = await service.from("payment_records").insert({
          reservation_id: reservation.id,
          guest_id: userId,
          provider: "paystack",
          provider_reference: reference,
          amount: reservation.total_amount,
          currency: reservation.currency,
          status: "created",
        });
        if (insertError) {
          const { data: concurrent } = await service.from("payment_records")
            .select("provider_reference,status,checkout_url")
            .eq("reservation_id", reservation.id).eq("provider", "paystack")
            .in("status", ["created", "pending"]).maybeSingle();
          if (concurrent?.checkout_url) {
            return respond({ authorization_url: concurrent.checkout_url, payment_reference: concurrent.provider_reference, mode: "paystack" }, 200, origin);
          }
          return respond({ error: "A payment attempt already exists or could not be created. Refresh your bookings before retrying." }, 409, origin);
        }
      }

      const callbackUrl = "https://app.isleepright.com/?payment=return";
      const initializeResponse = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + paystackSecret,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email: authData.user.email,
          amount: String(amount),
          currency: reservation.currency.trim(),
          reference,
          callback_url: callbackUrl,
          metadata: JSON.stringify({
            reservation_id: reservation.id,
            reservation_code: reservation.reservation_code,
            guest_id: userId,
          }),
        }),
      });
      const initialized = await initializeResponse.json().catch(() => null);
      if (!initializeResponse.ok || initialized?.status !== true || !initialized?.data?.authorization_url || initialized?.data?.reference !== reference) {
        await service.from("payment_records").update({ status: "failed" })
          .eq("reservation_id", reservation.id).eq("provider", "paystack").eq("provider_reference", reference);
        return respond({ error: "Paystack could not initialize checkout. Your room hold remains active; you may retry while it is valid." }, 502, origin);
      }

      const { error: saveError } = await service.from("payment_records")
        .update({ status: "pending", checkout_url: initialized.data.authorization_url })
        .eq("reservation_id", reservation.id).eq("provider", "paystack").eq("provider_reference", reference);
      if (saveError) return respond({ error: "Checkout was initialized but could not be saved. Contact support before retrying." }, 500, origin);

      return respond({
        authorization_url: initialized.data.authorization_url,
        payment_reference: reference,
        reservation_code: reservation.reservation_code,
        amount: reservation.total_amount,
        currency: reservation.currency,
        mode: "paystack",
      }, 200, origin);
    }

    if (mockEnabled) {
      const { data: existing } = await service.from("payment_records")
        .select("id,provider_reference,status").eq("reservation_id", reservation.id)
        .eq("provider", "mock").eq("status", "pending").maybeSingle();
      if (existing?.provider_reference) {
        return respond({ payment_reference: existing.provider_reference, reservation_code: reservation.reservation_code, amount: reservation.total_amount, currency: reservation.currency, mode: "mock" }, 200, origin);
      }
      const reference = "mock_" + crypto.randomUUID();
      const { error: insertError } = await service.from("payment_records").insert({
        reservation_id: reservation.id, guest_id: userId, provider: "mock",
        provider_reference: reference, amount: reservation.total_amount,
        currency: reservation.currency, status: "pending",
      });
      if (insertError) return respond({ error: "Could not create a mock payment attempt" }, 409, origin);
      return respond({ payment_reference: reference, reservation_code: reservation.reservation_code, amount: reservation.total_amount, currency: reservation.currency, mode: "mock" }, 200, origin);
    }
    return respond({ error: "Online payments are not configured yet. Your room is held temporarily; please try again later or cancel the hold." }, 503, origin);
  }

  if (input.action === "verify_payment") {
    if (!input.reference) return respond({ error: "Paystack payment reference is required" }, 400, origin);
    if (!paystackSecret) return respond({ error: "Paystack verification is not configured" }, 503, origin);
    const { data: payment, error } = await service.from("payment_records")
      .select("id,reservation_id,guest_id,provider_reference,amount,currency,status")
      .eq("provider", "paystack").eq("provider_reference", input.reference).eq("guest_id", userId).maybeSingle();
    if (error || !payment) return respond({ error: "Payment reference not found for this account" }, 404, origin);

    const { data: reservation } = await service.from("reservations")
      .select("status").eq("id", payment.reservation_id).maybeSingle();
    if (payment.status === "paid") return respond({ result: reservation?.status === "confirmed" ? "confirmed" : "requires_reconciliation" }, 200, origin);

    let verified: Record<string, unknown>;
    try { verified = await verifyPaystackTransaction(input.reference, paystackSecret); }
    catch { return respond({ error: "Payment is not yet verified by Paystack. Your booking will update when verification succeeds." }, 409, origin); }

    const expectedAmount = amountInMinorUnits(payment.amount, payment.currency.trim());
    if (verified.reference !== payment.provider_reference
      || verified.status !== "success"
      || Number(verified.amount) !== expectedAmount
      || String(verified.currency).toUpperCase() !== payment.currency.trim()) {
      return respond({ error: "The verified transaction does not match this reservation. Contact support." }, 409, origin);
    }

    const { data: result, error: rpcError } = await service.rpc("apply_payment_event", {
      p_provider: "paystack",
      p_provider_event_id: "verify_" + input.reference,
      p_provider_reference: payment.provider_reference,
      p_event_type: "payment.succeeded",
      p_payload: { source: "server_side_transaction_verification", transaction_id: verified.id, currency: verified.currency, amount: verified.amount },
    });
    if (rpcError) return respond({ error: "Payment was verified but booking confirmation requires reconciliation. Contact support." }, 409, origin);
    return respond({ result, mode: "paystack" }, 200, origin);
  }

  if (input.action === "mock_complete") {
    if (!mockEnabled) return respond({ error: "Mock payment completion is disabled outside non-production environments" }, 403, origin);
    if (!input.payment_reference || !["succeeded", "failed"].includes(input.outcome || "")) {
      return respond({ error: "Payment reference and valid outcome are required" }, 400, origin);
    }
    const { data: payment, error } = await service.from("payment_records")
      .select("id,guest_id,provider,status").eq("provider_reference", input.payment_reference).maybeSingle();
    if (error || !payment) return respond({ error: "Payment attempt not found" }, 404, origin);
    if (payment.guest_id !== userId || payment.provider !== "mock") return respond({ error: "Payment attempt not available to this account" }, 403, origin);
    const eventId = "mock_event_" + input.payment_reference + "_" + input.outcome;
    const { data: result, error: rpcError } = await service.rpc("apply_payment_event", {
      p_provider: "mock", p_provider_event_id: eventId, p_provider_reference: input.payment_reference,
      p_event_type: input.outcome === "succeeded" ? "payment.succeeded" : "payment.failed",
      p_payload: { mode: "mock", outcome: input.outcome },
    });
    if (rpcError) return respond({ error: rpcError.message }, 409, origin);
    return respond({ result, mode: "mock" }, 200, origin);
  }

  if (input.action === "request_refund") {
    if (!mockEnabled) return respond({ error: "Online refunds are not enabled yet. Please contact iSleepRight support." }, 501, origin);
    if (!input.reservation_id) return respond({ error: "Reservation ID is required" }, 400, origin);
    const { data: reservation, error: reservationError } = await service.from("reservations")
      .select("id,guest_id,status,rate_plan:rate_plans(is_refundable)")
      .eq("id", input.reservation_id).eq("guest_id", userId).maybeSingle();
    if (reservationError || !reservation) return respond({ error: "Reservation not found" }, 404, origin);
    const ratePlan = Array.isArray(reservation.rate_plan) ? reservation.rate_plan[0] : reservation.rate_plan;
    if (reservation.status !== "confirmed" || !ratePlan?.is_refundable) return respond({ error: "This reservation is not eligible for a refund under its rate plan" }, 409, origin);
    const { data: payment, error: paymentError } = await service.from("payment_records")
      .select("id,provider_reference,status,refund_reference").eq("reservation_id", reservation.id).eq("provider", "mock").eq("status", "paid").maybeSingle();
    if (paymentError || !payment) return respond({ error: "A paid mock reservation payment could not be found" }, 409, origin);
    if (payment.refund_reference) return respond({ message: "A refund request already exists", refund_reference: payment.refund_reference }, 200, origin);
    const refundReference = "mock_refund_" + crypto.randomUUID();
    const { error: updateError } = await service.from("payment_records")
      .update({ refund_reference: refundReference, refund_requested_at: new Date().toISOString() }).eq("id", payment.id);
    if (updateError) return respond({ error: "Could not create refund request" }, 500, origin);
    const { data: result, error: refundError } = await service.rpc("apply_payment_event", {
      p_provider: "mock", p_provider_event_id: refundReference,
      p_provider_reference: refundReference, p_event_type: "refund.succeeded",
      p_payload: { mode: "mock", original_reference: payment.provider_reference },
    });
    if (refundError) return respond({ error: refundError.message }, 409, origin);
    return respond({ result, refund_reference: refundReference, mode: "mock" }, 200, origin);
  }

  return respond({ error: "Unsupported payment action" }, 400, origin);
});
