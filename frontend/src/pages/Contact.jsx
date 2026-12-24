import { useState } from 'react';
import usePage from '../hooks/usePage';
import { siteApi, apiError } from '../services/api';
import { useSite } from '../context/SiteContext';
import PageState from '../components/PageState';
import PageHero from '../components/PageHero';
import SectionHead from '../components/SectionHead';
import Field from '../components/Field';
import Icon from '../components/Icon';

const EMPTY = { full_name: '', phone: '', email: '', subject: '', message: '' };

export default function Contact({ pageKey = 'contact' }) {
  const { page, s, loading, error } = usePage(pageKey);
  const { site } = useSite();
  const [f, setF] = useState(EMPTY);
  const [st, setSt] = useState({ busy: false, ok: false, err: '', fields: {} });
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSt({ busy: true, ok: false, err: '', fields: {} });
    try {
      await siteApi.contact(f);
      setF(EMPTY);
      setSt({ busy: false, ok: true, err: '', fields: {} });
    } catch (er) {
      const x = apiError(er);
      setSt({ busy: false, ok: false, err: x.status === 422 ? 'يرجى مراجعة الحقول المطلوبة.' : x.status === 429 ? x.message : 'تعذر إرسال الرسالة حالياً.', fields: x.fields });
    }
  };

  return (
    <PageState loading={loading} error={error}>
      {page && (
        <>
          <PageHero eyebrow={s.intro.eyebrow} title={s.intro.title} text={s.intro.text} image={s.intro.image} />

          <section className="section contact-info">
            <div className="container">
              <SectionHead eyebrow={s.info.eyebrow} title={s.info.title} text={s.info.text} />
              <div className="info-cards">
                {s.info.cards.map((c, i) => {
                  const Tag = c.href ? 'a' : 'div';
                  return (
                    <Tag key={i} className="info-card reveal" href={c.href} style={{ transitionDelay: `${i * 70}ms` }}>
                      <span className="info-ic"><Icon name={c.icon} size={24} /></span>
                      <h3>{c.title}</h3>
                      <p style={{ whiteSpace: 'pre-line' }}>{c.value}</p>
                    </Tag>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="section contact-form-sec">
            <div className="container contact-grid">
              <form className="form contact-form reveal" onSubmit={submit} noValidate>
                <h2>{s.form.title}</h2>
                <p className="muted">{s.form.text}</p>
                <div className="grid-2">
                  <Field label={s.form.labels.full_name} error={st.fields.full_name}><input required value={f.full_name} onChange={set('full_name')} autoComplete="name" /></Field>
                  <Field label={s.form.labels.phone} error={st.fields.phone}><input type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" /></Field>
                </div>
                <div className="grid-2">
                  <Field label={s.form.labels.email} error={st.fields.email}><input type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
                  <Field label={s.form.labels.subject} error={st.fields.subject}><input value={f.subject} onChange={set('subject')} /></Field>
                </div>
                <Field label={s.form.labels.message} error={st.fields.message}><textarea required rows="5" value={f.message} onChange={set('message')} /></Field>
                {st.err && <p className="form-error" role="alert">{st.err}</p>}
                {st.ok && <p className="form-ok" role="status">{s.form.success}</p>}
                <button className="btn btn-primary" disabled={st.busy}>{st.busy ? '...' : s.form.submit}</button>
                <small className="muted">{s.form.consent}</small>
              </form>
              <div className="map-card reveal">
                <iframe
                  title="map"
                  loading="lazy"
                  src="https://maps.google.com/maps?q=ICC%20%2831.217244%2C29.942162%29&ll=31.217244%2C29.942162&t=m&z=17&hl=ar&output=embed&iwloc=near"
                />
                <a className="map-hit" href="https://maps.app.goo.gl/1oaLz3GzkvLbpp7DA" target="_blank" rel="noopener noreferrer" aria-label="افتح موقع مركز القلب الدولي ICC على خرائط جوجل" />
              </div>
            </div>
          </section>

          <section className="section contact-stats">
            <div className="container stats-row">
              {s.stats.map((x, i) => <div key={i} className="stat-box reveal"><b>{x.value}</b><span>{x.label}</span></div>)}
            </div>
          </section>
        </>
      )}
    </PageState>
  );
}
