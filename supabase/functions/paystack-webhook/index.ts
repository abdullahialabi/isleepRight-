import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function hmacSha512(secret: string, message: Uint8Array) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const messageBuffer = new ArrayBuffer(message.byteLength);
  new Uint8Array(messageBuffer).set(message);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, messageBuffer));
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}

function fromHex(value: string) {
  if (!/^[0-9a-f]{128}$/i.test(value)) return null;
  const bytes = new Uint8Array(64);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function validSignature(request: Request, rawBody: string) {
  const signingSecret = Deno.env.get("PAYSTACK_WEBHOOK_SECRET") || "";
  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY") || "";
  const modernHeader = request.headers.get("Paystack-Signature") || "";
  const legacyHeader = request.headers.get("x-paystack-signature") || "";
  const bodyBytes = new TextEncoder().encode(rawBody);

  if (modernHeader && signingSecret) {
    const parts = modernHeader.split(",").map((part) => part.trim());
    const timestampPart = parts.find((part) => part.startsWith("t="));
    const timestamp = timestampPart ? Number(timestampPart.slice(2)) : NaN;
    if (Number.isFinite(timestamp) && Math.abs(Date.now() / 1000 - timestamp) <= 300) {
      const message = new TextEncoder().encode(String(timestamp) + "." + rawBody);
      const expected = await hmacSha512(signingSecret, message);
      for (const part of parts.filter((value) => value.startsWith("v1="))) {
        const signaturePart = part.slice(3);
        const separator = signaturePart.indexOf(":");
        const signature = fromHex(separator >= 0 ? signaturePart.slice(separator + 1) : signaturePart);
        if (signature && constantTimeEqual(expected, signature)) return true;
      }
    }
  }

  if (legacyHeader && secretKey) {
    const signature = fromHex(legacyHeader);
    if (signature) {
      const expected = await hmacSha512(secretKey, bodyBytes);
      if (constantTimeEqual(expected, signature)) return true;
    }
  }
  return false;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const rawBody = await request.text();
  if (!await validSignature(request, rawBody)) return json({ error: "Invalid Paystack webhook signature" }, 401);

  let event: { event?: string; data?: Record<string, unknown> };
  try { event = JSON.parse(rawBody); }
  catch { return json({ error: "Invalid webhook JSON" }, 400); }

  if (event.event !== "charge.success") return json({ received: true, ignored: true });
  const data = event.data || {};
  const reference = typeof data.reference === "string" ? data.reference : "";
  const transactionId = data.id;
  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY") || "";
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!reference || transactionId === undefined || !secretKey || !url || !serviceKey) {
    return json({ error: "Webhook processing is not configured or transaction data is incomplete" }, 500);
  }

  let verified: Record<string, unknown>;
  try {
    const response = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), {
      headers: { Authorization: "Bearer " + secretKey, Accept: "application/json" },
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || body?.status !== true || !body?.data) return json({ error: "Paystack transaction verification failed" }, 502);
    verified = body.data;
  } catch {
    return json({ error: "Could not verify the Paystack transaction" }, 502);
  }

  if (verified.reference !== reference || verified.status !== "success"
    || Number(verified.id) !== Number(transactionId)
    || Number(verified.amount) !== Number(data.amount)
    || String(verified.currency).toUpperCase() !== String(data.currency).toUpperCase()) {
    return json({ error: "Webhook transaction did not match the verified Paystack transaction" }, 409);
  }

  const service = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: payment, error: paymentError } = await service.from("payment_records")
    .select("id,provider_reference,amount,currency,status")
    .eq("provider", "paystack").eq("provider_reference", reference).maybeSingle();
  if (paymentError) return json({ error: "Could not retrieve the matching payment record" }, 500);
  if (!payment) return json({ error: "No matching iSleepRight payment record exists" }, 404);

  const expectedAmount = Math.round(Number(payment.amount) * 100);
  if (Number(verified.amount) !== expectedAmount
    || String(verified.currency).toUpperCase() !== payment.currency.trim()) {
    return json({ error: "Verified Paystack amount or currency does not match the reservation" }, 409);
  }

  const { data: result, error: rpcError } = await service.rpc("apply_payment_event", {
    p_provider: "paystack",
    p_provider_event_id: "charge_" + String(verified.id),
    p_provider_reference: reference,
    p_event_type: "payment.succeeded",
    p_payload: {
      event: event.event,
      transaction_id: verified.id,
      amount: verified.amount,
      currency: verified.currency,
      verified_by_api: true,
    },
  });
  if (rpcError) return json({ error: "Verified payment could not be applied to the reservation" }, 500);
  return json({ received: true, result });
});
