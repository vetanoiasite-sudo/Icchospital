// A page's <head> for search engines, AI tools and link previews: title, description, robots, canonical,
// language versions, sharing tags, site-verification codes and structured data.
//   headHtml(...)  → the tags as HTML, written into each page's file at build time (crawlers that don't run
//                    JavaScript read this);
//   applyHead(...) → the same tags set on the live document while visitors move around a single-page app.

import { absUrl, pageUrl } from './seo.js'
import { schemaGraph } from './schema.js'

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const code = (s) => String(s ?? '').trim().replace(/[^A-Za-z0-9_\-=]/g, '')

const OG_LOCALE = { en: 'en_US', ar: 'ar_AR', fr: 'fr_FR', de: 'de_DE', es: 'es_ES', it: 'it_IT', pt: 'pt_PT', nl: 'nl_NL', tr: 'tr_TR', ru: 'ru_RU' }

/** Everything the head needs for one page, worked out once (used by both headHtml and applyHead). */
export function headFor(config, seo, path, data = {}) {
  const page = seo.pages[path]
  const url = pageUrl(config, path)
  const image = absUrl(config, page.image) || data.shareImage || absUrl(config, config.defaultShareImage) || absUrl(config, seo.business.logo)
  const lang = page.lang ?? config.language ?? 'en'
  return {
    page,
    url,
    lang,
    title: page.title,
    description: page.description,
    robots: page.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large',
    shareTitle: page.socialTitle?.trim() || page.title,
    shareText: page.socialDescription?.trim() || page.description,
    image,
    locale: OG_LOCALE[lang.slice(0, 2)] ?? lang.replace('-', '_'),
    alternates: config.alternates?.(path) ?? [],
    google: code(seo.settings.googleVerification),
    bing: code(seo.settings.bingVerification),
    graph: schemaGraph(config, seo, path, { ...data, shareImage: image }),
  }
}

/** The head tags as HTML (build time). */
export function headHtml(config, seo, path, data = {}) {
  const h = headFor(config, seo, path, data)
  return [
    `<title>${esc(h.title)}</title>`,
    `<meta name="description" content="${esc(h.description)}" />`,
    `<meta name="robots" content="${h.robots}" />`,
    `<link rel="canonical" href="${esc(h.url)}" />`,
    ...h.alternates.map((a) => `<link rel="alternate" hreflang="${esc(a.lang)}" href="${esc(a.href)}" />`),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(config.siteName ?? seo.business.name)}" />`,
    `<meta property="og:title" content="${esc(h.shareTitle)}" />`,
    `<meta property="og:description" content="${esc(h.shareText)}" />`,
    `<meta property="og:url" content="${esc(h.url)}" />`,
    ...(h.image ? [`<meta property="og:image" content="${esc(h.image)}" />`] : []),
    `<meta property="og:locale" content="${esc(h.locale)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(h.shareTitle)}" />`,
    `<meta name="twitter:description" content="${esc(h.shareText)}" />`,
    ...(h.image ? [`<meta name="twitter:image" content="${esc(h.image)}" />`] : []),
    ...(h.google ? [`<meta name="google-site-verification" content="${h.google}" />`] : []),
    ...(h.bing ? [`<meta name="msvalidate.01" content="${h.bing}" />`] : []),
    `<script type="application/ld+json" id="seo-jsonld">${JSON.stringify(h.graph).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ')
}

/** Sets (or adds) one tag in <head>. */
function setTag(doc, selector, create, attrs) {
  let el = doc.head.querySelector(selector)
  if (!el) {
    el = doc.createElement(create)
    doc.head.appendChild(el)
  }
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  return el
}

/**
 * Sets the page's head on the live document (browser). Private screens (config.privatePrefixes) and addresses that
 * aren't pages get noindex. Returns false when the path isn't one of the site's pages.
 */
export function applyHead(config, seo, pathname, data = {}, doc = globalThis.document) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/'
  const meta = (name, content) => setTag(doc, `meta[name="${name}"]`, 'meta', { name, content })
  const prop = (property, content) => setTag(doc, `meta[property="${property}"]`, 'meta', { property, content })
  const drop = (selector) => doc.head.querySelectorAll(selector).forEach((el) => el.remove())
  const page = seo.pages[path]
  if (!page || (config.privatePrefixes ?? []).some((p) => path.startsWith(p))) {
    meta('robots', 'noindex, follow')
    drop('link[rel="canonical"], script#seo-jsonld, link[rel="alternate"][hreflang]')
    return false
  }
  const h = headFor(config, seo, path, data)
  doc.title = h.title
  doc.documentElement.lang = h.lang
  drop('link[rel="alternate"][hreflang]')
  for (const a of h.alternates) {
    const link = doc.createElement('link')
    link.setAttribute('rel', 'alternate')
    link.setAttribute('hreflang', a.lang)
    link.setAttribute('href', a.href)
    doc.head.appendChild(link)
  }
  meta('description', h.description)
  meta('robots', h.robots)
  setTag(doc, 'link[rel="canonical"]', 'link', { rel: 'canonical', href: h.url })
  prop('og:title', h.shareTitle)
  prop('og:description', h.shareText)
  prop('og:url', h.url)
  if (h.image) prop('og:image', h.image)
  meta('twitter:card', 'summary_large_image')
  meta('twitter:title', h.shareTitle)
  meta('twitter:description', h.shareText)
  if (h.image) meta('twitter:image', h.image)
  if (h.google) meta('google-site-verification', h.google)
  if (h.bing) meta('msvalidate.01', h.bing)
  setTag(doc, 'script#seo-jsonld', 'script', { id: 'seo-jsonld', type: 'application/ld+json' }).textContent = JSON.stringify(h.graph)
  return true
}

/** Private screens (admin, accounts, shared links): out of search results and AI indexes. */
export function applyNoIndex(doc = globalThis.document) {
  setTag(doc, 'meta[name="robots"]', 'meta', { name: 'robots', content: 'noindex, nofollow' })
  doc.head.querySelectorAll('link[rel="canonical"], script#seo-jsonld, link[rel="alternate"][hreflang]').forEach((el) => el.remove())
}


