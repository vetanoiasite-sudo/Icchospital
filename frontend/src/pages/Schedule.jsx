import usePage from '../hooks/usePage';
import { useSite } from '../context/SiteContext';
import PageState from '../components/PageState';
import PageHero from '../components/PageHero';

export default function Schedule({ pageKey = 'outpatient-schedule' }) {
  const { page, s, loading, error } = usePage(pageKey);
  const { site } = useSite();
  return (
    <PageState loading={loading} error={error}>
      {page && (
        <>
          <PageHero eyebrow={s.intro.eyebrow} title={s.intro.title} text={s.intro.text} image={s.intro.image} crop />
          <section className="section schedule-sec">
            <div className="container">
              <header className="section-head center reveal">
                <h2 className="section-title">{s.table.title}</h2>
                <p className="section-text">{s.table.text}</p>
              </header>
              <div className="schedule-table reveal"><img src={s.table.image} alt={s.table.title} /></div>
            </div>
          </section>
        </>
      )}
    </PageState>
  );
}
