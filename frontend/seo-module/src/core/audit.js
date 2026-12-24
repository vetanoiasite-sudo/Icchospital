// The live audit: opens the public site the way Google, social apps and AI tools do (from the server, without
// running scripts) and checks what they get: every page's head, text, links and structured data, plus the
// site-wide files (robots.txt, sitemap, llms.txt, IndexNow) and addresses (http, www, unknown, old).
// Runs in the browser (it uses DOMParser). The fetching is done by the site's backend (see backend/): the browser
// can't open another site's pages, and the backend reports redirects instead of following them.
// Each check is { id, group: 'live' | 'site', label, state }.

import { AI_SEARCH_BOTS, pageUrl } from './seo.js'
import { phraseIn, wordsOf } from './checks.js'

export const SITE_KEY = '#site'

/**
 * A fetcher answers a list of addresses (paths like "/about/" or full URLs on the site) with
 * [{ url, status, ms, location, contentType, contentEncoding, xRobotsTag, hsts, body, error }], in order.
 * See backend/aspnet/SeoAuditController.cs and backend/node/seo-routes.mjs.
 */

const slash = (config, path) => (path === '/' ? '/' : config.trailingSlash === false ? path : `${path}/`)
const ms = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${n} ms`)
const listOf = (arr, max = 3) => (arr.length > max ? `${arr.slice(0, max).join(', ')} and ${arr.length - max} more` : arr.join(', '))
const typesOf = (t) => [].concat(t ?? []).filter(Boolean)

/** Kinds that count as another kind (an AboutPage is a WebPage, a Dentist is a LocalBusiness, …). */
const KIND_OF = {
  WebPage: ['AboutPage', 'ContactPage', 'CollectionPage', 'ItemPage', 'ProfilePage', 'FAQPage', 'QAPage', 'SearchResultsPage', 'CheckoutPage', 'MedicalWebPage', 'RealEstateListing'],
  Organization: ['LocalBusiness', 'Corporation', 'NGO', 'EducationalOrganization', 'MedicalOrganization', 'OnlineStore', 'OnlineBusiness', 'ProfessionalService', 'Store', 'Restaurant', 'Dentist', 'Physician', 'LegalService', 'Hotel', 'FoodEstablishment', 'HealthAndBeautyBusiness', 'HomeAndConstructionBusiness', 'AutomotiveBusiness', 'FinancialService', 'RealEstateAgent', 'TravelAgency', 'SportsActivityLocation', 'EntertainmentBusiness', 'LodgingBusiness'],
}

function samePath(href, site) {
  try {
    return new URL(href, site).pathname.replace(/\/+$/, '') || '/'
  } catch {
    return null
  }
}

/** The links on a page that stay on the site (no mail, phone or app links), as paths with their query. */
function siteLinks(doc, site) {
  const host = new URL(site).host
  const out = new Set()
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href')
    if (!href || /^(mailto:|tel:|#|javascript:|sms:|whatsapp:)/i.test(href)) continue
    try {
      const u = new URL(href, site)
      if (u.host !== host) continue
      out.add(u.pathname + u.search)
    } catch {
      /* not an address */
    }
  }
  return [...out]
}

/** Checks one page's live HTML. */
function checkLivePage(config, path, res, noSlash, saved, ctx) {
  const checks = []
  const add = (id, label, state) => checks.push({ id: `live-${id}`, group: 'live', label, state })
  const page = saved.pages[path] ?? {}
  if (!res || res.status !== 200 || !res.body) {
    add('open', res?.error ? `The page didn’t open: ${res.error}` : `The page didn’t open (answer ${res?.status ?? '—'})`, 'bad')
    return { checks, words: 0 }
  }
  add('open', `Opens in ${ms(res.ms)} (best under 0.8 s)`, res.ms < 800 ? 'good' : res.ms < 2000 ? 'ok' : 'bad')
  if (path !== '/' && noSlash) {
    const target = `${ctx.site}${slash(config, path)}`
    const good = noSlash.status === 200 || ([301, 308].includes(noSlash.status) && noSlash.location === target)
    add(
      'forward',
      noSlash.status === 200
        ? 'The address without “/” opens directly (fine)'
        : good
          ? 'The address without “/” forwards once, permanently'
          : noSlash.location?.startsWith('http:')
            ? 'The address without “/” forwards through http first (two hops): set absolute_redirect off in nginx'
            : `The address without “/” answers ${noSlash.status}${noSlash.location ? ` → ${noSlash.location}` : ''}`,
      good ? 'good' : 'ok',
    )
  }
  add('compressed', res.contentEncoding ? `Sent compressed (${res.contentEncoding})` : 'Sent without compression (slower)', res.contentEncoding ? 'good' : 'ok')

  const doc = new DOMParser().parseFromString(res.body, 'text/html')
  const metaName = (n) => doc.querySelector(`meta[name="${n}"]`)?.getAttribute('content')?.trim() ?? ''
  const metaProp = (n) => doc.querySelector(`meta[property="${n}"]`)?.getAttribute('content')?.trim() ?? ''

  // What Google shows.
  const title = doc.querySelector('title')?.textContent?.trim() ?? ''
  add('title', !title ? 'No <title> on the page' : title === page.title ? 'Google reads the saved title' : `Google reads an older title (“${title}”): publish to update`, !title ? 'bad' : title === page.title ? 'good' : 'ok')
  const description = metaName('description')
  add('desc', !description ? 'No description on the page' : description === page.description ? 'Google reads the saved description' : 'Google reads an older description: publish to update', !description ? 'bad' : description === page.description ? 'good' : 'ok')
  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? ''
  add('canonical', !canonical ? 'No canonical address' : canonical === pageUrl(config, path) ? 'Canonical address is right' : `Canonical address points elsewhere: ${canonical}`, canonical === pageUrl(config, path) ? 'good' : 'bad')
  const robots = `${metaName('robots')} ${res.xRobotsTag ?? ''}`.toLowerCase()
  if (page.noindex) add('robots', robots.includes('noindex') ? 'Hidden from search, as chosen' : 'Still open to search: publish to hide it', robots.includes('noindex') ? 'good' : 'ok')
  else add('robots', robots.includes('noindex') ? 'The page tells search engines not to list it (noindex)' : 'Open to search engines and AI search', robots.includes('noindex') ? 'bad' : 'good')
  const lang = doc.documentElement.getAttribute('lang') ?? ''
  const wantLang = page.lang ?? config.language ?? 'en'
  add('lang', lang === wantLang ? `Language marked (${lang})` : `Language marked as “${lang || 'none'}”, should be ${wantLang}`, lang === wantLang ? 'good' : 'ok')
  const alts = config.alternates?.(path) ?? []
  if (alts.length) {
    const have = [...doc.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => l.getAttribute('hreflang'))
    const missing = alts.filter((a) => !have.includes(a.lang)).map((a) => a.lang)
    add('hreflang', missing.length ? `Language versions not linked: ${missing.join(', ')}` : 'Language versions linked to each other', missing.length ? 'ok' : 'good')
  }

  // Headings and text, as crawlers that don't run scripts read them.
  const h1s = [...doc.querySelectorAll('h1')].map((h) => h.textContent.trim())
  add('h1-count', h1s.length === 1 ? 'One main heading (H1)' : h1s.length ? `${h1s.length} main headings (H1): keep one` : 'No main heading (H1)', h1s.length === 1 ? 'good' : h1s.length ? 'ok' : 'bad')
  if (page.keyphrase?.trim() && h1s.length) {
    const found = phraseIn(h1s.join(' '), page.keyphrase)
    add('h1-key', found === 'exact' ? 'Keyphrase in the live main heading' : found === 'words' ? 'Keyphrase words in the live main heading' : 'Keyphrase not in the live main heading', found === 'exact' ? 'good' : 'ok')
  }
  const main = doc.querySelector('.seo-prerender main') ?? doc.querySelector('main') ?? doc.body
  const words = wordsOf(main?.textContent ?? '').length
  const best = page.textPage ? 300 : (config.audit?.minWords ?? 30)
  add('words', `Words on the page: ${words} (${page.textPage ? 'text page: best 300+' : `best ${best}+`})`, words >= best ? 'good' : words >= best / 2 ? 'ok' : 'bad')
  add('nojs', words > 0 ? 'AI tools that don’t run scripts can read the page' : 'Without scripts the page is empty for AI tools', words > 0 ? 'good' : 'bad')
  const imgs = [...(main?.querySelectorAll('img') ?? [])]
  if (imgs.length) {
    const noAlt = imgs.filter((i) => !i.getAttribute('alt')?.trim()).length
    add('alt', noAlt ? `${noAlt} of ${imgs.length} images have no description (alt text)` : `All ${imgs.length} images are described (alt text)`, noAlt ? 'ok' : 'good')
    const noSize = imgs.filter((i) => !i.getAttribute('width') || !i.getAttribute('height')).length
    add('img-size', noSize ? `${noSize} images without a size (the page jumps while loading)` : 'Images have their sizes (no jumping while loading)', noSize ? 'ok' : 'good')
  }

  // Sharing (WhatsApp, Facebook, X, LinkedIn).
  const og = { 'og:title': metaProp('og:title'), 'og:description': metaProp('og:description'), 'og:image': metaProp('og:image'), 'og:url': metaProp('og:url'), 'twitter:card': metaName('twitter:card') }
  const missingOg = Object.entries(og).filter(([, v]) => !v).map(([k]) => k)
  add('social', missingOg.length ? `Sharing tags missing: ${missingOg.join(', ')}` : 'Sharing tags complete (title, text, image, address)', missingOg.length ? 'bad' : 'good')
  const wantShare = page.socialTitle?.trim() || page.title
  if (og['og:title']) add('social-title', og['og:title'] === wantShare ? 'Shares show the saved share title' : 'Shares show an older title: publish to update', og['og:title'] === wantShare ? 'good' : 'ok')
  if (og['og:image']) {
    const img = ctx.byUrl.get(og['og:image'])
    const okImg = img?.status === 200 && img.contentType?.startsWith('image/')
    add('share-image', okImg ? 'The share image opens' : `The share image doesn’t open (${img?.error ?? img?.status ?? 'not checked'})`, okImg ? 'good' : 'bad')
  }

  // Structured data (what Google and AI assistants read as facts).
  const blocks = [...doc.querySelectorAll('script[type="application/ld+json"]')]
  const types = new Set()
  let broken = 0
  for (const b of blocks) {
    try {
      const data = JSON.parse(b.textContent)
      for (const node of data['@graph'] ?? [].concat(data)) for (const t of typesOf(node['@type'])) types.add(t)
    } catch {
      broken++
    }
  }
  for (const [kind, kinds] of Object.entries(KIND_OF)) if (kinds.some((t) => types.has(t))) types.add(kind)
  if (typesOf(saved.business.type).some((t) => types.has(t))) types.add('Organization')
  const want = [
    'WebSite',
    'WebPage',
    'Organization',
    ...(path === '/' ? [] : ['BreadcrumbList']),
    ...(saved.business.founder?.name?.trim() ? ['Person'] : []),
    ...(page.faq?.length ? ['FAQPage'] : []),
    ...(page.schemaTypes ?? []),
  ]
  const missingTypes = want.filter((t) => !types.has(t))
  add(
    'schema',
    broken ? `${broken} structured-data block can’t be read` : !blocks.length ? 'No structured data' : missingTypes.length ? `Structured data is missing: ${missingTypes.join(', ')}` : `Structured data complete (${types.size} kinds: business, page${path === '/' ? '' : ', breadcrumbs'}${page.faq?.length ? ', FAQ' : ''}…)`,
    broken || !blocks.length ? 'bad' : missingTypes.length ? 'ok' : 'good',
  )

  // Links on the page.
  const links = siteLinks(doc, ctx.site)
  // A link written without the "/" that forwards once to its own page counts as fine.
  const statusOf = (l) => {
    const r = ctx.byUrl.get(l)
    if (!r) return 200
    if ([301, 308].includes(r.status) && r.location && samePath(r.location, ctx.site) === samePath(l, ctx.site) && ctx.byUrl.get(slash(config, samePath(l, ctx.site)))?.status === 200) return 200
    return r.status
  }
  const broken404 = links.filter((l) => statusOf(l) >= 400 || statusOf(l) === 0)
  const forwarding = links.filter((l) => [301, 302, 307, 308].includes(statusOf(l)))
  add(
    'links',
    broken404.length ? `Broken links: ${listOf(broken404)}` : forwarding.length ? `Links to addresses that forward: ${listOf(forwarding)}` : `All ${links.length} links on the page open`,
    broken404.length ? 'bad' : forwarding.length ? 'ok' : 'good',
  )
  const inMap = ctx.sitemap.has(pageUrl(config, path))
  if (page.noindex) add('sitemap', inMap ? 'Still in the sitemap' : 'Left out of the sitemap, as chosen', inMap ? 'ok' : 'good')
  else add('sitemap', inMap ? 'Listed in the sitemap' : 'Not in the sitemap', inMap ? 'good' : 'bad')
  return { checks, words, title }
}

/** Site-wide checks: addresses, robots.txt, sitemap, AI files, IndexNow, verification. */
function checkSite(config, get, ctx, saved, pages) {
  const checks = []
  const add = (id, label, state) => checks.push({ id: `site-${id}`, group: 'site', label, state })
  const host = new URL(ctx.site).host
  const bare = host.replace(/^www\./, '')
  const http = get(`http://${host}/`)
  const httpsOk = [301, 308].includes(http?.status) && http.location?.startsWith('https://')
  add('https', httpsOk ? 'http:// forwards to https:// permanently' : `http:// answers ${http?.status || http?.error || '—'}${http?.location ? ` → ${http.location}` : ''}`, httpsOk ? 'good' : 'bad')
  const other = host.startsWith('www.') ? bare : `www.${host}`
  const www = get(`https://${other}/`)
  const wwwOk = [301, 308].includes(www?.status) && www.location?.startsWith(`https://${host}`)
  add(
    'www',
    www?.status === 0 ? `${other} doesn’t open (people who type it get an error)` : wwwOk ? `${other} forwards to ${host}` : `${other} answers ${www?.status}${www?.location ? ` → ${www.location}` : ' (a second copy of the site)'}`,
    wwwOk ? 'good' : 'ok',
  )
  const home = get('/')
  add('hsts', home?.hsts ? 'Browsers are told to always use https (HSTS)' : 'No HSTS header (browsers may try http first)', home?.hsts ? 'good' : 'ok')

  const robots = get('/robots.txt')
  if (robots?.status !== 200 || !robots.body) add('robots', `robots.txt doesn’t open (${robots?.status})`, 'bad')
  else {
    const txt = robots.body
    const blocksAll = /User-agent:\s*\*[^]*?Disallow:\s*\/\s*$/im.test(txt.split(/\n\s*\n/).find((g) => /User-agent:\s*\*/i.test(g)) ?? '')
    const bots = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Claude-SearchBot'].filter((b) => AI_SEARCH_BOTS.includes(b))
    const named = bots.filter((b) => new RegExp(`User-agent:\\s*${b}\\b`, 'i').test(txt))
    add('robots', blocksAll ? 'robots.txt closes the whole site to search engines' : `robots.txt is open, with a sitemap${txt.includes('Sitemap:') ? '' : ' missing'}; AI search bots welcomed: ${named.length} of ${bots.length}`, blocksAll ? 'bad' : txt.includes('Sitemap:') && named.length === bots.length ? 'good' : 'ok')
  }
  const map = get('/sitemap.xml')
  if (map?.status !== 200 || !map.body) add('sitemap', `sitemap.xml doesn’t open (${map?.status})`, 'bad')
  else {
    const want = pages.filter((p) => !saved.pages[p]?.noindex).map((p) => pageUrl(config, p))
    const missing = want.filter((u) => !ctx.sitemap.has(u))
    add('sitemap', missing.length ? `The sitemap is missing ${missing.length} page(s): ${listOf(missing.map((u) => u.replace(ctx.site, '')))}` : `The sitemap lists all ${want.length} pages`, missing.length ? 'bad' : 'good')
  }
  for (const [id, file, label] of [
    ['llms', '/llms.txt', 'llms.txt (the summary AI assistants read)'],
    ['llms-full', '/llms-full.txt', 'llms-full.txt (every page’s text for AI assistants)'],
  ]) {
    const r = get(file)
    const ok = r?.status === 200 && (r.body?.length ?? 0) > 200 && !/<html/i.test(r.body)
    add(id, ok ? `${label} is online` : `${label} doesn’t open (${r?.status})`, ok ? 'good' : 'bad')
  }
  const indexNowKey = config.indexNowKey
  if (indexNowKey) {
    const key = get(`/${indexNowKey}.txt`)
    const ok = key?.status === 200 && key.body?.trim() === indexNowKey
    add('indexnow', ok ? 'IndexNow key is online (Bing, Yandex and others hear about changes right away)' : key?.status === 200 ? 'IndexNow key file isn’t online (the address shows something else)' : `IndexNow key file doesn’t open (${key?.status})`, ok ? 'good' : 'ok')
  }
  const unknown = get(ctx.unknownPath)
  add('404', unknown?.status === 404 ? 'Unknown addresses answer “not found” (404)' : `Unknown addresses answer ${unknown?.status}, not 404 (a server setting: see server/nginx.conf.example)`, unknown?.status === 404 ? 'good' : 'ok')
  const oldAddress = config.audit?.oldAddress
  if (oldAddress) {
    const [from, to] = oldAddress
    const old = get(from)
    const forwards = (old?.status === 200 && old.body?.includes(to)) || ([301, 308].includes(old?.status) && old.location?.includes(to))
    add('old', forwards ? `Old addresses forward (e.g. ${from} → ${to})` : `An old address doesn’t forward (${from} answers ${old?.status})`, forwards ? 'good' : 'bad')
  }
  if (home?.body) {
    const doc = new DOMParser().parseFromString(home.body, 'text/html')
    const google = doc.querySelector('meta[name="google-site-verification"]')
    add('verify', google ? 'Google Search Console code is on the site' : 'No Google Search Console code yet (Settings tab), so Google’s reports aren’t open to you', google ? 'good' : 'ok')
  }
  const titles = Object.entries(ctx.titles).filter(([, t]) => t)
  const dup = titles.filter(([p, t]) => titles.some(([q, u]) => q !== p && u === t)).map(([p]) => p)
  add('dup-titles', dup.length ? `Pages share a title on the live site: ${listOf(dup)}` : 'Every page has its own title', dup.length ? 'bad' : 'good')
  return checks
}

/**
 * Runs the whole audit. `saved` is the SEO in force as saved (resolveSeo(config, saved)), not unsaved edits.
 * `fetchAll(urls)` opens addresses through the backend; `site` is the address it opens (its GET answer).
 * Returns { at, site, pages: { [path]: { checks, words } }, siteChecks }.
 */
export async function runAudit({ config, saved, fetchAll, site, pages = Object.keys(saved.pages) }) {
  site = String(site ?? config.siteUrl).replace(/\/+$/, '')
  const host = new URL(site).host
  const other = host.startsWith('www.') ? host.slice(4) : `www.${host}`
  const unknownPath = config.audit?.unknownPath ?? '/seo-audit-no-such-page/'
  const first = [
    ...pages.map((p) => slash(config, p)),
    ...(config.trailingSlash === false ? [] : pages.filter((p) => p !== '/')),
    '/robots.txt',
    '/sitemap.xml',
    '/llms.txt',
    '/llms-full.txt',
    ...(config.indexNowKey ? [`/${config.indexNowKey}.txt`] : []),
    unknownPath,
    ...(config.audit?.oldAddress ? [config.audit.oldAddress[0]] : []),
    `http://${host}/`,
    `https://${other}/`,
  ]
  const byUrl = new Map()
  const fetchChunked = async (urls) => {
    for (let i = 0; i < urls.length; i += 80) for (const r of await fetchAll(urls.slice(i, i + 80))) byUrl.set(r.url, r)
  }
  await fetchChunked([...new Set(first)])

  // The sitemap's addresses, the share images and the links found on the pages: opened in a second round.
  const sitemap = new Set([...(byUrl.get('/sitemap.xml')?.body ?? '').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()))
  const second = new Set()
  for (const p of pages) {
    const body = byUrl.get(slash(config, p))?.body
    if (!body) continue
    const doc = new DOMParser().parseFromString(body, 'text/html')
    const image = doc.querySelector('meta[property="og:image"]')?.getAttribute('content')
    if (image && !byUrl.has(image)) second.add(image)
    for (const l of siteLinks(doc, site)) if (!byUrl.has(l)) second.add(l)
  }
  await fetchChunked([...second])

  const ctx = { site, byUrl, sitemap, titles: {}, unknownPath }
  const result = { at: new Date().toISOString(), site, pages: {} }
  for (const p of pages) {
    const noSlash = p === '/' || config.trailingSlash === false ? null : byUrl.get(p)
    const r = checkLivePage(config, p, byUrl.get(slash(config, p)), noSlash, saved, ctx)
    ctx.titles[p] = r.title
    result.pages[p] = { checks: r.checks, words: r.words }
  }
  result.siteChecks = checkSite(config, (u) => byUrl.get(u), ctx, saved, pages)
  return result
}

/** The last audit (kept in this browser) and saving a new one. */
export const lastAudit = (key = 'seo-module-audit') => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
export const keepAudit = (audit, key = 'seo-module-audit') => {
  try {
    localStorage.setItem(key, JSON.stringify(audit))
  } catch {
    /* storage full or blocked: the audit still shows */
  }
}

/**
 * What changed between two audits, check by check: fixed (better now), worse (dropped, or a new problem).
 * Both are flat maps { "page|id": { pageName, label, state } }.
 */
export function compareAudits(before, after) {
  const rank = { bad: 0, ok: 1, good: 2 }
  const fixed = []
  const worse = []
  for (const [k, now] of Object.entries(after)) {
    const was = before[k]
    if (!was) {
      if (now.state !== 'good') worse.push({ ...now, was: null })
    } else if (rank[now.state] > rank[was.state]) fixed.push({ ...now, was: was.state })
    else if (rank[now.state] < rank[was.state]) worse.push({ ...now, was: was.state })
  }
  for (const [k, was] of Object.entries(before)) if (!after[k] && was.state !== 'good') fixed.push({ ...was, label: `${was.label} (no longer applies)`, state: 'good', was: was.state })
  return { fixed, worse }
}
