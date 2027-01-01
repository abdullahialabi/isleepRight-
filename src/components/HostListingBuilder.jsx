import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardCheck, Eye, FileText, Image, MapPin, Plus, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

const initialProfile = {
  legal_business_name: '', operating_status:'operating', host_terms_accepted_at:null, host_privacy_accepted_at:null, host_type: 'business', suburb: '', directions: '', landmark: '',
  short_summary: '', check_in_time: '', check_out_time: '', reception_hours: '', quiet_hours: '',
  age_restrictions: '', smoking_policy: 'not_confirmed', pets_policy: 'not_confirmed',
  children_policy: 'not_confirmed', parking_details: '', emergency_contact_name: '',
  emergency_contact_phone: '', hide_exact_address: true, facilities_confirmed_none: false,
  nearby_places_confirmed_none: false, safety_information_confirmed: false,
};
const safetyTypes = [
  ['smoke_alarm','Smoke alarm'],['fire_alarm','Fire alarm'],['fire_extinguisher','Fire extinguisher'],
  ['emergency_exit','Emergency exit'],['first_aid_kit','First-aid kit'],['cctv_common_area','CCTV (common areas only)'],
  ['security_personnel','Security personnel'],['emergency_plan','Emergency plan'],['other','Other'],
];
const facilityTypes = ['pool','fireplace','garden','restaurant','bar','gym','laundry','conference','parking','shared_kitchen','other'];
const nearbyTypes = ['transport','beach','restaurant','shop','hospital','attraction','airport','university','other'];

export default function HostListingBuilder({ property, onSubmitForReview, busy = false }) {
  const client = getSupabaseClient();
  const [profile, setProfile] = useState(initialProfile);
  const [buildings, setBuildings] = useState([]);
  const [members, setMembers] = useState([]);
  const [isOwner, setIsOwner] = useState(false);
  const [managerEmail, setManagerEmail] = useState('');
  const [managerRole, setManagerRole] = useState('manager');
  const [managerPermissions, setManagerPermissions] = useState({listing_manage:true,inventory_manage:true,reservations_manage:true,guest_contact:true});
  const [rooms, setRooms] = useState([]);
  const [units, setUnits] = useState([]);
  const [beds, setBeds] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [roomAmenities, setRoomAmenities] = useState([]);
  const [propertyAmenities, setPropertyAmenities] = useState([]);
  const [propertyAmenityId, setPropertyAmenityId] = useState('');
  const [facilities, setFacilities] = useState([]);
  const [safety, setSafety] = useState([]);
  const [media, setMedia] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [nearby, setNearby] = useState([]);
  const [checklist, setChecklist] = useState({ items: [], missing: [], complete: false });
  const [activeSection, setActiveSection] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [buildingFloors, setBuildingFloors] = useState('1');
  const [roomForm, setRoomForm] = useState({ name:'', room_kind:'private', room_area_m2:'', max_adults:'2', max_children:'0', bathroom_type:'private_ensuite', pricing_unit:'per_room', gender_policy:'', locker_arrangements:'', accessibility_notes:'', description:'' });
  const [editingRoomId, setEditingRoomId] = useState('');
  const [unitForm, setUnitForm] = useState({ room_type_id:'', building_id:'', unit_label:'', floor_label:'', guest_alias:'' });
  const [bedForm, setBedForm] = useState({ room_unit_id:'', label:'', bed_type:'single', bunk_level:'not_applicable', length_cm:'', width_cm:'' });
  const [amenityForm, setAmenityForm] = useState({ room_type_id:'', amenity_id:'', availability_status:'available', notes:'' });
  const [facilityForm, setFacilityForm] = useState({ facility_type:'pool', name:'', description:'', rules:'', location_notes:'', opening_hours:'', availability_status:'available' });
  const [safetyForm, setSafetyForm] = useState({ feature_type:'smoke_alarm', status:'available', quantity:'1', location_notes:'', details:'' });
  const [nearbyForm, setNearbyForm] = useState({ name:'', category:'transport', distance_value:'', distance_unit:'km', description:'', address:'' });
  const [mediaForm, setMediaForm] = useState({ category:'property', room_type_id:'', caption:'', alt_text:'', is_cover:false });
  const [documentType, setDocumentType] = useState('host_identity');

  const run = async (promise) => {
    const { data, error: queryError } = await promise;
    if (queryError) throw queryError;
    return data;
  };

  const refresh = async () => {
    if (!client || !property?.id) return;
    setLoading(true); setError('');
    try {
      const [membership, r] = await Promise.all([
        run(client.from('organization_memberships').select('role').eq('organization_id',property.organization_id).eq('status','active').maybeSingle()),
        run(client.from('room_types').select('*').eq('property_id',property.id).order('created_at')),
      ]);
      setIsOwner(membership?.role === 'owner');
      const roomIds = (r || []).map(x=>x.id);
      const [p, b, u, bed, c, ra, pa, f, safetyRows, m, d, n, mem, check] = await Promise.all([
        run(client.from('properties').select('legal_business_name,operating_status,host_terms_accepted_at,host_privacy_accepted_at,host_type,suburb,directions,landmark,short_summary,languages_spoken,check_in_time,check_out_time,reception_hours,quiet_hours,age_restrictions,smoking_policy,pets_policy,children_policy,parking_details,emergency_contact_name,emergency_contact_phone,hide_exact_address,facilities_confirmed_none,nearby_places_confirmed_none,safety_information_confirmed').eq('id',property.id).single()),
        run(client.from('property_buildings').select('*').eq('property_id',property.id).order('created_at')),
        run(client.from('room_units').select('*').eq('property_id',property.id).order('created_at')),
        run(client.from('beds').select('*').eq('property_id',property.id).order('created_at')),
        run(client.from('amenity_catalog').select('*').eq('is_active',true).order('sort_order')),
        roomIds.length ? run(client.from('room_amenities').select('*,amenity_catalog(display_name,category)').in('room_type_id',roomIds)) : Promise.resolve([]),
        run(client.from('property_amenities').select('*,amenity_catalog(display_name,category)').eq('property_id',property.id)),
        run(client.from('property_facilities').select('*').eq('property_id',property.id).order('created_at')),
        run(client.from('property_safety_declarations').select('*').eq('property_id',property.id).order('created_at')),
        run(client.from('property_media').select('*').eq('property_id',property.id).order('sort_order')),
        run(client.from('property_authority_documents').select('id,document_type,original_filename,status,expires_on,uploaded_at').eq('property_id',property.id).order('uploaded_at',{ascending:false})),
        run(client.from('property_nearby_places').select('*').eq('property_id',property.id).order('created_at')),
        run(client.from('property_members').select('id,user_id,role,permissions,status').eq('property_id',property.id)),
        run(client.rpc('get_property_completion_checklist',{p_property_id:property.id})),
      ]);
      setProfile({ ...initialProfile, ...p, hide_exact_address:true, check_in_time:p.check_in_time?.slice(0,5) || '', check_out_time:p.check_out_time?.slice(0,5) || '' });
      setBuildings(b||[]); setMembers(mem||[]); setRooms(r||[]); setUnits(u||[]); setBeds(bed||[]); setCatalog(c||[]);
      setRoomAmenities(ra||[]); setPropertyAmenities(pa||[]); setPropertyAmenityId(c?.[0]?.id || ''); setFacilities(f||[]); setSafety(safetyRows||[]); setMedia(m||[]); setDocuments(d||[]); setNearby(n||[]);
      setChecklist(check||{items:[],missing:[],complete:false});
      setUnitForm(v=>({...v,room_type_id:v.room_type_id || r?.[0]?.id || ''}));
      setBedForm(v=>({...v,room_unit_id:v.room_unit_id || u?.[0]?.id || ''}));
      setAmenityForm(v=>({...v,room_type_id:v.room_type_id || r?.[0]?.id || '',amenity_id:v.amenity_id || c?.[0]?.id || ''}));
    } catch (err) {
      setError(err?.message || 'The listing builder could not load. Check your access and database migration.');
    } finally { setLoading(false); }
  };

  useEffect(() => { refresh(); }, [property?.id, client]);

  const notice = (text) => { setMessage(text); setError(''); };
  const save = async (promise, success) => {
    setSaving(true); setError(''); setMessage('');
    try { await run(promise); notice(success); await refresh(); }
    catch (err) { setError(err?.message || 'The change could not be saved.'); }
    finally { setSaving(false); }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    const payload = { ...profile, hide_exact_address:true, check_in_time:profile.check_in_time || null, check_out_time:profile.check_out_time || null };
    await save(client.from('properties').update(payload).eq('id',property.id), 'Property profile and guest policies saved.');
  };
  const addManager = async (event) => { event.preventDefault(); const permissions=managerRole==='manager'?managerPermissions:{listing_manage:false,inventory_manage:false,reservations_manage:true,guest_contact:true}; await save(client.rpc('assign_property_manager',{p_property_id:property.id,p_email:managerEmail.trim(),p_role:managerRole,p_permissions:permissions}), 'Property access assigned. The person must use the same iSleepRight account email.'); setManagerEmail(''); };
  const revokeMember = async (memberId) => { await save(client.rpc('revoke_property_member',{p_member_id:memberId}), 'Property access revoked.'); };
  const setCoverPhoto = async (item) => { setSaving(true); setError(''); try { const {error:clearError}=await client.from('property_media').update({is_cover:false}).eq('property_id',property.id).eq('category','property'); if(clearError) throw clearError; const {error:setError}=await client.from('property_media').update({is_cover:true}).eq('id',item.id); if(setError) throw setError; notice('Property cover photo updated.'); await refresh(); } catch(err){setError(err?.message||'Cover photo could not be updated.');} finally{setSaving(false);} };
  const removePhoto = async (item) => {
    setSaving(true); setError('');
    try {
      const {error:storageError}=await client.storage.from('property-media').remove([item.storage_path]);
      if(storageError) throw storageError;
      const {error:rowError}=await client.from('property_media').delete().eq('id',item.id);
      if(rowError) throw rowError;
      notice('Photo removed from the draft.'); await refresh();
    } catch(err) { setError(err?.message||'Photo could not be removed.'); }
    finally { setSaving(false); }
  };
  const movePhoto = async (item, direction) => { const ordered=[...media].sort((a,b)=>a.sort_order-b.sort_order); const index=ordered.findIndex(x=>x.id===item.id); const target=ordered[index+direction]; if(!target) return; setSaving(true); try { const {error:e1}=await client.from('property_media').update({sort_order:target.sort_order}).eq('id',item.id); if(e1) throw e1; const {error:e2}=await client.from('property_media').update({sort_order:item.sort_order}).eq('id',target.id); if(e2) throw e2; notice('Photo order updated.'); await refresh(); } catch(err){setError(err?.message||'Photo order could not be updated.');} finally{setSaving(false);} };
  const addBuilding = async (event) => {
    event.preventDefault();
    await save(client.from('property_buildings').insert({property_id:property.id,name:buildingName.trim(),floor_count:Number(buildingFloors)}), 'Building added.');
    setBuildingName('');
  };
  const addRoom = async (event) => {
    event.preventDefault();
    const payload={...roomForm,property_id:property.id,room_area_m2:Number(roomForm.room_area_m2),max_adults:Number(roomForm.max_adults),max_children:Number(roomForm.max_children),description:roomForm.description || null};
    await save(editingRoomId ? client.from('room_types').update(payload).eq('id',editingRoomId) : client.from('room_types').insert(payload), editingRoomId ? 'Room type updated.' : 'Room type added.');
    setEditingRoomId('');
    setRoomForm({ name:'',room_kind:'private',room_area_m2:'',max_adults:'2',max_children:'0',bathroom_type:'private_ensuite',pricing_unit:'per_room',gender_policy:'',locker_arrangements:'',accessibility_notes:'',description:'' });
  };
  const editRoom = (room) => { setEditingRoomId(room.id); setRoomForm({name:room.name||'',room_kind:room.room_kind||'private',room_area_m2:String(room.room_area_m2||''),max_adults:String(room.max_adults??2),max_children:String(room.max_children??0),bathroom_type:room.bathroom_type||'not_confirmed',pricing_unit:room.pricing_unit||'per_room',gender_policy:room.gender_policy||'',locker_arrangements:room.locker_arrangements||'',accessibility_notes:room.accessibility_notes||'',description:room.description||''}); };

  const addUnit = async (event) => {
    event.preventDefault();
    await save(client.from('room_units').insert({...unitForm,property_id:property.id,building_id:unitForm.building_id || null}), 'Physical room unit added.');
    setUnitForm(v=>({...v,unit_label:'',guest_alias:''}));
  };
  const updateUnitStatus = async (unitId,status) => { await save(client.from('room_units').update({operational_status:status}).eq('id',unitId),'Physical room status updated.'); };
  const updateBedSellable = async (bedId,is_sellable) => { await save(client.from('beds').update({is_sellable}).eq('id',bedId),'Bed sellable status updated.'); };
  const addBed = async (event) => {
    event.preventDefault();
    await save(client.from('beds').insert({...bedForm,property_id:property.id,length_cm:bedForm.length_cm ? Number(bedForm.length_cm) : null,width_cm:bedForm.width_cm ? Number(bedForm.width_cm) : null}), 'Bed added.');
    setBedForm(v=>({...v,label:'',length_cm:'',width_cm:''}));
  };
  const addPropertyAmenity = async (event) => { event.preventDefault(); await save(client.from('property_amenities').upsert({property_id:property.id,amenity_id:propertyAmenityId,availability_status:'available'},{onConflict:'property_id,amenity_id'}),'Property amenity saved.'); };
  const addAmenity = async (event) => {
    event.preventDefault();
    await save(client.from('room_amenities').upsert({room_type_id:amenityForm.room_type_id,amenity_id:amenityForm.amenity_id,availability_status:amenityForm.availability_status,notes:amenityForm.notes || null},{onConflict:'room_type_id,amenity_id'}), 'Room amenity saved.');
  };
  const addFacility = async (event) => {
    event.preventDefault();
    await save(client.from('property_facilities').insert({...facilityForm,property_id:property.id}), 'Facility added.');
    setFacilityForm(v=>({...v,name:'',description:'',rules:'',location_notes:''}));
  };
  const addSafety = async (event) => {
    event.preventDefault();
    const { error: e } = await client.from('property_safety_declarations').insert({...safetyForm,property_id:property.id,quantity:safetyForm.quantity ? Number(safetyForm.quantity) : null});
    if (e) { setError(e.message); return; }
    await save(client.from('properties').update({safety_information_confirmed:true}).eq('id',property.id), 'Safety declaration recorded. This is a host declaration, not a certification.');
    setSafetyForm(v=>({...v,location_notes:'',details:''}));
  };
  const addNearby = async (event) => {
    event.preventDefault();
    await save(client.from('property_nearby_places').insert({...nearbyForm,property_id:property.id,distance_value:nearbyForm.distance_value ? Number(nearbyForm.distance_value) : null}), 'Nearby place added.');
    setNearbyForm(v=>({...v,name:'',distance_value:'',description:'',address:''}));
  };
  const upload = async (event, evidence = false) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setError('Files must be 10 MB or smaller.'); return; }
    if (!evidence && !mediaForm.alt_text.trim()) { setError('Add descriptive alt text before uploading the photo.'); return; }
    if (!evidence && ['room','bathroom'].includes(mediaForm.category) && !mediaForm.room_type_id) { setError('Select the room type this photo belongs to.'); return; }
    const allowed = evidence ? ['application/pdf','image/jpeg','image/png'] : ['image/jpeg','image/png','image/webp'];
    if (!allowed.includes(file.type)) { setError(evidence ? 'Upload a PDF, JPEG or PNG.' : 'Upload a JPEG, PNG or WebP image.'); return; }
    setSaving(true); setError(''); setMessage('');
    const ext = file.name.split('.').pop()?.toLowerCase() || (evidence ? 'pdf':'jpg');
    const path = evidence ? `${property.id}/authority/${crypto.randomUUID()}.${ext}` : `${property.id}/${crypto.randomUUID()}.${ext}`;
    const bucket = evidence ? 'property-evidence' : 'property-media';
    try {
      const { error: uploadError } = await client.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type});
      if (uploadError) throw uploadError;
      if (evidence) {
        const { error: insertError } = await client.from('property_authority_documents').insert({property_id:property.id,document_type:documentType,storage_path:path,original_filename:file.name});
        if (insertError) throw insertError;
      } else {
        const { data: mediaRow, error: insertError } = await client.from('property_media').insert({property_id:property.id,room_type_id:mediaForm.room_type_id || null,category:mediaForm.category,storage_path:path,caption:mediaForm.caption || null,alt_text:mediaForm.alt_text.trim(),is_cover:false,sort_order:media.length}).select('id').single();
        if (insertError) throw insertError;
        if (mediaForm.category==='property' && mediaForm.is_cover) {
          const {error:clearCoverError}=await client.from('property_media').update({is_cover:false}).eq('property_id',property.id).eq('category','property');
          if (clearCoverError) throw clearCoverError;
          const {error:setCoverError}=await client.from('property_media').update({is_cover:true}).eq('id',mediaRow.id);
          if (setCoverError) throw setCoverError;
        }
      }
      notice(evidence ? 'Private verification document uploaded.' : 'Photo uploaded and queued for moderation.');
      await refresh();
    } catch (err) { setError(err?.message || 'Upload failed. Confirm the private storage buckets are provisioned.'); }
    finally { setSaving(false); }
  };
  const [signedUrls,setSignedUrls] = useState({});
  useEffect(()=>{
    let active=true;
    Promise.all(media.map(async item=>{
      const {data,error:e}=await client.storage.from('property-media').createSignedUrl(item.storage_path,3600);
      return [item.id,e?null:data?.signedUrl];
    })).then(rows=>{if(active)setSignedUrls(Object.fromEntries(rows));});
    return ()=>{active=false;};
  },[media,client]);
  const updateProfile = (key,value) => setProfile(v=>({...v,[key]:value}));
  const section = (id,label) => <button type="button" className={activeSection===id?'host-step active':'host-step'} onClick={()=>setActiveSection(id)}>{label}</button>;

  if (loading) return <div className="host-builder"><p className="muted">Loading listing builder…</p></div>;
  return <section className="host-builder">
    <div className="host-builder-heading"><div><div className="eyebrow">UMO · HOST LISTING BUILDER</div><h3>Complete your listing</h3><p>Save each section as you go. You can leave and resume this draft at any time.</p></div><button type="button" className="auth-secondary" onClick={refresh}><RefreshCw size={14}/> Refresh</button></div>
    {error && <div className="auth-error" role="alert"><AlertCircle size={16}/>{error}</div>}
    {message && <div className="auth-success" role="status">{message}</div>}
    <div className="host-builder-progress"><div><strong>{checklist.items.filter(x=>x.complete).length} / {checklist.items.length}</strong><span> required listing sections complete</span></div><div className="host-progress-track"><span style={{width:`${checklist.items.length ? checklist.items.filter(x=>x.complete).length/checklist.items.length*100 : 0}%`}}/></div></div>
    <div className="host-builder-layout">
      <nav className="host-step-nav">{section('profile','Property & policies')}{section('rooms','Buildings, rooms & beds')}{section('amenities','Room amenities')}{section('safety','Safety')}{section('facilities','Facilities')}{section('photos','Photos')}{section('nearby','Nearby places')}{section('evidence','Host verification')}{isOwner&&section('team','Property access')}{section('preview','Guest preview')}</nav>
      <div className="host-builder-content">
        {activeSection==='profile' && <form className="property-mini-form" onSubmit={saveProfile}>
          <h5>Property operations and host details</h5>
          <label className="auth-input"><span>LEGAL / BUSINESS NAME</span><input value={profile.legal_business_name||''} onChange={e=>updateProfile('legal_business_name',e.target.value)} maxLength={180}/></label>
          <label className="auth-input"><span>OPERATING STATUS</span><select value={profile.operating_status||'operating'} onChange={e=>updateProfile('operating_status',e.target.value)}><option value="operating">Operating</option><option value="temporarily_closed">Temporarily closed</option><option value="seasonal">Seasonal</option><option value="not_yet_open">Not yet open</option></select></label>
          <label className="auth-input"><span>HOST TYPE</span><select value={profile.host_type} onChange={e=>updateProfile('host_type',e.target.value)}><option value="individual">Individual owner</option><option value="business">Registered business</option><option value="manager">Authorised property manager</option></select></label>
          <div className="property-mini-grid"><label className="auth-input"><span>SUBURB</span><input value={profile.suburb||''} onChange={e=>updateProfile('suburb',e.target.value)}/></label><label className="auth-input"><span>LANDMARK</span><input value={profile.landmark||''} onChange={e=>updateProfile('landmark',e.target.value)}/></label></div>
          <label className="auth-input"><span>DIRECTIONS / ACCESS NOTES</span><textarea value={profile.directions||''} onChange={e=>updateProfile('directions',e.target.value)} rows={2}/></label>
          <label className="auth-input"><span>SHORT GUEST SUMMARY</span><textarea value={profile.short_summary||''} onChange={e=>updateProfile('short_summary',e.target.value)} rows={2} maxLength={300}/></label>
          <label className="auth-input"><span>LANGUAGES SPOKEN (COMMA SEPARATED)</span><input value={(profile.languages_spoken||[]).join(', ')} onChange={e=>updateProfile('languages_spoken',e.target.value.split(',').map(x=>x.trim()).filter(Boolean))}/></label>
          <div className="property-mini-grid"><label className="auth-input"><span>CHECK-IN TIME</span><input type="time" value={profile.check_in_time||''} onChange={e=>updateProfile('check_in_time',e.target.value)}/></label><label className="auth-input"><span>CHECK-OUT TIME</span><input type="time" value={profile.check_out_time||''} onChange={e=>updateProfile('check_out_time',e.target.value)}/></label></div>
          <label className="auth-input"><span>RECEPTION HOURS</span><input value={profile.reception_hours||''} onChange={e=>updateProfile('reception_hours',e.target.value)}/></label>
          <label className="auth-input"><span>QUIET HOURS</span><input value={profile.quiet_hours||''} onChange={e=>updateProfile('quiet_hours',e.target.value)}/></label>
          <label className="auth-input"><span>AGE RESTRICTIONS</span><input value={profile.age_restrictions||''} onChange={e=>updateProfile('age_restrictions',e.target.value)}/></label>
          <div className="property-mini-grid">{['smoking_policy','pets_policy','children_policy'].map(key=><label className="auth-input" key={key}><span>{key.replace('_',' ').toUpperCase()}</span><select value={profile[key]||'not_confirmed'} onChange={e=>updateProfile(key,e.target.value)}><option value="allowed">Allowed</option><option value="not_allowed">Not allowed</option><option value="restricted">Restricted / conditions apply</option><option value="not_confirmed">Not confirmed</option></select></label>)}</div>
          <label className="auth-input"><span>PARKING DETAILS</span><textarea value={profile.parking_details||''} onChange={e=>updateProfile('parking_details',e.target.value)} rows={2}/></label>
          <div className="property-mini-grid"><label className="auth-input"><span>EMERGENCY / ON-SITE CONTACT NAME</span><input value={profile.emergency_contact_name||''} onChange={e=>updateProfile('emergency_contact_name',e.target.value)}/></label><label className="auth-input"><span>EMERGENCY / ON-SITE CONTACT PHONE</span><input value={profile.emergency_contact_phone||''} onChange={e=>updateProfile('emergency_contact_phone',e.target.value)}/></label></div>
          <div className="host-safety-note"><FileText size={16}/><span><strong>Host terms (draft for testing):</strong> You confirm that you are authorised to list this accommodation, that listing details and photographs are accurate and rights-cleared, that you will keep rates and availability current, and that you are responsible for lawful operation and guest-facing disclosures. iSleepRight verification does not certify building, fire or other legal compliance.</span></div>
          <label className="property-checkbox"><input type="checkbox" checked={Boolean(profile.host_terms_accepted_at)} onChange={e=>updateProfile('host_terms_accepted_at',e.target.checked?new Date().toISOString():null)}/> I have read and accept the host terms shown above.</label>
          <div className="host-safety-note"><ShieldCheck size={16}/><span><strong>Privacy notice:</strong> iSleepRight uses host contact, business, property and verification information to review and operate listings. Identity and ownership evidence is stored privately and is not displayed to guests. Access is restricted by role. A detailed retention and POPIA rights notice must be finalised before public launch.</span></div>
          <label className="property-checkbox"><input type="checkbox" checked={Boolean(profile.host_privacy_accepted_at)} onChange={e=>updateProfile('host_privacy_accepted_at',e.target.checked?new Date().toISOString():null)}/> I acknowledge the host privacy notice.</label>
          <div className="host-safety-note"><MapPin size={16}/><span><strong>Address privacy:</strong> The exact street address and map coordinates are never shown on the public listing. They are shared only with the guest after their reservation is confirmed and paid.</span></div>
          <button className="primary-btn" type="submit" disabled={saving}>Save property profile <CheckCircle2 size={15}/></button>
        </form>}
        {activeSection==='rooms' && <>
          <div className="host-safety-note"><BedDouble size={16}/> Physical rooms and beds are the property record; the existing rate-plan and availability calendar remains the sellable inventory record. Keep the calendar quantity aligned with active physical units. Existing reservations and inventory holds are not rewritten by this builder.</div>
          <form className="property-mini-form" onSubmit={addBuilding}><h5>Buildings / areas</h5><div className="property-mini-grid"><label className="auth-input"><span>BUILDING NAME</span><input value={buildingName} onChange={e=>setBuildingName(e.target.value)} required/></label><label className="auth-input"><span>FLOORS</span><input type="number" min="1" value={buildingFloors} onChange={e=>setBuildingFloors(e.target.value)}/></label></div><button className="primary-btn" disabled={saving}>Add building <Plus size={14}/></button>{buildings.map(b=><p className="host-list-row" key={b.id}>{b.name} · {b.floor_count} floors</p>)}</form>
          <form className="property-mini-form" onSubmit={addRoom}><h5>{editingRoomId?'Edit room type':'Room types (private rooms and dormitories)'}</h5><label className="auth-input"><span>ROOM TYPE NAME</span><input value={roomForm.name} onChange={e=>setRoomForm(v=>({...v,name:e.target.value}))} required/></label><div className="property-mini-grid"><label className="auth-input"><span>ROOM KIND</span><select value={roomForm.room_kind} onChange={e=>setRoomForm(v=>({...v,room_kind:e.target.value,pricing_unit:e.target.value==='dormitory'?'per_bed':'per_room'}))}><option value="private">Private room</option><option value="dormitory">Dormitory / shared</option><option value="shared_room">Shared room</option></select></label><label className="auth-input"><span>ROOM AREA (m²)</span><input type="number" step="0.1" min="0.1" value={roomForm.room_area_m2} onChange={e=>setRoomForm(v=>({...v,room_area_m2:e.target.value}))} required/></label></div><div className="property-mini-grid"><label className="auth-input"><span>MAX ADULTS</span><input type="number" min="1" max="20" value={roomForm.max_adults} onChange={e=>setRoomForm(v=>({...v,max_adults:e.target.value}))}/></label><label className="auth-input"><span>MAX CHILDREN</span><input type="number" min="0" max="20" value={roomForm.max_children} onChange={e=>setRoomForm(v=>({...v,max_children:e.target.value}))}/></label></div><div className="property-mini-grid"><label className="auth-input"><span>BATHROOM TYPE</span><select value={roomForm.bathroom_type} onChange={e=>setRoomForm(v=>({...v,bathroom_type:e.target.value}))}><option value="private_ensuite">Private en-suite</option><option value="private_external">Private external</option><option value="shared">Shared</option><option value="none">No bathroom</option><option value="not_confirmed">Not confirmed</option></select></label><label className="auth-input"><span>PRICING UNIT</span><select value={roomForm.pricing_unit} onChange={e=>setRoomForm(v=>({...v,pricing_unit:e.target.value}))}><option value="per_room">Per room</option><option value="per_bed">Per bed</option></select></label></div><label className="auth-input"><span>GENDER POLICY (DORMITORIES)</span><input value={roomForm.gender_policy} onChange={e=>setRoomForm(v=>({...v,gender_policy:e.target.value}))}/></label><label className="auth-input"><span>LOCKERS / SECURITY</span><input value={roomForm.locker_arrangements} onChange={e=>setRoomForm(v=>({...v,locker_arrangements:e.target.value}))}/></label><label className="auth-input"><span>ACCESSIBILITY NOTES</span><textarea value={roomForm.accessibility_notes||''} onChange={e=>setRoomForm(v=>({...v,accessibility_notes:e.target.value}))}/></label><div className="host-form-actions">{editingRoomId&&<button type="button" className="auth-secondary" onClick={()=>{setEditingRoomId('');setRoomForm({name:'',room_kind:'private',room_area_m2:'',max_adults:'2',max_children:'0',bathroom_type:'private_ensuite',pricing_unit:'per_room',gender_policy:'',locker_arrangements:'',accessibility_notes:'',description:''});}}>Cancel edit</button>}<button className="primary-btn" disabled={saving}>{editingRoomId?'Save room changes':'Add room type'} <Plus size={14}/></button></div>{rooms.map(r=><div className="host-list-row host-room-row" key={r.id}><span>{r.name} · {r.room_kind} · {r.room_area_m2||'—'} m² · {r.bathroom_type||'bathroom not set'} · {units.filter(u=>u.room_type_id===r.id).length} physical units · {beds.filter(b=>units.some(u=>u.id===b.room_unit_id&&u.room_type_id===r.id)).length} beds</span><button type="button" className="auth-secondary" onClick={()=>editRoom(r)}>Edit</button></div>)}</form>
          <form className="property-mini-form" onSubmit={addUnit}><h5>Individual physical room units</h5><label className="auth-input"><span>ROOM TYPE</span><select required value={unitForm.room_type_id} onChange={e=>setUnitForm(v=>({...v,room_type_id:e.target.value}))}>{rooms.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><div className="property-mini-grid"><label className="auth-input"><span>BUILDING</span><select value={unitForm.building_id} onChange={e=>setUnitForm(v=>({...v,building_id:e.target.value}))}><option value="">Not assigned</option>{buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label className="auth-input"><span>UNIT / ROOM NUMBER</span><input value={unitForm.unit_label} onChange={e=>setUnitForm(v=>({...v,unit_label:e.target.value}))} required/></label></div><div className="property-mini-grid"><label className="auth-input"><span>FLOOR</span><input value={unitForm.floor_label} onChange={e=>setUnitForm(v=>({...v,floor_label:e.target.value}))}/></label><label className="auth-input"><span>GUEST-FACING ALIAS (OPTIONAL)</span><input value={unitForm.guest_alias} onChange={e=>setUnitForm(v=>({...v,guest_alias:e.target.value}))}/></label></div><button className="primary-btn" disabled={saving||!rooms.length}>Add room unit <Plus size={14}/></button>{units.map(u=><div className="host-list-row host-room-row" key={u.id}><span>{u.unit_label} · {rooms.find(r=>r.id===u.room_type_id)?.name}</span><select value={u.operational_status} onChange={e=>updateUnitStatus(u.id,e.target.value)} disabled={saving}><option value="active">Active</option><option value="maintenance">Maintenance</option><option value="inactive">Inactive</option></select></div>)}</form>
          <form className="property-mini-form" onSubmit={addBed}><h5>Bed configuration</h5><label className="auth-input"><span>PHYSICAL ROOM UNIT</span><select required value={bedForm.room_unit_id} onChange={e=>setBedForm(v=>({...v,room_unit_id:e.target.value}))}>{units.map(u=><option key={u.id} value={u.id}>{u.unit_label}</option>)}</select></label><div className="property-mini-grid"><label className="auth-input"><span>BED LABEL</span><input value={bedForm.label} onChange={e=>setBedForm(v=>({...v,label:e.target.value}))} placeholder="Bed 1 / Lower bunk" required/></label><label className="auth-input"><span>BED TYPE</span><select value={bedForm.bed_type} onChange={e=>setBedForm(v=>({...v,bed_type:e.target.value}))}>{['single','double','queen','king','bunk','sofa_bed','cot','other'].map(x=><option key={x}>{x}</option>)}</select></label></div><div className="property-mini-grid"><label className="auth-input"><span>BUNK POSITION</span><select value={bedForm.bunk_level} onChange={e=>setBedForm(v=>({...v,bunk_level:e.target.value}))}><option value="not_applicable">Not a bunk</option><option value="upper">Upper bunk</option><option value="lower">Lower bunk</option></select></label><label className="auth-input"><span>LENGTH (cm)</span><input type="number" value={bedForm.length_cm} onChange={e=>setBedForm(v=>({...v,length_cm:e.target.value}))}/></label><label className="auth-input"><span>WIDTH (cm)</span><input type="number" value={bedForm.width_cm} onChange={e=>setBedForm(v=>({...v,width_cm:e.target.value}))}/></label></div><button className="primary-btn" disabled={saving||!units.length}>Add bed <Plus size={14}/></button>{beds.map(b=><div className="host-list-row host-room-row" key={b.id}><span>{units.find(u=>u.id===b.room_unit_id)?.unit_label} · {b.label} · {b.bed_type} · {b.bunk_level}</span><label className="host-inline-check"><input type="checkbox" checked={b.is_sellable} onChange={e=>updateBedSellable(b.id,e.target.checked)} disabled={saving}/> Sellable</label></div>)}</form>
        </>}
        {activeSection==='amenities' && <><form className="property-mini-form" onSubmit={addPropertyAmenity}><h5>Property-wide amenities</h5><label className="auth-input"><span>AMENITY</span><select value={propertyAmenityId} onChange={e=>setPropertyAmenityId(e.target.value)}>{catalog.map(a=><option key={a.id} value={a.id}>{a.display_name} · {a.category}</option>)}</select></label><button className="primary-btn" disabled={saving||!catalog.length}>Add property amenity <Plus size={14}/></button>{propertyAmenities.map(a=><p className="host-list-row" key={a.amenity_id}>{a.amenity_catalog?.display_name} · {a.availability_status}</p>)}</form><form className="property-mini-form" onSubmit={addAmenity}><h5>Room amenities catalogue</h5><label className="auth-input"><span>ROOM TYPE</span><select value={amenityForm.room_type_id} onChange={e=>setAmenityForm(v=>({...v,room_type_id:e.target.value}))}>{rooms.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label className="auth-input"><span>AMENITY</span><select value={amenityForm.amenity_id} onChange={e=>setAmenityForm(v=>({...v,amenity_id:e.target.value}))}>{catalog.map(a=><option key={a.id} value={a.id}>{a.display_name} · {a.category}</option>)}</select></label><label className="auth-input"><span>STATUS</span><select value={amenityForm.availability_status} onChange={e=>setAmenityForm(v=>({...v,availability_status:e.target.value}))}><option value="available">Available</option><option value="unavailable">Unavailable</option><option value="not_applicable">Not applicable</option><option value="not_confirmed">Not confirmed</option></select></label><label className="auth-input"><span>NOTES / QUANTITY</span><input value={amenityForm.notes} onChange={e=>setAmenityForm(v=>({...v,notes:e.target.value}))}/></label><button className="primary-btn" disabled={saving||!rooms.length||!catalog.length}>Save room amenity <Plus size={14}/></button>{roomAmenities.map(a=><p className="host-list-row" key={a.room_type_id+a.amenity_id}>{a.amenity_catalog?.display_name} · {a.availability_status} · {rooms.find(r=>r.id===a.room_type_id)?.name}</p>)}</form></>}
        {activeSection==='safety' && <><form className="property-mini-form" onSubmit={addSafety}><h5>Safety and emergency declarations</h5><div className="host-safety-note"><ShieldCheck size={16}/> These are host declarations for guest information. They do not certify legal, fire or building-code compliance. CCTV must be limited to common/security areas, never bedrooms or bathrooms.</div><label className="auth-input"><span>SAFETY FEATURE</span><select value={safetyForm.feature_type} onChange={e=>setSafetyForm(v=>({...v,feature_type:e.target.value}))}>{safetyTypes.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label className="auth-input"><span>STATUS</span><select value={safetyForm.status} onChange={e=>setSafetyForm(v=>({...v,status:e.target.value}))}><option value="available">Available</option><option value="unavailable">Unavailable</option><option value="not_applicable">Not applicable</option><option value="not_confirmed">Not confirmed</option></select></label><div className="property-mini-grid"><label className="auth-input"><span>QUANTITY</span><input type="number" min="0" value={safetyForm.quantity} onChange={e=>setSafetyForm(v=>({...v,quantity:e.target.value}))}/></label><label className="auth-input"><span>LOCATION NOTES</span><input value={safetyForm.location_notes} onChange={e=>setSafetyForm(v=>({...v,location_notes:e.target.value}))}/></label></div><label className="auth-input"><span>DETAILS</span><textarea value={safetyForm.details} onChange={e=>setSafetyForm(v=>({...v,details:e.target.value}))}/></label><button className="primary-btn" disabled={saving}>Save safety declaration <Plus size={14}/></button></form><div className="host-list">{safety.map(s=><p className="host-list-row" key={s.id}>{s.feature_type.replaceAll('_',' ')} · {s.status} · {s.location_notes}</p>)}</div><label className="property-checkbox"><input type="checkbox" checked={profile.safety_information_confirmed} onChange={async e=>{const value=e.target.checked;updateProfile('safety_information_confirmed',value);await save(client.from('properties').update({safety_information_confirmed:value}).eq('id',property.id),'Safety disclosure confirmation saved.');}}/> I have reviewed the safety declarations for this property.</label></>}
        {activeSection==='facilities' && <><form className="property-mini-form" onSubmit={addFacility}><h5>Property facilities and rules</h5><label className="auth-input"><span>FACILITY TYPE</span><select value={facilityForm.facility_type} onChange={e=>setFacilityForm(v=>({...v,facility_type:e.target.value}))}>{facilityTypes.map(x=><option key={x}>{x}</option>)}</select></label><label className="auth-input"><span>FACILITY NAME</span><input value={facilityForm.name} onChange={e=>setFacilityForm(v=>({...v,name:e.target.value}))} required/></label><label className="auth-input"><span>DESCRIPTION</span><textarea value={facilityForm.description} onChange={e=>setFacilityForm(v=>({...v,description:e.target.value}))}/></label><label className="auth-input"><span>GUEST RULES</span><textarea value={facilityForm.rules} onChange={e=>setFacilityForm(v=>({...v,rules:e.target.value}))}/></label><div className="property-mini-grid"><label className="auth-input"><span>LOCATION</span><input value={facilityForm.location_notes} onChange={e=>setFacilityForm(v=>({...v,location_notes:e.target.value}))}/></label><label className="auth-input"><span>OPENING HOURS</span><input value={facilityForm.opening_hours} onChange={e=>setFacilityForm(v=>({...v,opening_hours:e.target.value}))}/></label></div><label className="auth-input"><span>STATUS</span><select value={facilityForm.availability_status} onChange={e=>setFacilityForm(v=>({...v,availability_status:e.target.value}))}><option value="available">Available</option><option value="unavailable">Unavailable</option><option value="not_applicable">Not applicable</option><option value="not_confirmed">Not confirmed</option></select></label><button className="primary-btn" disabled={saving}>Add facility <Plus size={14}/></button>{facilities.map(f=><p className="host-list-row" key={f.id}>{f.name} · {f.availability_status} · {f.rules}</p>)}</form><label className="property-checkbox"><input type="checkbox" checked={profile.facilities_confirmed_none} onChange={async e=>{const value=e.target.checked;updateProfile('facilities_confirmed_none',value);await save(client.from('properties').update({facilities_confirmed_none:value}).eq('id',property.id),'Facilities declaration saved.');}}/> This property has no guest facilities to declare.</label></>}
        {activeSection==='photos' && <><form className="property-mini-form" onSubmit={e=>{e.preventDefault();notice('Choose a photo below to upload.')}}><h5>Property and room photo gallery</h5><label className="auth-input"><span>PHOTO CATEGORY</span><select value={mediaForm.category} onChange={e=>setMediaForm(v=>({...v,category:e.target.value,room_type_id:e.target.value==='property'?'':v.room_type_id}))}><option value="property">Property cover / exterior</option><option value="room">Room</option><option value="bathroom">Bathroom</option><option value="amenity">Amenity</option><option value="safety">Safety equipment</option><option value="surrounding_area">Surrounding area</option></select></label>{['room','bathroom'].includes(mediaForm.category)&&<label className="auth-input"><span>ROOM TYPE</span><select required value={mediaForm.room_type_id} onChange={e=>setMediaForm(v=>({...v,room_type_id:e.target.value}))}>{rooms.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}<label className="auth-input"><span>CAPTION</span><input value={mediaForm.caption} onChange={e=>setMediaForm(v=>({...v,caption:e.target.value}))}/></label><label className="auth-input"><span>ALT TEXT (REQUIRED)</span><input value={mediaForm.alt_text} onChange={e=>setMediaForm(v=>({...v,alt_text:e.target.value}))} required/></label>{mediaForm.category==='property'&&<label className="property-checkbox"><input type="checkbox" checked={mediaForm.is_cover} onChange={e=>setMediaForm(v=>({...v,is_cover:e.target.checked}))}/> Set as property cover image</label>}<label className="auth-input"><span>SELECT IMAGE (JPEG / PNG / WEBP, MAX 10 MB)</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e,false)} disabled={saving}/></label></form><div className="host-media-grid">{media.map(m=><article key={m.id}>{signedUrls[m.id]?<img src={signedUrls[m.id]} alt={m.alt_text}/>:<div className="host-media-placeholder"><Image/></div>}<strong>{m.caption||m.category}</strong><small>{m.category} · {m.moderation_status}</small><small>{m.alt_text}</small>{['pending','rejected'].includes(m.moderation_status)&&<div className="host-media-actions"><button type="button" onClick={()=>movePhoto(m,-1)} disabled={saving}>Move up</button><button type="button" onClick={()=>movePhoto(m,1)} disabled={saving}>Move down</button>{m.category==='property'&&<button type="button" onClick={()=>setCoverPhoto(m)} disabled={saving||m.is_cover}>{m.is_cover?'Cover photo':'Make cover'}</button>}<button type="button" onClick={()=>removePhoto(m)} disabled={saving}>Remove</button></div>}</article>)}</div></>}
        {activeSection==='nearby' && <><form className="property-mini-form" onSubmit={addNearby}><h5>Nearby places and attractions</h5><label className="auth-input"><span>PLACE NAME</span><input value={nearbyForm.name} onChange={e=>setNearbyForm(v=>({...v,name:e.target.value}))} required/></label><div className="property-mini-grid"><label className="auth-input"><span>CATEGORY</span><select value={nearbyForm.category} onChange={e=>setNearbyForm(v=>({...v,category:e.target.value}))}>{nearbyTypes.map(x=><option key={x}>{x}</option>)}</select></label><label className="auth-input"><span>DISTANCE</span><input type="number" min="0" step="0.1" value={nearbyForm.distance_value} onChange={e=>setNearbyForm(v=>({...v,distance_value:e.target.value}))}/></label><label className="auth-input"><span>DISTANCE UNIT</span><select value={nearbyForm.distance_unit} onChange={e=>setNearbyForm(v=>({...v,distance_unit:e.target.value}))}><option value="km">km</option><option value="m">metres</option><option value="minutes_walk">minutes walk</option><option value="minutes_drive">minutes drive</option></select></label></div><label className="auth-input"><span>ADDRESS</span><input value={nearbyForm.address} onChange={e=>setNearbyForm(v=>({...v,address:e.target.value}))}/></label><label className="auth-input"><span>DESCRIPTION</span><textarea value={nearbyForm.description} onChange={e=>setNearbyForm(v=>({...v,description:e.target.value}))}/></label><button className="primary-btn" disabled={saving}>Add nearby place <Plus size={14}/></button>{nearby.map(n=><p className="host-list-row" key={n.id}><MapPin size={13}/>{n.name} · {n.category} · {n.distance_value??'—'} {n.distance_unit}</p>)}</form><label className="property-checkbox"><input type="checkbox" checked={profile.nearby_places_confirmed_none} onChange={async e=>{const value=e.target.checked;updateProfile('nearby_places_confirmed_none',value);await save(client.from('properties').update({nearby_places_confirmed_none:value}).eq('id',property.id),'Nearby places declaration saved.');}}/> No nearby places to list.</label></>}
        {activeSection==='evidence' && <><div className="host-safety-note"><ShieldCheck size={16}/> Identity and ownership evidence is stored in a private bucket and is never shown to guests. Upload only documents required for verification. Files are limited to PDF, JPEG or PNG up to 10 MB.</div><label className="auth-input"><span>DOCUMENT TYPE</span><select value={documentType} onChange={e=>setDocumentType(e.target.value)}><option value="host_identity">Host identity</option><option value="ownership">Proof of ownership</option><option value="authority_to_let">Authority to let / management mandate</option><option value="business_registration">Business registration</option><option value="address_evidence">Address evidence</option><option value="other">Other</option></select></label><label className="auth-input"><span>UPLOAD DOCUMENT</span><input type="file" accept="application/pdf,image/jpeg,image/png" onChange={e=>upload(e,true)} disabled={saving}/></label><div className="host-list">{documents.map(d=><p className="host-list-row" key={d.id}><FileText size={14}/>{d.original_filename} · {d.document_type.replaceAll('_',' ')} · {d.status}</p>)}</div></>}
        {isOwner && activeSection==='team' && <><form className="property-mini-form" onSubmit={addManager}><h5>Assign property access</h5><p className="muted">The person must already have an iSleepRight account. Access is limited to this property. Owners retain ownership and financial controls.</p><label className="auth-input"><span>REGISTERED ACCOUNT EMAIL</span><input type="email" value={managerEmail} onChange={e=>setManagerEmail(e.target.value)} required placeholder="manager@example.com"/></label><label className="auth-input"><span>ROLE</span><select value={managerRole} onChange={e=>setManagerRole(e.target.value)}><option value="manager">Property manager</option><option value="staff">Staff member</option></select></label>{managerRole==='manager'?<div className="host-permission-grid">{[['listing_manage','Manage listing details'],['inventory_manage','Manage rates and availability'],['reservations_manage','Manage reservations'],['guest_contact','Contact guests']].map(([key,label])=><label className="host-inline-check" key={key}><input type="checkbox" checked={Boolean(managerPermissions[key])} onChange={e=>setManagerPermissions(v=>({...v,[key]:e.target.checked}))}/>{label}</label>)}</div>:<p className="muted">Staff receive read-only property access in this milestone. Reservation and guest-contact permissions are stored for later operations work.</p>}<button className="primary-btn" disabled={saving}>Assign access <Plus size={14}/></button></form><div className="host-list">{members.map(m=><div className="host-member-row" key={m.id}><span>{m.user_id} · {m.role} · {m.status}</span>{m.status==='active'&&<button type="button" className="auth-secondary" onClick={()=>revokeMember(m.id)} disabled={saving}>Revoke access</button>}</div>)}</div></>}
        {activeSection==='preview' && <div className="host-guest-preview"><div className="eyebrow">GUEST-FACING PREVIEW · NOT YET PUBLISHED</div><h2>{property.name}</h2><p>{[property.suburb,property.city,property.province].filter(Boolean).join(', ')}</p><p>{profile.short_summary||property.description||'Add a short summary to introduce your property.'}</p>{media.some(m=>m.moderation_status!=='rejected')&&<div className="host-preview-gallery">{media.filter(m=>m.moderation_status!=='rejected').map(m=>signedUrls[m.id]&&<figure key={m.id}><img src={signedUrls[m.id]} alt={m.alt_text}/><figcaption>{m.caption||m.category}</figcaption></figure>)}</div>}<div className="host-preview-stats"><span>{rooms.length} room types</span><span>{beds.length} beds</span><span>{facilities.length} facilities</span></div><h4>Rooms and beds</h4>{rooms.map(r=><article key={r.id}><strong>{r.name}</strong><p>{r.room_kind} · {r.room_area_m2} m² · {r.max_adults} adults · {r.bathroom_type?.replaceAll('_',' ')}</p><p>{beds.filter(b=>units.some(u=>u.id===b.room_unit_id&&u.room_type_id===r.id)).map(b=>b.bed_type+' ('+b.bunk_level+')').join(', ')}</p></article>)}<h4>Room amenities</h4>{roomAmenities.map(a=><p key={a.room_type_id+a.amenity_id}>{rooms.find(r=>r.id===a.room_type_id)?.name} · {a.amenity_catalog?.display_name} · {a.availability_status}</p>)}<h4>Property amenities</h4>{propertyAmenities.map(a=><p key={a.amenity_id}>{a.amenity_catalog?.display_name} · {a.availability_status}</p>)}<h4>Guest policies</h4><p>Check-in: {profile.check_in_time||'Not set'} · Check-out: {profile.check_out_time||'Not set'}</p><p>Smoking: {profile.smoking_policy||'Not confirmed'} · Pets: {profile.pets_policy||'Not confirmed'} · Children: {profile.children_policy||'Not confirmed'}</p><h4>Facilities</h4>{facilities.map(f=><p key={f.id}>{f.name} · {f.description}</p>)}<h4>Safety information</h4>{safety.map(s=><p key={s.id}>{s.feature_type.replaceAll('_',' ')} · {s.status} · {s.location_notes}</p>)}<h4>Nearby places</h4>{nearby.map(n=><p key={n.id}>{n.name} · {n.distance_value??'—'} {n.distance_unit}</p>)}<p className="muted">This preview shows host-provided information. Safety declarations are not certifications. Exact address visibility follows the host's setting and final verification policy.</p></div>}
      </div>
      <aside className="host-checklist"><h4><ClipboardCheck size={16}/> Completion checklist</h4>{checklist.items.map(item=><div className="host-check-item" key={item.key}><span>{item.complete?<CheckCircle2 size={15}/>:<AlertCircle size={15}/>}</span><span>{item.label}</span></div>)}<div className="host-phase-note">Rates and availability remain part of the existing calendar setup and are checked at submission. Booking operations are expanded in Milestone 2.</div><button type="button" className="primary-btn full" disabled={busy||saving||!checklist.complete} onClick={onSubmitForReview}><Upload size={15}/> Submit for verification</button><button type="button" className="auth-secondary full" onClick={()=>setActiveSection('preview')}><Eye size={15}/> Preview listing</button></aside>
    </div>
  </section>;
}
