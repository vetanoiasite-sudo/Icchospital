import { Link, useParams } from 'react-router-dom';
import { siteApi } from '../services/api';
import useApi from '../hooks/useApi';
import { useSite } from '../context/SiteContext';
import Loader from '../components/Loader';
import Counter from '../components/Counter';
import Icon from '../components/Icon';
import Img from '../components/ImageWithFallback';
import BookingForm from '../components/BookingForm';
import RelatedDoctors from '../components/RelatedDoctors';
import NotFound from './NotFound';

// Temporarily hidden: the "احجز موعدك الآن" sidebar form. Set to true to show it again.
const SHOW_BOOKING_SIDEBAR = false;

export default function DoctorDetail() {
  const { slug } = useParams();
  const { site, openBooking } = useSite();
  const { data: d, loading, error } = useApi(() => siteApi.doctor(slug), [slug]);

  if (loading) return <Loader full />;
  if (error || !d) return <NotFound />;
  const s = site?.settings || {};

  return (
    <>
      <section className="doc-hero">
        <div className="container doc-hero-in">
          <div className="doc-hero-text reveal">
            <Link className="back-link" to="/أطباؤنا"><Icon name="arrow" size={18} /> الرجوع لقائمة الأطباء</Link>
            <div className="doc-namerow">
              <h1>{d.name}</h1>
              <Img className="doc-avatar" src={d.avatar_image || d.image} alt={d.name} />
            </div>
            <span className="doc-badge"><i /> {d.specialty_summary}</span>
            {d.bio && <p className="doc-bio">{d.bio}</p>}
            {d.stats?.length > 0 && (
              <div className="doc-stats">
                {d.stats.map((st, i) => {
                  const pre = (st.prefix || '').trim();
                  const sym = /^[+\-×x%\s]*$/.test(pre) ? pre : '';
                  const txt = sym ? '' : pre;
                  const hasVal = st.value !== '' && st.value != null;
                  return (
                    <div key={i} className="doc-stat">
                      {hasVal
                        ? <b><Counter value={st.value} prefix={sym} suffix={st.suffix} /></b>
                        : <b className="txt">{txt}</b>}
                      {hasVal && txt && <strong className="doc-stat-cap">{txt}</strong>}
                      <span>{st.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
            {Number(d.book_enabled ?? 1) !== 0 && <button className="btn btn-light" onClick={() => openBooking(d)}>اضغط لحجز ميعاد</button>}
          </div>
          <div className="doc-hero-photo reveal"><Img src={d.profile_image || d.image} alt={d.name} /></div>
        </div>
      </section>

      <section className="section doc-body">
        <div className={`container doc-body-in${SHOW_BOOKING_SIDEBAR ? '' : ' no-side'}`}>
          <div className="doc-sections">
            {d.sections?.map((sec, i) => (
              <article key={i} className="doc-sec reveal">
                <h2>{sec.title}</h2>
                <ul className="check-list">
                  {sec.items.map((it, k) => <li key={k}><Icon name="checkCircle" size={20} /><span>{it}</span></li>)}
                </ul>
              </article>
            ))}
          </div>
          {SHOW_BOOKING_SIDEBAR && (
          <aside className="doc-book reveal" id="book">
            <h2>احجز موعدك الآن</h2>
            <BookingForm doctor={d} />
            <div className="doc-contact">
              <a href={`tel:${s.emergency_number}`}><Icon name="phone" size={18} /> {s.emergency_label}: {s.emergency_number}</a>
              <span><Icon name="clock" size={18} /> {s.working_hours}</span>
            </div>
          </aside>
          )}
        </div>
      </section>
      <RelatedDoctors doctor={d} />
    </>
  );
}
