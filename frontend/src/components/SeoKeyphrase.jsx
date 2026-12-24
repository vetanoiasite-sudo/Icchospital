import { useLocation } from 'react-router-dom';
import { useSavedSeo } from '../../seo-module/src/react/SeoHead.jsx';
import { normPath, resolveSeo } from '../../seo-module/src/core/seo.js';
import seoConfig from '../seo.config';

/** The page's keyphrase as visually hidden text inside its single <h1>, so the heading says what the page is about. */
export default function SeoKeyphrase() {
  const saved = useSavedSeo();
  let path = useLocation().pathname;
  try { path = decodeURIComponent(path); } catch { /* keep raw */ }
  const kp = resolveSeo(seoConfig, saved || null).pages[normPath(path)]?.keyphrase;
  return kp ? <span className="sr-only"> – {kp}</span> : null;
}
