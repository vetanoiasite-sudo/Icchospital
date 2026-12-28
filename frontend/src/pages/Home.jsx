import SeoKeyphrase from '../components/SeoKeyphrase';
import DoctorCard from '../components/DoctorCard';
import { Link } from 'react-router-dom';
import usePage from '../hooks/usePage';
import { useSite } from '../context/SiteContext';
import PageState from '../components/PageState';
import QuickBook from '../components/QuickBook';
import SectionHead from '../components/SectionHead';
import Eyebrow from '../components/Eyebrow';
import Icon from '../components/Icon';
import Testimonials from '../components/Testimonials';
import Partners from '../components/Partners';
import PhotoMarquee from '../components/PhotoMarquee';
import iconCath from '../assets/icons/service-cath.png';
import iconSurgery from '../assets/icons/service-surgery.png';
import iconCheckups from '../assets/icons/service-checkups.png';
import iconStat from '../assets/icons/service-stat.png';

// each service card opens its section on the departments page
const SERVICE_LINKS = { cath: '/الأقسام#catheterization', checkups: '/الأقسام#outpatient-clinics', surgery: '/الأقسام#cardiac-surgery' };
const SERVICE_ICONS = { cath: iconCath, surgery: iconSurgery, checkups: iconCheckups };


// Home hero booking form (QuickBook): flip to true to show it again
const SHOW_QUICK_BOOK = false;

export default function Home({ pageKey = 'home' }) {
  const { page, s, loading, error } = usePage(pageKey);
  const { openBooking } = useSite();

  return (
    <PageState loading={loading} error={error}>
      {page && (
        <>
          {/* HERO */}
          <section className={`hero${SHOW_QUICK_BOOK ? '' : ' no-form'}`} style={{ backgroundImage: `url(${s.hero.background})` }}>
            <div className="container hero-in">
              <div className="hero-text reveal">
                <h1>{s.hero.title_lines.map((l, i) => <span key={i} className="hero-line">{l}</span>)}<SeoKeyphrase /></h1>
                <p>{s.hero.text}</p>
                <button className="btn btn-outline-light btn-lg" onClick={() => openBooking()}>{s.hero.cta}</button>
              </div>
              <div className="hero-visual reveal">
                <img src={s.hero.image} alt="" />
              </div>
            </div>
            <div className="container" hidden={!SHOW_QUICK_BOOK}><QuickBook labels={s.hero.quick_book} /></div>
          </section>

          {/* SERVICES */}
          <section className="section services">
            <div className="container">
              <SectionHead eyebrow={s.services.eyebrow} title={s.services.title} text={s.services.text} />
              <div className="service-grid">
                {s.services.cards.map((c, i) => (
                  <Link key={i} to={SERVICE_LINKS[c.icon] || '/الأقسام'} className={`service-card sc-${i + 1} reveal`} style={{ transitionDelay: `${i * 90}ms` }} aria-label={c.title}>
                    <img src={c.image} alt={c.title} loading="lazy" />
                    <div className="service-overlay">
                      {SERVICE_ICONS[c.icon] && <img className="service-ic" src={SERVICE_ICONS[c.icon]} alt="" width="40" height="40" aria-hidden="true" />}
                      <h3>{c.title}</h3>
                      {SERVICE_LINKS[c.icon] && <span className="service-more">تعرف أكثر <Icon name="left" size={16} /></span>}
                    </div>
                  </Link>
                ))}
                {(() => { const st = s.services.cards.find((c) => c.badge); return st ? (
                  <div className="service-stat reveal"><img src={iconStat} alt="" width="40" height="40" aria-hidden="true" /><b>{st.badge}</b><span>{st.badge_label}</span></div>
                ) : null; })()}
              </div>
            </div>
          </section>

          {/* TECHNOLOGY */}
          <section className="tech" style={{ backgroundImage: `url(${s.technology.image})` }}>
            <div className="tech-shade" />
            <div className="container tech-in">
              <div className="tech-body reveal">
                <Eyebrow light>{s.technology.eyebrow}</Eyebrow>
                <h2>{s.technology.title_lines.map((l, i) => <span key={i}>{l}<br /></span>)}</h2>
                <p>{s.technology.text}</p>
                <ul className="tech-features">
                  {s.technology.features.map((f, i) => (
                    <li key={i}><Icon name="checkCircle" size={22} /><div><b>{f.title}</b><span>{f.text}</span></div></li>
                  ))}
                </ul>
                <button className="btn btn-outline-light" onClick={() => openBooking()}>{s.technology.cta}</button>
              </div>
            </div>
          </section>

          {/* STORY / WHY ICC */}
          <section className="section story-sec">
            <div className="container story-in">
              <div className="story-body reveal">
                <Eyebrow>{s.story.eyebrow}</Eyebrow>
                <h2 className="section-title">{s.story.title_lines.map((l, i) => <span key={i}>{l}<br /></span>)}</h2>
                <p className="section-text">{s.story.text}</p>
                <ul className="story-features">
                  {s.story.features.map((f, i) => (
                    <li key={i}><Icon name="checkCircle" size={22} /><div><b>{f.title}</b><span>{f.text}</span></div></li>
                  ))}
                </ul>
                <button className="btn btn-navy" onClick={() => openBooking()}>{s.story.cta}</button>
              </div>
              <div className="story-img reveal"><img src={s.story.image} alt="" loading="lazy" /></div>
            </div>
          </section>

          {/* TEAM */}
          <section className="section team">
            <div className="container">
              <SectionHead eyebrow={s.team.eyebrow} title={s.team.title} text={s.team.text} />
              <div className="doctor-grid">
                {(page.featured_doctors || []).slice(0, 20).map((d) => <DoctorCard key={d.id} doctor={d} showBook />)}
              </div>
              <div className="center-cta"><Link className="btn btn-navy" to={s.team.cta_url}>{s.team.cta}</Link></div>
            </div>
          </section>

          {/* TESTIMONIALS */}
          <section className="section stories">
            <div className="container">
              <SectionHead eyebrow={s.testimonials.eyebrow} title={s.testimonials.title} text={s.testimonials.text} />
            </div>
            <Testimonials items={page.testimonials} />
          </section>

          <PhotoMarquee />
          <Partners items={page.partners} title={s.partners.title} />
        </>
      )}
    </PageState>
  );
}
