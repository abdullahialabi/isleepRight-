import { useEffect, useState } from 'react';
import { ArrowLeft, FileText, Image, MapPin, ShieldCheck } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

export default function HostListingReviewDetails({ property, onClose }) {
  const client=getSupabaseClient();
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);

  useEffect(()=>{
    let active=true;
    const load=async()=>{
      setLoading(true);setError('');
      try{
        const id=property.id;
        const queries=await Promise.all([
          client.from('room_types').select('*').eq('property_id',id).order('created_at'),
          client.from('property_buildings').select('*').eq('property_id',id),
          client.from('room_units').select('*').eq('property_id',id),
          client.from('property_amenities').select('*').eq('property_id',id),
          client.from('property_facilities').select('*').eq('property_id',id),
          client.from('property_safety_declarations').select('*').eq('property_id',id),
          client.from('property_media').select('*').eq('property_id',id).order('sort_order'),
          client.from('host_verification_documents').select('*').eq('property_id',id),
          client.from('nearby_places').select('*').eq('property_id',id),
          client.from('amenity_catalog').select('id,name,category'),
          client.from('room_amenities').select('*'),
          client.from('host_terms_acceptances').select('user_id,terms_version,privacy_version,accepted_at').eq('property_id',id),
          client.from('property_verification_events').select('event_type,reason,created_at,actor_user_id').eq('property_id',id).order('created_at',{ascending:false}),
        ]);
        const failed=queries.find(q=>q.error);if(failed)throw failed.error;
        const [rooms,buildings,units,amenities,facilities,safety,media,documents,nearby,catalog,roomAmenities,consents,events]=queries.map(q=>q.data||[]);
        const unitIds=units.map(u=>u.id);
        const bedsResult=unitIds.length?await client.from('room_beds').select('*').in('room_unit_id',unitIds):{data:[],error:null};
        if(bedsResult.error)throw bedsResult.error;
        const mediaUrls=await Promise.all(media.map(async item=>{
          const {data:result}=await client.storage.from('property-media').createSignedUrl(item.optimized_storage_path||item.storage_path,900);
          return [item.id,result?.signedUrl||''];
        }));
        const documentUrls=await Promise.all(documents.map(async item=>{
          const {data:result}=await client.storage.from('host-verification').createSignedUrl(item.storage_path,900);
          return [item.id,result?.signedUrl||''];
        }));
        if(active)setData({rooms,buildings,units,beds:bedsResult.data||[],amenities,facilities,safety,media,documents,nearby,catalog,roomAmenities:roomAmenities.filter(item=>rooms.some(room=>room.id===item.room_type_id)),consents,events,mediaUrls:Object.fromEntries(mediaUrls),documentUrls:Object.fromEntries(documentUrls)});
      }catch(e){if(active)setError(e?.message||'Listing evidence could not be loaded.');}
      finally{if(active)setLoading(false);}
    };
    load();
    return()=>{active=false;};
  },[property.id]);

  if(loading)return <section className="admin-ops-panel"><p>Loading complete listing and evidence…</p></section>;
  if(error)return <section className="admin-ops-panel"><div className="auth-error">{error}</div><button className="auth-secondary" onClick={onClose}>Close</button></section>;
  if(!data)return null;
  const {rooms,buildings,units,beds,amenities,facilities,safety,media,documents,nearby,catalog,roomAmenities,consents,events,mediaUrls,documentUrls}=data;
  return <section className="admin-ops-panel host-review-details">
    <div className="partner-workspace-section-title"><div><div className="eyebrow">FULL LISTING REVIEW</div><h2>{property.name}</h2><p>{[property.city,property.province].filter(Boolean).join(', ')} · {property.property_type}</p></div><button className="auth-secondary" onClick={onClose}><ArrowLeft size={15}/> Back to review queue</button></div>
    <h3>Property identity and policies</h3>
    <p><strong>{property.short_summary}</strong></p><p>{property.description}</p>
    <p>Legal / business name: {property.legal_business_name||'Not supplied'} · Operating status: {property.operating_status}</p>
    <p>Exact address hidden from guests until booking: {property.hide_exact_address_until_booking?'Yes':'No'}</p>
    <p>Landmark / directions: {property.landmark||'Not supplied'} · Reception: {property.reception_hours||'Not supplied'} · Quiet hours: {property.quiet_hours||'Not supplied'}</p>
    <p>Target guests: {(property.target_guest_types||[]).join(', ')||'Not supplied'} · Languages: {(property.languages_spoken||[]).join(', ')||'Not supplied'}</p>
    <p>Smoking: {property.smoking_policy} · Pets: {property.pets_policy} · Children: {property.children_policy} · Parking: {property.parking_policy} · Minimum age: {property.minimum_guest_age??'Not set'}</p>
    <p>Payment methods: {(property.payment_methods||[]).join(', ')}</p>
    <p>Host contact: {property.email||'—'} / {property.phone||'—'} · Guest support: {property.guest_support_email||'—'} / {property.guest_support_phone||'—'}</p>
    <p>Emergency contact: {property.emergency_contact_name||'—'} {property.emergency_contact_phone||'—'} · On-site contact: {property.onsite_contact_name||'—'} {property.onsite_contact_phone||'—'}</p>
    <p>Accessibility: {property.accessibility_notes||'Not supplied'} · Emergency instructions: {property.host_emergency_instructions||'Not supplied'}</p>
    <p><MapPin size={14}/> {[property.address_line_1,property.address_line_2,property.suburb,property.city,property.province,property.postal_code,property.country_code].filter(Boolean).join(', ')}</p>
    {property.latitude!=null&&property.longitude!=null&&<p><a href={'https://www.google.com/maps/search/?api=1&query='+property.latitude+','+property.longitude} target="_blank" rel="noreferrer">Open property map pin</a></p>}
    <p>Check-in: {property.check_in_time||'Not supplied'} · Check-out: {property.check_out_time||'Not supplied'}</p>
    <p>Guest rules: {property.guest_rules||'Not supplied'}</p><p>Cancellation: {property.cancellation_policy||'Not supplied'}</p>
    <h3>Host terms and privacy consent</h3>{consents.map(item=><p key={item.user_id+item.accepted_at}>Terms {item.terms_version} · Privacy {item.privacy_version} · Accepted {new Date(item.accepted_at).toLocaleString()}</p>)}
    <h3><FileText size={16}/> Host identity and authority documents</h3>
    {documents.map(doc=><div className="host-document-row" key={doc.id}><span>{doc.original_filename} · {doc.document_type}</span><strong>{doc.review_status}</strong>{documentUrls[doc.id]&&<a href={documentUrls[doc.id]} target="_blank" rel="noreferrer">Secure view</a>}</div>)}
    <h3>Buildings, room types and physical inventory</h3>
    {buildings.map(item=><p key={item.id}>{item.name} · {item.floors||'—'} floors</p>)}
    {rooms.map(room=><article className="host-room-card" key={room.id}>
      <strong>{room.name}</strong><p>{room.room_kind} · {room.pricing_unit} · {room.room_area} {room.area_unit} · {room.room_length} × {room.room_width} {room.dimension_unit} · {room.bathroom_type} bathroom · {room.max_adults} adults / {room.max_children} children · {room.gender_policy}</p>{room.locker_security_notes&&<p>Locker/security: {room.locker_security_notes}</p>}{room.capacity_override_note&&<p>Occupancy override ({room.capacity_override_status}): {room.capacity_override_note}</p>}
      {units.filter(unit=>unit.room_type_id===room.id).map(unit=><p key={unit.id}>{unit.unit_label}: {beds.filter(bed=>bed.room_unit_id===unit.id).map(bed=>bed.bed_type+' '+(bed.bunk_position!=='not_bunk'?bed.bunk_frame_label+' '+bed.bunk_position+' berth':'')+(bed.bed_length_cm&&bed.bed_width_cm?' '+bed.bed_length_cm+'×'+bed.bed_width_cm+' cm':'')).join(', ')}</p>)}
    </article>)}
    <h3>Amenities</h3>
    {amenities.map(item=><p key={item.id}>{catalog.find(a=>a.id===item.amenity_id)?.name||'Amenity'} · {item.availability_status}{item.quantity!=null?' · Qty '+item.quantity:''} · {item.notes}</p>)}
    <h3>Room amenities</h3>{roomAmenities.map(item=><p key={item.id}>{rooms.find(room=>room.id===item.room_type_id)?.name} · {catalog.find(a=>a.id===item.amenity_id)?.name||'Amenity'} · {item.availability_status}{item.quantity!=null?' · Qty '+item.quantity:''} · {item.notes}</p>)}
    <h3>Facilities</h3>{facilities.map(item=><p key={item.id}>{item.name} · {item.availability_status} · {item.description} · Dimensions: {item.dimensions} · Hours: {item.opening_hours} · Details: {item.facility_details?.details} · Rules: {item.rules}</p>)}
    <h3>Safety declarations</h3><p className="muted">Host declarations only; they are not independently certified by this record.</p>{safety.map(item=><p key={item.id}>{item.equipment_type} · {item.availability_status} · Qty {item.quantity??'—'} · {item.location_area} · {item.location_notes} · Inspection {item.inspection_date||'not recorded'} · Last confirmed {item.last_confirmed_at?new Date(item.last_confirmed_at).toLocaleDateString():'not recorded'} · {item.equipment_details} {item.cctv_coverage_areas?.length?'CCTV coverage: '+item.cctv_coverage_areas.join(', '):''} {item.evidence_media_id&&mediaUrls[item.evidence_media_id]&&<a href={mediaUrls[item.evidence_media_id]} target="_blank" rel="noreferrer">Evidence photo</a>}</p>)}
    <h3><Image size={16}/> Photographs and media</h3>
    <div className="host-media-grid">{media.map(item=><article className="host-media-card" key={item.id}>{mediaUrls[item.id]&&<img src={mediaUrls[item.id]} alt={item.alt_text}/>}<strong>{item.media_category} {item.is_cover?'· Cover':''}</strong><small>{item.caption||item.alt_text}</small><small>Moderation: {item.moderation_status} · Usage rights: {item.rights_confirmed?'confirmed':'not confirmed'}</small></article>)}</div>
    <h3>Nearby places</h3>{nearby.map(item=><p key={item.id}>{item.name} · {item.category} · {item.distance_value??'—'} {item.distance_unit||''} · {item.distance_source.replaceAll('_',' ')} {item.latitude!=null&&item.longitude!=null&&<a href={'https://www.google.com/maps/search/?api=1&query='+item.latitude+','+item.longitude} target="_blank" rel="noreferrer"> · Map</a>}</p>)}
    <h3>Verification history</h3>{events.length?events.map((event,index)=><p key={index}>{new Date(event.created_at).toLocaleString()} · {event.event_type.replaceAll('_',' ')} · {event.reason||'No note'}</p>):<p className="muted">No previous verification events.</p>}
    <div className="booking-note"><ShieldCheck size={17}/> Check the evidence, identity documents and actual photographs before making a verification decision.</div>
  </section>;
}
