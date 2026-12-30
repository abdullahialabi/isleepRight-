import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  ...(Deno.env.get("ALLOWED_ORIGINS") || "").split(",").map((value) => value.trim()).filter(Boolean),
  "https://isleepright.abdulmercury.workers.dev",
]);
const mockEnabled = Deno.env.get("PAYMENT_MODE") === "mock"
  && Deno.env.get("ALLOW_MOCK_PAYMENTS") === "true"
  && ["development", "staging", "test"].includes(Deno.env.get("APP_ENV") || "");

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

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return respond({ error: "A valid signed-in account is required" }, 401, origin);

  let input: { action?: string; reservation_id?: string; payment_reference?: string; outcome?: "succeeded" | "failed" };
  try { input = await request.json(); } catch { return respond({ error: "A valid JSON body is required" }, 400, origin); }

  if (!["create_checkout", "mock_complete", "request_refund"].includes(input.action || "")) {
    return respond({ error: "Unsupported payment action" }, 400, origin);
  }
  if (!mockEnabled) return respond({ error: "Payment processing is not configured. Mock payments are disabled outside an explicitly enabled non-production environment." }, 503, origin);

  const service = createClient(url, serviceKey, { auth: { persistSession: false } });
  const userId = authData.user.id;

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

    const { data: existing } = await service.from("payment_records")
      .select("id,provider_reference,status").eq("reservation_id", reservation.id).eq("provider", "mock").eq("status", "pending").maybeSingle();
    if (existing && existing.status === "pending") {
      return respond({ payment_reference: existing.provider_reference, reservation_code: reservation.reservation_code, amount: reservation.total_amount, currency: reservation.currency, mode: "mock" }, 200, origin);
    }

    const reference = `mock_${crypto.randomUUID()}`;
    const { error: insertError } = await service.from("payment_records").insert({
      reservation_id: reservation.id, guest_id: userId, provider: "mock",
      provider_reference: reference, amount: reservation.total_amount,
      currency: reservation.currency, status: "pending",
    });
    if (insertError) {
      // Another request may have created the unique active attempt concurrently.
      const { data: concurrentAttempt } = await service.from("payment_records")
        .select("provider_reference,status").eq("reservation_id", reservation.id)
        .eq("provider", "mock").eq("status", "pending").maybeSingle();
      if (concurrentAttempt?.provider_reference) {
        return respond({ payment_reference: concurrentAttempt.provider_reference, reservation_code: reservation.reservation_code, amount: reservation.total_amount, currency: reservation.currency, mode: "mock" }, 200, origin);
      }
      return respond({ error: "Could not create payment attempt" }, 500, origin);
    }
    return respond({ payment_reference: reference, reservation_code: reservation.reservation_code, amount: reservation.total_amount, currency: reservation.currency, mode: "mock" }, 200, origin);
  }

  if (input.action === "mock_complete") {
    if (!input.payment_reference || !["succeeded", "failed"].includes(input.outcome || "")) {
      return respond({ error: "Payment reference and valid outcome are required" }, 400, origin);
    }
    const { data: payment, error } = await service.from("payment_records")
      .select("id,guest_id,provider,status").eq("provider_reference", input.payment_reference).maybeSingle();
    if (error || !payment) return respond({ error: "Payment attempt not found" }, 404, origin);
    if (payment.guest_id !== userId || payment.provider !== "mock") return respond({ error: "Payment attempt not available to this account" }, 403, origin);
    const eventId = `mock_event_${input.payment_reference}_${input.outcome}`;
    const { data: result, error: rpcError } = await service.rpc("apply_payment_event", {
      p_provider: "mock", p_provider_event_id: eventId, p_provider_reference: input.payment_reference,
      p_event_type: input.outcome === "succeeded" ? "payment.succeeded" : "payment.failed",
      p_payload: { mode: "mock", outcome: input.outcome },
    });
    if (rpcError) return respond({ error: rpcError.message }, 409, origin);
    return respond({ result, mode: "mock" }, 200, origin);
  }

  if (!input.reservation_id) return respond({ error: "Reservation ID is required" }, 400, origin);
  const { data: reservation, error: reservationError } = await service.from("reservations")
    .select("id,guest_id,status,rate_plan:rate_plans(is_refundable)")
    .eq("id", input.reservation_id).eq("guest_id", userId).maybeSingle();
  if (reservationError || !reservation) return respond({ error: "Reservation not found" }, 404, origin);
  const ratePlan = Array.isArray(reservation.rate_plan) ? reservation.rate_plan[0] : reservation.rate_plan;
  if (reservation.status !== "confirmed" || !ratePlan?.is_refundable) {
    return respond({ error: "This reservation is not eligible for a refund under its rate plan" }, 409, origin);
  }
  const { data: payment, error: paymentError } = await service.from("payment_records")
    .select("id,provider_reference,status,refund_reference").eq("reservation_id", reservation.id).eq("status", "paid").maybeSingle();
  if (paymentError || !payment) return respond({ error: "A paid reservation payment could not be found" }, 409, origin);
  if (payment.refund_reference) return respond({ message: "A refund request already exists", refund_reference: payment.refund_reference }, 200, origin);

  const refundReference = `mock_refund_${crypto.randomUUID()}`;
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
});
