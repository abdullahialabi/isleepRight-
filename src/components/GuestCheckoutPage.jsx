import { useState } from 'react';
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, CreditCard, ShieldCheck } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

function money(amount, currency) {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: currency || 'ZAR' }).format(Number(amount || 0));
}

export default function GuestCheckoutPage({ session, property, checkIn, checkOut, guests, onBack, onViewBookings }) {
  const [reservation, setReservation] = useState(null);
  const [payment, setPayment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const client = getSupabaseClient();

  if (!session) return <main className="page-wrap narrow-page"><h1>Sign in to continue</h1><p className="muted">A verified guest account is required to reserve a room.</p><button className="primary-btn" onClick={onBack}>Back</button></main>;
  if (!property) return <main className="page-wrap narrow-page"><h1>No stay selected</h1><button className="primary-btn" onClick={onBack}>Back to search</button></main>;

  const adults = Number.parseInt(guests, 10) || 1;
  const nights = Math.max(1, Math.round((new Date(`${checkOut}T00:00:00Z`) - new Date(`${checkIn}T00:00:00Z`)) / 86400000));

  const createHold = async () => {
    if (!client || busy || reservation) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { data, error: holdError } = await client.rpc('create_reservation', {
        p_property_id: property.property_id,
        p_room_type_id: property.room_type_id,
        p_rate_plan_id: property.rate_plan_id,
        p_check_in: checkIn,
        p_check_out: checkOut,
        p_adults: adults,
        p_idempotency_key: idempotencyKey,
        p_children: 0,
        p_guest_message: null,
      });
      if (holdError) throw holdError;
      const created = Array.isArray(data) ? data[0] : data;
      if (!created?.reservation_id) throw new Error('The reservation hold could not be confirmed.');
      setReservation({ ...created, status: 'awaiting_payment', hold_expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString() });

      const { data: checkoutData, error: checkoutError } = await client.functions.invoke('payment-gateway', {
        body: { action: 'create_checkout', reservation_id: created.reservation_id },
      });
      if (checkoutError) {
        setNotice('Your room is held for 15 minutes, but payment is not configured in this environment. You can cancel the hold or return later.');
      } else if (checkoutData?.error) {
        setNotice(checkoutData.error);
      } else if (checkoutData?.mode === 'paystack' && checkoutData?.authorization_url) {
        window.location.assign(checkoutData.authorization_url);
        return;
      } else if (checkoutData?.mode === 'mock') {
        setPayment(checkoutData);
        setNotice('Test payment session created. No money will be collected in mock mode.');
      } else {
        setNotice('Your reservation is held temporarily, but no payment session was returned. Please check your bookings before retrying.');
      }
    } catch (err) {
      setError(err?.message || 'We could not create your reservation. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const completeMockPayment = async (outcome) => {
    if (!client || !payment?.payment_reference || busy) return;
    setBusy(true); setError('');
    try {
      const { data, error: invokeError } = await client.functions.invoke('payment-gateway', {
        body: { action: 'mock_complete', payment_reference: payment.payment_reference, outcome },
      });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setReservation(current => ({ ...current, status: data.result === 'failed' ? 'cancelled' : data.result }));
      setNotice(data.result === 'confirmed'
        ? 'Payment test succeeded. Your reservation is confirmed in the test environment.'
        : `Payment test result: ${data.result}`);
      setPayment(null);
    } catch (err) {
      setError(err?.message || 'The test payment could not be processed.');
    } finally { setBusy(false); }
  };

  const cancelHold = async () => {
    if (!client || !reservation?.reservation_id || busy) return;
    setBusy(true); setError('');
    try {
      const { error: cancelError } = await client.rpc('cancel_unpaid_reservation', { p_reservation_id: reservation.reservation_id });
      if (cancelError) throw cancelError;
      setReservation(current => ({ ...current, status: 'cancelled' }));
      setPayment(null);
      setNotice('The unpaid reservation hold has been cancelled and inventory released.');
    } catch (err) {
      setError(err?.message || 'The reservation hold could not be cancelled.');
    } finally { setBusy(false); }
  };

  const requestRefund = async () => {
    if (!client || !reservation?.reservation_id || busy) return;
    setBusy(true); setError('');
    try {
      const { data, error: invokeError } = await client.functions.invoke('payment-gateway', {
        body: { action: 'request_refund', reservation_id: reservation.reservation_id },
      });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setReservation(current => ({ ...current, status: data.result }));
      setNotice('The mock refund was processed and the reserved inventory released. This is not a real-money refund.');
    } catch (err) { setError(err?.message || 'Refund request failed.'); }
    finally { setBusy(false); }
  };

  return (
    <main className="page-wrap narrow-page guest-checkout-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Back to stay</button>
      <div className="eyebrow">SECURE RESERVATION</div>
      <h1>Complete your <em>stay.</em></h1>
      <section className="guest-booking-card">
        <h2>{property.property_name}</h2>
        <p>{property.room_type_name} · {property.rate_plan_name}</p>
        <div className="guest-booking-details">
          <div><span>CHECK-IN</span><strong>{checkIn}</strong></div>
          <div><span>CHECK-OUT</span><strong>{checkOut}</strong></div>
          <div><span>GUESTS</span><strong>{adults} adults</strong></div>
          <div><span>NIGHTS</span><strong>{nights}</strong></div>
        </div>
        <div className="live-booking-total">{money(property.total_amount, property.currency)}</div>
        <p className="muted">Total calculated from the published nightly rates. The server recalculates this amount when creating the hold.</p>
      </section>
      {error && <div className="auth-error" role="alert">{error}</div>}
      {notice && <div className="booking-note" role="status"><ShieldCheck size={17}/><span>{notice}</span></div>}
      {!reservation && <button className="primary-btn full" disabled={busy} onClick={createHold}>{busy ? 'Creating reservation…' : 'Hold room & continue'} <CreditCard size={16}/></button>}
      {reservation && (
        <section className="guest-booking-card">
          <div className="eyebrow">RESERVATION {reservation.reservation_code}</div>
          <h3>{reservation.status === 'confirmed' ? 'Your stay is confirmed' : reservation.status === 'cancelled' ? 'Reservation cancelled' : reservation.status === 'refunded' ? 'Refund completed' : reservation.status === 'requires_reconciliation' ? 'Payment needs review' : 'Room held for payment'}</h3>
          {reservation.status === 'awaiting_payment' && <p className="muted"><Clock3 size={15}/> A 15-minute hold protects this room while payment is completed.</p>}
          {reservation.status === 'confirmed' && <p><CheckCircle2 size={16}/> Confirmation recorded in the reservation system.</p>}
          {reservation.status === 'requires_reconciliation' && <div className="auth-error" role="alert">Payment was received after the room hold became unavailable. The reservation was not confirmed; support must reconcile this payment.</div>}
          {payment && <div className="booking-note"><ShieldCheck size={16}/><span>Mock payment reference: {payment.payment_reference}. No real payment provider is connected.</span></div>}
          {payment && <div className="checkout-actions">
            <button className="primary-btn full" disabled={busy} onClick={() => completeMockPayment('succeeded')}>Simulate successful payment</button>
            <button className="auth-secondary" disabled={busy} onClick={() => completeMockPayment('failed')}>Simulate failed payment</button>
          </div>}
          {reservation.status === 'awaiting_payment' && <button className="auth-secondary" disabled={busy} onClick={cancelHold}>Cancel unpaid hold</button>}
          {reservation.status === 'confirmed' && <button className="auth-secondary" disabled={busy} onClick={requestRefund}>Test refundable cancellation</button>}
          {['confirmed','cancelled','refunded','failed'].includes(reservation.status) && <button className="primary-btn full" onClick={onViewBookings}>View my bookings</button>}
        </section>
      )}
      <p className="fine-print"><CalendarDays size={14}/> Your reservation is confirmed only after iSleepRight verifies the payment directly with the payment provider. Never share payment credentials with anyone.</p>
    </main>
  );
}
