import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

export function LiveSearchResults({ results, loading, error, checkIn, checkOut, guests, query, searched, onSelect, onBack }) {
  const nights = checkIn && checkOut
    ? Math.max(0, Math.round((new Date(`${checkOut}T00:00:00Z`) - new Date(`${checkIn}T00:00:00Z`)) / 86400000))
    : 0;

  return (
    <main className="page-wrap live-search-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Back</button>
      <div className="page-heading">
        <div className="eyebrow">LIVE AVAILABILITY SEARCH</div>
        <h1>Available stays in <em>{query || 'South Africa'}.</em></h1>
        <p>Verified property listings and current room availability from the iSleepRight marketplace.</p>
      </div>
      <div className="live-search-summary">
        <span><CalendarDays size={15}/> {checkIn} → {checkOut} · {nights} nights</span>
        <span><BedDouble size={15}/> {guests}</span>
      </div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      {loading && <div className="live-search-empty">Checking verified properties and room inventory…</div>}
      {!loading && searched && results.length === 0 && !error && (
        <div className="live-search-empty"><MapPin size={26}/><h3>No available verified stays found</h3><p>Try another destination or dates. Only approved listings with available inventory and published rates appear here.</p></div>
      )}
      {!loading && results.length > 0 && (
        <>
          <div className="results-toolbar"><strong>{results.length} available room options</strong><span>Prices are totals for the selected stay.</span></div>
          <div className="live-stay-grid">
            {results.map(result => (
              <article className="live-stay-card" key={`${result.property_id}-${result.room_type_id}-${result.rate_plan_id}`}>
                <div className="live-stay-placeholder"><ShieldCheck size={24}/><span>Verified listing</span></div>
                <div className="live-stay-content">
                  <div className="eyebrow">{String(result.property_type || 'STAY').replaceAll('_', ' ').toUpperCase()}</div>
                  <h3>{result.property_name}</h3>
                  <p className="live-stay-location"><MapPin size={14}/> {[result.city, result.province].filter(Boolean).join(', ')}</p>
                  <div className="live-stay-room"><BedDouble size={15}/><span>{result.room_type_name} · {result.rate_plan_name}</span></div>
                  <div className="live-stay-price"><strong>{result.currency} {Number(result.total_amount).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong><span>total for {nights} nights</span></div>
                  <div className="live-stay-availability"><CheckCircle2 size={14}/> {result.available_rooms} room{result.available_rooms === 1 ? '' : 's'} available per night</div>
                  <button className="primary-btn full" onClick={() => onSelect(result)}>View stay details <ArrowRight size={15}/></button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      {!searched && !loading && <div className="live-search-empty"><p>Enter a destination and dates, then search for verified availability.</p></div>}
    </main>
  );
}

export function LivePropertyPage({ property, checkIn, checkOut, guests, onBack, onBook }) {
  const [details, setDetails] = useState(null);
  const [roomDetails, setRoomDetails] = useState(null);
  const [location, setLocation] = useState(null);
  const [media, setMedia] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [safety, setSafety] = useState([]);
  const [nearby, setNearby] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const client = getSupabaseClient();

  useEffect(() => {
    if (!property?.property_id || !client) return;
    let active = true;
    const load = async () => {
      setDetailsLoading(true); setDetailsError('');
      try {
        const [locationResult, propertyResult, roomDetailsResult, mediaResult, propertyAmenities, roomAmenities, facilityResult, safetyResult, nearbyResult] = await Promise.all([
          client.rpc('get_public_property_location',{p_property_id:property.property_id}).maybeSingle(),
          client.from('properties').select('short_summary,check_in_time,check_out_time,reception_hours,quiet_hours,age_restrictions,smoking_policy,pets_policy,children_policy,parking_details').eq('id',property.property_id).maybeSingle(),
          client.rpc('get_public_room_details',{p_room_type_id:property.room_type_id}),
          client.from('property_media').select('id,storage_path,category,caption,alt_text,is_cover,sort_order').eq('property_id',property.property_id).eq('moderation_status','approved').order('sort_order'),
          client.from('property_amenities').select('amenity_catalog(display_name,category)').eq('property_id',property.property_id).eq('availability_status','available'),
          client.from('room_amenities').select('amenity_catalog(display_name,category)').eq('room_type_id',property.room_type_id).eq('availability_status','available'),
          client.from('property_facilities').select('id,name,facility_type,description,rules,opening_hours,availability_status').eq('property_id',property.property_id).eq('availability_status','available'),
          client.from('property_safety_declarations').select('id,feature_type,status,location_notes,details').eq('property_id',property.property_id),
          client.from('property_nearby_places').select('id,name,category,distance_value,distance_unit,description').eq('property_id',property.property_id),
        ]);
        const firstError = locationResult.error || propertyResult.error || roomDetailsResult.error || mediaResult.error || propertyAmenities.error || roomAmenities.error || facilityResult.error || safetyResult.error || nearbyResult.error;
        if (firstError) throw firstError;
        const photoRows = mediaResult.data || [];
        const photoLinks = await Promise.all(photoRows.map(async item => {
          const { data, error } = await client.storage.from('property-media').createSignedUrl(item.storage_path,3600);
          return {...item,url:error ? null : data?.signedUrl || null};
        }));
        if (!active) return;
        setLocation(locationResult.data || null);
        setDetails(propertyResult.data || null);
        setRoomDetails(roomDetailsResult.data || null);
        setMedia(photoLinks.filter(item=>item.url));
        setAmenities([...(propertyAmenities.data||[]),...(roomAmenities.data||[])].map(item=>item.amenity_catalog?.display_name).filter(Boolean));
        setFacilities(facilityResult.data || []);
        setSafety(safetyResult.data || []);
        setNearby(nearbyResult.data || []);
      } catch (err) {
        if (active) setDetailsError(err?.message || 'Listing details could not be loaded.');
      } finally { if (active) setDetailsLoading(false); }
    };
    load();
    return () => { active = false; };
  }, [property?.property_id, property?.room_type_id, client]);

  if (!property) return null;
  const nights = Math.max(0, Math.round((new Date(`${checkOut}T00:00:00Z`) - new Date(`${checkIn}T00:00:00Z`)) / 86400000));
  const cover = media.find(item=>item.is_cover) || media[0];
  return (
    <main className="page-wrap live-property-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Back to search results</button>
      <div className="live-property-heading">
        <div className="eyebrow">VERIFIED ACCOMMODATION LISTING</div>
        <h1>{property.property_name}</h1>
        <p><MapPin size={15}/> {[location?.suburb,property.city,property.province].filter(Boolean).join(', ')}</p>
        {location?.address_line_1 && <p className="live-property-exact-address">{[location.address_line_1,location.address_line_2,location.postal_code].filter(Boolean).join(', ')}</p>}
      </div>
      <div className="live-property-layout">
        <section className="live-property-info">
          {media.length ? <div className="live-property-gallery">
            {cover && <img className="live-property-cover" src={cover.url} alt={cover.alt_text||property.property_name}/>}
            <div className="live-property-thumbnails">{media.filter(item=>item.id!==cover?.id).slice(0,5).map(item=><img key={item.id} src={item.url} alt={item.alt_text||item.caption||'Property photo'}/>)}</div>
          </div> : <div className="live-property-placeholder"><ShieldCheck size={30}/><span>Verified property listing</span><small>{detailsLoading?'Loading approved property photos…':'Property photos will appear after partner media review.'}</small></div>}
          {detailsError && <div className="auth-error" role="alert">{detailsError}</div>}
          <h2>About this property</h2>
          <p>{details?.short_summary || property.description || 'The accommodation provider has not added a description yet.'}</p>
          <div className="live-stay-room"><BedDouble size={16}/><span>{property.room_type_name} · {property.rate_plan_name}</span></div>
          {roomDetails && <section className="live-property-room-details">
            <h3>Room details</h3>
            {roomDetails.description && <p>{roomDetails.description}</p>}
            <p>{String(roomDetails.room_kind||'room').replaceAll('_',' ')} · {roomDetails.room_area_m2 ? `${roomDetails.room_area_m2} m²` : 'Size not supplied'}</p>
            <p>Capacity: up to {roomDetails.max_adults} adults and {roomDetails.max_children} children</p>
            <p>Bathroom: {String(roomDetails.bathroom_type||'not confirmed').replaceAll('_',' ')}</p>
            <p>Pricing basis: {String(roomDetails.pricing_unit||'per_room').replaceAll('_',' ')}</p>
            <p>{roomDetails.active_unit_count} active physical room units</p>
            {roomDetails.beds?.length>0 && <div><strong>Bed configuration</strong>{roomDetails.beds.map((bed,index)=><p key={index}>{bed.quantity} × {String(bed.bed_type).replaceAll('_',' ')} · {String(bed.bunk_level).replaceAll('_',' ')}{bed.length_cm&&bed.width_cm? ` · ${bed.length_cm} × ${bed.width_cm} cm`:''}</p>)}</div>}
          </section>}
          {amenities.length>0&&<><h3>Available amenities</h3><div className="live-property-chip-list">{[...new Set(amenities)].map(name=><span key={name}>{name}</span>)}</div></>}
          {facilities.length>0&&<><h3>Facilities</h3>{facilities.map(item=><p key={item.id}><strong>{item.name}</strong>{item.description? ` · ${item.description}`:''}{item.opening_hours? ` · ${item.opening_hours}`:''}</p>)}</>}
          {(details?.check_in_time||details?.check_out_time||details?.quiet_hours||details?.smoking_policy||details?.pets_policy||details?.children_policy||details?.parking_details)&&<><h3>Guest policies</h3><div className="live-property-policies">
            {details?.check_in_time&&<p>Check-in: {String(details.check_in_time).slice(0,5)}</p>}
            {details?.check_out_time&&<p>Check-out: {String(details.check_out_time).slice(0,5)}</p>}
            {details?.quiet_hours&&<p>Quiet hours: {details.quiet_hours}</p>}
            {details?.smoking_policy&&<p>Smoking: {details.smoking_policy.replaceAll('_',' ')}</p>}
            {details?.pets_policy&&<p>Pets: {details.pets_policy.replaceAll('_',' ')}</p>}
            {details?.children_policy&&<p>Children: {details.children_policy.replaceAll('_',' ')}</p>}
            {details?.parking_details&&<p>Parking: {details.parking_details}</p>}
          </div></>}
          {safety.length>0&&<><h3>Safety information</h3>{safety.map(item=><p key={item.id}>{item.feature_type.replaceAll('_',' ')} · {item.status.replaceAll('_',' ')}{item.location_notes? ` · ${item.location_notes}`:''}</p>)}<p className="muted">Safety information is provided by the host and is not an independent certification or inspection.</p></>}
          {nearby.length>0&&<><h3>Nearby places</h3>{nearby.map(item=><p key={item.id}><MapPin size={13}/> {item.name} · {item.distance_value??'—'} {item.distance_unit}</p>)}</>}
          <div className="live-property-assurance"><ShieldCheck size={17}/><span>This listing has passed iSleepRight property review. Availability and rates are retrieved from the marketplace database.</span></div>
        </section>
        <aside className="live-property-booking">
          <div className="eyebrow">YOUR SELECTED STAY</div>
          <div className="live-booking-total">{property.currency} {Number(property.total_amount).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <span className="muted">Total for {nights} nights</span>
          <div className="live-booking-row"><span>Check-in</span><strong>{checkIn}</strong></div>
          <div className="live-booking-row"><span>Check-out</span><strong>{checkOut}</strong></div>
          <div className="live-booking-row"><span>Guests</span><strong>{guests}</strong></div>
          <div className="live-booking-row"><span>Available rooms</span><strong>{property.available_rooms}</strong></div>
          <div className="booking-note"><ShieldCheck size={17}/><span>Availability and pricing are live. Your room is reserved only after you create a time-limited hold; payment is available only in an explicitly enabled test environment.</span></div>
          <button className="primary-btn full" onClick={onBook}>Continue to reservation <ArrowRight size={15}/></button>
        </aside>
      </div>
    </main>
  );
}
