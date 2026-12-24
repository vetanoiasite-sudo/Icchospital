import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Google Analytics 4: يعمل فقط عند ضبط VITE_GA_ID (مثال: G-XXXXXXXXXX)
const GA_ID = import.meta.env.VITE_GA_ID;
let loaded = false;

function load() {
  if (loaded || !GA_ID || typeof window === 'undefined') return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { send_page_view: false, anonymize_ip: true });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(s);
}

export default function Analytics() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (!GA_ID || pathname.startsWith('/admin')) return;
    load();
    window.gtag('event', 'page_view', {
      page_path: decodeURIComponent(pathname) + search,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [pathname, search]);
  return null;
}
