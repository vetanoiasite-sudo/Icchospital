// React helpers for the public site. The first load already has the head in the HTML (written at build time);
// these keep it right while visitors move between pages of a single-page app.
//
//   const saved = useSavedSeo()        // the admin's saved SEO (GET /api/public/seo)
//   <SeoHead config={seoConfig} saved={saved} pathname={useLocation().pathname} />
//   <SeoFaq config={seoConfig} saved={saved} pathname={…} />   // on every page that has an FAQ (required: see below)
//   useNoIndex()                       // in private screens (admin, accounts, shared links)

import { useEffect, useMemo, useRef, useState } from 'react'
import { applyHead, applyNoIndex } from '../core/head.js'
import { normPath, resolveSeo } from '../core/seo.js'

let cache // undefined: not asked yet
/**
 * The admin's saved SEO, fetched once per visit:
 * undefined while loading, null when nothing is saved, false when it couldn't be read, else the saved object.
 */
export function useSavedSeo(url = '/api/public/seo') {
  const [saved, setSaved] = useState(cache)
  useEffect(() => {
    if (cache !== undefined) return
    let live = true
    fetch(url, { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : false))
      .catch(() => false)
      .then((s) => {
        cache = s
        if (live) setSaved(s)
      })
    return () => {
      live = false
    }
  }, [url])
  return saved
}

/** The date the build wrote into the first page's structured data, kept when the head is redone. */
const builtModified = (() => {
  try {
    const graph = JSON.parse(globalThis.document?.getElementById('seo-jsonld')?.textContent ?? '{}')['@graph'] ?? []
    return graph.find((n) => n.dateModified)?.dateModified ?? null
  } catch {
    return null
  }
})()

/**
 * Sets the page's head for `pathname`. `data` is what the site's config.schema / share image needs for this page.
 * Until the saved SEO has loaded nothing is changed (the built head stays); if it can't be read, the built head of
 * the first page stays and later pages use the config's values. Renders nothing.
 */
export function SeoHead({ config, saved, pathname, data }) {
  const first = useRef(normPath(pathname))
  const seo = useMemo(() => resolveSeo(config, saved || null), [config, saved])
  useEffect(() => {
    if (saved === undefined) return
    if (saved === false && normPath(pathname) === first.current) return
    applyHead(config, seo, pathname, { modified: builtModified, ...(data ?? {}) })
  }, [config, seo, saved, pathname, data])
  return null
}

/** The page's FAQ (from the admin, else the config), for showing it. */
export function usePageFaq(config, saved, pathname) {
  return useMemo(() => resolveSeo(config, saved || null).pages[normPath(pathname)]?.faq ?? [], [config, saved, pathname])
}

/**
 * The page's FAQ, visible to visitors. Required wherever a page has an FAQ: Google only accepts FAQ markup for
 * questions the page really shows. Style it with your own CSS (.seo-faq) or render usePageFaq() yourself.
 */
export function SeoFaq({ config, saved, pathname, title = 'Frequently asked questions', className = 'seo-faq' }) {
  const faq = usePageFaq(config, saved, pathname)
  if (!faq.length) return null
  return (
    <section className={className}>
      <h2>{title}</h2>
      {faq.map(({ q, a }, i) => (
        <div key={i}>
          <h3>{q}</h3>
          <p>{a}</p>
        </div>
      ))}
    </section>
  )
}

/** Keeps a private screen out of search results and AI indexes. */
export function useNoIndex() {
  useEffect(() => {
    applyNoIndex()
  }, [])
}
