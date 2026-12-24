import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import BookingModal from '../components/BookingModal';
import useReveal from '../hooks/useReveal';
import Analytics from '../components/Analytics.jsx';
import { SeoHead, useSavedSeo } from '../../seo-module/src/react/SeoHead.jsx';
import seoConfig from '../seo.config';

// React Router hands over the raw (percent-encoded) path; the SEO config is keyed by the readable Arabic path.
const readable = (p) => { try { return decodeURIComponent(p); } catch { return p; } };

export default function MainLayout() {
  const { pathname: rawPath } = useLocation();
  const pathname = readable(rawPath);
  const saved = useSavedSeo();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  useReveal(pathname);
  const isHome = pathname === '/' || pathname === '/landing-page-final';
  return (
    <div className={`app ${isHome ? 'is-home' : 'is-inner'}`}>
      <a className="skip-link" href="#main">تخطي إلى المحتوى</a>
      <Header />
      <SeoHead config={seoConfig} saved={saved} pathname={pathname} />
      <Analytics />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
      <BookingModal />
    </div>
  );
}
