import { useEffect, useState } from 'react';
import { ArrowRight, CalendarCheck, Compass, ShieldCheck, UserRound } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';
import logo from '../../i seleep right logo_edited.jpg';

export default function PatientDashboard({ session, onBookings, onExplore, onHost, onSignOut }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const client = getSupabaseClient();

  useEffect(() => {
    if (!client || !session?.user?.id) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    client.from('profiles')
      .select('display_name,phone,date_of_birth,address,emergency_contact_name,emergency_contact_phone')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setProfileError('Your profile details are not available yet.');
        else setProfile(data);
        setLoading(false);
      });
    return () => { active = false; };
  }, [client, session?.user?.id]);

  const fullName = profile?.display_name || session?.user?.user_metadata?.display_name || '';
  const firstName = fullName.trim().split(/\s+/)[0] || session?.user?.email?.split('@')[0] || 'there';

  return (
    <main className="patient-dashboard">
      <header className="patient-dashboard-header">
        <div className="patient-dashboard-brand">
          <img src={logo} alt="iSleepRight" />
          <span>iSleepRight</span>
        </div>
        <div className="patient-dashboard-actions">
          <button onClick={onExplore}>Explore stays</button>
          <button onClick={onHost}>List your property</button>
          <button onClick={onBookings}>My bookings</button>
          <button onClick={onSignOut}>Sign out</button>
        </div>
      </header>
      <section className="patient-welcome">
        <div className="eyebrow">YOUR PATIENT DASHBOARD</div>
        <h1>Hi, {firstName}.</h1>
        <p>Your stays, reservations and account details in one place.</p>
      </section>
      <section className="patient-dashboard-grid">
        <article className="patient-dashboard-card">
          <CalendarCheck size={24} />
          <h2>Your bookings</h2>
          <p>View reservation details, payment status and updates for your stays.</p>
          <button onClick={onBookings}>View my bookings <ArrowRight size={15}/></button>
        </article>
        <article className="patient-dashboard-card">
          <Compass size={24} />
          <h2>Find your next stay</h2>
          <p>Browse accommodation and check availability on the iSleepRight marketplace.</p>
          <button onClick={onExplore}>Explore stays <ArrowRight size={15}/></button>
        </article>
        <article className="patient-dashboard-card">
          <UserRound size={24} />
          <h2>Your profile</h2>
          {loading ? <p>Loading your account details…</p> : profileError ? <p>{profileError}</p> : <>
            <p className="patient-profile-name">{fullName || 'Name not provided'}</p>
            <p>{session?.user?.email}</p>
            <p>{profile?.phone || 'Phone number not provided'}</p>
          </>}
        </article>
        <article className="patient-dashboard-card">
          <ShieldCheck size={24} />
          <h2>Account security</h2>
          <p>Your account is protected by email verification. Keep your contact details current.</p>
          <p>{session?.user?.email}</p>
        </article>
      </section>
    </main>
  );
}
