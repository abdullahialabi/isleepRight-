# iSleepRight branded Supabase authentication emails

Use this branded template for both **Authentication → Email Templates → Magic Link** and **Authentication → Email Templates → Confirm signup**.

## Subject

`Your iSleepRight verification code`

## Message body

Paste the HTML below into the template editor. It deliberately uses `{{ .Token }}` and does **not** include `{{ .ConfirmationURL }}`, so the guest experience remains code-based rather than switching to a magic-link click-through.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>Your iSleepRight verification code</title>
  </head>
  <body style="margin:0;padding:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif;color:#17264b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f3f5f9;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border:1px solid #e8e9ed;border-radius:14px;overflow:hidden;">
          <tr><td style="background:#101f46;padding:26px 32px;text-align:left;">
            <div style="font-size:24px;line-height:1;font-weight:700;letter-spacing:-.5px;color:#ffffff;">iSleep<span style="color:#e8ca60;">Right</span></div>
            <div style="margin-top:8px;font-size:10px;letter-spacing:2px;color:#d9deeb;">BOOK WITH CONFIDENCE</div>
          </td></tr>
          <tr><td style="padding:36px 32px 24px;">
            <p style="margin:0 0 10px;font-size:12px;letter-spacing:1.5px;font-weight:700;color:#a98a2d;">SECURE ACCOUNT ACCESS</p>
            <h1 style="margin:0 0 14px;font-size:25px;line-height:1.25;color:#101f46;">Your verification code</h1>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#59657e;">Use the code below to verify your email address and continue to your iSleepRight guest account.</p>
            <div style="margin:0 0 24px;padding:20px 16px;background:#f7f5ec;border:1px solid #eee7cf;border-radius:10px;text-align:center;">
              <div style="font-size:11px;letter-spacing:1.8px;color:#77819a;margin-bottom:9px;">YOUR ONE-TIME CODE</div>
              <div style="font-size:34px;line-height:1.2;font-weight:700;letter-spacing:9px;color:#101f46;">{{ .Token }}</div>
            </div>
            <p style="margin:0 0 12px;font-size:13px;line-height:1.7;color:#59657e;">Enter this code in the iSleepRight verification screen. For your security, do not share it with anyone.</p>
            <p style="margin:0;font-size:12px;line-height:1.7;color:#8992a5;">If you did not request this code, you can safely ignore this email. Your account will not be changed.</p>
          </td></tr>
          <tr><td style="padding:20px 32px;background:#fafbfc;border-top:1px solid #edf0f4;">
            <p style="margin:0 0 5px;font-size:12px;font-weight:700;color:#101f46;">iSleepRight</p>
            <p style="margin:0;font-size:11px;line-height:1.6;color:#8992a5;">A more considered way to find and manage your stay.</p>
            <p style="margin:10px 0 0;font-size:11px;color:#8992a5;"><a href="https://isleepright.com" style="color:#a98a2d;text-decoration:none;">isleepright.com</a></p>
          </td></tr>
        </table>
        <p style="max-width:560px;margin:16px auto 0;font-size:10px;line-height:1.6;color:#9aa2b2;text-align:center;">This is an automated account-security email. Please do not reply directly.</p>
      </td></tr>
    </table>
  </body>
</html>
```

## Apply and test

1. Open the iSleepRight Supabase project `ummydvrqtyuqcnbgclrq`.
2. Go to **Authentication → Email Templates**.
3. Set the **Magic Link** subject and body to the values above.
4. Set the **Confirm signup** subject and body to the same values.
5. Save both templates.
6. Confirm SMTP is configured for the project and send a real test to an inbox you control. The default Supabase mail service is rate-limited and is not suitable for production volume.
7. Test both paths: an existing confirmed guest (Magic Link template) and a newly registered guest (Confirm signup template). Both should receive a eight-digit code and return to the guest app after verification.

**Important:** Do not add `{{ .ConfirmationURL }}` to either template while the application expects users to enter a eight-digit code.
