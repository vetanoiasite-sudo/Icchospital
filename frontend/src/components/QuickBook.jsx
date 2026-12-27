import { useEffect, useState } from 'react';
import { useSite } from '../context/SiteContext';
import { siteApi } from '../services/api';
import Icon from './Icon';

/** Hero booking bar: department + doctor + date -> opens the booking popup pre-filled. */
export default function QuickBook({ labels }) {
  const { site, openBooking } = useSite();
  const [spec, setSpec] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [docId, setDocId] = useState('');
  const [date, setDate] = useState('');

  useEffect(() => {
    siteApi.doctors({ specialty: spec || undefined, per_page: 100 }).then((r) => setDoctors(r.items.filter((d) => Number(d.book_enabled ?? 1) !== 0))).catch(() => {});
    setDocId('');
  }, [spec]);

  const go = (e) => {
    e.preventDefault();
    openBooking(doctors.find((d) => String(d.id) === String(docId)) || null);
  };

  return (
    <form className="quick-book" onSubmit={go}>
      <label>
        <span>{labels.department}</span>
        <select value={spec} onChange={(e) => setSpec(e.target.value)}>
          <option value="">{labels.department_placeholder}</option>
          {(site?.specialties || []).filter((s) => s.doctors_count > 0).map((s) => <option key={s.id} value={s.slug}>{s.name}</option>)}
        </select>
      </label>
      <label>
        <span>{labels.doctor}</span>
        <select value={docId} onChange={(e) => setDocId(e.target.value)}>
          <option value="">{labels.doctor_placeholder}</option>
          {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>
      <label>
        <span>{labels.date}</span>
        <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
      </label>
      <button className="btn btn-primary">{labels.submit} <Icon name="arrow" size={16} /></button>
    </form>
  );
}
