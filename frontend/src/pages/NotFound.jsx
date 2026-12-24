import { Link } from 'react-router-dom';
import { useEffect } from 'react';

export default function NotFound() {
  // SeoHead already marks addresses that are not pages as noindex; only the tab title is set here.
  useEffect(() => { document.title = 'الصفحة غير موجودة – ICC'; }, []);
  return (
    <section className="section not-found">
      <div className="container center">
        <h1>404</h1>
        <p>عذراً، الصفحة التي تبحث عنها غير موجودة.</p>
        <Link className="btn btn-primary" to="/">العودة للرئيسية</Link>
      </div>
    </section>
  );
}
