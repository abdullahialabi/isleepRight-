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
  const [page, setPage] = useState(() => isAdminHost ? 'auth' : isAppHost ? (new URLSearchParams(window.location.search).get('payment') === 'return' ? 'payment-return' : new URLSearchParams(window.location.search).get('auth') === '1' ? 'auth' : 'dashboard') : 'home');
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