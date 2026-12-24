// After the site's build (vite build, etc.): writes a ready HTML file for each page (dist/about/index.html, …) with
// its own head (title, description, canonical, sharing tags, structured data) and the page's real text, so search
// engines and AI crawlers that don't run JavaScript read the page. Visitors get the same app as before (the app
// replaces the text when it starts). Also writes robots.txt, sitemap.xml, llms.txt, llms-full.txt, app.html (the
// app alone, for the server's "not found" answer), small forwarding pages for old addresses, the IndexNow key file
// and build-info.json.
//
// The site's index.html needs two markers: <!--seo-head--> inside <head>, and <div id="root"></div> (both names
// can be changed in config.build).

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { headHtml } from '../core/head.js'
import { llmsFullTxt, llmsTxt, robotsTxt, sitemapXml } from '../core/files.js'
import { dirOf, pageUrl, resolveSeo, siteUrlOf } from '../core/seo.js'

export const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The page's file: a folder with index.html (trailing-slash addresses) or path.html. */
function fileOf(config, dist, path) {
  if (path === '/') return join(dist, 'index.html')
  const parts = path.slice(1).split('/')
  return config.trailingSlash === false ? join(dist, ...parts.slice(0, -1), `${parts.at(-1)}.html`) : join(dist, ...parts, 'index.html')
}

/** The page's text when the site gives no pageHtml: its H1, headings and paragraphs from pageText. */
function defaultBody(config, path, ctx) {
  const t = config.pageText?.(path, ctx) ?? {}
  const heads = (t.heads ?? []).filter(Boolean)
  const paras = (t.paras ?? []).filter(Boolean)
  return `<h1>${esc(t.h1 ?? ctx.page.title)}</h1>
${heads.map((h) => `<h2>${esc(h)}</h2>`).join('\n')}
${paras.map((p) => `<p>${esc(p)}</p>`).join('\n')}`
}

/** The page's FAQ as visible text (the FAQ markup must match what the page shows). */
const faqHtml = (page, title) =>
  page.faq?.length ? `<section><h2>${esc(title)}</h2>${page.faq.map(({ q, a }) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</section>` : ''

/** The site's menu and footer, for crawlers (links between pages, contact details). */
function navHtml(config, seo) {
  const items = config.nav ?? Object.entries(seo.pages).filter(([, p]) => p.name && !p.noindex).map(([path, p]) => [path, p.name])
  const href = (p) => (p === '/' || config.trailingSlash === false ? p : `${p}/`)
  return `<nav aria-label="Main"><ul>${items.map(([p, label]) => `<li><a href="${esc(href(p))}">${esc(label)}</a></li>`).join('')}</ul></nav>`
}
function footerHtml(config, seo) {
  const b = seo.business
  const parts = [
    b.email && `<a href="mailto:${esc(b.email)}">${esc(b.email)}</a>`,
    b.phone && `<a href="tel:${esc(b.phone)}">${esc(b.phone)}</a>`,
    [b.street, b.city, b.country].some(Boolean) && esc([b.street, b.city, b.country].filter(Boolean).join(', ')),
    ...(b.sameAs ?? []).map((u) => `<a href="${esc(u)}">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>`),
  ].filter(Boolean)
  return `<footer><p>${parts.join(' · ')}</p>${config.footerHtml?.(seo) ?? ''}</footer>`
}

/** A tiny page at an old address that forwards straight to the new one (Google treats it as a permanent move). */
function movedHtml(config, to) {
  const target = /[?#]/.test(to) || to.endsWith('/') || config.trailingSlash === false ? to : `${to}/`
  const site = siteUrlOf(config)
  return `<!doctype html>
<html lang="${esc(config.language ?? 'en')}"><head><meta charset="utf-8" /><title>${esc(config.siteName ?? '')}</title>
<link rel="canonical" href="${esc(site + target)}" />
<meta http-equiv="refresh" content="0; url=${esc(target)}" />
<script>location.replace(${JSON.stringify(target).replace(/</g, '\\u003c')} + location.hash)</script>
</head><body><p>This page has moved: <a href="${esc(target)}">${esc(site + target)}</a></p></body></html>
`
}

async function write(file, text) {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, text)
}

/**
 * Writes every file. `saved`: the admin's saved SEO (null → the config's values); `content`: the site's content
 * (whatever config.pageText / pageHtml / pageData read).
 */
export async function prerender({ config, dist, saved = null, content = {}, log = console.log }) {
  const seo = resolveSeo(config, saved)
  const builtAt = new Date().toISOString()
  const headMarker = config.build?.headMarker ?? '<!--seo-head-->'
  const root = config.build?.root ?? '<div id="root"></div>'
  const shell = await readFile(join(dist, 'index.html'), 'utf8')
  if (!shell.includes(headMarker) || !shell.includes(root)) throw new Error(`prerender: dist/index.html needs ${headMarker} in <head> and ${root}`)
  // Hides the crawler text as soon as scripts run (the app draws the page itself).
  const hide = `<script>document.documentElement.classList.add('js')</script>\n    <style>.js .seo-prerender{display:none}</style>`
  const faqTitle = config.build?.faqTitle ?? 'Frequently asked questions'
  const nav = navHtml(config, seo)
  const footer = footerHtml(config, seo)

  const bodies = {}
  for (const [path, page] of Object.entries(seo.pages)) {
    const ctx = { content, seo, page, esc, pageUrl: (p) => pageUrl(config, p) }
    const data = { modified: builtAt, ...(config.pageData?.(path, ctx) ?? {}) }
    bodies[path] = `${config.pageHtml?.(path, { ...ctx, data }) ?? defaultBody(config, path, ctx)}\n${faqHtml(page, faqTitle)}`
    const lang = page.lang ?? config.language ?? 'en'
    const html = shell
      .replace(/<html[^>]*>/, () => `<html lang="${esc(lang)}" dir="${dirOf(lang)}">`)
      .replace(headMarker, () => `${headHtml(config, seo, path, data)}\n    ${config.build?.extraHead?.(path, ctx) ?? ''}${hide}`)
      .replace(root, () => root.replace('></', `><div class="seo-prerender">${nav}<main>${bodies[path]}</main>${footer}</div></`))
    await write(fileOf(config, dist, path), html)
  }

  // The app on its own, for addresses that aren't pages: the web server sends it with "404 not found" for unknown
  // addresses and as a normal page for screens the app draws itself (accounts, shared links). Never in search.
  await write(
    join(dist, 'app.html'),
    shell.replace(headMarker, () => `<title>${esc(config.siteName ?? seo.business.name)}</title>\n    <meta name="robots" content="noindex, follow" />`),
  )

  // Old addresses (a previous site): a small page at each that forwards to the new page.
  const old = Object.entries(config.oldUrls ?? {}).filter(([from]) => !seo.pages[from])
  for (const [from, to] of old) await write(join(dist, ...from.slice(1).split('/'), 'index.html'), movedHtml(config, to))

  if (config.build?.robots !== false) await write(join(dist, 'robots.txt'), robotsTxt(config, seo))
  if (config.build?.sitemap !== false) await write(join(dist, 'sitemap.xml'), sitemapXml(config, seo, { lastmod: builtAt.slice(0, 10) }))
  await write(join(dist, 'llms.txt'), llmsTxt(config, seo))
  await write(join(dist, 'llms-full.txt'), llmsFullTxt(config, seo, bodies, { updated: builtAt }))
  if (config.indexNowKey) await write(join(dist, `${config.indexNowKey}.txt`), config.indexNowKey)
  // When this version of the pages was made: the admin compares it with the last save ("not published yet").
  await write(join(dist, 'build-info.json'), JSON.stringify({ builtAt, savedSeo: Boolean(saved) }))
  log(`seo prerender: ${Object.keys(seo.pages).length} pages, ${old.length} old addresses forwarded, robots.txt, sitemap.xml, llms.txt, llms-full.txt${saved ? '' : ' (built-in SEO values: no saved changes found)'}`)
  return { seo, bodies, builtAt }
}
