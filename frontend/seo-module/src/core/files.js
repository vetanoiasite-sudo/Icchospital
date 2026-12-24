// The site-wide files search engines and AI tools read: robots.txt, sitemap.xml, llms.txt and llms-full.txt.
// The build step writes them as static files; a backend can also serve robots.txt and sitemap.xml live (so the
// admin's "hide this page" and "block AI training" take effect without a rebuild).

import { AI_SEARCH_BOTS, AI_TRAINING_BOTS, pageUrl, siteUrlOf } from './seo.js'

const xml = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * robots.txt: everyone may read the public site, AI search and assistant crawlers named explicitly; private areas
 * (`config.privatePrefixes`, e.g. /admin, /account, /api) are off limits, except `config.robots.allow` (default
 * /api/public/: Google renders the pages with the content and SEO the public API serves). With "Block AI training" on (admin →
 * Settings), crawlers that collect pages to train AI models are turned away; AI search still reads the site.
 * The admin's own address is deliberately not named here (robots.txt is public).
 */
export function robotsTxt(config, seo) {
  const allow = (config.robots?.allow ?? ['/api/public/']).map((p) => `Allow: ${p}\n`).join('')
  const disallow = (config.privatePrefixes ?? []).map((p) => `Disallow: ${p}\n`).join('')
  const rules = `Allow: /\n${allow}${disallow}`
  let out = `# ${config.siteName ?? seo.business.name}\n\n# Search engines and AI answer engines\n`
  out += AI_SEARCH_BOTS.map((b) => `User-agent: ${b}\n`).join('') + rules + '\n'
  if (seo.settings.blockAiTraining) {
    out += '# Crawlers that collect pages to train AI models\n'
    out += AI_TRAINING_BOTS.map((b) => `User-agent: ${b}\nDisallow: /\n\n`).join('')
  }
  out += `User-agent: *\n${rules}\nSitemap: ${siteUrlOf(config)}/sitemap.xml\n`
  return out
}

/**
 * sitemap.xml: every page not hidden from search, with its language versions (hreflang) when
 * `config.alternates(path)` gives them.
 */
export function sitemapXml(config, seo, { lastmod = new Date().toISOString().slice(0, 10) } = {}) {
  const urls = Object.entries(seo.pages)
    .filter(([, p]) => !p.noindex)
    .map(([path, p]) => {
      const alts = (config.alternates?.(path) ?? []).map((a) => `<xhtml:link rel="alternate" hreflang="${xml(a.lang)}" href="${xml(a.href)}"/>`).join('')
      const freq = p.changefreq ?? (path === '/' ? 'weekly' : 'monthly')
      const priority = p.priority ?? (path === '/' ? '1.0' : '0.8')
      return `  <url><loc>${xml(pageUrl(config, path))}</loc>${alts}<lastmod>${lastmod}</lastmod><changefreq>${freq}</changefreq><priority>${priority}</priority></url>`
    })
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`
}

/** Contact line for the AI files. */
function contactLine(b) {
  return [b.phone && `${b.phone} (phone)`, b.email].filter(Boolean).join(', ')
}

/** Every FAQ on the site's visible pages. */
const allFaq = (seo) => Object.values(seo.pages).filter((p) => !p.noindex).flatMap((p) => p.faq ?? [])

/** llms.txt: a short, plain summary of who the business is and where to look (https://llmstxt.org). */
export function llmsTxt(config, seo) {
  const b = seo.business
  const facts = [
    b.founder?.name && `- Founder: ${b.founder.name}${b.founder.role ? ` (${b.founder.role})` : ''}`,
    b.services?.length && `- Services: ${b.services.join(', ')}`,
    b.areaServed?.length && `- Where: ${b.areaServed.join(', ')}`,
    [b.street, b.city, b.country].some(Boolean) && `- Address: ${[b.street, b.city, b.region, b.postalCode, b.country].filter(Boolean).join(', ')}`,
    contactLine(b) && `- Contact: ${contactLine(b)}`,
    b.sameAs?.length && `- Profiles: ${b.sameAs.join(', ')}`,
  ].filter(Boolean)
  const faq = allFaq(seo)
  return `# ${b.name}

> ${b.description}

${facts.join('\n')}

Full text of every page: ${siteUrlOf(config)}/llms-full.txt

## Pages

${Object.entries(seo.pages)
  .filter(([, p]) => !p.noindex)
  .map(([path, p]) => `- [${p.title}](${pageUrl(config, path)}): ${p.description}`)
  .join('\n')}
${faq.length ? `\n## Frequently asked questions\n\n${faq.map(({ q, a }) => `### ${q}\n\n${a}`).join('\n\n')}\n` : ''}`
}

/** A page's HTML as plain text with markdown-style headings (for llms-full.txt). */
export function plainText(html) {
  return String(html)
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/<h1[^>]*>/g, '\n# ')
    .replace(/<h2[^>]*>/g, '\n## ')
    .replace(/<h3[^>]*>/g, '\n### ')
    .replace(/<li[^>]*>/g, '\n- ')
    .replace(/<\/(p|h1|h2|h3|h4|li|header|section|article|blockquote|footer|div)>/g, '\n')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim()
}

/** llms-full.txt: every visible page's words in one plain-text file, for AI tools that read a whole site at once. */
export function llmsFullTxt(config, seo, bodies, { updated = new Date().toISOString() } = {}) {
  const b = seo.business
  return (
    `# ${b.name}: the whole site in plain text\n\n> ${b.description}\n\nUpdated ${updated.slice(0, 10)}.${contactLine(b) ? ` Contact: ${contactLine(b)}.` : ''}${b.sameAs?.length ? ` Profiles: ${b.sameAs.join(', ')}` : ''}\n\n` +
    Object.keys(seo.pages)
      .filter((path) => !seo.pages[path].noindex && bodies[path])
      .map((path) => `---\n\nPage: ${pageUrl(config, path)}\nTitle: ${seo.pages[path].title}\n\n${plainText(bodies[path])}`)
      .join('\n\n') +
    '\n'
  )
}
