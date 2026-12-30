import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';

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
  if (!property) return null;
  const nights = Math.max(0, Math.round((new Date(`${checkOut}T00:00:00Z`) - new Date(`${checkIn}T00:00:00Z`)) / 86400000));
  return (
    <main className="page-wrap live-property-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Back to search results</button>
      <div className="live-property-heading">
        <div className="eyebrow">VERIFIED ACCOMMODATION LISTING</div>
        <h1>{property.property_name}</h1>
        <p><MapPin size={15}/> {[property.city, property.province].filter(Boolean).join(', ')}</p>
      </div>
      <div className="live-property-layout">
        <section className="live-property-info">
          <div className="live-property-placeholder"><ShieldCheck size={30}/><span>Verified property listing</span><small>Property photos will appear after partner media review is enabled.</small></div>
          <h2>About this property</h2>
          <p>{property.description || 'The accommodation provider has not added a description yet.'}</p>
          <div className="live-stay-room"><BedDouble size={16}/><span>{property.room_type_name} · {property.rate_plan_name}</span></div>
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
