import { useEffect, useMemo, useState } from 'react';
import { siteApi, apiError } from '../services/api';
import { useSite } from '../context/SiteContext';
import Field from './Field';

const today = () => new Date().toISOString().slice(0, 10);

/** Appointment request form (doctor profile page + booking popup). */
export default function BookingForm({ doctor = null, onDone, compact = false }) {
  const { site } = useSite();
  const booking = site?.settings?.booking || { visit_types: ['كشف اول مرة', 'متابعة'], time_slots: [] };
  const [doctors, setDoctors] = useState([]);
  const [f, setF] = useState({
    full_name: '', phone: '', age: '', visit_date: '', visit_type: booking.visit_types[0], visit_time: '',
    doctor_id: doctor?.id || '', specialty_id: '', message: '',
  });
  const [state, setState] = useState({ busy: false, ok: false, err: null, fields: {} });

  useEffect(() => {
    if (!doctor) siteApi.doctors({ per_page: 100 }).then((r) => setDoctors(r.items)).catch(() => {});
  }, [doctor]);

  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));
  const selectedDoctor = useMemo(() => doctors.find((d) => String(d.id) === String(f.doctor_id)), [doctors, f.doctor_id]);

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, ok: false, err: null, fields: {} });
    try {
      const payload = { ...f, age: f.age || null, doctor_id: f.doctor_id || null, specialty_id: f.specialty_id || selectedDoctor?.specialties?.[0]?.id || null };
      await siteApi.book(payload);
      setState({ busy: false, ok: true, err: null, fields: {} });
      onDone?.();
    } catch (er) {
      const x = apiError(er);
      setState({ busy: false, ok: false, err: x.status === 429 ? x.message : x.status === 422 ? 'يرجى مراجعة البيانات المدخلة.' : 'تعذر إرسال الطلب، حاول مرة أخرى.', fields: x.fields });
    }
  };

  if (state.ok)
    return (
      <div className="form-success" role="status">
        <h3>تم استلام طلب الحجز</h3>
        <p>سيتواصل معك فريق ICC لتأكيد الموعد في أقرب وقت.</p>
      </div>
    );

  return (
    <form className={`form booking-form ${compact ? 'compact' : ''}`} onSubmit={submit} noValidate>
      <Field label="الاسم بالكامل" error={state.fields.full_name}>
        <input required value={f.full_name} onChange={set('full_name')} placeholder="مثال : أحمد محمد" autoComplete="name" />
      </Field>
      <div className="grid-2">
        <Field label="رقم الهاتف" error={state.fields.phone}>
          <input required type="tel" value={f.phone} onChange={set('phone')} placeholder="+20***" autoComplete="tel" />
        </Field>
        <Field label="العمر" error={state.fields.age}>
          <input required type="number" min="0" max="120" value={f.age} onChange={set('age')} placeholder="مثال : 45" />
        </Field>
      </div>
      {!doctor && (
        <Field label="الطبيب" error={state.fields.doctor_id}>
          <select value={f.doctor_id} onChange={set('doctor_id')}>
            <option value="">اختر الطبيب</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.name} – {d.specialty_summary}</option>)}
          </select>
        </Field>
      )}
      <div className="grid-2">
        <Field label="التاريخ" error={state.fields.visit_date}>
          <input required type="date" min={today()} value={f.visit_date} onChange={set('visit_date')} />
        </Field>
        <Field label="نوع الزيارة" error={state.fields.visit_type}>
          <select required value={f.visit_type} onChange={set('visit_type')}>
            {booking.visit_types.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
      </div>
      {booking.time_slots.length > 0 && (
        <fieldset className="slots">
          <legend className="field-label">الوقت المناسب</legend>
          <div className="slot-list">
            {booking.time_slots.map((t) => (
              <label key={t} className={`slot ${f.visit_time === t ? 'on' : ''}`}>
                <input type="radio" name="visit_time" value={t} checked={f.visit_time === t} onChange={set('visit_time')} />
                <span dir="ltr">{t}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {state.err && <p className="form-error" role="alert">{state.err}</p>}
      <button className="btn btn-primary btn-block" disabled={state.busy}>{state.busy ? '...' : 'اضغط لحجز ميعاد'}</button>
    </form>
  );
}
