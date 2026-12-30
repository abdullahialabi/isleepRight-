import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

export default function AuthPage({ session, adminPortal = false, recoveryMode = false, onBack, onSignOut, onAdmin, onRecoveryComplete }) {
  const [mode, setMode] = useState('sign_in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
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

  useEffect(() => {
    if (recoveryMode) {
      setMode('update_password');
      setMessage('Choose a new password to finish account recovery.');
    }
  }, [recoveryMode]);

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

      if (mode === 'sign_up') {
        const { data, error: authError } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: name.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (authError) throw authError;
        setMessage(data.session
          ? 'Your account has been created and you are signed in.'
          : 'Check your email for the confirmation link. Your account will be ready after you confirm your email.');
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
        if (authError) throw authError;
        setMessage('You are signed in.');
      }
    } catch (err) {
      setError(err?.message || 'We could not complete that request. Please try again.');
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
        <h1>{mode === 'sign_up' ? 'Create your account.' : mode === 'forgot_password' ? 'Reset your password.' : mode === 'update_password' ? 'Choose a new password.' : adminPortal ? 'Administrator sign in.' : 'Good to see you.'}</h1>
        <p className="auth-description">
          {mode === 'sign_up'
            ? 'Create a guest account to prepare for your next stay.'
            : mode === 'forgot_password'
              ? 'Enter your email and we will send a secure reset link if an account exists.'
              : mode === 'update_password'
                ? 'Choose a new password for your iSleepRight account.'
                 : adminPortal ? 'Sign in with your invited administrator account. Guest registration is not available here.' : 'Sign in to access your iSleepRight account.'}
        </p>

        {!client && <div className="auth-config-note">Account access is not connected yet. This screen is ready, but the platform still needs its public Supabase URL and publishable key configured.</div>}
        {error && <div className="auth-error" role="alert">{error}</div>}
        {message && <div className="auth-success" role="status">{message}</div>}

        <form className="auth-form" onSubmit={submit}>
          {mode === 'sign_up' && (
            <label className="auth-input">
              <span>YOUR NAME</span>
              <div><UserRound size={17}/><input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" autoComplete="name" required/></div>
            </label>
          )}
          {mode !== 'update_password' && (
            <label className="auth-input">
              <span>EMAIL ADDRESS</span>
              <div><Mail size={17}/><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></div>
            </label>
          )}
          {mode !== 'forgot_password' && (
            <label className="auth-input">
              <span>PASSWORD</span>
              <div><LockKeyhole size={17}/><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} autoComplete={mode === 'sign_in' ? 'current-password' : 'new-password'} required/></div>
            </label>
          )}
          <button className="primary-btn full" type="submit" disabled={busy || !client}>
            {busy ? 'Please wait…' : mode === 'sign_up' ? 'Create guest account' : mode === 'forgot_password' ? 'Send reset link' : mode === 'update_password' ? 'Update password' : 'Sign in'}
            {!busy && <ArrowRight size={16}/>}
          </button>
        </form>

        <div className="auth-switches">
          {mode === 'sign_in' && <>
            <button onClick={() => changeMode('forgot_password')}>Forgot password?</button>
            {!adminPortal && <span>New to iSleepRight? <button onClick={() => changeMode('sign_up')}>Create account</button></span>}
          </>}
          {mode === 'sign_up' && !adminPortal && <span>Already registered? <button onClick={() => changeMode('sign_in')}>Sign in</button></span>}
          {mode === 'forgot_password' && <span>Remembered it? <button onClick={() => changeMode('sign_in')}>Back to sign in</button></span>}
          {mode === 'update_password' && <span><button onClick={() => { changeMode('sign_in'); onRecoveryComplete?.(); }}>Cancel password reset</button></span>}
        </div>
        <div className="auth-footnote">Guest registration only. Property partner access is reviewed separately; administrator accounts are invitation-only.</div>
      </section>
    </main>
  );
}
