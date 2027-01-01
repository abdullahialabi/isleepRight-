import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock3, MapPin, ShieldCheck } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

const statusLabels = {
  pending: 'Pending',
  awaiting_payment: 'Awaiting payment',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed',
  no_show: 'No-show',
  refunded: 'Refunded',
};

function formatDate(value) {
  if (!value) return '—';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatMoney(amount, currency) {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: currency || 'ZAR',
  }).format(Number(amount || 0));
}

export default function GuestBookingsPage({ session, onBack, onSignIn }) {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const client = getSupabaseClient();

  useEffect(() => {
    if (!session?.user?.id || !client) {
      setReservations([]);
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError('');

    client
      .from('reservations')
      .select('id,reservation_code,check_in,check_out,adults,children,currency,total_amount,status,created_at,property:properties(name,city),room_type:room_types(name),rate_plan:rate_plans(is_refundable)')
      .eq('guest_id', session.user.id)
      .order('created_at', { ascending: false })
      .then(async ({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) {
          setError(queryError.message);
          setLoading(false);
          return;
        }
        const rows = await Promise.all((data || []).map(async reservation => {
          if (!['confirmed', 'completed'].includes(reservation.status)) return reservation;
          const { data: locationRows } = await client.rpc('get_confirmed_reservation_property_location', {
            p_reservation_id: reservation.id,
          });
          const location = Array.isArray(locationRows) ? locationRows[0] : locationRows;
          return { ...reservation, confirmedLocation: location || null };
        }));
        if (active) {
          setReservations(rows);
          setLoading(false);
        }
      });

    return () => { active = false; };
  }, [session?.user?.id, client]);


  const cancelHold = async (reservationId) => {
    if (!client || actionBusy) return;
    setActionBusy(reservationId); setActionMessage(''); setError('');
    const { error: cancelError } = await client.rpc('cancel_unpaid_reservation', { p_reservation_id: reservationId });
    if (cancelError) setError(cancelError.message);
    else {
      setReservations(rows => rows.map(row => row.id === reservationId ? { ...row, status: 'cancelled' } : row));
      setActionMessage('The unpaid hold was cancelled and inventory released.');
    }
    setActionBusy('');
  };

  const requestRefund = async (reservationId) => {
    if (!client || actionBusy) return;
    setActionBusy(reservationId); setActionMessage(''); setError('');
    const { data, error: refundError } = await client.functions.invoke('payment-gateway', {
      body: { action: 'request_refund', reservation_id: reservationId },
    });
    if (refundError || data?.error) setError(refundError?.message || data?.error || 'Refund request failed.');
    else {
      setReservations(rows => rows.map(row => row.id === reservationId ? { ...row, status: data.result } : row));
      setActionMessage('The test refund was processed. No real money was moved.');
    }
    setActionBusy('');
  };

  if (!session) {
    return (
      <main className="page-wrap narrow-page guest-bookings-page">
        <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Back</button>
        <div className="eyebrow">YOUR STAYS</div>
        <h1>Your bookings, <em>in one place.</em></h1>
        <p className="muted">Sign in to view reservations made with this account.</p>
        <button className="primary-btn" onClick={onSignIn}>Sign in to continue</button>
      </main>
    );
  }

  return (
    <main className="page-wrap guest-bookings-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Back to iSleepRight</button>
      <div className="page-heading">
        <div className="eyebrow">YOUR STAYS</div>
        <h1>Your bookings, <em>in one place.</em></h1>
        <p>View reservation details and current booking status for your account.</p>
      </div>

      {error && <div className="auth-error" role="alert">{error}</div>}
      {actionMessage && <div className="booking-note" role="status">{actionMessage}</div>}
      {loading && <div className="live-search-empty"><Clock3 size={22}/> Loading your reservations…</div>}
      {!loading && !error && reservations.length === 0 && (
        <div className="live-search-empty">
          <CalendarDays size={28}/>
          <h3>No bookings yet</h3>
          <p>When you make a reservation, its details and status will appear here.</p>
          <button className="primary-btn" onClick={onBack}>Explore stays</button>
        </div>
      )}

      {!loading && reservations.length > 0 && (
        <div className="guest-booking-list">
          {reservations.map(reservation => (
            <article className="guest-booking-card" key={reservation.id}>
              <div className="guest-booking-top">
                <div>
                  <div className="eyebrow">{reservation.reservation_code}</div>
                  <h3>{reservation.property?.name || 'Accommodation booking'}</h3>
                  <p>{[reservation.property?.city, reservation.room_type?.name].filter(Boolean).join(' · ')}</p>
                </div>
                <span className={`partner-property-status status-${reservation.status}`}>{statusLabels[reservation.status] || reservation.status}</span>
              </div>
              <div className="guest-booking-details">
                <div><span>CHECK-IN</span><strong>{formatDate(reservation.check_in)}</strong></div>
                <div><span>CHECK-OUT</span><strong>{formatDate(reservation.check_out)}</strong></div>
                <div><span>GUESTS</span><strong>{reservation.adults} adults · {reservation.children} children</strong></div>
                <div><span>RESERVATION TOTAL</span><strong>{formatMoney(reservation.total_amount, reservation.currency)}</strong></div>
              </div>
              {reservation.status === 'awaiting_payment' && (
                <div className="booking-note"><ShieldCheck size={16}/><span>This reservation is awaiting payment. Its room hold expires after 15 minutes if payment is not completed.</span></div>
              )}
              {reservation.confirmedLocation?.address_line_1 && (
                <div className="booking-note"><MapPin size={16}/><span><strong>Confirmed property address:</strong> {[reservation.confirmedLocation.address_line_1,reservation.confirmedLocation.address_line_2,reservation.confirmedLocation.suburb,reservation.confirmedLocation.city,reservation.confirmedLocation.province,reservation.confirmedLocation.postal_code].filter(Boolean).join(', ')}</span></div>
              )}
              {reservation.status === 'awaiting_payment' && (
                <button className="auth-secondary" disabled={actionBusy === reservation.id} onClick={() => cancelHold(reservation.id)}>
                  {actionBusy === reservation.id ? 'Cancelling…' : 'Cancel unpaid hold'}
                </button>
              )}
              {reservation.status === 'confirmed' && (Array.isArray(reservation.rate_plan) ? reservation.rate_plan[0]?.is_refundable : reservation.rate_plan?.is_refundable) === true && (
                <button className="auth-secondary" disabled={actionBusy === reservation.id} onClick={() => requestRefund(reservation.id)}>
                  {actionBusy === reservation.id ? 'Processing…' : 'Test refundable cancellation'}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
