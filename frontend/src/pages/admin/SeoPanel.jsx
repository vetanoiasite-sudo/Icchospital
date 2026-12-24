import { useMemo } from 'react';
import { SeoAdmin } from '../../../seo-module/src/react/SeoAdmin.jsx';
import { httpAdapter } from '../../../seo-module/src/core/adapter.js';
import '../../../seo-module/src/react/seo-admin.css';
import seoConfig from '../../seo.config';
import { getToken } from '../../services/api';

const TEXTS = {
  title: 'SEO وبحث الذكاء الاصطناعي',
  subtitle: 'كيف يظهر الموقع في جوجل وفي إجابات ChatGPT وPerplexity وGemini وClaude. (واجهة هذه الشاشة بالإنجليزية.)',
  saved: 'تم الحفظ.',
  notConfigured:
    'ما تحفظه يظهر للزوار خلال دقيقة. أما صفحات الزواحف (جوجل ومحركات الذكاء الاصطناعي) فتُحدَّث عند إعادة بناء الموقع: شغّل npm run build في مجلد frontend ثم ارفع مجلد dist.',
};

/** Admin > SEO: the SEO module's screen, talking to /api/admin/seo with the admin's token. */
export default function SeoPanel() {
  const adapter = useMemo(
    () =>
      httpAdapter({
        base: (import.meta.env.VITE_API_URL || '') + '/api',
        headers: () => ({ Authorization: `Bearer ${getToken()}` }),
        loadContent: () => fetch('/seo-content.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
        publish: false,
      }),
    [],
  );
  return <SeoAdmin config={seoConfig} adapter={adapter} texts={TEXTS} />;
}
