import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  ...(Deno.env.get("ALLOWED_ORIGINS") || "").split(",").map((value) => value.trim()).filter(Boolean),
  "https://isleepright.abdulmercury.workers.dev",
]);

function jsonResponse(body: unknown, status: number, origin: string) {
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
  if (!origin || !allowedOrigins.has(origin)) {
    return new Response("Origin not allowed", { status: 403 });
  }

  if (request.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Vary": "Origin",
      },
    });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, origin);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) {
    return jsonResponse({ error: "Authentication required" }, 401, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
    return jsonResponse({ error: "Server configuration is incomplete" }, 500, origin);
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return jsonResponse({ error: "A valid signed-in account is required" }, 401, origin);
  }

  const { data: hasAdminAal2, error: accessError } = await userClient.rpc("current_user_has_admin_aal2");
  if (accessError || hasAdminAal2 !== true) {
    return jsonResponse({ error: "Administrator access with MFA (AAL2) is required" }, 403, origin);
  }

  let input: { email?: string };
  try {
    input = await request.json();
  } catch {
    return jsonResponse({ error: "A valid JSON body is required" }, 400, origin);
  }

  const email = (input.email || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: "Enter a valid email address" }, 400, origin);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // An administrator may invite an email that already has a guest account.
  // Supabase Auth's inviteUserByEmail cannot create a second account for that email,
  // so detect existing accounts and let their verified session accept the stored invitation.
  let existingAuthUser: { email_confirmed_at?: string | null } | null = null;
  let page = 1;
  while (page <= 100) {
    const { data: userPage, error: usersError } = await serviceClient.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (usersError || !userPage) {
      return jsonResponse({ error: "Could not check existing iSleepRight accounts" }, 500, origin);
    }

    existingAuthUser = userPage.users.find(
      (user) => (user.email || "").trim().toLowerCase() === email,
    ) || null;

    if (existingAuthUser || userPage.users.length < 1000) break;
    page += 1;
  }

  const { data: existing, error: lookupError } = await serviceClient
    .from("administrator_invitations")
    .select("id,accepted_at,accepted_user_id")
    .eq("email_normalized", email)
    .maybeSingle();

  if (lookupError) {
    return jsonResponse({ error: "Could not check existing invitations" }, 500, origin);
  }
  if (existing?.accepted_at || existing?.accepted_user_id) {
    return jsonResponse({ error: "This email has already accepted an administrator invitation" }, 409, origin);
  }

  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  const { data: invitation, error: saveError } = await serviceClient
    .from("administrator_invitations")
    .upsert({
      email_normalized: email,
      invited_by: userData.user.id,
      expires_at: expiresAt,
      accepted_user_id: null,
      accepted_at: null,
      revoked_at: null,
    }, { onConflict: "email_normalized" })
    .select("id")
    .single();

  if (saveError || !invitation) {
    return jsonResponse({ error: "Could not create administrator invitation" }, 500, origin);
  }

  const redirectTo = new URL("/", origin).toString();

  if (existingAuthUser) {
    const verificationMessage = existingAuthUser.email_confirmed_at
      ? "The recipient must sign in at the administrator portal with this existing account. The invitation will be accepted automatically, then MFA setup is required."
      : "The recipient already has an account but must verify its email address first. After signing in, the invitation will be accepted automatically and MFA setup will be required.";

    return jsonResponse({
      success: true,
      emailSent: false,
      invitationId: invitation.id,
      expiresAt,
      message: `Invitation recorded for the existing iSleepRight account. No duplicate account was created. ${verificationMessage}`,
    }, 200, origin);
  }

  const { error: inviteError } = await serviceClient.auth.admin.inviteUserByEmail(email, {
    redirectTo,
  });

  if (inviteError) {
    await serviceClient
      .from("administrator_invitations")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", invitation.id);
    return jsonResponse({ error: "Invitation email could not be sent" }, 502, origin);
  }

  return jsonResponse({
    success: true,
    emailSent: true,
    invitationId: invitation.id,
    expiresAt,
    message: "Administrator invitation email sent. The recipient must verify their email and complete MFA setup before accessing administrator functions.",
  }, 200, origin);
});
