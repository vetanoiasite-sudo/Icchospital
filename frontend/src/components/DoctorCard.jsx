import { Link } from 'react-router-dom';
import { useSite } from '../context/SiteContext';
import Img from './ImageWithFallback';

export default function DoctorCard({ doctor, labels = {}, showBook = false }) {
  const { openBooking } = useSite();
  const canBook = showBook && Number(doctor.book_enabled ?? 1) !== 0;
  return (
    <article className={`doctor-card reveal${showBook && !canBook ? ' no-book' : ''}`}>
      <Link to={`/${doctor.slug}`} className="doctor-photo" aria-label={doctor.name}><Img src={doctor.image} alt={doctor.name} /></Link>
      <h3>{doctor.name}</h3>
      <p className="doctor-spec">{doctor.specialty_summary}</p>
      <Link className="doctor-btn" to={`/${doctor.slug}`}>{labels.view || 'عرض الملف'}</Link>
      {canBook && <button type="button" className="doctor-btn doctor-btn-fill" onClick={() => openBooking(doctor)}>{labels.book || 'حجز استشارة'}</button>}
    </article>
  );
}
