import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

export default function AuthPage({ session, adminPortal = false, hostFlow = false, recoveryMode = false, onBack, onSignOut, onAdmin, onRecoveryComplete }) {
  const [mode, setMode] = useState(() => new URLSearchParams(window.location.search).get('verify') === '1' ? 'verify_email' : 'sign_in');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [accountNotFound, setAccountNotFound] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [email, setEmail] = useState(() => new URLSearchParams(window.location.search).get('email') || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isAdministrator, setIsAdministrator] = useState(false);
  const [adminAal2, setAdminAal2] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState('');
  const [mfaChallengeId, setMfaChallengeId] = useState('');
  const [mfaQrCode, setMfaQrCode] = useState('');
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState('');
  const [adminCheckBusy, setAdminCheckBusy] = useState(false);

  const client = getSupabaseClient();
  const authRedirectUrl = hostFlow ? 'https://app.isleepright.com/?host=1' : 'https://app.isleepright.com/';

  useEffect(() => {
    if (recoveryMode) {
      setMode('update_password');
      setMessage('Choose a new password to finish account recovery.');
    }
  }, [recoveryMode]);

  // Accept Supabase email links that return token_hash/type in the query string.
  // The numeric OTP form remains available when the email template sends {{ .Token }}.
  useEffect(() => {
    if (!client) return undefined;
    const callbackUrl = new URL(window.location.href);
    const tokenHash = callbackUrl.searchParams.get('token_hash');
    const type = callbackUrl.searchParams.get('type');
    if (!tokenHash) return undefined;

    let active = true;
    setBusy(true);
    setError('');
    setMessage('Confirming your email securely…');

    const completeEmailLink = async () => {
      try {
        const allowedTypes = ['email', 'signup', 'magiclink', 'invite', 'recovery', 'email_change'];
        if (!type || !allowedTypes.includes(type)) {
          throw new Error('This email confirmation link is not valid. Request a new sign-in email and try again.');
        }
        const { data, error: verifyError } = await client.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        if (verifyError) throw verifyError;
        if (!data.session) throw new Error('The email was confirmed, but a session could not be started. Request a new sign-in email.');
        callbackUrl.searchParams.delete('token_hash');
        callbackUrl.searchParams.delete('type');
        callbackUrl.searchParams.delete('redirect_to');
        window.history.replaceState({}, '', callbackUrl.pathname + callbackUrl.search + callbackUrl.hash);
        if (type === 'recovery') {
          setMode('update_password');
          setMessage('Choose a new password to finish account recovery.');
        } else {
          setMessage('Email confirmed. You are signed in.');
        }
      } catch (err) {
        if (active) {
          setError(err?.message || 'This email link could not be verified. Request a new one.');
          setMessage('');
        }
      } finally {
        if (active) setBusy(false);
      }
    };

    completeEmailLink();
    return () => { active = false; };
  }, [client]);

  useEffect(() => {
    if (!session || !client) return undefined;
    let active = true;

    const checkAdministrator = async () => {
      setAdminCheckBusy(true);
      try {
        // This is a no-op for ordinary guests. A verified, matching invitation
        // can grant the administrator role; the role alone never grants AAL2.
        await client.rpc('accept_administrator_invitation');
        const { data: isAdmin, error: adminError } = await client.rpc('current_user_is_administrator');
        if (adminError || !active) return;
        setIsAdministrator(isAdmin === true);
        if (isAdmin !== true) return;

        const { data: hasAal2, error: aalError } = await client.rpc('current_user_has_admin_aal2');
        if (aalError || !active) return;
        setAdminAal2(hasAal2 === true);
        if (hasAal2 === true) return;

        const { data: factorData, error: factorError } = await client.auth.mfa.listFactors();
        if (factorError) throw factorError;
        if (!active) return;

        const verifiedFactor = factorData?.totp?.find(factor => factor.status === 'verified');
        let factorId = verifiedFactor?.id;

        if (!factorId) {
          const unverifiedFactor = factorData?.totp?.find(factor => factor.status === 'unverified');
          if (unverifiedFactor) {
            await client.auth.mfa.unenroll({ factorId: unverifiedFactor.id });
          }
          const { data: enrolled, error: enrollError } = await client.auth.mfa.enroll({
            factorType: 'totp',
            friendlyName: 'iSleepRight administrator',
          });
          if (enrollError) throw enrollError;
          factorId = enrolled.id;
          setMfaQrCode(enrolled.totp.qr_code);
          setMfaSecret(enrolled.totp.secret);
        }

        const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId });
        if (challengeError) throw challengeError;
        if (active) {
          setMfaFactorId(factorId);
          setMfaChallengeId(challenge.id);
        }
      } catch (err) {
        if (active) setMfaError(err?.message || 'Administrator MFA setup could not be started.');
      } finally {
        if (active) setAdminCheckBusy(false);
      }
    };

    checkAdministrator();
    return () => { active = false; };
  }, [session?.user?.id, client]);

  const verifyAdminMfa = async () => {
    if (!client || !mfaFactorId || !mfaChallengeId || !mfaCode.trim()) return;
    setMfaBusy(true);
    setMfaError('');
    try {
      const { error: verifyError } = await client.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: mfaChallengeId,
        code: mfaCode.trim(),
      });
      if (verifyError) throw verifyError;
      const { data: hasAal2, error: aalError } = await client.rpc('current_user_has_admin_aal2');
      if (aalError) throw aalError;
      setAdminAal2(hasAal2 === true);
      if (hasAal2 !== true) throw new Error('MFA verification did not establish administrator assurance. Please try again.');
      setMfaCode('');
      setMfaQrCode('');
      setMfaSecret('');
    } catch (err) {
      setMfaError(err?.message || 'The authenticator code could not be verified.');
    } finally {
      setMfaBusy(false);
    }
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setMessage('');
    setError('');
    setAccountNotFound(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');

    try {
      if (!client) {
        throw new Error('Account access is not configured yet. Please try again after the platform setup is complete.');
      }

      if (!adminPortal && mode === 'sign_in') {
        const { error: otpError } = await client.auth.signInWithOtp({
          email: email.trim(),
          options: { shouldCreateUser: false, emailRedirectTo: authRedirectUrl },
        });
        if (otpError) {
          if (otpError.status === 429 || /rate limit|too many|captcha|network|fetch|smtp|email provider|internal server|security purposes|wait .* seconds/i.test(otpError.message || '')) throw otpError;
          setAccountNotFound(true);
          setMessage(hostFlow ? 'We could not send a sign-in code for this email. If you are new to iSleepRight, create an account to continue your host application. Existing users should sign in with their registered email.' : 'We could not send a sign-in code for this email. If you have not registered, create a guest account. If you already have an account, use the same email and sign-in method you registered with.');
          return;
        }
        setVerificationCode('');
        setMode('verify_sign_in');
        setMessage('We sent a six-digit verification code to ' + email.trim() + '. Enter it below to sign in.');
      } else if (!adminPortal && mode === 'sign_up') {
        const { error: otpError } = await client.auth.signInWithOtp({
          email: email.trim(),
          options: {
            shouldCreateUser: true,
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              display_name: [firstName.trim(), lastName.trim()].filter(Boolean).join(' '),
              date_of_birth: dateOfBirth,
              phone: phone.trim(),
              address: address.trim(),
              emergency_contact_name: emergencyContactName.trim(),
              emergency_contact_phone: emergencyContactPhone.trim(),
            },
            emailRedirectTo: authRedirectUrl,
          },
        });
        if (otpError) {
          if (/already registered|user exists|already been registered/i.test(otpError.message || '')) {
            setMode('sign_in');
            setMessage('An account with this email already exists. Sign in with an email verification code instead.');
            return;
          }
          throw otpError;
        }
        setVerificationCode('');
        setMode('verify_signup');
        setMessage('We sent a six-digit verification code to ' + email.trim() + (hostFlow ? '. Confirm your email to continue your host application.' : '. Confirm your email to activate your guest account.'));
      } else if (!adminPortal && (mode === 'verify_sign_in' || mode === 'verify_signup')) {
        if (!/^\d{6}$/.test(verificationCode.trim())) {
          throw new Error('Enter the six-digit code from the latest iSleepRight email.');
        }
        const { data, error: verifyError } = await client.auth.verifyOtp({
          email: email.trim(),
          token: verificationCode.trim(),
          type: 'email',
        });
        if (verifyError) throw verifyError;
        if (!data.session) throw new Error('Your email was verified, but we could not start your session. Please request another code.');
        window.location.assign(authRedirectUrl);
        return;
      } else if (mode === 'sign_up') {
        const { data, error: authError } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: [firstName.trim(), lastName.trim()].filter(Boolean).join(' '),
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              date_of_birth: dateOfBirth,
              phone: phone.trim(),
              address: address.trim(),
              emergency_contact_name: emergencyContactName.trim(),
              emergency_contact_phone: emergencyContactPhone.trim(),
            },
            emailRedirectTo: authRedirectUrl,
          },
        });
        if (authError) throw authError;
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setMode('sign_in');
          setMessage('An account with this email already exists. Please sign in instead.');
          return;
        }
        if (data.session) {
          await client.auth.signOut();
          throw new Error('Email confirmation is not enabled. Configure email verification before registering.');
        }
        if (window.location.hostname !== 'app.isleepright.com') {
          window.location.assign(authRedirectUrl + (hostFlow ? '&' : '?') + 'verify=1&email=' + encodeURIComponent(email.trim()));
          return;
        }
        setVerificationCode('');
        setMode('verify_email');
        setMessage('We sent a verification code to ' + email.trim() + '. Enter the six-digit code from that email to activate your account.');
      } else if (mode === 'verify_email') {
        const { data, error: verifyError } = await client.auth.verifyOtp({
          email: email.trim(),
          token: verificationCode.trim(),
          type: 'signup',
        });
        if (verifyError) throw verifyError;
        if (!data.session) throw new Error('Your email was verified, but we could not start your session. Please sign in.');
        window.location.assign(authRedirectUrl);
        return;
      } else if (mode === 'update_password') {
        const { error: authError } = await client.auth.updateUser({ password });
        if (authError) throw authError;
        await client.auth.signOut();
        setPassword('');
        setMode('sign_in');
        onRecoveryComplete?.();
        setMessage('Your password has been updated. Sign in with your new password.');
      } else if (mode === 'forgot_password') {
        const { error: authError } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (authError) throw authError;
        setMessage('If an account exists for that email, a password reset link will be sent.');
      } else {
        const { error: authError } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) {
          if (/invalid login credentials|invalid email or password/i.test(authError.message || '')) {
            setError('Administrator sign-in failed. Check the invited administrator email and password, or reset the password.');
            return;
          }
          throw authError;
        }
        setMessage('You are signed in.');
      }
    } catch (err) {
      const detail = err?.message || '';
      if (/already registered|user exists|email.*taken/i.test(detail)) {
        setMode('sign_in');
        setMessage('An account with this email already exists. Please sign in instead.');
      } else {
        setError(detail || 'We could not complete that request. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (session && mode !== 'update_password') {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-mark"><ShieldCheck size={22}/></div>
          <div className="eyebrow">YOUR ACCOUNT</div>
          <h1>Welcome back.</h1>
          <p className="auth-description">You are signed in as <strong>{session.user.email}</strong>.</p>
          {adminCheckBusy && <div className="auth-security-note"><LockKeyhole size={17}/><span>Checking administrator access…</span></div>}
          {isAdministrator && adminAal2 && <div className="auth-success"><ShieldCheck size={17}/><span>Administrator access verified with multi-factor authentication.</span></div>}
          {isAdministrator && !adminAal2 && (
            <div className="admin-mfa-panel">
              <h3>Secure your administrator account</h3>
              <p>Administrator access requires an authenticator app. Scan this QR code, then enter the six-digit code from your app.</p>
              {mfaQrCode && <img className="admin-mfa-qr" src={mfaQrCode} alt="Authenticator setup QR code"/>}
              {mfaSecret && <p className="admin-mfa-secret">Manual setup key: <code>{mfaSecret}</code></p>}
              {!mfaQrCode && <p className="muted">Enter the current code from your enrolled authenticator app.</p>}
              <label className="auth-input"><span>AUTHENTICATOR CODE</span><div><LockKeyhole size={17}/><input inputMode="numeric" autoComplete="one-time-code" value={mfaCode} onChange={e => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" maxLength={6}/></div></label>
              {mfaError && <div className="auth-error" role="alert">{mfaError}</div>}
              <button className="primary-btn full" onClick={verifyAdminMfa} disabled={mfaBusy || mfaCode.length !== 6 || !mfaChallengeId}>{mfaBusy ? 'Verifying…' : 'Verify MFA and continue'} <ArrowRight size={16}/></button>
            </div>
          )}
          {!isAdministrator && <div className="auth-security-note"><LockKeyhole size={17}/><span>Your account session is managed securely by Supabase Auth.</span></div>}
          <button className="primary-btn full" onClick={isAdministrator && adminAal2 ? onAdmin : onBack}>{isAdministrator && adminAal2 ? 'Open administrator workspace' : 'Continue'} <ArrowRight size={16}/></button>
          <button className="auth-secondary" onClick={onSignOut}>Sign out</button>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <button className="auth-back" onClick={onBack}><ArrowLeft size={16}/> Back to iSleepRight</button>
        <div className="auth-mark"><ShieldCheck size={22}/></div>
        <div className="eyebrow">{adminPortal ? "ADMINISTRATOR ACCESS" : "iSLEEPRIGHT ACCOUNT"}</div>
        <h1>{mode === 'sign_up' ? (hostFlow ? 'Create your host account.' : 'Create your guest account.') : ['verify_email', 'verify_sign_in', 'verify_signup'].includes(mode) ? 'Verify your email.' : mode === 'forgot_password' ? 'Reset your password.' : mode === 'update_password' ? 'Choose a new password.' : adminPortal ? 'Administrator sign in.' : hostFlow ? 'Sign in to list your property.' : 'Sign in as a guest.'}</h1>
        <p className="auth-description">
          {mode === 'sign_up'
            ? hostFlow ? 'Create your iSleepRight account to submit a property partner application. Host tools remain locked until approval.' : 'Create your guest profile to discover stays and manage reservations.'
            : ['verify_email', 'verify_sign_in', 'verify_signup'].includes(mode)
              ? 'Enter the six-digit code sent to ' + email + (hostFlow ? '. You can then continue your host application.' : '. Your guest home will open once your email is verified.')
            : mode === 'forgot_password'
              ? 'Enter your email and we will send a secure reset link if an account exists.'
              : mode === 'update_password'
                ? 'Choose a new password for your iSleepRight account.'
                 : adminPortal ? 'Sign in with your invited administrator account. Guest registration is not available here.' : hostFlow ? 'Sign in or create an iSleepRight account to continue your property partner application.' : 'Enter your email address and we will send you a secure verification code.'}
        </p>

        {!client && <div className="auth-config-note">Account access is not connected yet. This screen is ready, but the platform still needs its public Supabase URL and publishable key configured.</div>}
        {error && <div className="auth-error" role="alert">{error}</div>}
        {message && <div className={mode === 'sign_in' && /could not sign you in|already exists/i.test(message) ? 'auth-info' : 'auth-success'} role="status">{message}</div>}

        <form className="auth-form" onSubmit={submit}>
          {mode === 'sign_up' && <>
            <label className="auth-input"><span>FIRST NAME</span><div><UserRound size={17}/><input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" autoComplete="given-name" required/></div></label>
            <label className="auth-input"><span>LAST NAME</span><div><UserRound size={17}/><input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name" autoComplete="family-name" required/></div></label>
            <label className="auth-input"><span>DATE OF BIRTH</span><input type="date" value={dateOfBirth} onChange={e => setDateOfBirth(e.target.value)} max={new Date().toISOString().slice(0,10)} autoComplete="bday" required/></label>
            <label className="auth-input"><span>CELL PHONE NUMBER</span><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+27 00 000 0000" autoComplete="tel" required/></label>
            <label className="auth-input"><span>RESIDENTIAL ADDRESS</span><textarea value={address} onChange={e => setAddress(e.target.value)} placeholder="Street address, suburb, city and postal code" autoComplete="street-address" rows={3} required/></label>
            <label className="auth-input"><span>EMERGENCY CONTACT NAME</span><input value={emergencyContactName} onChange={e => setEmergencyContactName(e.target.value)} placeholder="Full name" required/></label>
            <label className="auth-input"><span>EMERGENCY CONTACT CELL NUMBER</span><input type="tel" value={emergencyContactPhone} onChange={e => setEmergencyContactPhone(e.target.value)} placeholder="+27 00 000 0000" required/></label>
          </>}
          {mode !== 'update_password' && !['verify_email', 'verify_sign_in', 'verify_signup'].includes(mode) && (
            <label className="auth-input">
              <span>EMAIL ADDRESS</span>
              <div><Mail size={17}/><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></div>
            </label>
          )}
          {['verify_email', 'verify_sign_in', 'verify_signup'].includes(mode) && <label className="auth-input"><span>EMAIL VERIFICATION CODE</span><div><Mail size={17}/><input inputMode="numeric" autoComplete="one-time-code" value={verificationCode} onChange={e => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter 6-digit code from your email" maxLength={6} required/></div></label>}
          {(adminPortal && mode !== 'forgot_password' && mode !== 'verify_email') || mode === 'update_password' ? (
            <label className="auth-input">
              <span>PASSWORD</span>
              <div><LockKeyhole size={17}/><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} autoComplete={mode === 'sign_in' ? 'current-password' : 'new-password'} required/></div>
            </label>
          ) : null}
          <button className="primary-btn full" type="submit" disabled={busy || !client}>
            {busy ? 'Please wait…' : mode === 'sign_up' ? (hostFlow ? 'Create account' : 'Create guest account') : ['verify_email', 'verify_sign_in', 'verify_signup'].includes(mode) ? 'Verify code and continue' : mode === 'forgot_password' ? 'Send reset link' : mode === 'update_password' ? 'Update password' : adminPortal ? 'Sign in' : 'Send verification code'}
            {!busy && <ArrowRight size={16}/>}
          </button>
        </form>

        <div className="auth-switches">
          {mode === 'sign_in' && <>
            {adminPortal && <button onClick={() => changeMode('forgot_password')}>Forgot password?</button>}
            {!adminPortal && <span>{accountNotFound ? 'No guest account found. ' : 'New to iSleepRight? '}<button onClick={() => changeMode('sign_up')}>{hostFlow ? 'Create host account' : 'Create guest account'}</button></span>}
          </>}
          {mode === 'sign_up' && !adminPortal && <span>Already registered? <button onClick={() => changeMode('sign_in')}>Sign in</button></span>}
          {['verify_email', 'verify_sign_in', 'verify_signup'].includes(mode) && <span>Wrong email? <button onClick={() => changeMode(mode === 'verify_sign_in' ? 'sign_in' : 'sign_up')}>Go back</button></span>}
          {mode === 'forgot_password' && <span>Remembered it? <button onClick={() => changeMode('sign_in')}>Back to sign in</button></span>}
          {mode === 'update_password' && <span><button onClick={() => { changeMode('sign_in'); onRecoveryComplete?.(); }}>Cancel password reset</button></span>}
        </div>
        <div className="auth-footnote">{hostFlow ? "Property partner applications are reviewed separately. Approval is required before property-management access is granted." : "Guest accounts are for discovering and booking stays. Host access requires a separate application and administrator approval; administrator accounts are invitation-only."}</div>
      </section>
    </main>
  );
}
