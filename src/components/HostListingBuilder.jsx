import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Building2, CheckCircle2, Eye, FileText, ImagePlus, MapPin, Plus, Save, Send, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';
import PropertyInventoryManager from './PropertyInventoryManager.jsx';

const PROPERTY_TYPES = ['hotel','guesthouse','backpacker','hostel','lodge','apartment','holiday_home','bnb','resort','other'];
const BED_TYPES = ['single','twin','double','queen','king','bunk','sofa_bed','cot','crib','rollaway','other'];
const SAFETY_TYPES = ['smoke_alarm','heat_alarm','fire_alarm','fire_extinguisher','fire_blanket','sprinkler','emergency_exit','evacuation_plan','emergency_lighting','assembly_point','first_aid_kit','carbon_monoxide_detector','emergency_contact_instructions','cctv','access_control','security_staff','gated_access','room_lock','key_card','safe','perimeter_lighting','visitor_sign_in'];
const FACILITY_TYPES = ['fire_emergency','security','pool_water','fireplace_outdoor','garden','shared_facilities','restaurant','bar','parking_transport','housekeeping','laundry','gym','conference','airport_transfer','other'];
const NEARBY_TYPES = ['restaurant','cafe','shopping_centre','beach','tourist_attraction','hospital','pharmacy','public_transport','airport','university','business_district','nature_reserve','other'];

const field = (label, value, onChange, props = {}) => (
  <label className="auth-input"><span>{label}</span><input value={value ?? ''} onChange={e => onChange(e.target.value)} {...props}/></label>
);
const select = (label, value, onChange, options, props = {}) => (
  <label className="auth-input"><span>{label}</span><select value={value ?? ''} onChange={e => onChange(e.target.value)} {...props}>{options.map(option => <option key={option.value ?? option} value={option.value ?? option}>{option.label ?? option}</option>)}</select></label>
);
const area = (label, value, onChange, rows = 3) => (
  <label className="auth-input"><span>{label}</span><textarea className="partner-notes" rows={rows} value={value ?? ''} onChange={e => onChange(e.target.value)}/></label>
);

export default function HostListingBuilder({ property: initialProperty, canManage, onClose, onSaved }) {
  const client = getSupabaseClient();
  const [property, setProperty] = useState(initialProperty);
  const [rooms, setRooms] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [units, setUnits] = useState([]);
  const [beds, setBeds] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [propertyAmenities, setPropertyAmenities] = useState([]);
  const [roomAmenities, setRoomAmenities] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [safety, setSafety] = useState([]);
  const [media, setMedia] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [nearby, setNearby] = useState([]);
  const [rates, setRates] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [nightlyRates, setNightlyRates] = useState([]);
  const [signedMedia, setSignedMedia] = useState({});
  const [signedDocs, setSignedDocs] = useState({});
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [consentRecorded, setConsentRecorded] = useState(false);
  const [tab, setTab] = useState('property');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(false);
  const [roomForm, setRoomForm] = useState({ name:'', description:'', room_kind:'private', pricing_unit:'room', max_adults:2, max_children:0, room_area:'', area_unit:'sqm', room_length:'', room_width:'', dimension_unit:'m', bathroom_type:'ensuite', bathroom_count:1, accessibility_notes:'', gender_policy:'not_applicable', locker_security_notes:'', capacity_override_note:'', unit_label:'Room 1', bed_type:'queen', bed_length_cm:'', bed_width_cm:'', dimensions_approximate:false, bunk_frame_count:0, bunk_upper:0, bunk_lower:0 });
  const [buildingForm, setBuildingForm] = useState({ name:'', floors:'' });
  const [unitForm, setUnitForm] = useState({ room_type_id:'', unit_label:'', building_id:'', floor_label:'', unit_status:'active', notes:'' });
  const [bedForm, setBedForm] = useState({ room_unit_id:'', bed_type:'single', bunk_position:'not_bunk', label:'', bunk_frame_label:'', bed_length_cm:'', bed_width_cm:'', dimensions_approximate:false });
  const [amenityForm, setAmenityForm] = useState({ amenity_id:'', availability_status:'available', quantity:'', notes:'' });
  const [roomAmenityForm, setRoomAmenityForm] = useState({ room_type_id:'', amenity_id:'', availability_status:'available', quantity:'', notes:'' });
  const [facilityForm, setFacilityForm] = useState({ facility_type:'pool_water', name:'', description:'', rules:'', availability_status:'available', opening_hours:'', dimensions:'', details:'', location_notes:'' });
  const [safetyForm, setSafetyForm] = useState({ equipment_type:'smoke_alarm', availability_status:'available', quantity:1, location_area:'common_area', location_notes:'', notes:'', equipment_details:'', inspection_date:'', cctv_coverage_areas:[], evidence_media_id:'' });
  const [nearbyForm, setNearbyForm] = useState({ name:'', category:'restaurant', distance_value:'', distance_unit:'km', travel_time_minutes:'', travel_mode:'walking', address:'', latitude:'', longitude:'', description:'' });
  const [mediaForm, setMediaForm] = useState({ media_category:'exterior', room_type_id:'', amenity_id:'', nearby_place_id:'', caption:'', alt_text:'', rights_confirmed:false, file:null });
  const [docForm, setDocForm] = useState({ document_type:'identity_document', file:null });

  const editable = canManage && ['draft','rejected'].includes(property?.status);
  const updateProperty = (key, value) => setProperty(current => ({ ...current, [key]: value }));

  const load = async () => {
    if (!client || !initialProperty?.id) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const id = initialProperty.id;
      const results = await Promise.all([
        client.from('properties').select('*').eq('id',id).single(),
        client.from('room_types').select('*').eq('property_id',id).order('created_at'),
        client.from('property_buildings').select('*').eq('property_id',id).order('created_at'),
        client.from('room_units').select('*').eq('property_id',id).order('created_at'),
        client.from('amenity_catalog').select('*').eq('is_active',true).order('display_order'),
        client.from('property_amenities').select('*').eq('property_id',id),
        client.from('property_facilities').select('*').eq('property_id',id).order('created_at'),
        client.from('property_safety_declarations').select('*').eq('property_id',id).order('created_at'),
        client.from('property_media').select('*').eq('property_id',id).order('sort_order'),
        client.from('host_verification_documents').select('*').eq('property_id',id).order('created_at'),
        client.from('nearby_places').select('*').eq('property_id',id).order('created_at'),
        client.from('rate_plans').select('id,room_type_id,name,is_active').eq('property_id',id),
        client.from('room_amenities').select('*'),
        client.from('host_terms_acceptances').select('id,terms_version,privacy_version').eq('property_id',id),
      ]);
      const failed = results.find(result => result.error);
      if (failed) throw failed.error;
      const [p,r,b,u,c,pa,f,s,m,d,n,rp,ra,consents] = results.map(result => result.data || []);
      setProperty(p); setRooms(r); setBuildings(b); setUnits(u); setCatalog(c);
      setPropertyAmenities(pa); setFacilities(f); setSafety(s); setMedia(m); setDocuments(d); setNearby(n); setRates(rp);
      setRoomAmenities(ra.filter(item => r.some(room => room.id === item.room_type_id)));
      const [inventoryResult,nightlyResult]=await Promise.all([
        r.length?client.from('inventory_days').select('room_type_id,stay_date,quantity_total,quantity_reserved').in('room_type_id',r.map(room=>room.id)):Promise.resolve({data:[],error:null}),
        rp.length?client.from('nightly_rates').select('rate_plan_id,stay_date,amount').in('rate_plan_id',rp.map(rate=>rate.id)):Promise.resolve({data:[],error:null}),
      ]);
      if(inventoryResult.error)throw inventoryResult.error;
      if(nightlyResult.error)throw nightlyResult.error;
      setInventory(inventoryResult.data||[]);setNightlyRates(nightlyResult.data||[]);
      const currentUser = await client.auth.getUser();
      const recorded=(consents||[]).some(item => item.terms_version==='2027-01-01' && item.privacy_version==='2027-01-01' && currentUser.data.user?.id);
      setTermsAccepted(recorded);setConsentRecorded(recorded);
      const unitIds = u.map(item => item.id);
      if (unitIds.length) {
        const { data: bedRows, error: bedError } = await client.from('room_beds').select('*').in('room_unit_id',unitIds).order('created_at');
        if (bedError) throw bedError;
        setBeds(bedRows || []);
      } else setBeds([]);
      if (r.length && !roomAmenityForm.room_type_id) setRoomAmenityForm(current => ({...current,room_type_id:r[0].id}));
      if (c.length && !amenityForm.amenity_id) setAmenityForm(current => ({...current,amenity_id:c[0].id}));
      if (r.length && !mediaForm.room_type_id) setMediaForm(current => ({...current,room_type_id:r[0].id}));
      const mediaUrls = await Promise.all(m.map(async item => {
        const { data } = await client.storage.from('property-media').createSignedUrl(item.optimized_storage_path || item.storage_path,3600);
        return [item.id,data?.signedUrl || ''];
      }));
      setSignedMedia(Object.fromEntries(mediaUrls));
      const docUrls = await Promise.all(d.map(async item => {
        const { data } = await client.storage.from('host-verification').createSignedUrl(item.storage_path,900);
        return [item.id,data?.signedUrl || ''];
      }));
      setSignedDocs(Object.fromEntries(docUrls));
    } catch (err) {
      setError(err?.message || 'The listing could not be loaded.');
    } finally { setLoading(false); }
  };

  useEffect(() => { setProperty(initialProperty); load(); }, [initialProperty?.id]);

  const checklist = useMemo(() => {
    const hasRoomDetails = rooms.length > 0 && rooms.every(room => {
      const roomUnits=units.filter(unit=>unit.room_type_id===room.id);
      const bedCapacity=roomUnits.reduce((total,unit)=>total+beds.filter(bed=>bed.room_unit_id===unit.id).reduce((sum,bed)=>sum+(['double','queen','king','sofa_bed'].includes(bed.bed_type)?2:1),0),0);
      const exceeds=Number(room.max_adults||0)+Number(room.max_children||0)>bedCapacity;
      return Number(room.room_area)>0 && Number(room.room_length)>0 && Number(room.room_width)>0 && room.bathroom_type && roomUnits.length>0 && roomUnits.every(unit=>beds.some(bed=>bed.room_unit_id===unit.id)) && (!exceeds || Boolean(room.capacity_override_note?.trim()));
    });
    const identity = documents.some(doc => doc.document_type==='identity_document' && ['pending','approved'].includes(doc.review_status));
    const authority = documents.some(doc => ['ownership_proof','management_authority','business_registration'].includes(doc.document_type) && ['pending','approved'].includes(doc.review_status));
    const address = Boolean(property?.name && property?.property_type && (property?.property_type!=='other'||property?.other_property_type) && property?.description?.trim() && (property?.email||property?.phone) && property?.province && property?.city && property?.suburb && property?.address_line_1 && property?.latitude!=null && property?.longitude!=null && property?.check_in_time && property?.check_out_time && property?.guest_rules && property?.cancellation_policy);
    const propertyAmenitiesReady=propertyAmenities.some(item=>item.availability_status!=='not_confirmed') || property?.amenities_none_confirmed;
    const roomAmenitiesReady=rooms.length>0 && rooms.every(room=>roomAmenities.some(item=>item.room_type_id===room.id && item.availability_status!=='not_confirmed') || property?.amenities_none_confirmed);
    const safetyReady=(safety.length>0 && safety.every(item=>item.availability_status!=='not_confirmed')) || property?.safety_none_confirmed;
    const facilitiesReady=(facilities.length>0 && facilities.every(item=>item.availability_status!=='not_confirmed')) || property?.facilities_none_confirmed;
    const coverReady=media.some(item=>item.is_cover && !item.room_type_id && !item.nearby_place_id && !item.amenity_id && ['exterior','interior','reception','lounge','view'].includes(item.media_category) && item.moderation_status!=='rejected' && item.rights_confirmed);
    const hasRoomPhotos=rooms.length>0 && rooms.every(room=>media.some(item=>item.room_type_id===room.id && ['room','bathroom'].includes(item.media_category) && item.moderation_status!=='rejected' && item.rights_confirmed));
    const today=new Date().toISOString().slice(0,10);
    const ratesReady=rates.some(rate=>rate.is_active && nightlyRates.some(nr=>nr.rate_plan_id===rate.id && nr.stay_date>=today && inventory.some(inv=>inv.room_type_id===rate.room_type_id && inv.stay_date===nr.stay_date && inv.quantity_total>inv.quantity_reserved)));
    return [
      ['Property identity, full address and guest description',address],
      ['Operational policies and payment methods',Boolean(property?.smoking_policy&&property?.pets_policy&&property?.children_policy&&property?.parking_policy&&(property?.payment_methods||[]).length)],
      ['Emergency and guest support contacts',Boolean((property?.emergency_contact_phone||property?.onsite_contact_phone)&&(property?.guest_support_email||property?.guest_support_phone))],
      ['Host terms and privacy notice accepted',termsAccepted],
      ['Host identity and ownership / authority evidence',identity && authority],
      ['Room types, physical units, beds and dimensions',hasRoomDetails],
      ['Property amenities or confirmed none',propertyAmenitiesReady],
      ['Room amenities or confirmed none',roomAmenitiesReady],
      ['Safety declarations',safetyReady],
      ['Property facilities and rules',facilitiesReady],
      ['Property and room photographs with usage rights',coverReady && hasRoomPhotos],
      ['Nearby places or confirmed none',nearby.length>0 || property?.nearby_none_confirmed],
      ['Rates and physical availability configured',ratesReady],
      ['Guest preview reviewed and accuracy confirmed',Boolean(property?.previewed_at && property?.host_accuracy_confirmed_at)],
    ];
  },[property,rooms,units,beds,media,documents,roomAmenities,propertyAmenities,safety,facilities,nearby,rates,inventory,nightlyRates,termsAccepted]);
  const completion = checklist.filter(item=>item[1]).length;
  const activeUnits=units.filter(unit=>unit.unit_status==='active');
  const totalBeds= beds.filter(bed=>activeUnits.some(unit=>unit.id===bed.room_unit_id)).length;
  const totalGuestCapacity=rooms.reduce((sum,room)=>{
    const roomUnits=activeUnits.filter(unit=>unit.room_type_id===room.id);
    if(room.pricing_unit==='bed') return sum+roomUnits.reduce((count,unit)=>count+beds.filter(bed=>bed.room_unit_id===unit.id).length,0);
    return sum+roomUnits.length*(Number(room.max_adults||0)+Number(room.max_children||0));
  },0);
  const inventoryWarnings=rooms.map(room=>{
    const roomUnits=activeUnits.filter(unit=>unit.room_type_id===room.id);
    const physical=room.pricing_unit==='bed'?roomUnits.reduce((count,unit)=>count+beds.filter(bed=>bed.room_unit_id===unit.id).length,0):roomUnits.length;
    const maxConfigured=inventory.filter(item=>item.room_type_id===room.id).reduce((max,item)=>Math.max(max,Number(item.quantity_total||0)),0);
    return maxConfigured>physical?room.name+' calendar inventory ('+maxConfigured+') exceeds physical sellable units ('+physical+')':null;
  }).filter(Boolean);

  const saveProfile = async (event) => {
    event?.preventDefault();
    setBusy(true); setError(''); setMessage('');
    const payload = {
      name:(property.name||'').trim(), property_type:property.property_type,
      other_property_type:property.other_property_type || null, legal_business_name:property.legal_business_name || null,
      description:property.description || null, email:property.email || null, phone:property.phone || null, website:property.website || null,
      country_code:(property.country_code || 'ZA').toUpperCase(), province:property.province || null, city:(property.city||'').trim(),
      suburb:property.suburb || null, address_line_1:property.address_line_1 || null, address_line_2:property.address_line_2 || null,
      postal_code:property.postal_code || null, latitude:property.latitude===''?null:Number(property.latitude), longitude:property.longitude===''?null:Number(property.longitude),
      check_in_time:property.check_in_time || null, check_out_time:property.check_out_time || null,
      operating_status:property.operating_status || 'operating', accessibility_notes:property.accessibility_notes || null,
      short_summary:property.short_summary || null,target_guest_types:property.target_guest_types || [],languages_spoken:property.languages_spoken || [],landmark:property.landmark || null,
      hide_exact_address_until_booking:Boolean(property.hide_exact_address_until_booking),reception_hours:property.reception_hours || null,quiet_hours:property.quiet_hours || null,
      minimum_guest_age:property.minimum_guest_age===''?null:(property.minimum_guest_age==null?null:Number(property.minimum_guest_age)),
      smoking_policy:property.smoking_policy || null,pets_policy:property.pets_policy || null,children_policy:property.children_policy || null,parking_policy:property.parking_policy || null,
      payment_methods:property.payment_methods || [],emergency_contact_name:property.emergency_contact_name || null,emergency_contact_phone:property.emergency_contact_phone || null,
      onsite_contact_name:property.onsite_contact_name || null,onsite_contact_phone:property.onsite_contact_phone || null,
      guest_support_email:property.guest_support_email || null,guest_support_phone:property.guest_support_phone || null,host_emergency_instructions:property.host_emergency_instructions || null,
      guest_rules:property.guest_rules || null, cancellation_policy:property.cancellation_policy || null,
      amenities_none_confirmed:Boolean(property.amenities_none_confirmed), facilities_none_confirmed:Boolean(property.facilities_none_confirmed),
      safety_none_confirmed:Boolean(property.safety_none_confirmed), nearby_none_confirmed:Boolean(property.nearby_none_confirmed),
    };
    const { error: saveError } = await client.from('properties').update(payload).eq('id',property.id);
    if (saveError) { setBusy(false); setError(saveError.message); return; }
    if (termsAccepted && !consentRecorded) {
      const user=await client.auth.getUser();
      const {error:consentError}=await client.from('host_terms_acceptances').insert({property_id:property.id,user_id:user.data.user.id,terms_version:'2027-01-01',privacy_version:'2027-01-01'});
      if(consentError) {setBusy(false);setError(consentError.message);return;}
      setConsentRecorded(true);
    }
    setBusy(false);
    setMessage('Property profile and consent details saved.'); await load(); onSaved?.();
  };

  const addBuilding = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    const { error: e } = await client.from('property_buildings').insert({property_id:property.id,name:buildingForm.name.trim(),floors:buildingForm.floors?Number(buildingForm.floors):null});
    setBusy(false); if (e) setError(e.message); else { setBuildingForm({name:'',floors:''}); setMessage('Building saved.'); await load(); }
  };

  const addRoom = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const { error: roomError } = await client.rpc('create_room_type_with_inventory', {
        p_property_id:property.id,
        p_name:roomForm.name.trim(),
        p_description:roomForm.description || null,
        p_room_kind:roomForm.room_kind,
        p_pricing_unit:roomForm.pricing_unit,
        p_max_adults:Number(roomForm.max_adults),
        p_max_children:Number(roomForm.max_children),
        p_room_area:Number(roomForm.room_area),
        p_area_unit:roomForm.area_unit,
        p_room_length:Number(roomForm.room_length),
        p_room_width:Number(roomForm.room_width),
        p_dimension_unit:roomForm.dimension_unit,
        p_bathroom_type:roomForm.bathroom_type,
        p_bathroom_count:Number(roomForm.bathroom_count),
        p_accessibility_notes:roomForm.accessibility_notes || null,
        p_gender_policy:roomForm.gender_policy,
        p_locker_security_notes:roomForm.locker_security_notes || null,
        p_unit_label:roomForm.unit_label.trim(),
        p_bed_type:roomForm.bed_type,
        p_capacity_override_note:roomForm.capacity_override_note || null,
        p_bed_length_cm:roomForm.bed_length_cm?Number(roomForm.bed_length_cm):null,
        p_bed_width_cm:roomForm.bed_width_cm?Number(roomForm.bed_width_cm):null,
        p_dimensions_approximate:Boolean(roomForm.dimensions_approximate),
        p_bunk_frame_count:Number(roomForm.bunk_frame_count),
        p_bunk_upper:Number(roomForm.bunk_upper),
        p_bunk_lower:Number(roomForm.bunk_lower),
      });
      if (roomError) throw roomError;
      setRoomForm({name:'',description:'',room_kind:'private',pricing_unit:'room',max_adults:2,max_children:0,room_area:'',area_unit:'sqm',room_length:'',room_width:'',dimension_unit:'m',bathroom_type:'ensuite',bathroom_count:1,accessibility_notes:'',gender_policy:'not_applicable',locker_security_notes:'',capacity_override_note:'',unit_label:'Room 1',bed_type:'queen',bed_length_cm:'',bed_width_cm:'',dimensions_approximate:false,bunk_frame_count:0,bunk_upper:0,bunk_lower:0});
      setMessage('Room type, physical room unit and individual bed records saved atomically.');
      await load();
    } catch(err) { setError(err?.message || 'Room details could not be saved.'); }
    finally { setBusy(false); }
  };

  const updateUnitStatus = async (unit,status) => {
    setBusy(true);const {error:e}=await client.from('room_units').update({unit_status:status}).eq('id',unit.id);setBusy(false);if(e)setError(e.message);else await load();
  };
  const addUnit = (room) => {
    setUnitForm({room_type_id:room.id,unit_label:'',building_id:'',floor_label:'',unit_status:'active',notes:''});
    setTab('rooms');
    setMessage('Complete the physical unit details below.');
  };
  const saveUnit = async (event) => {
    event.preventDefault();setBusy(true);setError('');
    const {error:e}=await client.from('room_units').insert({
      property_id:property.id,room_type_id:unitForm.room_type_id,unit_label:unitForm.unit_label.trim(),
      building_id:unitForm.building_id||null,floor_label:unitForm.floor_label||null,unit_status:unitForm.unit_status,notes:unitForm.notes||null,
    });
    setBusy(false);if(e)setError(e.message);else{setUnitForm({room_type_id:'',unit_label:'',building_id:'',floor_label:'',unit_status:'active',notes:''});await load();}
  };
  const addBed = async (unit) => {
    setBedForm({room_unit_id:unit.id,bed_type:'single',bunk_position:'not_bunk',label:'',bunk_frame_label:'',bed_length_cm:'',bed_width_cm:'',dimensions_approximate:false});
    setTab('rooms');
    setMessage('Use the Add sleeping place form below to add a bed to this physical unit.');
  };
  const saveBed = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    const {error:e}=await client.from('room_beds').insert({...bedForm,bed_length_cm:bedForm.bed_length_cm?Number(bedForm.bed_length_cm):null,bed_width_cm:bedForm.bed_width_cm?Number(bedForm.bed_width_cm):null});
    setBusy(false); if(e) setError(e.message); else {setBedForm({room_unit_id:'',bed_type:'single',bunk_position:'not_bunk',label:'',bunk_frame_label:'',bed_length_cm:'',bed_width_cm:'',dimensions_approximate:false});await load();}
  };

  const saveAmenity = async (event, isRoom=false) => {
    event.preventDefault(); setBusy(true); setError('');
    const form = isRoom ? roomAmenityForm : amenityForm;
    const table = isRoom ? 'room_amenities' : 'property_amenities';
    const payload = isRoom
      ? {room_type_id:form.room_type_id,amenity_id:form.amenity_id,availability_status:form.availability_status,quantity:form.quantity===''?null:Number(form.quantity),notes:form.notes || null}
      : {property_id:property.id,amenity_id:form.amenity_id,availability_status:form.availability_status,quantity:form.quantity===''?null:Number(form.quantity),notes:form.notes || null};
    const {error:e}=await client.from(table).upsert(payload,{onConflict:isRoom?'room_type_id,amenity_id':'property_id,amenity_id'});
    if(!e) await client.from('properties').update({amenities_none_confirmed:false}).eq('id',property.id);
    setBusy(false); if(e) setError(e.message); else {setMessage('Amenity saved.');await load();}
  };

  const addFacility = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    const {error:e}=await client.from('property_facilities').insert({...facilityForm,property_id:property.id,facility_details:{details:facilityForm.details||''}});
    if(!e) await client.from('properties').update({facilities_none_confirmed:false}).eq('id',property.id);
    setBusy(false); if(e) setError(e.message); else {setFacilityForm({facility_type:'pool_water',name:'',description:'',rules:'',availability_status:'available',opening_hours:'',dimensions:'',details:'',location_notes:''});await load();}
  };
  const addSafety = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    const {error:e}=await client.from('property_safety_declarations').insert({...safetyForm,property_id:property.id,quantity:safetyForm.quantity===''?null:Number(safetyForm.quantity),evidence_media_id:safetyForm.evidence_media_id||null,inspection_date:safetyForm.inspection_date||null,last_confirmed_at:new Date().toISOString()});
    if(!e) await client.from('properties').update({safety_none_confirmed:false}).eq('id',property.id);
    setBusy(false); if(e) setError(e.message); else {setSafetyForm({equipment_type:'smoke_alarm',availability_status:'available',quantity:1,location_area:'common_area',location_notes:'',notes:'',equipment_details:'',inspection_date:'',cctv_coverage_areas:[],evidence_media_id:''});await load();}
  };
  const addNearby = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    const {error:e}=await client.from('nearby_places').insert({...nearbyForm,property_id:property.id,distance_value:nearbyForm.distance_value?Number(nearbyForm.distance_value):null,travel_time_minutes:nearbyForm.travel_time_minutes?Number(nearbyForm.travel_time_minutes):null,latitude:nearbyForm.latitude?Number(nearbyForm.latitude):null,longitude:nearbyForm.longitude?Number(nearbyForm.longitude):null});
    if(!e) await client.from('properties').update({nearby_none_confirmed:false}).eq('id',property.id);
    setBusy(false); if(e) setError(e.message); else {setNearbyForm({name:'',category:'restaurant',distance_value:'',distance_unit:'km',travel_time_minutes:'',travel_mode:'walking',address:'',latitude:'',longitude:'',description:''});await load();}
  };

  const uploadMedia = async (event) => {
    event.preventDefault();
    if (!mediaForm.file || !mediaForm.alt_text.trim() || !mediaForm.rights_confirmed) {setError('Choose an image, provide descriptive alt text and confirm usage rights.');return;}
    setBusy(true); setError('');
    try {
      const file=mediaForm.file;
      if(file.size>10*1024*1024) throw new Error('Images must be 10 MB or smaller.');
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Use a JPEG, PNG or WebP image.');
      if(typeof createImageBitmap!=='function') throw new Error('Use a modern browser with image processing support to upload listing photos.');
      const bitmap=await createImageBitmap(file);
      if(bitmap.width<400||bitmap.height<300) {bitmap.close();throw new Error('Image dimensions must be at least 400 × 300 pixels.');}
      const scale=Math.min(1,2000/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
      const context=canvas.getContext('2d');context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
      const optimizedBlob=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Image optimisation failed.')),'image/webp',0.82));
      const token=crypto.randomUUID();
      const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
      const path=property.id+'/'+mediaForm.media_category+'/'+token+'-original-'+safeName;
      const optimizedPath=property.id+'/'+mediaForm.media_category+'/'+token+'-preview.webp';
      const {error:uploadError}=await client.storage.from('property-media').upload(path,file,{contentType:file.type,upsert:false});
      if(uploadError) throw uploadError;
      const {error:optimizedError}=await client.storage.from('property-media').upload(optimizedPath,optimizedBlob,{contentType:'image/webp',upsert:false});
      if(optimizedError) {await client.storage.from('property-media').remove([path]);throw optimizedError;}
      const user=await client.auth.getUser();
      const {error:rowError}=await client.from('property_media').insert({
        property_id:property.id,room_type_id:['room','bathroom'].includes(mediaForm.media_category)?mediaForm.room_type_id:(mediaForm.media_category==='amenity'&&mediaForm.room_type_id?mediaForm.room_type_id:null),amenity_id:mediaForm.media_category==='amenity'?mediaForm.amenity_id:null,nearby_place_id:mediaForm.media_category==='nearby_area'?mediaForm.nearby_place_id:null,
        media_category:mediaForm.media_category,storage_path:path,optimized_storage_path:optimizedPath,caption:mediaForm.caption || null,alt_text:mediaForm.alt_text.trim(),rights_confirmed:Boolean(mediaForm.rights_confirmed),
        sort_order:media.length,is_cover:mediaForm.media_category==='exterior' && !media.some(item=>item.is_cover),uploaded_by:user.data.user.id,
      });
      if(rowError) { await client.storage.from('property-media').remove([path,optimizedPath]); throw rowError; }
      setMediaForm(current=>({...current,caption:'',alt_text:'',file:null}));
      setMessage('Photo uploaded. It remains private until the listing is reviewed.');
      await load();
    } catch(err) {setError(err?.message || 'Photo upload failed.');}
    finally {setBusy(false);}
  };

  const uploadDocument = async (event) => {
    event.preventDefault();
    if (!docForm.file) {setError('Choose a document to upload.');return;}
    setBusy(true); setError('');
    try {
      const file=docForm.file;
      if(file.size>10*1024*1024) throw new Error('Verification documents must be 10 MB or smaller.');
      if(!['application/pdf','image/jpeg','image/png'].includes(file.type)) throw new Error('Use a PDF, JPEG or PNG verification document.');
      const path=property.id+'/'+docForm.document_type+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
      const {error:uploadError}=await client.storage.from('host-verification').upload(path,file,{contentType:file.type,upsert:false});
      if(uploadError) throw uploadError;
      const user=await client.auth.getUser();
      const {error:rowError}=await client.from('host_verification_documents').insert({
        property_id:property.id,document_type:docForm.document_type,storage_path:path,original_filename:file.name,uploaded_by:user.data.user.id,
      });
      if(rowError) {await client.storage.from('host-verification').remove([path]);throw rowError;}
      setDocForm(current=>({...current,file:null}));
      setMessage('Verification document uploaded to private storage.');
      await load();
    } catch(err) {setError(err?.message || 'Document upload failed.');}
    finally {setBusy(false);}
  };

  const removeMedia = async (item) => {
    if (!window.confirm('Remove this photo from the draft?')) return;
    setBusy(true);
    const {error:e}=await client.from('property_media').delete().eq('id',item.id);
    if(!e) await client.storage.from('property-media').remove([item.storage_path,...(item.optimized_storage_path?[item.optimized_storage_path]:[])]);
    setBusy(false); if(e) setError(e.message); else await load();
  };
  const moveMedia = async (item,direction) => {
    const sorted=[...media].sort((a,b)=>a.sort_order-b.sort_order);
    const index=sorted.findIndex(row=>row.id===item.id); const target=sorted[index+direction];
    if(!target)return;
    setBusy(true);
    const first=await client.from('property_media').update({sort_order:target.sort_order}).eq('id',item.id);
    const second=first.error?{error:first.error}:await client.from('property_media').update({sort_order:item.sort_order}).eq('id',target.id);
    setBusy(false);if(second.error)setError(second.error.message);else await load();
  };
  const removeNearby = async (item) => {
    if(!window.confirm('Remove this nearby place and its linked photo records?'))return;
    setBusy(true);
    const linked=media.filter(photo=>photo.nearby_place_id===item.id);
    if(linked.length){await client.from('property_media').delete().eq('nearby_place_id',item.id);await client.storage.from('property-media').remove(linked.flatMap(photo=>[photo.storage_path,...(photo.optimized_storage_path?[photo.optimized_storage_path]:[])]));}
    const {error:e}=await client.from('nearby_places').delete().eq('id',item.id);setBusy(false);if(e)setError(e.message);else await load();
  };
  const markCover = async (item) => {
    setBusy(true);
    const {error:clearError}=await client.from('property_media').update({is_cover:false}).eq('property_id',property.id).is('room_type_id',null);
    if(clearError) {setBusy(false);setError(clearError.message);return;}
    const {error:e}=await client.from('property_media').update({is_cover:true}).eq('id',item.id);
    setBusy(false);if(e)setError(e.message);else await load();
  };
  const confirmPreview = async () => {
    setBusy(true);const {error:e}=await client.rpc('confirm_property_listing_preview',{p_property_id:property.id});setBusy(false);
    if(e)setError(e.message);else {setPreview(false);setMessage('Preview confirmed. The listing is ready for submission once all checklist items are complete.');await load();}
  };
  const submit = async () => {
    if (completion!==checklist.length) {setError('Complete every item in the listing checklist before submitting.');return;}
    if (!window.confirm('Submit this listing and its evidence for Isleepright verification?')) return;
    setBusy(true);setError('');setMessage('');
    const {error:e}=await client.rpc('submit_property_for_review',{p_property_id:property.id});
    setBusy(false);if(e)setError(e.message);else {setMessage('Listing submitted. It is no longer editable while the verification team reviews it.');await load();onSaved?.();}
  };

  const roomsById=Object.fromEntries(rooms.map(room=>[room.id,room]));
  const nav=[['property','Property'],['rooms','Rooms & beds'],['amenities','Amenities'],['safety','Safety'],['facilities','Facilities'],['photos','Photos'],['nearby','Nearby'],['preview','Preview & submit']];
  if (loading) return <section className="partner-workspace-card"><p className="muted">Loading listing builder…</p></section>;

  return (
    <section className="partner-workspace-card host-listing-builder">
      <div className="partner-workspace-section-title"><div><div className="eyebrow">HOST PROPERTY BUILDER</div><h2>{property.name}</h2><p className="muted">Draft listing · {completion}/{checklist.length} sections complete</p></div><button className="auth-secondary" onClick={onClose}><ArrowLeft size={15}/> Back to properties</button></div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      {message && <div className="auth-success" role="status">{message}</div>}
      {!editable && <div className="booking-note"><ShieldCheck size={18}/> This listing is {property.status}. Editing is locked until the review team returns it for changes.</div>}
      <div className="host-builder-progress"><div style={{width:(completion/checklist.length*100)+'%'}}/></div>
      <nav className="host-builder-tabs">{nav.map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</nav>

      {tab==='property' && <div className="host-builder-section">
        <h3>Property identity and location</h3><p className="muted">Give guests a clear description of the accommodation and its exact location.</p>
        <form className="partner-property-form" onSubmit={saveProfile}>
          {field('PROPERTY DISPLAY NAME',property.name,v=>updateProperty('name',v),{required:true,maxLength:160})}
          {select('PROPERTY CATEGORY',property.property_type,v=>updateProperty('property_type',v),PROPERTY_TYPES)}
          {property.property_type==='other' && field('OTHER PROPERTY TYPE',property.other_property_type,v=>updateProperty('other_property_type',v),{required:true})}
          {field('LEGAL / BUSINESS NAME',property.legal_business_name,v=>updateProperty('legal_business_name',v))}
          {area('GUEST-FACING DESCRIPTION',property.description,v=>updateProperty('description',v),4)}
          <div className="partner-form-grid">
            {field('CONTACT EMAIL',property.email,v=>updateProperty('email',v),{type:'email'})}
            {field('CONTACT PHONE',property.phone,v=>updateProperty('phone',v))}
            {field('WEBSITE',property.website,v=>updateProperty('website',v),{type:'url'})}
            {field('COUNTRY CODE',property.country_code,v=>updateProperty('country_code',v),{maxLength:2})}
            {field('PROVINCE / STATE',property.province,v=>updateProperty('province',v),{required:true})}
            {field('CITY / TOWN',property.city,v=>updateProperty('city',v),{required:true})}
            {field('SUBURB / AREA',property.suburb,v=>updateProperty('suburb',v),{required:true})}
            {field('POSTAL CODE',property.postal_code,v=>updateProperty('postal_code',v))}
            {field('LANDMARK / DIRECTIONS',property.landmark,v=>updateProperty('landmark',v))}
          </div>
          {field('STREET ADDRESS',property.address_line_1,v=>updateProperty('address_line_1',v),{required:true})}
          {field('ADDRESS LINE 2',property.address_line_2,v=>updateProperty('address_line_2',v))}
          <div className="partner-form-grid">
            {field('MAP LATITUDE',property.latitude,v=>updateProperty('latitude',v),{type:'number',step:'any',required:true})}
            {field('MAP LONGITUDE',property.longitude,v=>updateProperty('longitude',v),{type:'number',step:'any',required:true})}
            {field('CHECK-IN TIME',property.check_in_time,v=>updateProperty('check_in_time',v),{type:'time',required:true})}
            {field('CHECK-OUT TIME',property.check_out_time,v=>updateProperty('check_out_time',v),{type:'time',required:true})}
          </div>
          {select('OPERATING STATUS',property.operating_status,v=>updateProperty('operating_status',v),[{value:'operating',label:'Operating'},{value:'temporarily_closed',label:'Temporarily closed'},{value:'seasonal',label:'Seasonal'},{value:'coming_soon',label:'Coming soon'}])}
          <label className="property-checkbox"><input type="checkbox" checked={Boolean(property.hide_exact_address_until_booking)} onChange={e=>updateProperty('hide_exact_address_until_booking',e.target.checked)}/> Hide the exact street address from guests until booking (show area only).</label>
          <h3>Operations and guest policies</h3>
          <div className="partner-form-grid">{field('RECEPTION HOURS',property.reception_hours,v=>updateProperty('reception_hours',v))}{field('QUIET HOURS',property.quiet_hours,v=>updateProperty('quiet_hours',v))}{field('MINIMUM GUEST AGE',property.minimum_guest_age,v=>updateProperty('minimum_guest_age',v),{type:'number',min:0,max:100})}</div>
          {select('SMOKING POLICY',property.smoking_policy,v=>updateProperty('smoking_policy',v),[{value:'non_smoking',label:'Non-smoking'},{value:'designated_area_only',label:'Smoking only in designated areas'},{value:'smoking_allowed',label:'Smoking allowed in permitted areas'}],{required:true})}
          {select('PETS POLICY',property.pets_policy,v=>updateProperty('pets_policy',v),[{value:'not_allowed',label:'Pets not allowed'},{value:'allowed',label:'Pets allowed'},{value:'on_request',label:'Pets by prior approval'}],{required:true})}
          {select('CHILDREN POLICY',property.children_policy,v=>updateProperty('children_policy',v),[{value:'welcome',label:'Children welcome'},{value:'adults_only',label:'Adults only'},{value:'restricted',label:'Age / room restrictions apply'},{value:'on_request',label:'Children by prior arrangement'}],{required:true})}
          {select('PARKING POLICY',property.parking_policy,v=>updateProperty('parking_policy',v),[{value:'free_on_site',label:'Free on-site parking'},{value:'paid_on_site',label:'Paid on-site parking'},{value:'off_site',label:'Off-site parking'},{value:'on_request',label:'Parking by prior arrangement'},{value:'no_parking',label:'No parking'}],{required:true})}
          {field('PAYMENT METHODS (COMMA-SEPARATED)',(property.payment_methods||[]).join(', '),v=>updateProperty('payment_methods',v.split(',').map(x=>x.trim()).filter(Boolean)),{required:true})}
          {area('GUEST RULES',property.guest_rules,v=>updateProperty('guest_rules',v))}
          {area('CANCELLATION POLICY',property.cancellation_policy,v=>updateProperty('cancellation_policy',v))}
          {area('PROPERTY ACCESSIBILITY INFORMATION',property.accessibility_notes,v=>updateProperty('accessibility_notes',v))}
          <h3>Emergency and guest support contacts</h3>
          <div className="partner-form-grid">{field('EMERGENCY CONTACT NAME',property.emergency_contact_name,v=>updateProperty('emergency_contact_name',v))}{field('EMERGENCY CONTACT PHONE',property.emergency_contact_phone,v=>updateProperty('emergency_contact_phone',v))}{field('ON-SITE CONTACT NAME',property.onsite_contact_name,v=>updateProperty('onsite_contact_name',v))}{field('ON-SITE CONTACT PHONE',property.onsite_contact_phone,v=>updateProperty('onsite_contact_phone',v))}{field('GUEST SUPPORT EMAIL',property.guest_support_email,v=>updateProperty('guest_support_email',v),{type:'email'})}{field('GUEST SUPPORT PHONE',property.guest_support_phone,v=>updateProperty('guest_support_phone',v))}</div>
          {area('EMERGENCY INSTRUCTIONS FOR GUESTS',property.host_emergency_instructions,v=>updateProperty('host_emergency_instructions',v))}
          <label className="property-checkbox"><input type="checkbox" checked={termsAccepted} disabled={!editable||consentRecorded} onChange={e=>setTermsAccepted(e.target.checked)}/> I confirm that I have read and accept the current iSleepRight host terms and privacy notice.</label>
          <button className="primary-btn" type="submit" disabled={!editable||busy}><Save size={15}/> Save property details and consent</button>
        </form>
        <div className="host-builder-subsection"><h3>Buildings (optional)</h3>
          {buildings.map(item=><div className="partner-org-row" key={item.id}><Building2 size={15}/>{item.name}{item.floors?' · '+item.floors+' floors':''}</div>)}
          <form className="property-mini-form" onSubmit={addBuilding}><div className="partner-form-grid">{field('BUILDING NAME',buildingForm.name,v=>setBuildingForm(s=>({...s,name:v})),{required:true})}{field('FLOORS',buildingForm.floors,v=>setBuildingForm(s=>({...s,floors:v})),{type:'number',min:1})}</div><button className="auth-secondary" disabled={!editable||busy}><Plus size={14}/> Add building</button></form>
        </div>
        <div className="host-builder-subsection"><h3>Host identity and authority documents</h3><p className="muted">Documents are stored in a private bucket. Only authorised owners/managers and the verification team can access them.</p>
          <form className="property-mini-form" onSubmit={uploadDocument}>
            {select('DOCUMENT TYPE',docForm.document_type,v=>setDocForm(s=>({...s,document_type:v})),[{value:'identity_document',label:'Host identity document'},{value:'ownership_proof',label:'Proof of property ownership'},{value:'management_authority',label:'Management authorisation'},{value:'business_registration',label:'Business registration'},{value:'address_evidence',label:'Property address evidence'}])}
            <label className="auth-input"><span>CHOOSE DOCUMENT (PDF, JPG OR PNG)</span><input type="file" accept=".pdf,image/jpeg,image/png" onChange={e=>setDocForm(s=>({...s,file:e.target.files?.[0]||null}))} required/></label>
            <button className="primary-btn" disabled={!editable||busy||!docForm.file}><UploadCloud size={15}/> Upload private document</button>
          </form>
          {documents.map(doc=><div className="host-document-row" key={doc.id}><FileText size={16}/><span>{doc.original_filename} · {doc.document_type.replaceAll('_',' ')}</span><strong>{doc.review_status}</strong>{signedDocs[doc.id]&&<a href={signedDocs[doc.id]} target="_blank" rel="noreferrer">View</a>}</div>)}
        </div>
      </div>}

      {tab==='rooms' && <div className="host-builder-section">
        <h3>Room types, physical rooms and beds</h3><p className="muted">A room type is the sellable category; a room unit is a physical room; each bed is recorded separately. Dormitory beds are sold per bed, private rooms per room.</p>
        <div className="host-inventory-summary"><div><strong>{buildings.length}</strong><span>Buildings</span></div><div><strong>{buildings.reduce((sum,item)=>sum+Number(item.floors||0),0)}</strong><span>Total floors</span></div><div><strong>{units.length}</strong><span>Physical rooms / dorms</span></div><div><strong>{totalBeds}</strong><span>Sleeping places</span></div><div><strong>{totalGuestCapacity}</strong><span>Declared guest capacity</span></div></div>
        {inventoryWarnings.map(warning=><div className="auth-error" key={warning}>{warning}</div>)}
        <form className="property-mini-form" onSubmit={addRoom}>
          {field('ROOM TYPE NAME',roomForm.name,v=>setRoomForm(s=>({...s,name:v})),{required:true})}
          {area('ROOM DESCRIPTION',roomForm.description,v=>setRoomForm(s=>({...s,description:v})),2)}
          <div className="partner-form-grid">
            {select('ROOM TYPE',roomForm.room_kind,v=>setRoomForm(s=>({...s,room_kind:v,pricing_unit:v==='dormitory'?'bed':'room',max_adults:v==='dormitory'?1:2,max_children:0,gender_policy:v==='dormitory'?'mixed':'not_applicable'})),[{value:'private',label:'Private room · priced per room'},{value:'dormitory',label:'Shared dormitory · priced per bed'}])}
            {field('MAX ADULTS',roomForm.max_adults,v=>setRoomForm(s=>({...s,max_adults:v})),{type:'number',min:1,max:20,required:true,disabled:roomForm.room_kind==='dormitory'})}
            {field('MAX CHILDREN',roomForm.max_children,v=>setRoomForm(s=>({...s,max_children:v})),{type:'number',min:0,max:20,disabled:roomForm.room_kind==='dormitory'})}
            {field('ROOM AREA',roomForm.room_area,v=>setRoomForm(s=>({...s,room_area:v})),{type:'number',min:0.1,step:'0.01',required:true})}
            {select('AREA UNIT',roomForm.area_unit,v=>setRoomForm(s=>({...s,area_unit:v})),['sqm','sqft'])}
            {field('ROOM LENGTH',roomForm.room_length,v=>setRoomForm(s=>({...s,room_length:v})),{type:'number',min:0.1,step:'0.01',required:true})}
            {field('ROOM WIDTH',roomForm.room_width,v=>setRoomForm(s=>({...s,room_width:v})),{type:'number',min:0.1,step:'0.01',required:true})}
            {select('DIMENSION UNIT',roomForm.dimension_unit,v=>setRoomForm(s=>({...s,dimension_unit:v})),['m','ft'])}
            {select('BATHROOM TYPE',roomForm.bathroom_type,v=>setRoomForm(s=>({...s,bathroom_type:v})),[{value:'ensuite',label:'En-suite'},{value:'private_external',label:'Private external'},{value:'shared',label:'Shared'},{value:'not_applicable',label:'Not applicable'}])}
            {field('BATHROOM COUNT',roomForm.bathroom_count,v=>setRoomForm(s=>({...s,bathroom_count:v})),{type:'number',min:0,max:20})}
          </div>
          {field('FIRST PHYSICAL ROOM / DORM LABEL',roomForm.unit_label,v=>setRoomForm(s=>({...s,unit_label:v})),{required:true,placeholder:'e.g. 101 or Dorm A'})}
          {roomForm.room_kind==='dormitory'&&<div className="partner-form-grid">{select('DORMITORY GENDER POLICY',roomForm.gender_policy,v=>setRoomForm(s=>({...s,gender_policy:v})),[{value:'mixed',label:'Mixed'},{value:'female_only',label:'Female only'},{value:'male_only',label:'Male only'}])}{area('LOCKER / SECURITY ARRANGEMENTS',roomForm.locker_security_notes,v=>setRoomForm(s=>({...s,locker_security_notes:v})),2)}</div>}
          {select('BED TYPE',roomForm.bed_type,v=>setRoomForm(s=>({...s,bed_type:v})),BED_TYPES)}
          <div className="partner-form-grid">{field('BED LENGTH (CM, OPTIONAL)',roomForm.bed_length_cm,v=>setRoomForm(s=>({...s,bed_length_cm:v})),{type:'number',min:1,step:'0.1'})}{field('BED WIDTH (CM, OPTIONAL)',roomForm.bed_width_cm,v=>setRoomForm(s=>({...s,bed_width_cm:v})),{type:'number',min:1,step:'0.1'})}</div>
          <label className="property-checkbox"><input type="checkbox" checked={roomForm.dimensions_approximate} onChange={e=>setRoomForm(s=>({...s,dimensions_approximate:e.target.checked}))}/> Bed dimensions are approximate</label>
          {roomForm.bed_type==='bunk' && <div className="partner-form-grid">{field('BUNK FRAMES',roomForm.bunk_frame_count,v=>setRoomForm(s=>({...s,bunk_frame_count:v})),{type:'number',min:1,max:20})}{field('UPPER BERTHS',roomForm.bunk_upper,v=>setRoomForm(s=>({...s,bunk_upper:v})),{type:'number',min:0,max:20})}{field('LOWER BERTHS',roomForm.bunk_lower,v=>setRoomForm(s=>({...s,bunk_lower:v})),{type:'number',min:0,max:20})}</div>}
          {field('CAPACITY OVERRIDE REASON (ONLY IF GUEST CAPACITY EXCEEDS BED CAPACITY)',roomForm.capacity_override_note,v=>setRoomForm(s=>({...s,capacity_override_note:v})))}
          {area('ROOM ACCESSIBILITY NOTES',roomForm.accessibility_notes,v=>setRoomForm(s=>({...s,accessibility_notes:v})),2)}
          <button className="primary-btn" disabled={!editable||busy}><Plus size={15}/> Create room type, room unit and bed(s)</button>
        </form>
        {rooms.map(room=><article className="host-room-card" key={room.id}>
          <div><strong>{room.name}</strong><span>{room.room_kind} · {room.pricing_unit==='bed'?'Per bed':'Per room'} · {room.room_area} {room.area_unit} · {room.room_length} × {room.room_width} {room.dimension_unit} · {room.bathroom_type} bathroom</span><small>{room.max_adults} adults · {room.max_children} children · {room.gender_policy||'not applicable'} · {units.filter(unit=>unit.room_type_id===room.id).reduce((sum,unit)=>sum+beds.filter(bed=>bed.room_unit_id===unit.id).reduce((total,bed)=>total+(['double','queen','king','sofa_bed'].includes(bed.bed_type)?2:1),0),0)} sleeping capacity from beds</small>{room.max_adults+room.max_children>units.filter(unit=>unit.room_type_id===room.id).reduce((sum,unit)=>sum+beds.filter(bed=>bed.room_unit_id===unit.id).reduce((total,bed)=>total+(['double','queen','king','sofa_bed'].includes(bed.bed_type)?2:1),0),0)&&<div className="booking-note">Declared guest capacity exceeds the capacity implied by the bed records. Add a reason; an Isleepright reviewer must approve this override before publication.</div>}{room.locker_security_notes&&<small>Lockers/security: {room.locker_security_notes}</small>}{room.capacity_override_note&&<small>Capacity override: {room.capacity_override_note} · {room.capacity_override_status}</small>}</div>
          <button className="auth-secondary" onClick={()=>addUnit(room)} disabled={!editable||busy}><Plus size={14}/> Add physical unit</button>
          {units.filter(unit=>unit.room_type_id===room.id).map(unit=><div className="host-unit-row" key={unit.id}><span><Building2 size={14}/> {unit.unit_label}</span><span>{beds.filter(bed=>bed.room_unit_id===unit.id).length} sleeping places</span><button className="auth-secondary" onClick={()=>addBed(unit)} disabled={!editable||busy}>Add bed</button>{beds.filter(bed=>bed.room_unit_id===unit.id).map(bed=><small key={bed.id}>{bed.bed_type.replaceAll('_',' ')}{bed.bunk_position!=='not_bunk'?' · '+bed.bunk_frame_label+' · '+bed.bunk_position+' berth':''}{bed.bed_length_cm&&bed.bed_width_cm?' · '+bed.bed_length_cm+' × '+bed.bed_width_cm+' cm'+(bed.dimensions_approximate?' approx.':''):''}</small>)}</div>)}
        </article>)}
        {unitForm.room_type_id && <form className="property-mini-form" onSubmit={saveUnit}><h4>Add physical room / dormitory unit</h4>{field('UNIT LABEL',unitForm.unit_label,v=>setUnitForm(s=>({...s,unit_label:v})),{required:true,placeholder:'e.g. 102 or Dorm B'})}{select('BUILDING (OPTIONAL)',unitForm.building_id,v=>setUnitForm(s=>({...s,building_id:v})),[{value:'',label:'No building assigned'},...buildings.map(item=>({value:item.id,label:item.name}))])}<div className="partner-form-grid">{field('FLOOR / LEVEL',unitForm.floor_label,v=>setUnitForm(s=>({...s,floor_label:v})))}{select('UNIT STATUS',unitForm.unit_status,v=>setUnitForm(s=>({...s,unit_status:v})),['active','maintenance','out_of_service'])}</div>{area('UNIT NOTES',unitForm.notes,v=>setUnitForm(s=>({...s,notes:v})),2)}<button className="primary-btn" disabled={!editable||busy}>Save physical unit</button></form>}
        {bedForm.room_unit_id && <form className="property-mini-form" onSubmit={saveBed}><h4>Add sleeping place</h4>{select('BED TYPE',bedForm.bed_type,v=>setBedForm(s=>({...s,bed_type:v,bunk_position:v==='bunk'?'upper':'not_bunk'})),BED_TYPES)}{bedForm.bed_type==='bunk'&&<div className="partner-form-grid">{select('BUNK POSITION',bedForm.bunk_position,v=>setBedForm(s=>({...s,bunk_position:v})),[{value:'upper',label:'Upper berth'},{value:'lower',label:'Lower berth'}])}{field('BUNK FRAME LABEL',bedForm.bunk_frame_label,v=>setBedForm(s=>({...s,bunk_frame_label:v})),{required:true})}</div>}{field('BED LABEL (OPTIONAL)',bedForm.label,v=>setBedForm(s=>({...s,label:v})))}<div className="partner-form-grid">{field('BED LENGTH (CM)',bedForm.bed_length_cm,v=>setBedForm(s=>({...s,bed_length_cm:v})),{type:'number',min:1,step:'0.1'})}{field('BED WIDTH (CM)',bedForm.bed_width_cm,v=>setBedForm(s=>({...s,bed_width_cm:v})),{type:'number',min:1,step:'0.1'})}</div><label className="property-checkbox"><input type="checkbox" checked={bedForm.dimensions_approximate} onChange={e=>setBedForm(s=>({...s,dimensions_approximate:e.target.checked}))}/> Bed dimensions are approximate</label><button className="primary-btn" disabled={!editable||busy}>Save bed</button></form>}
        <PropertyInventoryManager property={property} canManage={canManage} editable={editable} allowRoomCreation={false} onChanged={load}/>
      </div>}

      {tab==='amenities' && <div className="host-builder-section">
        <h3>Amenities catalogue</h3><p className="muted">Every item must have a state: available, unavailable, on request or not confirmed.</p>
        <form className="property-mini-form" onSubmit={e=>saveAmenity(e,false)}>{select('PROPERTY AMENITY',amenityForm.amenity_id,v=>setAmenityForm(s=>({...s,amenity_id:v})),catalog.filter(a=>a.applies_to!=='room').map(a=>({value:a.id,label:a.name+' · '+a.category})))}{select('STATUS',amenityForm.availability_status,v=>setAmenityForm(s=>({...s,availability_status:v})),['available','unavailable','on_request','not_confirmed'])}{field('QUANTITY (OPTIONAL)',amenityForm.quantity,v=>setAmenityForm(s=>({...s,quantity:v})),{type:'number',min:0})}{field('NOTES',amenityForm.notes,v=>setAmenityForm(s=>({...s,notes:v})))}<button className="primary-btn" disabled={!editable||busy}><Plus size={14}/> Save property amenity</button></form>
        {propertyAmenities.map(item=><div className="host-list-row" key={item.id}><span>{catalog.find(a=>a.id===item.amenity_id)?.name || 'Amenity'}</span><strong>{item.availability_status}</strong><small>{item.quantity!=null?'Qty '+item.quantity+' · ':''}{item.notes}</small></div>)}
        <h3>Room amenities</h3><form className="property-mini-form" onSubmit={e=>saveAmenity(e,true)}>{select('ROOM TYPE',roomAmenityForm.room_type_id,v=>setRoomAmenityForm(s=>({...s,room_type_id:v})),rooms.map(r=>({value:r.id,label:r.name})))}{select('AMENITY',roomAmenityForm.amenity_id,v=>setRoomAmenityForm(s=>({...s,amenity_id:v})),catalog.filter(a=>a.applies_to!=='property').map(a=>({value:a.id,label:a.name})))}{select('STATUS',roomAmenityForm.availability_status,v=>setRoomAmenityForm(s=>({...s,availability_status:v})),['available','unavailable','on_request','not_confirmed'])}{field('QUANTITY (OPTIONAL)',roomAmenityForm.quantity,v=>setRoomAmenityForm(s=>({...s,quantity:v})),{type:'number',min:0})}{field('NOTES',roomAmenityForm.notes,v=>setRoomAmenityForm(s=>({...s,notes:v})))}<button className="primary-btn" disabled={!editable||busy||!rooms.length}><Plus size={14}/> Save room amenity</button></form>
        {roomAmenities.map(item=><div className="host-list-row" key={item.id}><span>{roomsById[item.room_type_id]?.name} · {catalog.find(a=>a.id===item.amenity_id)?.name}</span><strong>{item.availability_status}</strong><small>{item.quantity!=null?'Qty '+item.quantity+' · ':''}{item.notes}</small></div>)}
        <label className="property-checkbox"><input type="checkbox" checked={Boolean(property.amenities_none_confirmed)} disabled={!editable} onChange={e=>updateProperty('amenities_none_confirmed',e.target.checked)}/> No additional property amenities to declare</label>
        <button className="auth-secondary" onClick={saveProfile} disabled={!editable||busy}><Save size={14}/> Save amenity declaration</button>
      </div>}

      {tab==='safety' && <div className="host-builder-section">
        <h3>Safety and emergency information</h3><p className="muted">These are host declarations, not a fire, building or legal compliance certificate. CCTV must never be located in bedrooms or bathrooms.</p>
        <form className="property-mini-form" onSubmit={addSafety}>{select('EQUIPMENT',safetyForm.equipment_type,v=>setSafetyForm(s=>({...s,equipment_type:v})),SAFETY_TYPES)}{select('STATUS',safetyForm.availability_status,v=>setSafetyForm(s=>({...s,availability_status:v})),['available','unavailable','not_applicable','not_confirmed'])}<div className="partner-form-grid">{field('QUANTITY',safetyForm.quantity,v=>setSafetyForm(s=>({...s,quantity:v})),{type:'number',min:0})}{select('LOCATION AREA',safetyForm.location_area,v=>setSafetyForm(s=>({...s,location_area:v})),['common_area','corridor','kitchen','reception','exterior','bedroom','bathroom','other'])}</div>{field('LOCATION NOTES',safetyForm.location_notes,v=>setSafetyForm(s=>({...s,location_notes:v})))}{field('EQUIPMENT DETAILS (TYPE / INSPECTION / COVERAGE)',safetyForm.equipment_details,v=>setSafetyForm(s=>({...s,equipment_details:v})))}{field('LAST INSPECTION DATE',safetyForm.inspection_date,v=>setSafetyForm(s=>({...s,inspection_date:v})),{type:'date'})}{safetyForm.equipment_type==='cctv'&&field('CCTV COVERAGE AREAS (COMMA-SEPARATED)',safetyForm.cctv_coverage_areas.join(', '),v=>setSafetyForm(s=>({...s,cctv_coverage_areas:v.split(',').map(x=>x.trim()).filter(Boolean)})))}{select('EVIDENCE PHOTO (OPTIONAL)',safetyForm.evidence_media_id,v=>setSafetyForm(s=>({...s,evidence_media_id:v})),[{value:'',label:'No photo evidence attached'},...media.filter(item=>item.media_category==='safety').map(item=>({value:item.id,label:item.caption||item.alt_text}))])}{area('ADDITIONAL NOTES',safetyForm.notes,v=>setSafetyForm(s=>({...s,notes:v})),2)}<button className="primary-btn" disabled={!editable||busy}><Plus size={14}/> Save safety declaration</button></form>
        {safety.map(item=><div className="host-list-row" key={item.id}><span>{item.equipment_type.replaceAll('_',' ')}</span><strong>{item.availability_status}</strong><small>{item.quantity??'—'} · {item.location_area} · {item.location_notes} · Last confirmed {new Date(item.last_confirmed_at).toLocaleDateString()}</small></div>)}
        <label className="property-checkbox"><input type="checkbox" checked={Boolean(property.safety_none_confirmed)} disabled={!editable} onChange={e=>updateProperty('safety_none_confirmed',e.target.checked)}/> I confirm no listed safety equipment applies</label>
        <button className="auth-secondary" onClick={saveProfile} disabled={!editable||busy}><Save size={14}/> Save safety declaration</button>
      </div>}

      {tab==='facilities' && <div className="host-builder-section">
        <h3>Property facilities</h3><form className="property-mini-form" onSubmit={addFacility}>{select('FACILITY TYPE',facilityForm.facility_type,v=>setFacilityForm(s=>({...s,facility_type:v})),FACILITY_TYPES)}{field('FACILITY NAME',facilityForm.name,v=>setFacilityForm(s=>({...s,name:v})),{required:true})}{area('DESCRIPTION',facilityForm.description,v=>setFacilityForm(s=>({...s,description:v})))}{area('RULES / GUEST CONDITIONS',facilityForm.rules,v=>setFacilityForm(s=>({...s,rules:v})))}{select('STATUS',facilityForm.availability_status,v=>setFacilityForm(s=>({...s,availability_status:v})),['available','unavailable','on_request','not_confirmed'])}{field('OPENING HOURS / OPERATING SEASON',facilityForm.opening_hours,v=>setFacilityForm(s=>({...s,opening_hours:v})))}{field('DIMENSIONS / CAPACITY',facilityForm.dimensions,v=>setFacilityForm(s=>({...s,dimensions:v})))}{area('DETAILS (E.G. POOL DEPTH, HEATING, LIFEGUARD, FIREPLACE TYPE, PARKING SPACES, HOUSEKEEPING)',facilityForm.details,v=>setFacilityForm(s=>({...s,details:v})),3)}{field('LOCATION NOTES',facilityForm.location_notes,v=>setFacilityForm(s=>({...s,location_notes:v})))}<button className="primary-btn" disabled={!editable||busy}><Plus size={14}/> Add facility</button></form>
        {facilities.map(item=><div className="host-list-row" key={item.id}><span>{item.name} · {item.facility_type}</span><strong>{item.availability_status}</strong><small>{item.description} {item.rules} · {item.dimensions} · {item.facility_details?.details}</small></div>)}
        <label className="property-checkbox"><input type="checkbox" checked={Boolean(property.facilities_none_confirmed)} disabled={!editable} onChange={e=>updateProperty('facilities_none_confirmed',e.target.checked)}/> No additional property facilities</label><button className="auth-secondary" onClick={saveProfile} disabled={!editable||busy}><Save size={14}/> Save facility declaration</button>
      </div>}

      {tab==='photos' && <div className="host-builder-section">
        <h3>Property and room photographs</h3><p className="muted">Use current, accurate photographs. Every image needs descriptive alt text and usage-rights confirmation. Original files are retained privately; an optimised WebP preview is generated. Malware scanning is not yet connected, so uploads remain private pending human review.</p>
        <form className="property-mini-form" onSubmit={uploadMedia}>
          {select('PHOTO CATEGORY',mediaForm.media_category,v=>setMediaForm(s=>({...s,media_category:v})),['exterior','reception','lounge','kitchen','dining','interior','room','bathroom','amenity','facility','safety','pool','fireplace','garden','parking','view','surroundings','nearby_area'])}
          {['room','bathroom'].includes(mediaForm.media_category)&&select('ROOM TYPE',mediaForm.room_type_id,v=>setMediaForm(s=>({...s,room_type_id:v})),rooms.map(r=>({value:r.id,label:r.name})))}
          {mediaForm.media_category==='amenity'&&<div className="partner-form-grid">{select('AMENITY',mediaForm.amenity_id,v=>setMediaForm(s=>({...s,amenity_id:v})),catalog.map(a=>({value:a.id,label:a.name})),{required:true})}{select('ROOM TYPE (OPTIONAL)',mediaForm.room_type_id,v=>setMediaForm(s=>({...s,room_type_id:v})),[{value:'',label:'Property-wide amenity'},...rooms.map(r=>({value:r.id,label:r.name}))])}</div>}
          {mediaForm.media_category==='nearby_area'&&select('NEARBY PLACE',mediaForm.nearby_place_id,v=>setMediaForm(s=>({...s,nearby_place_id:v})),nearby.map(item=>({value:item.id,label:item.name})),{required:true})}
          {field('CAPTION',mediaForm.caption,v=>setMediaForm(s=>({...s,caption:v})))}{field('ALT TEXT / IMAGE DESCRIPTION',mediaForm.alt_text,v=>setMediaForm(s=>({...s,alt_text:v})),{required:true})}
          <label className="property-checkbox"><input type="checkbox" checked={mediaForm.rights_confirmed} onChange={e=>setMediaForm(s=>({...s,rights_confirmed:e.target.checked}))}/> I own this image or have permission to use it in this listing.</label>
          <label className="auth-input"><span>IMAGE FILE (JPG, PNG OR WEBP · MAX 10 MB)</span><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>setMediaForm(s=>({...s,file:e.target.files?.[0]||null}))} required/></label>
          <button className="primary-btn" disabled={!editable||busy||!mediaForm.file||!mediaForm.rights_confirmed||(mediaForm.media_category==='nearby_area'&&!mediaForm.nearby_place_id)||(mediaForm.media_category==='amenity'&&!mediaForm.amenity_id)}><ImagePlus size={15}/> {busy?'Uploading and optimising…':'Upload photo'}</button>
        </form>
        <div className="host-media-grid">{media.map(item=><article className="host-media-card" key={item.id}>{signedMedia[item.id]&&<img src={signedMedia[item.id]} alt={item.alt_text}/>}<strong>{item.media_category.replaceAll('_',' ')}</strong><small>{item.caption||item.alt_text}</small><small>{item.moderation_status}{item.is_cover?' · Cover photo':''} · Rights {item.rights_confirmed?'confirmed':'not confirmed'}</small><div className="host-media-actions"><button className="auth-secondary" onClick={()=>moveMedia(item,-1)} disabled={!editable||busy}>Move earlier</button><button className="auth-secondary" onClick={()=>moveMedia(item,1)} disabled={!editable||busy}>Move later</button></div>{!item.room_type_id&&<button className="auth-secondary" onClick={()=>markCover(item)} disabled={!editable||busy}>Set as cover</button>}<button className="auth-secondary" onClick={()=>removeMedia(item)} disabled={!editable||busy}><Trash2 size={13}/> Remove</button></article>)}</div>
      </div>}

      {tab==='nearby' && <div className="host-builder-section">
        <h3>What's nearby?</h3><p className="muted">Distances entered by hosts are labelled as host supplied. They are not platform verified.</p>
        <form className="property-mini-form" onSubmit={addNearby}>{field('PLACE NAME',nearbyForm.name,v=>setNearbyForm(s=>({...s,name:v})),{required:true})}{select('CATEGORY',nearbyForm.category,v=>setNearbyForm(s=>({...s,category:v})),NEARBY_TYPES)}<div className="partner-form-grid">{field('DISTANCE',nearbyForm.distance_value,v=>setNearbyForm(s=>({...s,distance_value:v})),{type:'number',min:0,step:'0.01'})}{select('DISTANCE UNIT',nearbyForm.distance_unit,v=>setNearbyForm(s=>({...s,distance_unit:v})),['m','km'])}{field('TRAVEL TIME (MINUTES)',nearbyForm.travel_time_minutes,v=>setNearbyForm(s=>({...s,travel_time_minutes:v})),{type:'number',min:0})}{select('TRAVEL MODE',nearbyForm.travel_mode,v=>setNearbyForm(s=>({...s,travel_mode:v})),['walking','driving','public_transport'])}</div>{field('ADDRESS (OPTIONAL)',nearbyForm.address,v=>setNearbyForm(s=>({...s,address:v})))}<div className="partner-form-grid">{field('MAP LATITUDE (OPTIONAL)',nearbyForm.latitude,v=>setNearbyForm(s=>({...s,latitude:v})),{type:'number',step:'any'})}{field('MAP LONGITUDE (OPTIONAL)',nearbyForm.longitude,v=>setNearbyForm(s=>({...s,longitude:v})),{type:'number',step:'any'})}</div>{area('DESCRIPTION / WHY GUESTS MAY VISIT',nearbyForm.description,v=>setNearbyForm(s=>({...s,description:v})))}<button className="primary-btn" disabled={!editable||busy}><MapPin size={14}/> Add nearby place</button></form>
        {nearby.map(item=><div className="host-list-row" key={item.id}><span>{item.name} · {item.category}</span><strong>{item.distance_value?item.distance_value+' '+item.distance_unit:'Distance not supplied'}</strong><small>{item.distance_source.replaceAll('_',' ')} · {item.travel_time_minutes?item.travel_time_minutes+' min '+item.travel_mode:''} · {item.description}</small><button className="auth-secondary" onClick={()=>removeNearby(item)} disabled={!editable||busy}><Trash2 size={13}/> Remove</button></div>)}
        <label className="property-checkbox"><input type="checkbox" checked={Boolean(property.nearby_none_confirmed)} disabled={!editable} onChange={e=>updateProperty('nearby_none_confirmed',e.target.checked)}/> No nearby places to list</label><button className="auth-secondary" onClick={saveProfile} disabled={!editable||busy}><Save size={14}/> Save nearby declaration</button>
      </div>}

      {tab==='preview' && <div className="host-builder-section">
        <h3>Completion checklist</h3><div className="host-checklist">{checklist.map(([label,done])=><div key={label}><span>{done?<CheckCircle2 size={17}/>:<span className="host-check-empty"/>}{label}</span><strong>{done?'Complete':'Required'}</strong></div>)}</div>
        <button className="auth-secondary" onClick={()=>setPreview(true)}><Eye size={15}/> Preview guest listing</button>
        <button className="primary-btn" onClick={submit} disabled={!editable||busy||completion!==checklist.length}><Send size={15}/> Submit for verification</button>
      </div>}

      {preview && <div className="host-preview-overlay"><section className="host-preview-panel">
        <button className="auth-secondary" onClick={()=>setPreview(false)}>Close preview</button>
        <div className="eyebrow">GUEST LISTING PREVIEW</div>
        <h2>{property.name}</h2>
        {property.short_summary&&<p><strong>{property.short_summary}</strong></p>}
        <p>{[property.suburb,property.city,property.province,property.country_code].filter(Boolean).join(', ')}</p>
        {!property.hide_exact_address_until_booking&&<p>{[property.address_line_1,property.address_line_2,property.postal_code].filter(Boolean).join(', ')}</p>}
        {!property.hide_exact_address_until_booking&&property.latitude!=null&&property.longitude!=null&&<p><a href={'https://www.google.com/maps/search/?api=1&query='+property.latitude+','+property.longitude} target="_blank" rel="noreferrer">View property map pin</a></p>}
        {property.hide_exact_address_until_booking&&<p className="muted">The exact street address and map pin are shared after booking.</p>}
        {property.landmark&&<p>Directions / landmark: {property.landmark}</p>}
        <p>{property.description}</p>
        <p>Check-in {property.check_in_time} · Check-out {property.check_out_time} · {property.operating_status?.replaceAll('_',' ')}</p>
        {property.target_guest_types?.length>0&&<p>Suitable for: {property.target_guest_types.join(', ')}</p>}
        {property.languages_spoken?.length>0&&<p>Languages: {property.languages_spoken.join(', ')}</p>}
        {media.filter(item=>!item.room_type_id&&!item.nearby_place_id&&!['amenity','safety','facility'].includes(item.media_category)).map(item=>signedMedia[item.id]&&<img className="host-preview-image" key={item.id} src={signedMedia[item.id]} alt={item.alt_text}/>)}
        <h3>Property amenities</h3>{propertyAmenities.map(item=><div key={item.id}><p>{catalog.find(a=>a.id===item.amenity_id)?.name||'Amenity'} · {item.availability_status}{item.quantity!=null?' · Qty '+item.quantity:''}</p>{media.filter(photo=>photo.amenity_id===item.amenity_id&&!photo.room_type_id).map(photo=>signedMedia[photo.id]&&<img className="host-preview-image" key={photo.id} src={signedMedia[photo.id]} alt={photo.alt_text}/>)}</div>)}
        <h3>Rooms and beds</h3>
        {rooms.map(room=><article key={room.id}>
          <strong>{room.name}</strong>
          <p>{room.room_kind==='dormitory'?'Shared dormitory':'Private room'} · {room.pricing_unit==='bed'?'Priced per bed':'Priced per room'} · {room.room_area} {room.area_unit} · {room.room_length} × {room.room_width} {room.dimension_unit}</p>
          <p>{room.max_adults} adults · {room.max_children} children · {room.bathroom_type} bathroom · {room.bathroom_count} bathroom(s)</p>
          {room.gender_policy!=='not_applicable'&&<p>Dormitory policy: {room.gender_policy.replaceAll('_',' ')}</p>}
          {room.locker_security_notes&&<p>Locker/security arrangements: {room.locker_security_notes}</p>}
          <p>Beds: {units.filter(unit=>unit.room_type_id===room.id).flatMap(unit=>beds.filter(bed=>bed.room_unit_id===unit.id)).map(bed=>bed.bed_type.replaceAll('_',' ')+(bed.bunk_position!=='not_bunk'?' ('+bed.bunk_frame_label+' '+bed.bunk_position+')':'')+(bed.bed_length_cm&&bed.bed_width_cm?' '+bed.bed_length_cm+'×'+bed.bed_width_cm+' cm':'' )).join(', ')}</p>
          <p>{roomAmenities.filter(item=>item.room_type_id===room.id).map(item=>(catalog.find(a=>a.id===item.amenity_id)?.name||'Amenity')+' · '+item.availability_status).join(', ')}</p>
          {room.accessibility_notes&&<p>Accessibility: {room.accessibility_notes}</p>}
          {media.filter(item=>item.room_type_id===room.id&&['room','bathroom','amenity'].includes(item.media_category)).map(item=>signedMedia[item.id]&&<img className="host-preview-image" key={item.id} src={signedMedia[item.id]} alt={item.alt_text}/>)}
        </article>)}
        <h3>Facilities</h3>{facilities.map(item=><p key={item.id}>{item.name}: {item.description} {item.rules} {item.dimensions?' · '+item.dimensions:''} {item.facility_details?.details} {item.opening_hours?' · '+item.opening_hours:''}</p>)}{media.filter(item=>item.media_category==='facility').map(item=>signedMedia[item.id]&&<img className="host-preview-image" key={item.id} src={signedMedia[item.id]} alt={item.alt_text}/>)}
        <h3>Safety and emergency information</h3><p className="muted">Host declarations are factual disclosures, not independent safety or compliance certification.</p>
        {safety.map(item=><div key={item.id}><p>{item.equipment_type.replaceAll('_',' ')} · {item.availability_status} · Qty {item.quantity??'—'} · {item.location_area} · {item.location_notes} · {item.equipment_details}</p>{item.evidence_media_id&&signedMedia[item.evidence_media_id]&&<img className="host-preview-image" src={signedMedia[item.evidence_media_id]} alt="Safety equipment evidence"/>}</div>)}
        <h3>Guest policies</h3>
        <p>Smoking: {property.smoking_policy?.replaceAll('_',' ')} · Pets: {property.pets_policy?.replaceAll('_',' ')} · Children: {property.children_policy?.replaceAll('_',' ')} · Parking: {property.parking_policy?.replaceAll('_',' ')}</p>
        {property.minimum_guest_age!=null&&<p>Minimum guest age: {property.minimum_guest_age}</p>}
        {property.reception_hours&&<p>Reception hours: {property.reception_hours}</p>}
        {property.quiet_hours&&<p>Quiet hours: {property.quiet_hours}</p>}
        <p>{property.guest_rules}</p><p>Cancellation: {property.cancellation_policy}</p>
        <h3>What's nearby</h3>
        {nearby.map(item=><div key={item.id}><p>{item.name} · {item.category} · {item.distance_value} {item.distance_unit} (host supplied; estimates may vary) {item.latitude!=null&&item.longitude!=null&&<a href={'https://www.google.com/maps/search/?api=1&query='+item.latitude+','+item.longitude} target="_blank" rel="noreferrer"> · Map</a>}</p>{media.filter(photo=>photo.nearby_place_id===item.id).map(photo=>signedMedia[photo.id]&&<img className="host-preview-image" key={photo.id} src={signedMedia[photo.id]} alt={photo.alt_text}/>)}</div>)}
        <p>Guest support: {property.guest_support_email||''} {property.guest_support_phone||''} · Payment methods: {(property.payment_methods||[]).join(', ')}</p>
        <p className="muted">Nearby places are host-supplied and do not imply an Isleepright partnership.</p>
        <p className="muted">Preview only. The listing is not searchable or bookable until verified and approved.</p>
        <p className="muted">Click Confirm preview and accuracy only after checking all details.</p>
        <button className="primary-btn" onClick={confirmPreview} disabled={!editable||busy}>Confirm preview and accuracy</button>
      </section></div>}
      <div className="host-builder-footer"><span><ShieldCheck size={15}/> Draft changes are private until approval.</span><span>{completion}/{checklist.length} complete</span></div>
    </section>
  );
}
