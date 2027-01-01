import { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Plus, RefreshCw } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase.js';

const initialRoom = { name: '', max_adults: 2, max_children: 0, bed_configuration: '' };
const initialRate = { room_type_id: '', name: 'Standard rate', currency: 'ZAR', meal_plan: 'room_only', is_refundable: true, cancellation_terms: '' };
const initialInventory = { rate_plan_id: '', start_date: '', end_date: '', quantity_total: 1, amount: '' };

function dateRange(start, end) {
  const dates = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cursor <= last) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export default function PropertyInventoryManager({ property, canManage, editable, allowRoomCreation = true, onChanged }) {
  const [roomTypes, setRoomTypes] = useState([]);
  const [ratePlans, setRatePlans] = useState([]);
  const [roomForm, setRoomForm] = useState(initialRoom);
  const [rateForm, setRateForm] = useState(initialRate);
  const [inventoryForm, setInventoryForm] = useState(initialInventory);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const client = getSupabaseClient();

  const load = async () => {
    if (!client) return;
    const [{ data: rooms, error: roomError }, { data: rates, error: rateError }] = await Promise.all([
      client.from('room_types').select('id,name,max_adults,max_children,bed_configuration,is_active,room_kind,pricing_unit,inventory_unit').eq('property_id', property.id).order('created_at'),
      client.from('rate_plans').select('id,room_type_id,name,currency,meal_plan,is_refundable,is_active').eq('property_id', property.id).order('created_at'),
    ]);
    if (roomError || rateError) setError(roomError?.message || rateError?.message || 'Room and rate data could not be loaded.');
    setRoomTypes(rooms || []);
    setRatePlans(rates || []);
    if (rooms?.length && !rateForm.room_type_id) setRateForm(current => ({ ...current, room_type_id: rooms[0].id }));
    if (rates?.length && !inventoryForm.rate_plan_id) setInventoryForm(current => ({ ...current, rate_plan_id: rates[0].id }));
  };

  useEffect(() => { load(); }, [property.id, client]);

  const addRoomType = async (event) => {
    event.preventDefault();
    if (!client) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { error: insertError } = await client.from('room_types').insert({
      property_id: property.id,
      name: roomForm.name.trim(),
      max_adults: Number(roomForm.max_adults),
      max_children: Number(roomForm.max_children),
      bed_configuration: roomForm.bed_configuration.trim() || null,
    });
    if (insertError) setError(insertError.message);
    else {
      setRoomForm(initialRoom);
      setMessage('Room type created.');
      await load();
      onChanged?.();
    }
    setBusy(false);
  };

  const addRatePlan = async (event) => {
    event.preventDefault();
    if (!client || !rateForm.room_type_id) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { error: insertError } = await client.from('rate_plans').insert({
      property_id: property.id,
      room_type_id: rateForm.room_type_id,
      name: rateForm.name.trim(),
      currency: rateForm.currency,
      meal_plan: rateForm.meal_plan,
      is_refundable: rateForm.is_refundable,
      cancellation_terms: rateForm.cancellation_terms.trim() || null,
    });
    if (insertError) setError(insertError.message);
    else {
      setRateForm(current => ({ ...initialRate, room_type_id: current.room_type_id }));
      setMessage('Rate plan created.');
      await load();
      onChanged?.();
    }
    setBusy(false);
  };

  const publishCalendar = async (event) => {
    event.preventDefault();
    if (!client || !inventoryForm.rate_plan_id) return;
    const start = new Date(`${inventoryForm.start_date}T00:00:00Z`);
    const end = new Date(`${inventoryForm.end_date}T00:00:00Z`);
    const days = dateRange(inventoryForm.start_date, inventoryForm.end_date);

    if (!inventoryForm.start_date || !inventoryForm.end_date || Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) || end < start) {
      setError('Choose a valid date range.');
      return;
    }
    if (inventoryForm.start_date < new Date().toISOString().slice(0, 10)) {
      setError('Availability cannot be created for dates in the past.');
      return;
    }
    if (days.length > 180) {
      setError('Please publish availability in ranges of 180 days or fewer.');
      return;
    }
    if (Number(inventoryForm.quantity_total) < 1 || Number(inventoryForm.amount) <= 0) {
      setError('Room quantity and nightly rate must both be greater than zero.');
      return;
    }

    const selectedPlan = ratePlans.find(item => item.id === inventoryForm.rate_plan_id);
    if (!selectedPlan) {
      setError('Choose a valid rate plan.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data: savedDays, error: saveError } = await client.rpc('upsert_property_calendar', {
        p_rate_plan_id: selectedPlan.id,
        p_start_date: inventoryForm.start_date,
        p_end_date: inventoryForm.end_date,
        p_quantity_total: Number(inventoryForm.quantity_total),
        p_nightly_amount: Number(inventoryForm.amount),
      });
      if (saveError) throw saveError;

      setMessage(`Availability and nightly rate saved for ${Number(savedDays) || days.length} dates.`);
      onChanged?.();
    } catch (err) {
      setError(err?.message || 'Availability could not be saved. Check the inventory and rate permissions.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="property-inventory-manager">
      <div className="property-inventory-heading"><div><div className="eyebrow">ROOMS, RATES & AVAILABILITY</div><h4>Booking setup</h4></div><span>{roomTypes.length} room types · {ratePlans.length} rate plans</span></div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      {message && <div className="auth-success" role="status">{message}</div>}

      <div className="property-inventory-list">
        {roomTypes.map(room => (
          <div className="property-room-row" key={room.id}>
            <div><strong>{room.name}</strong><span>{room.max_adults} adults · {room.max_children} children · {room.room_kind || 'room'} · inventory per {room.pricing_unit || 'room'}{room.bed_configuration ? ' · ' + room.bed_configuration : ''}</span></div>
            <div className="property-rate-tags">{ratePlans.filter(rate => rate.room_type_id === room.id).map(rate => <span key={rate.id}>{rate.name} · {rate.currency}</span>)}</div>
          </div>
        ))}
      </div>

      {canManage && editable && (
        <div className="property-inventory-forms">
          {allowRoomCreation && <form className="property-mini-form" onSubmit={addRoomType}>
            <h5><Plus size={14}/> Add room type</h5>
            <label className="auth-input"><span>ROOM TYPE NAME</span><input value={roomForm.name} onChange={e => setRoomForm(current => ({ ...current, name: e.target.value }))} placeholder="Double room" required maxLength={120}/></label>
            <div className="property-mini-grid">
              <label className="auth-input"><span>MAX ADULTS</span><input type="number" min="1" max="20" value={roomForm.max_adults} onChange={e => setRoomForm(current => ({ ...current, max_adults: e.target.value }))}/></label>
              <label className="auth-input"><span>MAX CHILDREN</span><input type="number" min="0" max="20" value={roomForm.max_children} onChange={e => setRoomForm(current => ({ ...current, max_children: e.target.value }))}/></label>
            </div>
            <label className="auth-input"><span>BEDS (OPTIONAL)</span><input value={roomForm.bed_configuration} onChange={e => setRoomForm(current => ({ ...current, bed_configuration: e.target.value }))} placeholder="1 queen bed"/></label>
            <button className="primary-btn" type="submit" disabled={busy}>Add room type <Plus size={14}/></button>
          </form>}

          {roomTypes.length > 0 && <form className="property-mini-form" onSubmit={addRatePlan}>
            <h5><Plus size={14}/> Add rate plan</h5>
            <label className="auth-input"><span>ROOM TYPE</span><select value={rateForm.room_type_id || roomTypes[0].id} onChange={e => setRateForm(current => ({ ...current, room_type_id: e.target.value }))}>{roomTypes.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</select></label>
            <label className="auth-input"><span>RATE PLAN NAME</span><input value={rateForm.name} onChange={e => setRateForm(current => ({ ...current, name: e.target.value }))} required maxLength={120}/></label>
            <div className="property-mini-grid">
              <label className="auth-input"><span>CURRENCY</span><select value={rateForm.currency} onChange={e => setRateForm(current => ({ ...current, currency: e.target.value }))}><option value="ZAR">ZAR</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option></select></label>
              <label className="auth-input"><span>MEAL PLAN</span><select value={rateForm.meal_plan} onChange={e => setRateForm(current => ({ ...current, meal_plan: e.target.value }))}><option value="room_only">Room only</option><option value="breakfast">Breakfast</option><option value="half_board">Half board</option><option value="full_board">Full board</option></select></label>
            </div>
            <label className="auth-input"><span>CANCELLATION TERMS</span><input value={rateForm.cancellation_terms} onChange={e => setRateForm(current => ({ ...current, cancellation_terms: e.target.value }))} placeholder="Free cancellation until…"/></label>
            <label className="property-checkbox"><input type="checkbox" checked={rateForm.is_refundable} onChange={e => setRateForm(current => ({ ...current, is_refundable: e.target.checked }))}/> Refundable rate</label>
            <button className="primary-btn" type="submit" disabled={busy}>Add rate plan <Plus size={14}/></button>
          </form>}
        </div>
      )}

      {canManage && ['draft', 'rejected', 'active'].includes(property.status) && ratePlans.length > 0 && (
        <form className="property-calendar-form" onSubmit={publishCalendar}>
          <h5><CalendarDays size={15}/> Set availability and nightly rates</h5>
          <label className="auth-input"><span>RATE PLAN</span><select value={inventoryForm.rate_plan_id || ratePlans[0].id} onChange={e => setInventoryForm(current => ({ ...current, rate_plan_id: e.target.value }))}>{ratePlans.map(rate => <option key={rate.id} value={rate.id}>{rate.name} ({rate.currency})</option>)}</select></label>
          <div className="property-mini-grid">
            <label className="auth-input"><span>FROM DATE</span><input type="date" value={inventoryForm.start_date} onChange={e => setInventoryForm(current => ({ ...current, start_date: e.target.value }))} required/></label>
            <label className="auth-input"><span>TO DATE (INCLUSIVE)</span><input type="date" value={inventoryForm.end_date} onChange={e => setInventoryForm(current => ({ ...current, end_date: e.target.value }))} required/></label>
            <label className="auth-input"><span>{roomTypes.find(room => room.id === ratePlans.find(rate => rate.id === inventoryForm.rate_plan_id)?.room_type_id)?.pricing_unit === 'bed' ? 'BEDS AVAILABLE PER NIGHT' : 'ROOMS AVAILABLE PER NIGHT'}</span><input type="number" min="0" max="1000" value={inventoryForm.quantity_total} onChange={e => setInventoryForm(current => ({ ...current, quantity_total: e.target.value }))} required/></label>
            <label className="auth-input"><span>NIGHTLY PRICE</span><input type="number" min="0.01" step="0.01" value={inventoryForm.amount} onChange={e => setInventoryForm(current => ({ ...current, amount: e.target.value }))} placeholder="e.g. 950.00" required/></label>
          </div>
          <p className="muted">Quantity means sellable rooms for private-room pricing or sellable beds for dormitory bed pricing. This sets the same quantity and nightly price for every date in the selected range. Set rooms to 0 to close dates; existing reserved room counts are preserved.</p>
          <button className="primary-btn" type="submit" disabled={busy}>{busy ? 'Saving calendar…' : 'Save availability & rates'} <CheckCircle2 size={15}/></button>
        </form>
      )}
      {!canManage && <p className="muted">Your organisation role does not allow property setup changes. Ask an owner or manager.</p>}
      {!editable && property.status === 'active' && <p className="muted">Room type and rate-plan structure is locked on a published listing. You can still update availability and nightly prices.</p>}
      {property.status === 'pending_review' && <p className="muted">Booking setup is locked while this listing is awaiting review.</p>}
      <button className="auth-secondary" onClick={load}><RefreshCw size={13}/> Refresh booking setup</button>
    </div>
  );
}
