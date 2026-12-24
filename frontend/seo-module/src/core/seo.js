// The SEO facts in force for a site: the site's config (seo.config.js) with the admin's saved changes laid over it.
// Used by the head component in the browser, by the build step that writes each page's HTML, by the admin page and
// by the audit, so all of them agree on every title, description and business detail.

import { clone, merge } from './merge.js'

/** Search engines and AI answer / assistant crawlers: always welcome on public pages (named in robots.txt). */
export const AI_SEARCH_BOTS = [
  'Googlebot', 'Bingbot', 'Applebot', 'DuckDuckBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User',
  'Claude-SearchBot', 'Claude-User',
]

/** Crawlers that collect pages to train AI models (blocked only when the admin turns "Block AI training" on). */
export const AI_TRAINING_BOTS = ['GPTBot', 'Google-Extended', 'CCBot', 'ClaudeBot', 'Applebot-Extended', 'Bytespider', 'meta-externalagent']

/** Languages written right to left (for dir="rtl"). */
export const RTL = new Set(['ar', 'he', 'fa', 'ur'])

/** The page fields the admin can edit (everything else about a page lives in the config only). */
export const EDITABLE_PAGE_FIELDS = {
  title: '',
  description: '',
  keyphrase: '',
  related: [],
  image: '',
  socialTitle: '',
  socialDescription: '',
  noindex: false,
  faq: [],
}

const BUSINESS_DEFAULTS = {
  type: 'LocalBusiness',
  name: '',
  alternateName: [],
  description: '',
  logo: '',
  phone: '',
  email: '',
  street: '',
  city: '',
  region: '',
  postalCode: '',
  country: '',
  areaServed: [],
  services: [],
  priceRange: '',
  profiles: [],
  founder: { name: '', role: '', profiles: [] },
}

const SETTINGS_DEFAULTS = { blockAiTraining: false, googleVerification: '', bingVerification: '' }

/** The site's address without a trailing slash. */
export const siteUrlOf = (config) => String(config.siteUrl ?? '').replace(/\/+$/, '')

/**
 * A page's public address. With `trailingSlash` (the default, for sites that write each page as a folder:
 * /about/index.html) every page ends with "/", the one address the server answers without a redirect.
 */
export function pageUrl(config, path) {
  const site = siteUrlOf(config)
  if (path === '/') return `${site}/`
  // Non-Latin paths (Arabic slugs) are percent-encoded in the public address, as browsers and sitemaps expect.
  const bare = path.replace(/\/+$/, '').split('/').map((seg) => encodeURIComponent(seg)).join('/')
  return config.trailingSlash === false ? `${site}${bare}` : `${site}${bare}/`
}

/** "/about" for "/about/" or "/about": the key pages are stored under. */
export const normPath = (pathname = '/') => (pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : '/')

/** An address on the site as a full URL (images, logo). */
export const absUrl = (config, href) => (!href ? '' : /^https?:\/\//.test(href) ? href : `${siteUrlOf(config)}${href.startsWith('/') ? '' : '/'}${href}`)

/** Everything the admin can change, with the config's values as the built-in ones. */
export function seoDefaults(config) {
  const pages = {}
  for (const [path, p] of Object.entries(config.pages ?? {})) {
    pages[path] = {}
    for (const [k, empty] of Object.entries(EDITABLE_PAGE_FIELDS)) pages[path][k] = p[k] ?? clone(empty)
  }
  return {
    pages,
    business: merge(BUSINESS_DEFAULTS, config.business ?? {}),
    settings: merge(SETTINGS_DEFAULTS, config.settings ?? {}),
  }
}

/**
 * The SEO in force: the admin's saved changes (`saved`, may be null) over the config. Only pages in the config
 * count. Each resolved page also carries its config-only fields (name, type, lang, textPage, …).
 * `business.sameAs` is every profile link (for structured data).
 */
export function resolveSeo(config, saved) {
  const base = seoDefaults(config)
  const s = saved ?? {}
  const seo = {
    business: merge(base.business, s.business ?? {}),
    settings: merge(base.settings, s.settings ?? {}),
    pages: {},
  }
  for (const [path, own] of Object.entries(config.pages ?? {})) {
    const editable = merge(base.pages[path], s.pages?.[path] ?? {})
    seo.pages[path] = { ...own, ...editable, lang: own.lang ?? config.language ?? 'en' }
  }
  const b = seo.business
  b.phone = String(b.phone ?? '').replace(/[^\d+]/g, '')
  b.sameAs = [...new Set((b.profiles ?? []).map((x) => (typeof x === 'string' ? x : x?.href)).filter(Boolean))]
  return seo
}

/** The form's starting point in the admin: every editable value in force. */
export function draftFrom(config, saved) {
  const r = resolveSeo(config, saved)
  const pages = {}
  for (const [path, p] of Object.entries(r.pages)) {
    pages[path] = {}
    for (const [k, empty] of Object.entries(EDITABLE_PAGE_FIELDS)) pages[path][k] = p[k] ?? clone(empty)
    pages[path].noindex = Boolean(pages[path].noindex)
  }
  const { sameAs, ...business } = r.business // eslint-disable-line no-unused-vars -- rebuilt from profiles
  return clone({ pages, business, settings: r.settings })
}

/** Tidies a draft before saving: empty list lines dropped, spaces trimmed. */
export function cleanDraft(draft) {
  const body = clone(draft)
  const lines = (arr) => (arr ?? []).map((x) => String(x).trim()).filter(Boolean)
  for (const p of Object.values(body.pages ?? {})) {
    p.related = lines(p.related)
    p.faq = (p.faq ?? []).map((f) => ({ q: String(f.q ?? '').trim(), a: String(f.a ?? '').trim() })).filter((f) => f.q && f.a)
  }
  const b = body.business ?? {}
  for (const k of ['alternateName', 'areaServed', 'services', 'profiles']) b[k] = lines(b[k])
  if (b.founder) b.founder.profiles = lines(b.founder.profiles)
  return body
}

/** The page's language direction. */
export const dirOf = (lang) => (RTL.has(String(lang ?? '').slice(0, 2)) ? 'rtl' : 'ltr')
