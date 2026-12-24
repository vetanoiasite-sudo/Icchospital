import GallerySlider from '../components/GallerySlider';
import { Link } from 'react-router-dom';
import usePage from '../hooks/usePage';
import PageState from '../components/PageState';
import PageHero from '../components/PageHero';
import SectionHead from '../components/SectionHead';
import Eyebrow from '../components/Eyebrow';
import Counter from '../components/Counter';
import Icon from '../components/Icon';
import { useSite } from '../context/SiteContext';

const DEPT_ICONS = { emergency: 'ambulance', catheterization: 'pulse', 'laboratory-pharmacy': 'flask', 'outpatient-clinics': 'stethoscope', 'inpatient-icu': 'bed' };
const DEPT_IMGS = { 'thoracic-surgery': '/uploads/icons/dept-lungs.png?v=2', 'cardiac-surgery': '/uploads/icons/dept-heart.png?v=2' };

export default function About({ pageKey = 'about' }) {
  const { page, s, loading, error } = usePage(pageKey);
  const { site } = useSite();

  return (
    <PageState loading={loading} error={error}>
      {page && (
        <>
          <PageHero eyebrow={s.intro.eyebrow} title={s.intro.title} text={s.intro.text} image={s.intro.image} />

          <section className="section about-story">
            <div className="container story-in">
              <div className="story-body reveal">
                <Eyebrow>{s.story.eyebrow}</Eyebrow>
                <h2 className="section-title">{s.story.title}</h2>
                {s.story.paragraphs.map((p, i) => <p key={i} className="section-text">{p}</p>)}
              </div>
              <figure className="story-img reveal">
                <img src={s.story.image} alt={s.story.caption || s.story.title} loading="lazy" />
                <figcaption><Icon name="pin" size={16} /> {s.story.caption}</figcaption>
              </figure>
            </div>
          </section>

          <section className="section timeline-sec">
            <div className="container">
              <SectionHead light eyebrow={s.timeline.eyebrow} title={s.timeline.title} />
              <ol className="timeline">
                {s.timeline.items.map((t, i) => (
                  <li key={i} className="reveal" style={{ transitionDelay: `${i * 90}ms` }}>
                    <span className="tl-year">{t.year}</span>
                    <p>{t.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section className="section vision">
            <div className="container">
              <SectionHead eyebrow={s.vision.eyebrow} title={s.vision.title} />
              <div className="vision-grid">
                {s.vision.cards.map((c, i) => (
                  <article key={i} className="vision-card reveal"><h3>{c.title}</h3><p>{c.text}</p></article>
                ))}
              </div>
            </div>
          </section>

          <section className="section about-depts">
            <div className="container">
              <SectionHead eyebrow={s.departments.eyebrow} title={s.departments.title} text={s.departments.text} />
              <ul className="dept-icons">
                {s.departments.items.map((d, i) => (
                  <li key={i} className="reveal" style={{ transitionDelay: `${i * 60}ms` }}>
                    <Link to={`/الأقسام#${d.anchor}`}>
                      <span className="dept-tile">
                        {DEPT_IMGS[d.anchor] ? <img src={DEPT_IMGS[d.anchor]} alt="" width="30" height="30" /> : <Icon name={DEPT_ICONS[d.anchor] || 'heart'} size={28} />}
                        {d.anchor === 'emergency' && <em className="live">24/7</em>}
                      </span>
                      <b>{d.title}</b>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to="/الأقسام" className="dept-all">{s.departments.footer} <Icon name="left" size={16} /></Link>
            </div>
          </section>

          <section className="section numbers">
            <div className="container">
              <SectionHead eyebrow={s.numbers.eyebrow} title={s.numbers.title} />
              <div className="numbers-grid">
                {s.numbers.items.map((n, i) => {
                  const m = /^(\+?)(\d+)(.*)$/.exec(n.value);
                  const [big, small] = String(n.value).split('/');
                  return (
                    <div key={i} className="number-card reveal">
                      <b className={small ? 'frac' : undefined}>{small ? <>{big}<small>/{small}</small></> : m ? <Counter value={m[2]} prefix={m[1]} suffix={m[3]} /> : n.value}</b>
                      <span>{n.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="section gallery">
            <div className="container">
              <SectionHead eyebrow={s.gallery.eyebrow} title={s.gallery.title} text={s.gallery.text} />
              <GallerySlider images={s.gallery.images} label={s.gallery.title} />
            </div>
          </section>

        </>
      )}
    </PageState>
  );
}
