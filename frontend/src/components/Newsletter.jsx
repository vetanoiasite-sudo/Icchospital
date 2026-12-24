import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { siteApi, apiError } from '../services/api';
import { SeoFaq, useSavedSeo } from '../../seo-module/src/react/SeoHead.jsx';
import seoConfig from '../seo.config';

/** The page's FAQ (from Admin > SEO), shown just above the newsletter box on every page. */
function PageFaq() {
  const saved = useSavedSeo();
  let path = useLocation().pathname;
  try { path = decodeURIComponent(path); } catch { /* keep raw */ }
  return <div className="container"><SeoFaq config={seoConfig} saved={saved} pathname={path} title="الأسئلة الشائعة" /></div>;
}

export default function Newsletter(props) {
  return (
    <>
      <PageFaq />
      <NewsletterBox {...props} />
    </>
  );
}

function NewsletterBox({ data }) {
  const [email, setEmail] = useState('');
  const [st, setSt] = useState({ busy: false, ok: false, err: '' });
  if (!data) return null;

  const submit = async (e) => {
    e.preventDefault();
    setSt({ busy: true, ok: false, err: '' });
    try {
      await siteApi.subscribe(email);
      setSt({ busy: false, ok: true, err: '' });
      setEmail('');
    } catch (er) {
      setSt({ busy: false, ok: false, err: apiError(er).status === 422 ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'تعذر الاشتراك حالياً.' });
    }
  };

  return (
    <section className="newsletter" style={{ backgroundImage: 'url(/uploads/2026/04/TOP-1-scaled.png)' }}>
      <div className="container newsletter-in">
        <div className="newsletter-body reveal">
          <h2>{data.title}</h2>
          <p>{data.text}</p>
          <form className="news-form" onSubmit={submit} noValidate>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={data.placeholder} aria-label={data.placeholder} />
            <button className="btn btn-light" disabled={st.busy}>{st.busy ? '...' : data.button}</button>
          </form>
          {st.ok && <p className="news-msg ok" role="status">تم الاشتراك بنجاح. شكراً لك!</p>}
          {st.err && <p className="news-msg err" role="alert">{st.err}</p>}
          <small>
            {data.note.split('سياسة الخصوصية')[0]}
            <Link to={data.privacy_url}>سياسة الخصوصية</Link>
            {data.note.split('سياسة الخصوصية')[1]}
          </small>
        </div>
        <div className="newsletter-pic"><img className="newsletter-img" src={data.image} alt={data.title} loading="lazy" /></div>
      </div>
    </section>
  );
}
