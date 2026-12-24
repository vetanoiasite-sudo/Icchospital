// SEO / GEO / AEO settings of the ICC site, read by the SEO module (frontend/seo-module).
// Titles and descriptions of every page come from src/seo.pages.json (generated from the database by
// scripts/export-seo-data.mjs); the owner edits them later in Admin > SEO, and those edits win over this file.
// Only facts confirmed on the site/settings are written here: Google and AI assistants repeat them.
import pages from './seo.pages.json' with { type: 'json' }
import reviews from './seo.reviews.json' with { type: 'json' }

// The public address of the site. Set VITE_SITE_URL when building for the real domain.
const SITE_URL = import.meta.env?.VITE_SITE_URL ?? globalThis.process?.env?.VITE_SITE_URL ?? 'https://vetanoia.com/icc'

export default {
  siteUrl: SITE_URL,
  siteName: 'مركز القلب الدولي ICC',
  language: 'ar',
  trailingSlash: true,
  defaultShareImage: '/uploads/share/icc-share.png', // 1200x630, made for WhatsApp / Facebook / X previews
  indexNowKey: 'd1a4f7f54f3b4306b38555bb83f7f216',

  privatePrefixes: ['/admin-dashboard', '/api/'],
  robots: { allow: ['/api/public/'] },

  business: {
    type: 'Hospital',
    name: 'مركز القلب الدولي ICC',
    alternateName: ['ICC', 'مركز ICC للقلب'],
    description:
      'مركز القلب الدولي ICC في سموحة بالإسكندرية: أحدث تقنيات القسطرة وجراحات القلب المفتوح وفحوصات القلب الشاملة مع نخبة من كبار الاستشاريين، وطوارئ قلبية على مدار الساعة.',
    logo: '/uploads/2026/12/icc-logo.png',
    phone: '+2034207320',
    email: 'icc@icchospital.com.eg',
    street: '٢٤ شارع بهاء الدين الغاتوري، سموحة',
    city: 'الإسكندرية',
    region: '',
    postalCode: '',
    country: 'EG',
    areaServed: ['الإسكندرية'],
    services: ['قسطرة القلب', 'جراحات القلب المفتوح', 'فحوصات القلب الشاملة', 'طوارئ قلبية على مدار الساعة'],
    priceRange: '',
    profiles: ['https://www.facebook.com/icc.hospital', 'https://www.instagram.com/icc_egypt/'],
    founder: { name: '', role: '', profiles: [] },
  },

  pages,

  // The words each page shows (public/seo-content.json, made together with seo.pages.json).
  pageText(path, { content, page }) {
    const c = content?.[path] ?? {}
    return { h1: c.h1 ?? page.name ?? page.title, heads: c.heads ?? [], paras: c.paras ?? [] }
  },

  // Crawler menu: the main pages only (the doctors are reached through the doctors page).
  nav: [['/', 'الرئيسية'], ['/عن-المركز', 'عن المركز'], ['/أطباؤنا', 'أطباؤنا'], ['/الأقسام', 'الأقسام'], ['/اتصل-بنا', 'اتصل بنا']],

  // Opening hours and map position (from the site settings): added to the organization node on every page.
  schema(path, { ids, url }) {
    // Patient stories are shown on the home page, so only the home page carries their review markup.
    const reviewNodes = path === '/'
      ? reviews.map((r, i) => ({
          '@type': 'Review',
          '@id': `${url}#review-${i + 1}`,
          itemReviewed: { '@id': ids.organization },
          author: { '@type': 'Person', name: r.author },
          reviewBody: r.body,
          reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 },
          ...(r.date ? { datePublished: r.date } : {}),
          inLanguage: 'ar',
        }))
      : [];
    return [{
      '@type': 'Hospital',
      '@id': ids.organization,
      openingHoursSpecification: [
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'], opens: '09:00', closes: '18:00' },
      ],
      geo: { '@type': 'GeoCoordinates', latitude: 31.217244, longitude: 29.942162 },
      hasMap: 'https://maps.app.goo.gl/1oaLz3GzkvLbpp7DA',
      contactPoint: [{ '@type': 'ContactPoint', contactType: 'emergency', telephone: '16822', availableLanguage: 'ar' }],
    }, ...reviewNodes]
  },

  oldUrls: {},
  audit: { unknownPath: '/seo-audit-no-such-page/', minWords: 30 },
  endpoints: { publicSeo: '/api/public/seo' },

  // Build step only (Node): the content file written by scripts/export-seo-data.mjs.
  async loadContent() {
    const fsName = 'node:fs/promises'
    const { readFile } = await import(/* @vite-ignore */ fsName)
    return JSON.parse(await readFile('public/seo-content.json', 'utf8'))
  },

  build: { headMarker: '<!--seo-head-->', root: '<div id="root"></div>', faqTitle: 'الأسئلة الشائعة' },
}
