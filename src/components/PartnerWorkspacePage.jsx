import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Clock3, Edit3, Plus, Send, ShieldCheck } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';
import PropertyInventoryManager from './PropertyInventoryManager.jsx';
import HostListingBuilder from './HostListingBuilder.jsx';

const emptyForm = {
  organization_id: '',
  name: '',
  slug: '',
  property_type: 'guesthouse',
  description: '',
  email: '',
  phone: '',
  website: '',
  country_code: 'ZA',
  province: '',
  city: '',
  address_line_1: '',
  address_line_2: '',
  postal_code: '',
  latitude: '',
  longitude: '',
};

const statusLabels = {
  draft: 'Draft',
  pending_review: 'Under review',
  active: 'Published',
  rejected: 'Changes requested',
  suspended: 'Suspended',
  archived: 'Archived',
};

function makeSlug(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function PartnerWorkspacePage({ session, onBack, onSignIn, onApply }) {
  const [memberships, setMemberships] = useState([]);
  const [propertyAssignments, setPropertyAssignments] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [properties, setProperties] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const client = getSupabaseClient();
  const canCreateProperty = memberships.some(item => item.role === 'owner');

  const loadWorkspace = async () => {
    if (!client || !session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const [{ data: memberRows, error: memberError }, { data: assignmentRows, error: assignmentError }] = await Promise.all([
      client.from('organization_memberships').select('organization_id,role,status').eq('status','active'),
      client.from('property_members').select('property_id,role,permissions,status').eq('user_id',session.user.id).eq('status','active'),
    ]);

    if (memberError || assignmentError) {
      setError(memberError?.message || assignmentError?.message || 'Workspace access could not be loaded.');
      setLoading(false);
      return;
    }
    const activeMemberships = memberRows || [];
    setMemberships(activeMemberships);
    setPropertyAssignments(assignmentRows || []);
    const organizationIds = activeMemberships.map(item => item.organization_id);

    if (organizationIds.length === 0) {
      setOrganizations([]);
      setProperties([]);
      setLoading(false);
      return;
    }

    const [{ data: orgRows, error: orgError }, { data: partnerRows, error: partnerError }, { data: staffRows, error: staffError }] = await Promise.all([
      client.from('organizations').select('id,display_name').in('id', organizationIds),
      client.rpc('get_partner_properties'),
      client.rpc('get_staff_properties'),
    ]);

    if (orgError || partnerError || staffError) setError(orgError?.message || partnerError?.message || staffError?.message || 'Workspace data could not be loaded.');
    const propertyRows=[...(partnerRows||[]),...(staffRows||[])].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    setOrganizations(orgRows || []);
    setProperties(propertyRows);
    setLoading(false);
  };

  useEffect(() => {
    loadWorkspace();
  }, [session?.user?.id, client]);

  const updateField = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const startEdit = (property) => {
    setEditingId(property.id);
    setForm({
      ...emptyForm,
      organization_id: property.organization_id,
      name: property.name || '',
      slug: property.slug || '',
      property_type: property.property_type || 'guesthouse',
      description: property.description || '',
      city: property.city || '',
      province: property.province || '',
      email: property.email || '',
      phone: property.phone || '',
      website: property.website || '',
      country_code: property.country_code || 'ZA',
      address_line_1: property.address_line_1 || '',
      address_line_2: property.address_line_2 || '',
      postal_code: property.postal_code || '',
      latitude: property.latitude == null ? '' : String(property.latitude),
      longitude: property.longitude == null ? '' : String(property.longitude),
    });
    setError('');
    setMessage('');
  };

  const cancelEdit = () => {
    setEditingId('');
    setForm({ ...emptyForm, organization_id: organizations[0]?.id || '' });
  };

  const saveProperty = async (event) => {
    event.preventDefault();
    if (!client) return;
    setBusy(true);
    setError('');
    setMessage('');

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() ? makeSlug(form.slug) : makeSlug(form.name) + (editingId ? '' : '-' + Math.random().toString(36).slice(2, 6)),
      property_type: form.property_type,
      description: form.description.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      website: form.website.trim() || null,
      country_code: form.country_code.trim().toUpperCase(),
      province: form.province.trim() || null,
      city: form.city.trim(),
      address_line_1: form.address_line_1.trim() || null,
      address_line_2: form.address_line_2.trim() || null,
      postal_code: form.postal_code.trim() || null,
      latitude: form.latitude.trim() ? Number(form.latitude) : null,
      longitude: form.longitude.trim() ? Number(form.longitude) : null,
    };

    try {
      let result;
      if (editingId) {
        result = await client.from('properties').update(payload).eq('id', editingId).select('id').single();
      } else {
        result = await client.from('properties').insert({
          ...payload,
          organization_id: form.organization_id,
        }).select('id').single();
      }
      if (result.error) throw result.error;
      setMessage(editingId ? 'Draft listing updated.' : 'Property draft created. Add the required details, then submit it for review.');
      cancelEdit();
      await loadWorkspace();
    } catch (err) {
      setError(err?.message || 'Property details could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  const submitForReview = async (property) => {
    if (!client) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { error: submitError } = await client.rpc('submit_property_for_review', { p_property_id: property.id });
    if (submitError) setError(submitError.message);
    else {
      setMessage(`${property.name} was submitted for review. It will not appear in public search until approved.`);
      await loadWorkspace();
    }
    setBusy(false);
  };

  if (!session) {
    return (
      <main className="partner-workspace-page">
        <section className="partner-workspace-card">
          <div className="partner-apply-icon"><Building2 size={22}/></div>
          <div className="eyebrow">PARTNER WORKSPACE</div>
          <h1>Sign in to manage your property.</h1>
          <button className="primary-btn full" onClick={onSignIn}>Sign in <ArrowRight size={16}/></button>
        </section>
      </main>
    );
  }

  return (
    <main className="partner-workspace-page">
      <div className="partner-workspace-shell">
        <button className="auth-back" onClick={onBack}><ArrowLeft size={16}/> Back to iSleepRight</button>
        <div className="partner-workspace-heading">
          <div className="partner-apply-icon"><Building2 size={22}/></div>
          <div className="eyebrow">PARTNER WORKSPACE</div>
          <h1>Your accommodation business.</h1>
          <p className="auth-description">Create property drafts and submit them for review. Only approved listings become public.</p>
        </div>

        {error && <div className="auth-error" role="alert">{error}</div>}
        {message && <div className="auth-success" role="status">{message}</div>}
        {loading && <p className="muted">Loading your partner workspace…</p>}

        {!loading && memberships.length === 0 && (
          <section className="partner-workspace-card">
            <ShieldCheck size={22}/>
            <h2>No approved partner organisation yet.</h2>
            <p className="auth-description">Submit a partner application first. Once an administrator approves it, your organisation workspace will appear here.</p>
            <button className="primary-btn" onClick={onApply}>Apply to become a partner <ArrowRight size={16}/></button>
          </section>
        )}

        {!loading && memberships.length > 0 && <>
          <section className="partner-workspace-card">
            <div className="partner-workspace-section-title"><div><div className="eyebrow">YOUR ORGANISATIONS</div><h2>Approved partner access</h2></div><span className="partner-role-pill">{memberships.map(item => item.role).join(', ')}</span></div>
            {organizations.map(org => <div className="partner-org-row" key={org.id}><Building2 size={16}/><span>{org.display_name}</span></div>)}
          </section>

          <section className="partner-workspace-card">
            <div className="partner-workspace-section-title"><div><div className="eyebrow">PROPERTY LISTINGS</div><h2>Your properties</h2></div><span className="partner-role-pill">{properties.length} listings</span></div>
            {properties.length === 0 && <p className="muted">No property drafts yet. Create your first listing below.</p>}
            <div className="partner-property-list">
              {properties.map(property => {
                const isOrganisationOwner = memberships.some(item=>item.organization_id===property.organization_id && item.role==='owner');
                const assignment = propertyAssignments.find(item=>item.property_id===property.id);
                const canManageListing = isOrganisationOwner || (assignment?.role==='manager' && assignment.permissions?.listing_manage===true);
                const canManageInventory = isOrganisationOwner || (assignment?.role==='manager' && assignment.permissions?.inventory_manage===true);
                return (
                <article className="partner-property-row" key={property.id}>
                  <div className="partner-property-title">
                    <div><h3>{property.name}</h3><p>{[property.city, property.province].filter(Boolean).join(', ')}</p></div>
                    <span className={`partner-property-status status-${property.status}`}>{statusLabels[property.status] || property.status}</span>
                  </div>
                  {property.verification_note && <p className="partner-review-note">Review note: {property.verification_note}</p>}
                  <div className="partner-property-actions">
                    {canManageListing && ['draft', 'rejected'].includes(property.status) && <button className="auth-secondary" onClick={() => startEdit(property)}><Edit3 size={14}/> Edit draft</button>}
                    
                    {property.status === 'active' && <span className="partner-published-note"><CheckCircle2 size={14}/> Public listing</span>}
                    {property.status === 'pending_review' && <span className="partner-published-note"><Clock3 size={14}/> Awaiting review</span>}
                  </div>
                  <PropertyInventoryManager property={property} canManage={canManageInventory} editable={canManageInventory && ['draft', 'rejected'].includes(property.status)}/>
                  {canManageListing && ['draft', 'rejected'].includes(property.status) && <HostListingBuilder property={property} busy={busy} onSubmitForReview={() => submitForReview(property)} />}
                </article>
                );
              })}
            </div>
          </section>

          {canCreateProperty && (
            <section className="partner-workspace-card">
              <div className="eyebrow">{editingId ? 'EDIT PROPERTY DRAFT' : 'NEW PROPERTY'}</div>
              <h2>{editingId ? 'Update your draft.' : 'Create a property draft.'}</h2>
              <p className="muted">Only draft or rejected listings can be edited. Once submitted, changes are locked until the review decision is complete.</p>
              <form className="partner-property-form" onSubmit={saveProperty}>
                {!editingId && <label className="auth-input"><span>ORGANISATION</span><select value={form.organization_id || organizations[0]?.id || ''} onChange={e => updateField('organization_id', e.target.value)} required>{organizations.map(org => <option key={org.id} value={org.id}>{org.display_name}</option>)}</select></label>}
                <label className="auth-input"><span>PROPERTY NAME</span><input value={form.name} onChange={e => updateField('name', e.target.value)} required maxLength={160}/></label>
                <label className="auth-input"><span>PUBLIC URL SLUG (OPTIONAL)</span><input value={form.slug} onChange={e => updateField('slug', e.target.value)} placeholder={makeSlug(form.name)}/></label>
                <label className="auth-input"><span>PROPERTY TYPE</span><select value={form.property_type} onChange={e => updateField('property_type', e.target.value)}><option value="hotel">Hotel</option><option value="guesthouse">Guesthouse</option><option value="backpacker">Backpacker / hostel</option><option value="lodge">Lodge</option><option value="apartment">Apartment</option><option value="holiday_home">Holiday home</option><option value="bnb">Bed & breakfast</option><option value="resort">Resort</option><option value="other">Other</option></select></label>
                <label className="auth-input"><span>DESCRIPTION</span><textarea className="partner-notes" rows={3} value={form.description} onChange={e => updateField('description', e.target.value)} maxLength={4000}/></label>
                <div className="partner-form-grid">
                  <label className="auth-input"><span>EMAIL</span><input type="email" value={form.email} onChange={e => updateField('email', e.target.value)}/></label>
                  <label className="auth-input"><span>PHONE</span><input value={form.phone} onChange={e => updateField('phone', e.target.value)}/></label>
                  <label className="auth-input"><span>WEBSITE</span><input type="url" value={form.website} onChange={e => updateField('website', e.target.value)}/></label>
                  <label className="auth-input"><span>PROVINCE</span><input value={form.province} onChange={e => updateField('province', e.target.value)}/></label>
                  <label className="auth-input"><span>CITY / TOWN</span><input value={form.city} onChange={e => updateField('city', e.target.value)} required/></label>
                  <label className="auth-input"><span>POSTAL CODE</span><input value={form.postal_code} onChange={e => updateField('postal_code', e.target.value)}/></label>
                </div>
                <label className="auth-input"><span>STREET ADDRESS</span><input value={form.address_line_1} onChange={e => updateField('address_line_1', e.target.value)}/></label>
                <label className="auth-input"><span>ADDRESS LINE 2</span><input value={form.address_line_2} onChange={e => updateField('address_line_2', e.target.value)}/></label>
                <div className="partner-form-grid">
                  <label className="auth-input"><span>LATITUDE (OPTIONAL)</span><input type="number" step="any" value={form.latitude} onChange={e => updateField('latitude', e.target.value)}/></label>
                  <label className="auth-input"><span>LONGITUDE (OPTIONAL)</span><input type="number" step="any" value={form.longitude} onChange={e => updateField('longitude', e.target.value)}/></label>
                </div>
                <div className="partner-property-actions">
                  {editingId && <button type="button" className="auth-secondary" onClick={cancelEdit}>Cancel edit</button>}
                  <button className="primary-btn" type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save draft' : 'Create draft'} <Plus size={15}/></button>
                </div>
              </form>
            </section>
          )}
        </>}
      </div>
    </main>
  );
}
