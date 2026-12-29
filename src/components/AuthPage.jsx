import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

export default function AuthPage({ session, recoveryMode = false, onBack, onSignOut }) {
  const [mode, setMode] = useState('sign_in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const client = getSupabaseClient();

  useEffect(() => {
    if (recoveryMode) {
      setMode('update_password');
      setMessage('Choose a new password to finish account recovery.');
    }
  }, [recoveryMode]);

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
          <div className="auth-security-note"><LockKeyhole size={17}/><span>Your account session is managed securely by Supabase Auth.</span></div>
          <button className="primary-btn full" onClick={onBack}>Continue <ArrowRight size={16}/></button>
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
        <div className="eyebrow">iSLEEPRIGHT ACCOUNT</div>
        <h1>{mode === 'sign_up' ? 'Create your account.' : mode === 'forgot_password' ? 'Reset your password.' : mode === 'update_password' ? 'Choose a new password.' : 'Good to see you.'}</h1>
        <p className="auth-description">
          {mode === 'sign_up'
            ? 'Create a guest account to prepare for your next stay.'
            : mode === 'forgot_password'
              ? 'Enter your email and we will send a secure reset link if an account exists.'
              : mode === 'update_password'
                ? 'Choose a new password for your iSleepRight account.'
                : 'Sign in to access your iSleepRight account.'}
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
            <span>New to iSleepRight? <button onClick={() => changeMode('sign_up')}>Create account</button></span>
          </>}
          {mode === 'sign_up' && <span>Already registered? <button onClick={() => changeMode('sign_in')}>Sign in</button></span>}
          {mode === 'forgot_password' && <span>Remembered it? <button onClick={() => changeMode('sign_in')}>Back to sign in</button></span>}
          {mode === 'update_password' && <span><button onClick={() => changeMode('sign_in')}>Cancel password reset</button></span>}
        </div>
        <div className="auth-footnote">Guest registration only. Property partner access is reviewed separately; administrator accounts are invitation-only.</div>
      </section>
    </main>
  );
}
