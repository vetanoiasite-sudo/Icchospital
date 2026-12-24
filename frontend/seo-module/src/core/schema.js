// Structured data (schema.org JSON-LD) for a page: who the business is, the site, the page itself, its breadcrumbs
// and its FAQ. Built the same way in the browser and in the build step. A site adds its own nodes (products,
// videos, galleries, events…) with `config.schema(path, ctx)`.

import { absUrl, pageUrl, siteUrlOf } from './seo.js'

/** The ids the graph's nodes link each other with (a site's own nodes can point at them too). */
export function schemaIds(config) {
  const site = siteUrlOf(config)
  return { organization: `${site}/#organization`, website: `${site}/#website`, founder: `${site}/#founder` }
}

const types = (t) => [].concat(t ?? []).filter(Boolean)

/** Home → each parent page in the config → this page. */
function breadcrumb(config, seo, path) {
  const parts = path.split('/').filter(Boolean)
  const trail = ['/']
  for (let i = 1; i < parts.length; i++) {
    const parent = `/${parts.slice(0, i).join('/')}`
    if (seo.pages[parent]) trail.push(parent)
  }
  trail.push(path)
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: seo.pages[p]?.name ?? seo.pages[p]?.title ?? p,
      item: pageUrl(config, p),
    })),
  }
}

/** The FAQ markup for a list of { q, a }. */
export const faqNode = (faq, lang) => ({
  '@type': 'FAQPage',
  ...(lang ? { inLanguage: lang } : {}),
  mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
})

/**
 * The JSON-LD graph for `path`. `data` (all optional): { shareImage, modified, ...anything the site's own
 * `config.schema` needs (films, products, photos…) }.
 */
export function schemaGraph(config, seo, path, data = {}) {
  const { business: b, pages } = seo
  const page = pages[path] ?? pages['/'] ?? {}
  const site = siteUrlOf(config)
  const url = pageUrl(config, path)
  const ids = schemaIds(config)
  const hasFounder = Boolean(b.founder?.name?.trim())
  const logo = absUrl(config, b.logo)
  const address = {
    '@type': 'PostalAddress',
    ...(b.country ? { addressCountry: b.country } : {}),
    ...(b.city ? { addressLocality: b.city } : {}),
    ...(b.region ? { addressRegion: b.region } : {}),
    ...(b.postalCode ? { postalCode: b.postalCode } : {}),
    ...(b.street ? { streetAddress: b.street } : {}),
  }
  const graph = [
    {
      '@type': types(b.type).length ? types(b.type) : 'Organization',
      '@id': ids.organization,
      name: b.name,
      ...(b.alternateName?.length ? { alternateName: b.alternateName } : {}),
      url: `${site}/`,
      ...(logo ? { logo } : {}),
      ...(data.shareImage || logo ? { image: data.shareImage || logo } : {}),
      ...(b.description ? { description: b.description } : {}),
      ...(b.phone ? { telephone: b.phone } : {}),
      ...(b.email ? { email: b.email } : {}),
      ...(Object.keys(address).length > 1 ? { address } : {}),
      ...(b.areaServed?.length ? { areaServed: b.areaServed.map((name) => ({ '@type': 'Place', name })) } : {}),
      ...(b.services?.length ? { knowsAbout: b.services } : {}),
      ...(b.priceRange ? { priceRange: b.priceRange } : {}),
      ...(hasFounder ? { founder: { '@id': ids.founder } } : {}),
      ...(b.sameAs?.length ? { sameAs: b.sameAs } : {}),
      ...(b.phone || b.email
        ? { contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', ...(b.phone ? { telephone: b.phone } : {}), ...(b.email ? { email: b.email } : {}) } }
        : {}),
    },
    ...(hasFounder
      ? [
          {
            '@type': 'Person',
            '@id': ids.founder,
            name: b.founder.name,
            ...(b.founder.role ? { jobTitle: b.founder.role } : {}),
            worksFor: { '@id': ids.organization },
            ...(b.founder.profiles?.length ? { sameAs: b.founder.profiles } : {}),
          },
        ]
      : []),
    { '@type': 'WebSite', '@id': ids.website, url: `${site}/`, name: config.siteName ?? b.name, publisher: { '@id': ids.organization }, inLanguage: config.language ?? 'en' },
    {
      '@type': page.type ?? 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: page.title,
      description: page.description,
      isPartOf: { '@id': ids.website },
      about: { '@id': ids.organization },
      inLanguage: page.lang ?? config.language ?? 'en',
      ...(data.shareImage ? { primaryImageOfPage: data.shareImage } : {}),
      ...(data.modified ? { dateModified: data.modified } : {}),
      ...(page.keyphrase || page.related?.length
        ? { keywords: [page.keyphrase, ...(page.related ?? [])].map((k) => k?.trim()).filter(Boolean).join(', ') }
        : {}),
    },
  ]
  if (path !== '/') graph.push(breadcrumb(config, seo, path))
  if (page.faq?.length) graph.push(faqNode(page.faq, page.lang))
  const extra = config.schema?.(path, { seo, page, data, ids, url, pageUrl: (p) => pageUrl(config, p), abs: (h) => absUrl(config, h) })
  if (extra) graph.push(...[].concat(extra).filter(Boolean))
  return { '@context': 'https://schema.org', '@graph': graph }
}
