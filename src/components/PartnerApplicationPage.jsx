import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Clock3, ShieldCheck } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

const statusLabels = {
  submitted: 'Submitted',
  under_review: 'Under review',
  approved: 'Approved',
  rejected: 'Not approved',
  withdrawn: 'Withdrawn',
};

export default function PartnerApplicationPage({ session, onBack, onSignIn, onPartner }) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [notes, setNotes] = useState('');

  const client = getSupabaseClient();
  const openApplication = applications.find(item => ['submitted', 'under_review'].includes(item.status));
  const approvedApplication = applications.find(item => item.status === 'approved');

  useEffect(() => {
    if (!session || !client) return undefined;
    let active = true;
    setLoading(true);
    client
      .from('partner_applications')
      .select('id,business_name,status,submitted_at,reviewed_at,decision_note')
      .order('submitted_at', { ascending: false })
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError(queryError.message);
        else setApplications(data || []);
        setLoading(false);
      });
    return () => { active = false; };
  }, [session, client]);

  const submit = async (event) => {
    event.preventDefault();
    if (!client) return;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const { data, error: insertError } = await client
        .from('partner_applications')
        .insert({
          business_name: businessName.trim(),
          registration_number: registrationNumber.trim() || null,
          contact_phone: phone.trim() || null,
          website: website.trim() || null,
          message: notes.trim() || null,
        })
        .select('id,business_name,status,submitted_at,reviewed_at,decision_note')
        .single();

      if (insertError) throw insertError;
      setApplications(current => [data, ...current]);
      setBusinessName('');
      setRegistrationNumber('');
      setPhone('');
      setWebsite('');
      setNotes('');
      setMessage('Your application has been submitted. We will review it before granting partner access.');
    } catch (err) {
      setError(err?.message || 'We could not submit your application. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (!session) {
    return (
      <main className="partner-apply-page">
        <section className="partner-apply-card">
          <div className="partner-apply-icon"><Building2 size={22}/></div>
          <div className="eyebrow">ACCOMMODATION PARTNERS</div>
          <h1>Bring your property to iSleepRight.</h1>
          <p className="auth-description">Sign in or create an iSleepRight account to continue as a property host. You can submit a partner application after signing in. Applying does not automatically grant host access.</p>
          <button className="primary-btn full" onClick={onSignIn}>Continue to host sign in <ArrowRight size={16}/></button>
          <button className="auth-secondary" onClick={onBack}>Back to iSleepRight</button>
        </section>
      </main>
    );
  }

  return (
    <main className="partner-apply-page">
      <section className="partner-apply-card">
        <button className="auth-back" onClick={onBack}><ArrowLeft size={16}/> Back to iSleepRight</button>
        <div className="partner-apply-icon"><Building2 size={22}/></div>
        <div className="eyebrow">ACCOMMODATION PARTNER APPLICATION</div>
        <h1>Tell us about your property business.</h1>
        <p className="auth-description">We review every application. Partner tools and property publishing stay locked until your application is approved.</p>

        <div className="auth-security-note"><ShieldCheck size={17}/><span>Only basic business details are requested here. Do not submit identity documents or sensitive records through this form.</span></div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {message && <div className="auth-success" role="status">{message}</div>}
        {loading && <p className="muted">Checking your application status…</p>}

        {openApplication ? (
          <div className="partner-application-status">
            <div className="partner-status-top"><span><Clock3 size={16}/> Application status</span><strong>{statusLabels[openApplication.status] || openApplication.status}</strong></div>
            <h3>{openApplication.business_name}</h3>
            <p>Submitted {new Date(openApplication.submitted_at).toLocaleDateString()}</p>
            <p className="muted">Your application is in the review queue. You do not have partner workspace access yet.</p>
          </div>
        ) : approvedApplication ? (
          <div className="partner-application-status approved">
            <div className="partner-status-top"><span><CheckCircle2 size={16}/> Application status</span><strong>Approved</strong></div>
            <h3>{approvedApplication.business_name}</h3>
            <p>Your partner application has been approved. You can now create property drafts and submit them for review.</p>
            <button className="primary-btn full" onClick={onPartner}>Open partner workspace <ArrowRight size={16}/></button>
          </div>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            <label className="auth-input"><span>BUSINESS / PROPERTY NAME</span><div><Building2 size={17}/><input value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="e.g. The Bay House" required maxLength={160}/></div></label>
            <label className="auth-input"><span>BUSINESS REGISTRATION NUMBER (OPTIONAL)</span><div><input value={registrationNumber} onChange={e => setRegistrationNumber(e.target.value)} placeholder="Registration number" maxLength={100}/></div></label>
            <label className="auth-input"><span>CONTACT PHONE (OPTIONAL)</span><div><input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Business contact number" maxLength={40}/></div></label>
            <label className="auth-input"><span>WEBSITE (OPTIONAL)</span><div><input type="url" value={website} onChange={e => setWebsite(e.target.value)} placeholder="https://example.com" maxLength={300}/></div></label>
            <label className="auth-input"><span>ANYTHING WE SHOULD KNOW? (OPTIONAL)</span><textarea className="partner-notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Tell us about the accommodation business…" rows={4} maxLength={2000}/></label>
            <button className="primary-btn full" type="submit" disabled={busy || loading || !client}>{busy ? 'Submitting…' : 'Submit for review'} {!busy && <ArrowRight size={16}/>}</button>
          </form>
        )}

        {applications.length > 0 && !openApplication && (
          <div className="partner-application-history">
            <h3>Previous applications</h3>
            {applications.map(item => (
              <div className="partner-history-row" key={item.id}>
                <span>{item.business_name}</span>
                <strong>{statusLabels[item.status] || item.status}</strong>
              </div>
            ))}
          </div>
        )}
        <div className="auth-footnote"><CheckCircle2 size={14}/> Application submission does not grant partner privileges. Approval is performed by iSleepRight administrators.</div>
      </section>
    </main>
  );
}
