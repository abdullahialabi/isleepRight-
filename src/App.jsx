import { useEffect, useMemo, useState } from 'react';
import logo from '../i seleep right logo_edited.jpg';
import AuthPage from './components/AuthPage.jsx';
import PatientDashboard from './components/PatientDashboard.jsx';
import PartnerApplicationPage from './components/PartnerApplicationPage.jsx';
import AdminApplicationsPage from './components/AdminApplicationsPage.jsx';
import PartnerWorkspacePage from './components/PartnerWorkspacePage.jsx';
import GuestBookingsPage from './components/GuestBookingsPage.jsx';
import GuestCheckoutPage from './components/GuestCheckoutPage.jsx';
import PaymentReturnPage from './components/PaymentReturnPage.jsx';
import { LiveSearchResults, LivePropertyPage } from './components/LiveSearchPages.jsx';
import { getSupabaseClient } from './lib/supabase.js';
import { Search, MapPin, CalendarDays, Users, ShieldCheck, Heart, Star, ArrowRight, Menu, X, BedDouble, Wifi, Waves, Car, Coffee, CheckCircle2, LayoutDashboard, Building2, CalendarCheck, CreditCard, TrendingUp, Bell, SlidersHorizontal, ChevronDown } from 'lucide-react';

const stays = [
  { id: 1, name: 'The Bay House', place: 'Sea Point, Cape Town', type: 'Boutique hotel', price: 1850, rating: 4.9, reviews: 128, tag: 'Guest favourite', image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=85', features: ['Ocean view', 'Pool', 'Breakfast'] },
  { id: 2, name: 'The Olive Courtyard', place: 'Franschhoek, Western Cape', type: 'Guest house', price: 1420, rating: 4.8, reviews: 86, tag: 'Great for couples', image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=85', features: ['Garden', 'Free parking', 'Wi-Fi'] },
  { id: 3, name: 'Urban Nest Sandton', place: 'Sandton, Johannesburg', type: 'Apartment', price: 1180, rating: 4.7, reviews: 64, tag: 'Work trip ready', image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=85', features: ['Kitchen', 'Workspace', 'Wi-Fi'] },
  { id: 4, name: 'Driftwood Beach Lodge', place: 'Umhlanga, Durban', type: 'Lodge', price: 2100, rating: 4.9, reviews: 102, tag: 'Near the beach', image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=85', features: ['Beach access', 'Pool', 'Restaurant'] },
  { id: 5, name: 'Mountain View Retreat', place: 'Hout Bay, Cape Town', type: 'Guest house', price: 1650, rating: 4.8, reviews: 51, tag: 'Peaceful escape', image: 'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?auto=format&fit=crop&w=1200&q=85', features: ['Mountain view', 'Garden', 'Parking'] },
  { id: 6, name: 'The Copper Loft', place: 'Rosebank, Johannesburg', type: 'Apartment', price: 1320, rating: 4.6, reviews: 43, tag: 'Design-led stay', image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85', features: ['Kitchen', 'Workspace', 'Gym'] }
];

function WhatsAppIcon() {
  return <svg className="whatsapp-mark" viewBox="0 0 32 32" role="img" aria-label="WhatsApp" focusable="false"><path fill="#25D366" d="M16 1.5A14.3 14.3 0 0 0 3.7 23.1L2 30l7.1-1.8A14.5 14.5 0 1 0 16 1.5Z"/><path fill="#fff" d="M23.7 20.6c-.3-.2-2.2-1.1-2.6-1.2-.4-.1-.6-.2-.9.2-.3.4-1 1.2-1.2 1.4-.2.2-.4.3-.8.1-.4-.2-1.6-.6-3-1.9-1.1-1-1.9-2.2-2.1-2.6-.2-.4 0-.6.2-.8l.6-.7c.2-.2.3-.4.4-.6.1-.2 0-.5 0-.7-.1-.2-.9-2.1-1.2-2.8-.3-.7-.6-.6-.9-.6h-.8c-.3 0-.7.1-1 .5-.4.4-1.3 1.3-1.3 3.1s1.3 3.6 1.5 3.9c.2.3 2.6 4 6.3 5.6.9.4 1.6.6 2.2.8.9.3 1.7.2 2.3.1.7-.1 2.2-.9 2.5-1.8.3-.9.3-1.6.2-1.8-.1-.2-.3-.3-.7-.5Z"/></svg>;
}

function App() {
  const isAdminHost = window.location.hostname === 'admin.isleepright.com';
  const isWwwHost = window.location.hostname === 'www.isleepright.com';
  const isAppHost = window.location.hostname === 'app.isleepright.com';
  const hostFlow = new URLSearchParams(window.location.search).get('host') === '1';
  const [page, setPage] = useState(() => isAdminHost ? 'auth' : isAppHost ? (hostFlow ? 'partner-apply' : new URLSearchParams(window.location.search).get('payment') === 'return' ? 'payment-return' : new URLSearchParams(window.location.search).get('auth') === '1' ? 'auth' : 'dashboard') : 'home');
  const [selected, setSelected] = useState(stays[0]);
  const [query, setQuery] = useState('Cape Town');
  const [guests, setGuests] = useState('2 guests');
  const [checkIn, setCheckIn] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [checkOut, setCheckOut] = useState(new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10));
  const [liveResults, setLiveResults] = useState([]);
  const [liveSearchLoading, setLiveSearchLoading] = useState(false);
  const [liveSearchError, setLiveSearchError] = useState('');
  const [liveSearchPerformed, setLiveSearchPerformed] = useState(false);
  const [selectedLive, setSelectedLive] = useState(null);
  const [bookingSelection, setBookingSelection] = useState(null);
  const [filter, setFilter] = useState('All stays');
  const [saved, setSaved] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [authReturnPage, setAuthReturnPage] = useState('home');
  const whatsappSupportNumber = String(import.meta.env.VITE_WHATSAPP_SUPPORT_NUMBER || '+14127697370').replace(/\D/g, '');

  useEffect(() => {
    if (isWwwHost) {
      window.location.replace(`https://isleepright.com${window.location.pathname}${window.location.search}${window.location.hash}`);
    }
  }, [isWwwHost]);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) { setSessionLoading(false); return undefined; }

    let active = true;
    client.auth.getSession().then(({ data }) => {
      if (active) { setSession(data?.session ?? null); setSessionLoading(false); }
    });
    const { data: { subscription } } = client.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setSessionLoading(false);
      if (event === 'SIGNED_IN' && nextSession) {
        Promise.resolve().then(() => client.rpc('accept_administrator_invitation'));
      }
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
        setPage('auth');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    const client = getSupabaseClient();
    if (client) await client.auth.signOut();
    if (isAppHost) { window.location.replace('https://isleepright.com'); return; }
    go('home');
  };

  const filtered = useMemo(() => stays.filter(s => (filter === 'All stays' || s.type === filter) && (query.trim() === '' || (s.place + s.name).toLowerCase().includes(query.toLowerCase()) || query.toLowerCase().includes('south africa'))), [filter, query]);

  const go = (next) => { setPage(next); setMobileOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openWhatsAppHelp = () => {
    if (!whatsappSupportNumber) { go('help'); return; }
    const message = encodeURIComponent('Hello iSleepRight, I need help with my stay or account.');
    window.open(`https://wa.me/${whatsappSupportNumber}?text=${message}`, '_blank', 'noopener,noreferrer');
    setMobileOpen(false);
  };
  const openAuth = (returnTo = 'home') => { setAuthReturnPage(returnTo); go('auth'); };
  const openHostFlow = () => window.location.assign('https://app.isleepright.com/?host=1');
  const searchAvailable = async () => {
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setLiveSearchError('Choose a valid check-in and check-out date.');
      setLiveSearchPerformed(true);
      go('discover');
      return;
    }
    const client = getSupabaseClient();
    if (!client) {
      setLiveSearchError('Live search is not configured yet. Connect the iSleepRight Supabase project and apply the marketplace migration.');
      setLiveSearchPerformed(true);
      setLiveResults([]);
      go('discover');
      return;
    }
    setLiveSearchLoading(true);
    setLiveSearchPerformed(true);
    setLiveSearchError('');
    setLiveResults([]);
    const cityQuery = query.trim().toLowerCase() === 'south africa'
      ? null
      : (query.trim().split(',').pop() || '').trim() || null;
    try {
      const { data, error: searchError } = await client.rpc('search_available_properties', {
        p_check_in: checkIn,
        p_check_out: checkOut,
        p_adults: Number.parseInt(guests, 10) || 2,
        p_children: 0,
        p_city: cityQuery,
      });
      if (searchError) throw searchError;
      setLiveResults(data || []);
    } catch (err) {
      setLiveSearchError(err?.message || 'Live availability search could not be completed.');
    } finally {
      setLiveSearchLoading(false);
      go('discover');
    }
  };
  const openStay = (stay) => { setSelected(stay); go('property'); };
  const toggleSaved = (id) => setSaved(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);

  if (isAppHost) {
    if (sessionLoading) return <main className="patient-loading">Preparing your iSleepRight dashboard…</main>;
    if (hostFlow) {
      if (page === 'auth') return <div className="patient-app-shell"><AuthPage session={session} adminPortal={false} hostFlow recoveryMode={passwordRecovery} onBack={() => go('partner-apply')} onSignOut={signOut} onAdmin={() => {}} onRecoveryComplete={() => setPasswordRecovery(false)}/></div>;
      if (page === 'provider') return <PartnerWorkspacePage session={session} onBack={() => window.location.replace('https://isleepright.com')} onSignIn={() => go('auth')} onApply={() => go('partner-apply')}/>;
      return <PartnerApplicationPage session={session} onBack={() => window.location.replace('https://isleepright.com')} onSignIn={() => go('auth')} onPartner={() => go('provider')}/>;
    }
    if (!session) return <div className="patient-app-shell"><AuthPage session={null} adminPortal={false} recoveryMode={passwordRecovery} onBack={() => window.location.replace('https://isleepright.com')} onSignOut={signOut} onAdmin={() => {}} onRecoveryComplete={() => setPasswordRecovery(false)}/></div>;
    if (page === 'booking') return <div className="patient-app-shell"><GuestBookingsPage session={session} onBack={() => go('dashboard')} onSignIn={() => go('auth')}/></div>;
    if (page === 'payment-return') return <div className="patient-app-shell"><PaymentReturnPage onViewBookings={() => { window.history.replaceState({}, '', '/'); go('booking'); }}/></div>;
    if (page === 'auth') return <div className="patient-app-shell"><AuthPage session={session} adminPortal={false} recoveryMode={passwordRecovery} onBack={() => go('dashboard')} onSignOut={signOut} onAdmin={() => {}} onRecoveryComplete={() => setPasswordRecovery(false)}/></div>;
    return <PatientDashboard session={session} onBookings={() => go('booking')} onExplore={() => window.location.replace('https://isleepright.com')} onHost={() => window.location.assign('https://app.isleepright.com/?host=1')} onSignOut={signOut}/>;
  }

  if (isAdminHost) {
    return <div className="admin-host-shell">
      <header className="admin-host-header">
        <img className="brand-logo" src={logo} alt="iSleepRight" />
        <div><strong>iSleepRight</strong><span>ADMINISTRATOR PORTAL</span></div>
        {session && <button className="auth-secondary" onClick={signOut}>Sign out</button>}
      </header>
      {page === 'auth' && <AuthPage adminPortal session={session} recoveryMode={passwordRecovery} onBack={() => go('admin')} onSignOut={signOut} onAdmin={() => go('admin')} onRecoveryComplete={() => setPasswordRecovery(false)}/>}
      {page === 'admin' && <AdminApplicationsPage session={session} onBack={() => go('auth')} onAccount={() => go('auth')}/>}
    </div>;
  }

  return <div className="app-shell">
    <div className="notice-strip"><span><i className="pulse-dot" /> iSleepRight.com · SOUTH AFRICA FIRST</span><span>MARKETPLACE PREVIEW · Live availability · Payments awaiting provider setup</span></div>
    <header className="site-header">
      <button className="brand" onClick={() => go('home')} aria-label="iSleepRight home"><img className="brand-logo" src={logo} alt="iSleepRight" /></button>
      <nav className={mobileOpen ? 'main-nav open' : 'main-nav'}>
        <button className={page === 'home' ? 'nav-active' : ''} onClick={() => go('home')}>Stays</button>
        <button onClick={() => go('discover')}>Destinations</button>
        <button onClick={openHostFlow}>List your property</button>
        <button className="nav-whatsapp-help" onClick={openWhatsAppHelp}><WhatsAppIcon/> WhatsApp Help</button>
      </nav>
      <div className="header-actions"><button className="sign-in" onClick={() => window.location.assign('https://app.isleepright.com/?auth=1')}>Sign in as a guest <ArrowRight size={15}/></button></div>
      <button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X/> : <Menu/>}</button>
    </header>

    {page === 'home' && <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow light"><span/> SOUTH AFRICA FIRST · STAYS WORTH REMEMBERING</div>
          <h1>Find a stay<br/><em>that feels right.</em></h1>
          <p>Discover hotels, guesthouses, apartments and more. Compare your options with clear prices and booking details before you commit.</p>
          <div className="hero-actions"><button className="hero-primary" onClick={() => go('discover')}>Explore stays <ArrowRight size={17}/></button><button className="hero-secondary" onClick={openHostFlow}>List your property</button></div>
          <div className="hero-assurance"><ShieldCheck size={16}/> Clear booking information <span/> Transparent payment terms</div>
        </div>
      </section>
      <SearchPanel query={query} setQuery={setQuery} guests={guests} setGuests={setGuests} checkIn={checkIn} setCheckIn={setCheckIn} checkOut={checkOut} setCheckOut={setCheckOut} onSearch={searchAvailable}/>
      <section className="section featured-section"><div className="section-heading"><div><div className="eyebrow">A GOOD PLACE TO BEGIN</div><h2>See how the guest experience <em>will work.</em></h2><p>Illustrative listings show the discovery experience. Verified properties and live availability are required before bookings can open.</p></div><button className="inline-link" onClick={() => go('discover')}>View all stays <ArrowRight size={16}/></button></div>
        <div className="stay-grid">{stays.slice(0,3).map(s => <StayCard key={s.id} stay={s} onOpen={openStay} saved={saved.includes(s.id)} onSave={toggleSaved}/>)}</div>
      </section>
      <section className="trust-band"><div className="trust-intro"><div className="eyebrow light">THE iSleepRight DIFFERENCE</div><h2>Travel with a little<br/><em>more certainty.</em></h2></div><TrustItem icon={<ShieldCheck/>} title="Confidence at every step" text="Clear information and a considered booking journey."/><TrustItem icon={<CreditCard/>} title="Payment with protection" text="Secure payment experiences through approved partners."/><TrustItem icon={<Heart/>} title="Support that cares" text="Help when plans change or you need a hand."/></section>
      <section className="section destination-section"><div className="section-heading"><div><div className="eyebrow">GO WHERE YOU FEEL LIKE GOING</div><h2>South Africa, <em>your way.</em></h2></div></div><div className="destination-grid"><Destination name="Cape Town" count="Coast, culture & city" image="photo-1580060839134-75a5edca2e99" onClick={() => {setQuery('Cape Town');go('discover')}}/><Destination name="The Winelands" count="Slow days, beautiful views" image="photo-1510812431401-41d2bd2722f3" onClick={() => {setQuery('Franschhoek');go('discover')}}/><Destination name="Johannesburg" count="The energy of the city" image="photo-1577948000111-9c970dfe3743" onClick={() => {setQuery('Johannesburg');go('discover')}}/></div></section>
    </main>}

    {page === 'discover' && (liveSearchPerformed
      ? <LiveSearchResults results={liveResults} loading={liveSearchLoading} error={liveSearchError} checkIn={checkIn} checkOut={checkOut} guests={guests} query={query} searched={liveSearchPerformed} onSelect={result => { setSelectedLive(result); go('live-property'); }} onBack={() => go('home')}/>
      : <main className="page-wrap"><div className="page-heading"><div className="eyebrow">DISCOVER YOUR NEXT STAY</div><h1>Places to <em>feel at home.</em></h1><p>Search verified properties with current room availability and published rates.</p></div><SearchPanel query={query} setQuery={setQuery} guests={guests} setGuests={setGuests} checkIn={checkIn} setCheckIn={setCheckIn} checkOut={checkOut} setCheckOut={setCheckOut} onSearch={searchAvailable} compact/><div className="results-toolbar"><div><strong>Illustrative preview stays</strong><span> · Not live inventory</span></div><button className="filter-button" disabled title="Additional filters will be available in the connected marketplace"><SlidersHorizontal size={16}/> More filters in full release <ChevronDown size={15}/></button></div><div className="stay-grid results-grid">{filtered.map(stay => <StayCard key={stay.id} stay={stay} onOpen={openStay} saved={saved.includes(stay.id)} onSave={toggleSaved}/>)}</div></main>
    )}
    {page === 'live-property' && <LivePropertyPage property={selectedLive} checkIn={checkIn} checkOut={checkOut} guests={guests} onBack={() => go('discover')} onBook={() => {
      if (!selectedLive) return;
      setBookingSelection({ property: selectedLive, checkIn, checkOut, guests });
      if (!session) openAuth('checkout');
      else go('checkout');
    }}/>}
    {page === 'checkout' && <GuestCheckoutPage session={session} property={bookingSelection?.property} checkIn={bookingSelection?.checkIn} checkOut={bookingSelection?.checkOut} guests={bookingSelection?.guests} onBack={() => go('live-property')} onViewBookings={() => go('booking')}/>}


    {page === 'property' && <main className="page-wrap property-page"><button className="back-link" onClick={()=>go('discover')}>← Back to stays</button><div className="property-title"><div><div className="eyebrow">{selected.type.toUpperCase()} · {selected.place.toUpperCase()}</div><h1>{selected.name}</h1><p><MapPin size={15}/> {selected.place} <span className="rating"><Star size={14} fill="currentColor"/> {selected.rating} ({selected.reviews} reviews)</span></p></div><button className="save-property" onClick={()=>toggleSaved(selected.id)}><Heart size={17} fill={saved.includes(selected.id)?'currentColor':'none'}/> Save</button></div><div className="gallery"><img src={selected.image} alt={selected.name}/><div><img src="https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=700&q=80" alt="Interior"/><img src="https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=700&q=80" alt="Pool"/></div></div><div className="property-layout"><div className="property-info"><h2>A stay that feels considered.</h2><p className="muted">This is an illustrative property profile used to demonstrate the guest journey. It is not a verified accommodation listing.</p><div className="feature-list">{selected.features.map(f=><span key={f}><CheckCircle2 size={16}/>{f}</span>)}</div><hr/><h3>Listing status</h3><p className="muted">Illustrative content only. Property identity, photographs, facilities, location, rates, availability and house rules must be verified with the accommodation provider before publication.</p><h3>House information</h3><p className="muted">Check-in from 14:00 · Check-out by 10:00 · Cancellation terms shown before confirmation.</p></div><aside className="booking-card"><div className="price-line"><strong>R{selected.price.toLocaleString('en-ZA')}</strong><span> / night</span></div><div className="booking-input"><label>CHECK-IN</label><span>Preview only</span></div><div className="booking-input"><label>CHECK-OUT</label><span>Preview only</span></div><div className="booking-input"><label>GUESTS</label><span>{guests}</span></div><button className="primary-btn full" onClick={()=>go('booking')}>Continue to booking <ArrowRight size={16}/></button><p className="fine-print">No payment will be taken at this stage.</p><div className="secure-note"><ShieldCheck size={17}/> Protected booking experience</div></aside></div></main>}

    {page === 'booking' && <GuestBookingsPage session={session} onBack={() => go('home')} onSignIn={() => openAuth('booking')}/>}

    {page === 'auth' && <AuthPage session={session} adminPortal={false} hostFlow={authReturnPage === 'partner-apply' || authReturnPage === 'provider'} recoveryMode={passwordRecovery} onBack={() => { setPasswordRecovery(false); go(authReturnPage); }} onSignOut={signOut} onAdmin={() => go('admin')} onRecoveryComplete={() => setPasswordRecovery(false)}/>}

    {page === 'partner-apply' && <PartnerApplicationPage session={session} onBack={() => go('home')} onSignIn={() => openAuth('partner-apply')} onPartner={() => go('provider')}/>}

    {page === 'help' && <main className="page-wrap narrow-page"><div className="eyebrow">WHATSAPP GUEST SUPPORT</div><h1>How can we help?</h1><p className="muted">Contact the iSleepRight support team on WhatsApp for help with your account, stay or reservation.</p>{whatsappSupportNumber ? <a className="primary-btn whatsapp-cta" href={`https://wa.me/${whatsappSupportNumber}?text=${encodeURIComponent('Hello iSleepRight, I need help with my stay or account.')}`} target="_blank" rel="noreferrer"><WhatsAppIcon/> Start a WhatsApp chat</a> : <div className="booking-note"><WhatsAppIcon/><span>The WhatsApp support number still needs to be configured before guests can start a support chat.</span></div>}<button className="primary-btn" onClick={()=>go('home')}>Back to iSleepRight</button></main>}

    {page === 'provider' && <PartnerWorkspacePage session={session} onBack={() => go('home')} onSignIn={() => openAuth('provider')} onApply={() => go('partner-apply')}/>}
    {page === 'admin' && <AdminApplicationsPage session={session} onBack={() => go('home')} onAccount={() => openAuth('home')}/>}

    <footer className="site-footer"><div className="footer-top"><div className="brand footer-brand"><img className="brand-logo" src={logo} alt="iSleepRight" /></div><p>Book with confidence. Pay with protection.<br/>Stay with peace of mind.</p><div className="footer-links"><button onClick={()=>go('discover')}>Explore stays</button><button onClick={()=>go('provider')}>Partner with us</button></div></div><div className="footer-bottom"><span>© 2026 iSleepRight · Blue Eagle Corp Pty Ltd</span><span>Marketplace preview · Live availability and reservation holds · No real payments</span></div></footer>
  </div>;
}

function SearchPanel({query,setQuery,guests,setGuests,checkIn,setCheckIn,checkOut,setCheckOut,onSearch,compact=false}) { const today = new Date().toISOString().slice(0,10); return <div className={compact?'search-panel compact':'search-panel'}><div className="search-field destination-field"><MapPin/><div><label>WHERE TO?</label><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="City, region or property"/></div></div><div className="search-field date-field"><CalendarDays/><div><label>CHECK-IN</label><input type="date" min={today} value={checkIn} onChange={e=>setCheckIn(e.target.value)}/></div></div><div className="search-field date-field"><CalendarDays/><div><label>CHECK-OUT</label><input type="date" min={checkIn || today} value={checkOut} onChange={e=>setCheckOut(e.target.value)}/></div></div><div className="search-field guests-field"><Users/><div><label>WHO'S COMING?</label><select value={guests} onChange={e=>setGuests(e.target.value)}><option>1 guest</option><option>2 guests</option><option>3 guests</option><option>4 guests</option><option>5 guests</option></select></div></div><button className="search-submit" onClick={onSearch}><Search size={18}/><span>Find a stay</span></button></div>; }
function StayCard({stay,onOpen,saved,onSave}) { return <article className="stay-card"><div className="stay-image" onClick={()=>onOpen(stay)}><img src={stay.image} alt={stay.name}/><span className="stay-tag">{stay.tag}</span><button className="heart-btn" aria-label="Save stay" onClick={e=>{e.stopPropagation();onSave(stay.id)}}><Heart size={18} fill={saved?'currentColor':'none'}/></button></div><div className="stay-details"><div className="stay-meta"><span>{stay.type}</span><span className="rating"><Star size={13} fill="currentColor"/> {stay.rating} <small>({stay.reviews})</small></span></div><h3 onClick={()=>onOpen(stay)}>{stay.name}</h3><p><MapPin size={13}/>{stay.place}</p><div className="stay-bottom"><span><strong>R{stay.price.toLocaleString('en-ZA')}</strong> / night</span><button onClick={()=>onOpen(stay)}>View stay <ArrowRight size={14}/></button></div></div></article>; }
function TrustItem({icon,title,text}) { return <div className="trust-item"><span className="trust-icon">{icon}</span><h3>{title}</h3><p>{text}</p></div>; }
function Destination({name,count,image,onClick}) { return <button className="destination-card" onClick={onClick} style={{backgroundImage:`linear-gradient(0deg,rgba(9,30,48,.7),rgba(9,30,48,.05)),url(https://images.unsplash.com/${image}?auto=format&fit=crop&w=900&q=80)`}}><span>{count}</span><strong>{name}</strong><ArrowRight size={18}/></button>; }
function Portal({title,subtitle,eyebrow,nav,children}) { return <main className="portal-page"><aside className="portal-sidebar"><div className="brand portal-brand"><img className="brand-logo" src={logo} alt="iSleepRight" /></div><div className="sidebar-label">WORKSPACE</div>{nav.map((n,i)=><div className={i===0?'side-nav-item active':'side-nav-item'} key={n}>{i===0?<LayoutDashboard size={17}/>:i===1?<CalendarCheck size={17}/>:i===2?<Building2 size={17}/>:<ChevronDown size={17}/>} {n}</div>)}<div className="sidebar-bottom"><div className="profile-dot">P</div><div><strong>Partner account</strong><span>Sample workspace</span></div></div></aside><section className="portal-main"><div className="portal-topbar"><span>{eyebrow}</span><div><Bell size={18}/><span className="profile-dot">P</span></div></div><div className="portal-content"><div className="portal-title"><div><h1>{title}</h1><p>{subtitle}</p></div></div>{children}</div></section></main>; }
function Metric({label,value,delta,icon}) { return <div className="metric-card"><div className="metric-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><small>{delta}</small></div>; }

export default App;