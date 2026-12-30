import { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, ShieldCheck, AlertTriangle } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

export default function PaymentReturnPage({ onViewBookings }) {
  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('Confirming your payment directly with Paystack…');

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('reference');
    const client = getSupabaseClient();
    if (!reference || !client) {
      setStatus('error');
      setMessage('We could not find a payment reference. Check your bookings or contact support.');
      return;
    }

    let active = true;
    client.functions.invoke('payment-gateway', {
      body: { action: 'verify_payment', reference },
    }).then(({ data, error }) => {
      if (!active) return;
      if (error || data?.error) {
        setStatus('pending');
        setMessage(data?.error || 'Paystack has not confirmed this payment yet. Your booking status will update after server verification.');
        return;
      }
      if (data?.result === 'confirmed' || data?.result === 'already_paid') {
        setStatus('success');
        setMessage('Your payment is verified and your reservation is confirmed.');
      } else if (data?.result === 'requires_reconciliation') {
        setStatus('review');
        setMessage('Payment was received, but the reservation needs support review. Please contact iSleepRight before making another payment.');
      } else {
        setStatus('pending');
        setMessage('Your payment is being reconciled. Check your bookings shortly; do not pay again while this status is pending.');
      }
    }).catch(() => {
      if (active) {
        setStatus('pending');
        setMessage('We could not complete verification just now. Check your bookings shortly; do not pay again while this status is pending.');
      }
    });

    return () => { active = false; };
  }, []);

  const Icon = status === 'success' ? CheckCircle2 : status === 'review' || status === 'error' ? AlertTriangle : status === 'pending' ? Clock3 : ShieldCheck;

  return (
    <main className="page-wrap narrow-page guest-checkout-page">
      <div className="eyebrow">PAYMENT STATUS</div>
      <h1>Confirming your <em>stay.</em></h1>
      <section className="guest-booking-card">
        <div className="booking-note"><Icon size={20}/><span>{message}</span></div>
        {status === 'verifying' && <p className="muted">Please keep this page open while we verify the transaction with the payment provider.</p>}
        {status === 'success' && <p><CheckCircle2 size={16}/> Your booking is now recorded in your iSleepRight account.</p>}
        <button className="primary-btn full" onClick={onViewBookings}>View my bookings</button>
      </section>
      <p className="fine-print">iSleepRight confirms reservations only after server-side payment verification. A successful redirect alone is not proof of payment.</p>
    </main>
  );
}
