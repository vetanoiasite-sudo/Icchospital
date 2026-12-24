import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import usePage from '../hooks/usePage';
import { siteApi } from '../services/api';
import { useSite } from '../context/SiteContext';
import PageState from '../components/PageState';
import PageHero from '../components/PageHero';
import DoctorCard from '../components/DoctorCard';
import Icon from '../components/Icon';
import Loader from '../components/Loader';

export default function Doctors({ pageKey = 'doctors' }) {
  const { page, s, loading, error } = usePage(pageKey);
  const { site } = useSite();
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const q = params.get('q') || '';
  const spec = params.get('specialty') || '';
  const [text, setText] = useState(q);
  const [list, setList] = useState({ items: [], loading: true });

  // debounce search typing into the URL (shareable, back-button friendly)
  useEffect(() => {
    const t = setTimeout(() => {
      if (text !== q) {
        const n = new URLSearchParams(params);
        text ? n.set('q', text) : n.delete('q');
        setParams(n, { replace: true });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line

  useEffect(() => {
    let alive = true;
    setList((l) => ({ ...l, loading: true }));
    siteApi.doctors({ q: q || undefined, specialty: spec || undefined, per_page: 100 })
      .then((r) => alive && setList({ items: r.items, loading: false }))
      .catch(() => alive && setList({ items: [], loading: false, failed: true }));
    return () => { alive = false; };
  }, [q, spec]);

  // "/أطباؤنا#search" (e.g. the home page "browse the whole team" button) lands on the search bar
  useEffect(() => {
    if (!page || hash !== '#search') return undefined;
    const t = setTimeout(() => document.getElementById('search')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
    return () => clearTimeout(t);
  }, [page, hash]);

  const i = s.intro || {};
  const setSpec = (v) => {
    const n = new URLSearchParams(params);
    v ? n.set('specialty', v) : n.delete('specialty');
    setParams(n, { replace: true });
  };
  const reset = () => { setText(''); setParams({}, { replace: true }); };

  return (
    <PageState loading={loading} error={error}>
      {page && (
        <>
          <PageHero eyebrow={i.eyebrow} title={i.title} text={i.text} bg="/uploads/2026/05/Frame.png" />
          <div className="container hero-filter-wrap" id="search">
              <form className="filters reveal" onSubmit={(e) => e.preventDefault()} role="search">
                <label className="search-box">
                  <Icon name="search" size={20} />
                  <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={i.search_placeholder} aria-label={i.search_placeholder} />
                </label>
                <label className="select-box">
                  <select value={spec} onChange={(e) => setSpec(e.target.value)} aria-label={i.specialty_label}>
                    <option value="">{i.specialty_label}</option>
                    {(site?.specialties || []).map((sp) => <option key={sp.id} value={sp.slug}>{sp.name}</option>)}
                  </select>
                  <Icon name="chevron" size={18} />
                </label>
                <button type="button" className="btn btn-ghost" onClick={reset}>{i.reset}</button>
              </form>
            </div>
          <section className="section doctors-sec" style={{ paddingTop: 0 }}>
            <div className="container">

              {list.loading ? <Loader /> : list.items.length === 0 ? (
                <p className="empty">{i.empty}</p>
              ) : (
                <div className="doctor-grid">
                  {list.items.map((d) => <DoctorCard key={d.id} doctor={d} showBook labels={{ book: i.book, view: i.view }} />)}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </PageState>
  );
}
