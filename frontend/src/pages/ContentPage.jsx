import usePage from '../hooks/usePage';
import PageState from '../components/PageState';
import BlockRenderer from '../components/BlockRenderer';

/** Text pages: terms, privacy, patient rights ... (content stored as blocks in MySQL). */
export default function ContentPage({ pageKey }) {
  const { page, loading, error } = usePage(pageKey);
  return (
    <PageState loading={loading} error={error}>
      {page && (
        <>
          <section className="legal-hero"><div className="container"><h1>{page.title}</h1></div></section>
          <section className="section legal">
            <div className="container narrow">
              <BlockRenderer blocks={(page.blocks || []).filter((b, i) => !(i === 0 && b.type === 'heading' && b.text === page.title))} />
            </div>
          </section>
        </>
      )}
    </PageState>
  );
}
