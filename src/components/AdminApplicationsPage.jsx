import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, Mail, ShieldCheck, UserPlus, XCircle } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';
import HostListingReviewDetails from './HostListingReviewDetails.jsx';

export default function AdminApplicationsPage({ session, onBack, onAccount }) {
  const [access, setAccess] = useState('checking');
  const [applications, setApplications] = useState([]);
  const [pendingProperties, setPendingProperties] = useState([]);
  const [selectedReviewPropertyId, setSelectedReviewPropertyId] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [noteById, setNoteById] = useState({});
  const [propertyNoteById, setPropertyNoteById] = useState({});
  const [propertyBusyId, setPropertyBusyId] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const client = getSupabaseClient();

  const loadApplications = async () => {
    if (!client) return;
    setLoading(true);
    setError('');
    const [{ data, error: queryError }, { data: properties, error: propertyError }] = await Promise.all([
      client
        .from('partner_applications')
        .select('id,user_id,business_name,registration_number,contact_phone,website,message,status,submitted_at')
        .in('status', ['submitted', 'under_review'])
        .order('submitted_at', { ascending: true }),
      client
        .from('properties')
        .select('id,organization_id,name,property_type,description,city,province,suburb,address_line_1,address_line_2,postal_code,country_code,latitude,longitude,check_in_time,check_out_time,guest_rules,cancellation_policy,short_summary,target_guest_types,languages_spoken,landmark,hide_exact_address_until_booking,operating_status,legal_business_name,email,phone,website,reception_hours,quiet_hours,minimum_guest_age,smoking_policy,pets_policy,children_policy,parking_policy,payment_methods,emergency_contact_name,emergency_contact_phone,onsite_contact_name,onsite_contact_phone,guest_support_email,guest_support_phone,host_emergency_instructions,accessibility_notes,status,created_at')
        .eq('status', 'pending_review')
        .order('created_at', { ascending: true }),
    ]);
    if (queryError || propertyError) setError(queryError?.message || propertyError?.message || 'Review queue could not be loaded.');
    else {
      setApplications(data || []);
      setPendingProperties(properties || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!session || !client) {
      setAccess('denied');
      return undefined;
    }
    let active = true;
    const verifyAccess = async () => {
      const { data: isAdmin, error: adminError } = await client.rpc('current_user_is_administrator');
      if (!active) return;
      if (adminError || isAdmin !== true) {
        setAccess('denied');
        return;
      }
      const { data: hasAal2, error: aalError } = await client.rpc('current_user_has_admin_aal2');
      if (!active) return;
      if (aalError || hasAal2 !== true) {
        setAccess('mfa');
        return;
      }
      setAccess('allowed');
      await loadApplications();
    };
    verifyAccess().catch(err => {
      if (active) {
        setError(err?.message || 'Administrator access could not be verified.');
        setAccess('denied');
      }
    });
    return () => { active = false; };
  }, [session?.user?.id, client]);

  const review = async (application, decision) => {
    if (!client) return;
    setBusyId(application.id);
    setError('');
    setMessage('');
    try {
      const { error: reviewError } = await client.rpc('review_partner_application', {
        p_application_id: application.id,
        p_decision: decision,
        p_decision_note: noteById[application.id] || null,
      });
      if (reviewError) throw reviewError;
      setApplications(current => current.filter(item => item.id !== application.id));
      setMessage(decision === 'approved'
        ? `${application.business_name} was approved. Its organisation and owner membership were created.`
        : `${application.business_name} was rejected and the decision was recorded.`);
    } catch (err) {
      setError(err?.message || 'The application decision could not be saved.');
    } finally {
      setBusyId('');
    }
  };

  const reviewProperty = async (property, decision) => {
    if (!client) return;
    if (!propertyNoteById[property.id]?.trim()) { setError('Enter a verification decision note before approving or requesting changes.'); return; }
    setPropertyBusyId(property.id);
    setError('');
    setMessage('');
    try {
      const { error: reviewError } = await client.rpc('review_property_listing', {
        p_property_id: property.id,
        p_decision: decision,
        p_decision_note: propertyNoteById[property.id] || null,
      });
      if (reviewError) throw reviewError;
      setPendingProperties(current => current.filter(item => item.id !== property.id));
      setMessage(decision === 'approved'
        ? `${property.name} was approved and is now published.`
        : `${property.name} was rejected and returned to the partner for changes.`);
    } catch (err) {
      setError(err?.message || 'The property decision could not be saved.');
    } finally {
      setPropertyBusyId('');
    }
  };

  const inviteAdministrator = async (event) => {
    event.preventDefault();
    if (!client) return;
    setInviteBusy(true);
    setError('');
    setMessage('');
    try {
      const { data, error: inviteError } = await client.functions.invoke('invite-administrator', {
        body: { email: inviteEmail.trim() },
      });
      if (inviteError) throw inviteError;
      setInviteEmail('');
      setMessage(data?.message || 'Administrator invitation sent.');
    } catch (err) {
      setError(err?.message || 'Administrator invitation could not be sent.');
    } finally {
      setInviteBusy(false);
    }
  };

  return (
    <main className="admin-ops-page">
      <div className="admin-ops-shell">
        <button className="auth-back" onClick={onBack}><ArrowLeft size={16}/> Back to iSleepRight</button>
        <div className="admin-ops-heading">
          <div className="admin-ops-icon"><ShieldCheck size={22}/></div>
          <div className="eyebrow">RESTRICTED ADMINISTRATOR WORKSPACE</div>
          <h1>Marketplace operations.</h1>
          <p>Partner approvals and administrator access are protected by server-verified roles and multi-factor authentication.</p>
        </div>

        {access === 'checking' && <div className="admin-access-state"><Clock3/> Verifying administrator access…</div>}
        {access === 'denied' && <div className="admin-access-state"><XCircle/> This account does not have administrator access. If you were invited, sign in with the invited email and open your account page to complete activation.</div>}
        {access === 'mfa' && <div className="admin-access-state"><ShieldCheck/> Administrator access requires AAL2. <button onClick={onAccount}>Return to account and complete MFA</button></div>}

        {access === 'allowed' && <>
          {error && <div className="auth-error" role="alert">{error}</div>}
          {message && <div className="auth-success" role="status">{message}</div>}

          <section className="admin-ops-panel">
            <div className="admin-ops-panel-heading"><div><div className="eyebrow">PARTNER ONBOARDING</div><h2>Applications awaiting review</h2></div><span className="admin-count">{applications.length}</span></div>
            {loading && <p className="muted">Loading applications…</p>}
            {!loading && applications.length === 0 && <div className="admin-empty"><CheckCircle2 size={20}/><span>No partner applications are waiting for review.</span></div>}
            <div className="admin-application-list">
              {applications.map(application => (
                <article className="admin-application" key={application.id}>
                  <div className="admin-application-title"><div><h3>{application.business_name}</h3><span>Submitted {new Date(application.submitted_at).toLocaleString()}</span></div><span className="status-chip">{application.status.replace('_', ' ')}</span></div>
                  <div className="admin-application-details">
                    <span><strong>Registration:</strong> {application.registration_number || 'Not supplied'}</span>
                    <span><strong>Phone:</strong> {application.contact_phone || 'Not supplied'}</span>
                    <span><strong>Website:</strong> {application.website || 'Not supplied'}</span>
                    <span><strong>Applicant:</strong> {application.user_id}</span>
                  </div>
                  {application.message && <p className="admin-application-message">{application.message}</p>}
                  <label className="auth-input"><span>DECISION NOTE (OPTIONAL)</span><textarea className="partner-notes" rows={2} maxLength={2000} value={noteById[application.id] || ''} onChange={e => setNoteById(current => ({ ...current, [application.id]: e.target.value }))} placeholder="Record the reason or verification summary…"/></label>
                  <div className="admin-application-actions">
                    <button className="admin-reject-btn" onClick={() => review(application, 'rejected')} disabled={busyId === application.id}><XCircle size={15}/> Reject</button>
                    <button className="primary-btn" onClick={() => review(application, 'approved')} disabled={busyId === application.id}>{busyId === application.id ? 'Saving…' : 'Approve partner'} <CheckCircle2 size={15}/></button>
                  </div>
                </article>
              ))}
            </div>
            <button className="auth-secondary" onClick={loadApplications}>Refresh applications</button>
          </section>

          <section className="admin-ops-panel">
            {selectedReviewPropertyId && pendingProperties.find(item => item.id === selectedReviewPropertyId) && <HostListingReviewDetails property={pendingProperties.find(item => item.id === selectedReviewPropertyId)} onClose={() => setSelectedReviewPropertyId('')}/>}
            <div className="admin-ops-panel-heading"><div><div className="eyebrow">PROPERTY VERIFICATION</div><h2>Listings awaiting review</h2></div><span className="admin-count">{pendingProperties.length}</span></div>
            {loading && <p className="muted">Loading listings…</p>}
            {!loading && pendingProperties.length === 0 && <div className="admin-empty"><CheckCircle2 size={20}/><span>No property listings are awaiting review.</span></div>}
            <div className="admin-application-list">
              {pendingProperties.map(property => (
                <article className="admin-application" key={property.id}>
                  <div className="admin-application-title"><div><h3>{property.name}</h3><span>{[property.city, property.province].filter(Boolean).join(', ')} · {property.property_type}</span></div><span className="status-chip">Pending review</span></div>
                  {property.description && <p className="admin-application-message">{property.description}</p>}
                  <button className="auth-secondary" onClick={() => setSelectedReviewPropertyId(property.id)}>Inspect complete listing, documents and photographs</button>
                  <label className="auth-input"><span>VERIFICATION DECISION NOTE (REQUIRED)</span><textarea className="partner-notes" rows={2} maxLength={2000} value={propertyNoteById[property.id] || ''} onChange={e => setPropertyNoteById(current => ({ ...current, [property.id]: e.target.value }))} placeholder="Record verification findings or required changes…"/></label>
                  <div className="admin-application-actions">
                    <button className="admin-reject-btn" onClick={() => reviewProperty(property, 'rejected')} disabled={propertyBusyId === property.id || !propertyNoteById[property.id]?.trim() || selectedReviewPropertyId !== property.id}><XCircle size={15}/> Request changes</button>
                    <button className="primary-btn" onClick={() => reviewProperty(property, 'approved')} disabled={propertyBusyId === property.id || !propertyNoteById[property.id]?.trim() || selectedReviewPropertyId !== property.id}>{propertyBusyId === property.id ? 'Saving…' : 'Approve listing'} <CheckCircle2 size={15}/></button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="admin-ops-panel">
            <div className="eyebrow">ADMINISTRATOR ACCESS</div>
            <h2>Invite another administrator.</h2>
            <p className="muted">Only an administrator with verified MFA can send an invitation. The recipient must verify their email and enrol an authenticator before privileged access is available.</p>
            <form className="admin-invite-form" onSubmit={inviteAdministrator}>
              <label className="auth-input"><span>INVITEE EMAIL</span><div><Mail size={17}/><input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="colleague@example.com" required/></div></label>
              <button className="primary-btn" type="submit" disabled={inviteBusy || !inviteEmail.trim()}>{inviteBusy ? 'Sending…' : 'Send invitation'} <UserPlus size={16}/></button>
            </form>
          </section>
        </>}
      </div>
    </main>
  );
}
