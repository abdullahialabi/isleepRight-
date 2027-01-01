import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, Mail, ShieldCheck, UserPlus, XCircle } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

export default function AdminApplicationsPage({ session, onBack, onAccount }) {
  const [access, setAccess] = useState('checking');
  const [applications, setApplications] = useState([]);
  const [pendingProperties, setPendingProperties] = useState([]);
  const [propertyEvidence, setPropertyEvidence] = useState([]);
  const [propertyMedia, setPropertyMedia] = useState([]);
  const [propertyRooms, setPropertyRooms] = useState([]);
  const [propertyBuildings, setPropertyBuildings] = useState([]);
  const [propertyUnits, setPropertyUnits] = useState([]);
  const [propertyBeds, setPropertyBeds] = useState([]);
  const [propertyAmenities, setPropertyAmenities] = useState([]);
  const [roomAmenities, setRoomAmenities] = useState([]);
  const [propertyNearby, setPropertyNearby] = useState([]);
  const [propertySafety, setPropertySafety] = useState([]);
  const [propertyFacilities, setPropertyFacilities] = useState([]);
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
      client.rpc('get_admin_property_review_queue'),
    ]);
    if (queryError || propertyError) setError(queryError?.message || propertyError?.message || 'Review queue could not be loaded.');
    else {
      setApplications(data || []);
      setPendingProperties(properties || []);
      const ids = (properties || []).map(item => item.id);
      if (ids.length) {
        const [docs, photos, rooms, buildings, units, beds, propertyAmenityRows, safetyRows, facilitiesRows, nearbyRows] = await Promise.all([
          client.from('property_authority_documents').select('id,property_id,document_type,original_filename,status,storage_path,uploaded_at').in('property_id',ids),
          client.from('property_media').select('id,property_id,category,room_type_id,storage_path,caption,alt_text,moderation_status,is_cover').in('property_id',ids),
          client.from('room_types').select('id,property_id,name,room_kind,room_area_m2,bathroom_type,max_adults,max_children,pricing_unit').in('property_id',ids),
          client.from('property_buildings').select('id,property_id,name,floor_count').in('property_id',ids),
          client.from('room_units').select('id,property_id,room_type_id,building_id,unit_label,floor_label,operational_status').in('property_id',ids),
          client.from('beds').select('id,property_id,room_unit_id,label,bed_type,bunk_level,length_cm,width_cm,is_sellable').in('property_id',ids),
          client.from('property_amenities').select('property_id,notes,availability_status,amenity_catalog(display_name,category)').in('property_id',ids),
          client.from('property_safety_declarations').select('id,property_id,feature_type,status,quantity,location_notes,details').in('property_id',ids),
          client.from('property_facilities').select('id,property_id,name,facility_type,availability_status,description,rules').in('property_id',ids),
          client.from('property_nearby_places').select('id,property_id,name,category,distance_value,distance_unit,description,address').in('property_id',ids),
        ]);
        const roomIds = (rooms.data || []).map(room => room.id);
        const roomAmenityResult = roomIds.length
          ? await client.from('room_amenities').select('room_type_id,quantity,notes,availability_status,amenity_catalog(display_name,category)').in('room_type_id',roomIds)
          : { data: [], error: null };
        const detailError = docs.error || photos.error || rooms.error || buildings.error || units.error || beds.error || propertyAmenityRows.error || roomAmenityResult.error || safetyRows.error || facilitiesRows.error || nearbyRows.error;
        if (detailError) setError(detailError.message);
        const evidenceRows = docs.data || [];
        const mediaRows = photos.data || [];
        const [evidenceWithLinks, mediaWithLinks] = await Promise.all([
          Promise.all(evidenceRows.map(async item => {
            const { data: signed } = await client.storage.from('property-evidence').createSignedUrl(item.storage_path,600);
            return {...item,signedUrl:signed?.signedUrl || null};
          })),
          Promise.all(mediaRows.map(async item => {
            const { data: signed } = await client.storage.from('property-media').createSignedUrl(item.storage_path,3600);
            return {...item,signedUrl:signed?.signedUrl || null};
          })),
        ]);
        setPropertyEvidence(evidenceWithLinks);
        setPropertyMedia(mediaWithLinks);
        setPropertyRooms(rooms.data || []);
        setPropertyBuildings(buildings.data || []);
        setPropertyUnits(units.data || []);
        setPropertyBeds(beds.data || []);
        setPropertyAmenities(propertyAmenityRows.data || []);
        setRoomAmenities(roomAmenityResult.data || []);
        setPropertySafety(safetyRows.data || []);
        setPropertyFacilities(facilitiesRows.data || []);
        setPropertyNearby(nearbyRows.data || []);
      } else {
        setPropertyEvidence([]); setPropertyMedia([]); setPropertyRooms([]); setPropertyBuildings([]); setPropertyUnits([]); setPropertyBeds([]); setPropertyAmenities([]); setRoomAmenities([]); setPropertySafety([]); setPropertyFacilities([]); setPropertyNearby([]);
      }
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
            <div className="admin-ops-panel-heading"><div><div className="eyebrow">PROPERTY VERIFICATION</div><h2>Listings awaiting review</h2></div><span className="admin-count">{pendingProperties.length}</span></div>
            {loading && <p className="muted">Loading listings…</p>}
            {!loading && pendingProperties.length === 0 && <div className="admin-empty"><CheckCircle2 size={20}/><span>No property listings are awaiting review.</span></div>}
            <div className="admin-application-list">
              {pendingProperties.map(property => (
                <article className="admin-application" key={property.id}>
                  <div className="admin-application-title"><div><h3>{property.name}</h3><span>{[property.city, property.province].filter(Boolean).join(', ')} · {property.property_type}</span></div><span className="status-chip">Pending review</span></div>
                  {property.description && <p className="admin-application-message">{property.description}</p>}
                  <div className="admin-application-details">
                    <span><strong>Legal / business name:</strong> {property.legal_business_name || 'Not supplied'}</span>
                    <span><strong>Host type:</strong> {String(property.host_type||'not supplied').replaceAll('_',' ')}</span>
                    <span><strong>Contact:</strong> {[property.email,property.phone].filter(Boolean).join(' · ') || 'Not supplied'}</span>
                    <span><strong>Full property address (admin only):</strong> {[property.address_line_1,property.address_line_2,property.suburb,property.city,property.province,property.postal_code].filter(Boolean).join(', ') || 'Not supplied'}</span>
                    <span><strong>Coordinates:</strong> {property.latitude!=null&&property.longitude!=null?`${property.latitude}, ${property.longitude}`:'Not supplied'}</span>
                    <span><strong>Operating status:</strong> {String(property.operating_status||'not supplied').replaceAll('_',' ')}</span>
                    <span><strong>Check-in / check-out:</strong> {property.check_in_time?.slice(0,5)||'—'} / {property.check_out_time?.slice(0,5)||'—'}</span>
                    <span><strong>Guest policies:</strong> Smoking {property.smoking_policy||'not confirmed'} · Pets {property.pets_policy||'not confirmed'} · Children {property.children_policy||'not confirmed'}</span>
                    <span><strong>Host terms / privacy accepted:</strong> {property.host_terms_accepted_at?'Yes':'No'} / {property.host_privacy_accepted_at?'Yes':'No'}</span>
                  </div>
                  <div className="admin-listing-review-details">
                    <div><strong>Rooms</strong>{propertyRooms.filter(r=>r.property_id===property.id).map(r=><p key={r.id}>{r.name} · {r.room_kind} · {r.room_area_m2||'—'} m² · {r.bathroom_type||'bathroom not declared'}</p>)}</div>
                    <div><strong>Buildings and physical units</strong>
                      {propertyBuildings.filter(b=>b.property_id===property.id).map(b=><p key={b.id}>{b.name} · {b.floor_count} floors</p>)}
                      {propertyUnits.filter(u=>u.property_id===property.id).map(u=><p key={u.id}>{propertyRooms.find(r=>r.id===u.room_type_id)?.name} · {u.unit_label} · {u.floor_label||'Floor not supplied'} · {u.operational_status} · {propertyBeds.filter(b=>b.room_unit_id===u.id).map(b=>`${b.label}: ${b.bed_type} (${b.bunk_level})${b.is_sellable?'':' — not sellable'}`).join('; ')||'No beds recorded'}</p>)}
                    </div>
                    <div><strong>Property amenities</strong>{propertyAmenities.filter(a=>a.property_id===property.id).map((a,i)=><p key={i}>{a.amenity_catalog?.display_name} · {a.availability_status}{a.notes? ` · ${a.notes}`:''}</p>)}</div>
                    <div><strong>Room amenities</strong>{roomAmenities.filter(a=>propertyRooms.some(r=>r.property_id===property.id&&r.id===a.room_type_id)).map((a,i)=><p key={i}>{propertyRooms.find(r=>r.id===a.room_type_id)?.name} · {a.amenity_catalog?.display_name} · {a.availability_status}{a.quantity? ` · Qty ${a.quantity}`:''}{a.notes? ` · ${a.notes}`:''}</p>)}</div>
                    <div><strong>Nearby places</strong>{propertyNearby.filter(n=>n.property_id===property.id).map(n=><p key={n.id}>{n.name} · {n.category} · {n.distance_value??'—'} {n.distance_unit}{n.address? ` · ${n.address}`:''}</p>)}</div>
                    <div><strong>Host evidence (private)</strong>{propertyEvidence.filter(d=>d.property_id===property.id).map(d=><p key={d.id}>{d.document_type.replaceAll('_',' ')} · {d.original_filename} · {d.status} {d.signedUrl && <>· <a href={d.signedUrl} target="_blank" rel="noreferrer">Review document</a></>}</p>)}</div>
                    <div><strong>Listing photos</strong><div className="admin-review-media">{propertyMedia.filter(m=>m.property_id===property.id).map(m=><figure key={m.id}>{m.signedUrl && <img src={m.signedUrl} alt={m.alt_text}/>}<figcaption>{m.category} · {m.caption||m.alt_text} · {m.moderation_status}</figcaption></figure>)}</div></div>
                    <div><strong>Safety declarations</strong>{propertySafety.filter(x=>x.property_id===property.id).map(x=><p key={x.id}>{x.feature_type.replaceAll('_',' ')} · {x.status} · {x.location_notes||'No location note'}</p>)}</div>
                    <div><strong>Facilities</strong>{propertyFacilities.filter(x=>x.property_id===property.id).map(x=><p key={x.id}>{x.name} · {x.availability_status} · {x.rules||x.description||''}</p>)}</div>
                  </div>
                  <label className="auth-input"><span>VERIFICATION NOTE (OPTIONAL)</span><textarea className="partner-notes" rows={2} maxLength={2000} value={propertyNoteById[property.id] || ''} onChange={e => setPropertyNoteById(current => ({ ...current, [property.id]: e.target.value }))} placeholder="Record verification findings or required changes…"/></label>
                  <div className="admin-application-actions">
                    <button className="admin-reject-btn" onClick={() => reviewProperty(property, 'rejected')} disabled={propertyBusyId === property.id}><XCircle size={15}/> Request changes</button>
                    <button className="primary-btn" onClick={() => reviewProperty(property, 'approved')} disabled={propertyBusyId === property.id}>{propertyBusyId === property.id ? 'Saving…' : 'Approve listing'} <CheckCircle2 size={15}/></button>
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
