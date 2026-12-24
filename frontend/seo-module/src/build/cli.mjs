#!/usr/bin/env node
// Run after the site's build:   node <seo-module>/src/build/cli.mjs --config ./seo.config.js --dist ./dist
//
// Reads the admin's saved SEO from the live site (so a rebuild carries the latest titles, descriptions, FAQ…) and
// the site's content through config.loadContent(source). The source is SEO_SOURCE_URL, else config.siteUrl.
// When the site can't be reached the pages are still written, with the config's built-in values.

import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { prerender } from './prerender.mjs'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : fallback
}

const config = (await import(pathToFileURL(resolve(arg('config', 'seo.config.js'))).href)).default
const dist = resolve(arg('dist', 'dist'))
const source = (process.env.SEO_SOURCE_URL || config.siteUrl).replace(/\/+$/, '')

async function getJson(path) {
  try {
    const res = await fetch(`${source}${path}`, { signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json' } })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

const saved = process.env.SEO_OFFLINE ? null : await getJson(config.endpoints?.publicSeo ?? '/api/public/seo')
const content = process.env.SEO_OFFLINE ? {} : ((await config.loadContent?.({ source, getJson })) ?? {})
await prerender({ config, dist, saved, content })
