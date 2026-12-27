import { useState } from 'react';
import DoctorCard from './DoctorCard';

/** Doctors by specialty: one tab per specialty (from the admin's التخصصات list) that has doctors. */
export default function SpecialtyDoctors({ list, initial, labels = {} }) {
  const items = list || [];
  const [cur, setCur] = useState(null);
  if (!items.length) return null;
  const want = cur ?? items.find((s) => s.slug === initial || String(s.id) === String(initial))?.id;
  const active = items.find((s) => s.id === want) || items[0];
  return (
    <>
      <div className="spec-tabs" role="tablist">
        {items.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={s.id === active.id} className={`spec-tab${s.id === active.id ? ' is-active' : ''}`} onClick={() => setCur(s.id)}>
            {s.name} <span>{s.doctors.length}</span>
          </button>
        ))}
      </div>
      <div className="doctor-grid spec-grid" key={active.id}>
        {active.doctors.map((d) => <DoctorCard key={d.id} doctor={d} showBook labels={labels} />)}
      </div>
    </>
  );
}
