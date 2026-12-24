// The SEO module's backend for Node sites (Express, Fastify's middie, Next.js custom server, plain node:http).
// The same endpoints as backend/aspnet:
//   GET  /api/public/seo          the saved SEO (public: the head component and the build step read it)
//   GET  /api/admin/seo           the saved SEO (admin)
//   PUT  /api/admin/seo           save it (admin)
//   GET  /api/admin/seo/audit     { site }: the address the audit opens (admin)
//   POST /api/admin/seo/audit     { urls } → how the live site answers each (admin; redirects reported, not followed)
//   GET  /api/admin/seo/publish   { configured: false, … } (Publish lives in the ASP.NET version; wire your own if needed)
//   GET  /robots.txt, /sitemap.xml   live, from the saved SEO (only with serveFiles: true)
//
//   import { createSeoRoutes } from '<seo-module>/backend/node/seo-routes.mjs'
//   app.use(createSeoRoutes({ config: seoConfig, isAdmin: (req) => req.user?.role === 'admin' }))   // Express
//   http.createServer((req, res) => seo(req, res, () => { res.statusCode = 404; res.end() }))      // node:http

import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { resolveSeo } from '../../src/core/seo.js'
import { robotsTxt, sitemapXml } from '../../src/core/files.js'

const MAX_URLS = 80
const MAX_BODY = 2 * 1024 * 1024
const MAX_SAVE = 512 * 1024

/**
 * Keeps the saved SEO in a JSON file. In Docker, put the file on a mounted volume (a file inside the container is
 * lost at the next deploy), or replace this with your own { get, set, updatedAt } for a database.
 */
export function fileStore(path = 'data/seo.json') {
  const file = resolve(path)
  return {
    async get() {
      try {
        return await readFile(file, 'utf8')
      } catch {
        return null
      }
    },
    async set(json) {
      await mkdir(dirname(file), { recursive: true })
      await writeFile(`${file}.tmp`, json)
      await rename(`${file}.tmp`, file)
    },
    async updatedAt() {
      try {
        return (await stat(file)).mtime
      } catch {
        return null
      }
    },
  }
}

function send(res, status, body, type = 'application/json; charset=utf-8', headers = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', type)
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v)
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}

async function readBody(req, limit) {
  if (req.body !== undefined) return typeof req.body === 'string' ? req.body : JSON.stringify(req.body) // already parsed (Express json())
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('Too large'), { status: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** One address as the site serves it, the way a crawler sees it (no scripts, redirects not followed). */
async function open(url, asked, userAgent) {
  const started = Date.now()
  try {
    const res = await fetch(url, {
      redirect: 'manual',
      headers: { 'User-Agent': userAgent, 'Accept-Encoding': 'br, gzip', 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(15000),
    })
    const ms = Date.now() - started
    const type = res.headers.get('content-type')?.split(';')[0].trim() ?? null
    const isText = type && (type.startsWith('text/') || type.includes('xml') || type.includes('json'))
    let body = null
    if (isText && res.status < 300) body = (await res.text()).slice(0, MAX_BODY)
    else await res.body?.cancel()
    const location = res.headers.get('location')
    return {
      url: asked,
      status: res.status,
      ms,
      location: location ? new URL(location, url).toString() : null,
      contentType: type,
      length: body?.length ?? Number(res.headers.get('content-length') ?? 0),
      contentEncoding: res.headers.get('content-encoding'),
      xRobotsTag: res.headers.get('x-robots-tag'),
      hsts: res.headers.get('strict-transport-security'),
      body,
      error: null,
    }
  } catch (e) {
    return { url: asked, status: 0, ms: Date.now() - started, location: null, contentType: null, length: null, contentEncoding: null, xRobotsTag: null, hsts: null, body: null, error: e.name === 'TimeoutError' ? 'Took longer than 15 seconds' : e.message }
  }
}

/**
 * Options: config (the site's seo.config.js; siteUrl is the address audited), auditUrl (when the server reaches
 * the site at another address), store (fileStore() by default), isAdmin(req) → boolean (required for the admin
 * routes), serveFiles (robots.txt and sitemap.xml live), userAgent.
 */
export function createSeoRoutes({ config, auditUrl, store = fileStore(), isAdmin, serveFiles = false, userAgent = 'Mozilla/5.0 (compatible; SEO-Module-Audit/1.0)' }) {
  if (typeof isAdmin !== 'function') throw new Error('createSeoRoutes: pass isAdmin(req) so only admins can edit and audit')
  const site = new URL(`${(auditUrl || config.siteUrl).replace(/\/+$/, '')}/`)
  const bareHost = site.hostname.replace(/^www\./, '')

  /** A path on the site, or a full http(s) address on the site's domain or its www form. */
  function target(raw) {
    if (typeof raw !== 'string' || !raw || raw.length > 2000) return null
    if (raw.startsWith('/') && !raw.startsWith('//')) return new URL(raw, site).toString()
    try {
      const u = new URL(raw)
      if (!['http:', 'https:'].includes(u.protocol) || (u.port && u.port !== site.port)) return null
      return u.hostname === bareHost || u.hostname === `www.${bareHost}` ? u.toString() : null
    } catch {
      return null
    }
  }

  return async function seoRoutes(req, res, next = () => send(res, 404, { error: 'Not found' })) {
    const { pathname } = new URL(req.url, 'http://x')
    const method = req.method
    try {
      if (serveFiles && method === 'GET' && (pathname === '/robots.txt' || pathname === '/sitemap.xml')) {
        const seo = resolveSeo(config, JSON.parse((await store.get()) ?? 'null'))
        if (pathname === '/robots.txt') return send(res, 200, robotsTxt(config, seo), 'text/plain; charset=utf-8', { 'Cache-Control': 'public, max-age=600' })
        const lastmod = ((await store.updatedAt()) ?? new Date()).toISOString().slice(0, 10)
        return send(res, 200, sitemapXml(config, seo, { lastmod }), 'application/xml; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' })
      }
      if (pathname === '/api/public/seo' && method === 'GET') return send(res, 200, (await store.get()) ?? 'null', undefined, { 'Cache-Control': 'public, max-age=60' })
      if (!pathname.startsWith('/api/admin/seo')) return next()
      if (!(await isAdmin(req))) return send(res, 403, { error: 'Admins only.' })

      if (pathname === '/api/admin/seo') {
        if (method === 'GET') return send(res, 200, (await store.get()) ?? 'null')
        if (method === 'PUT') {
          const text = await readBody(req, MAX_SAVE)
          const value = JSON.parse(text)
          if (!value || typeof value !== 'object' || Array.isArray(value)) return send(res, 400, { error: 'Send the SEO settings as one JSON object.' })
          await store.set(JSON.stringify(value))
          res.statusCode = 204
          return res.end()
        }
      }
      if (pathname === '/api/admin/seo/audit') {
        if (method === 'GET') return send(res, 200, { site: site.toString().replace(/\/$/, '') })
        if (method === 'POST') {
          const { urls } = JSON.parse(await readBody(req, 256 * 1024))
          if (!Array.isArray(urls) || !urls.length || urls.length > MAX_URLS) return send(res, 400, { error: `Send 1–${MAX_URLS} addresses.` })
          const out = new Array(urls.length)
          let i = 0
          const worker = async () => {
            while (i < urls.length) {
              const n = i++
              const t = target(urls[n])
              out[n] = t ? await open(t, urls[n], userAgent) : { url: urls[n], status: 0, ms: 0, error: 'Not an address on this site' }
            }
          }
          await Promise.all(Array.from({ length: 8 }, worker))
          return send(res, 200, out)
        }
      }
      if (pathname === '/api/admin/seo/publish' && method === 'GET') return send(res, 200, { configured: false, lastRun: null, contentUpdatedAt: await store.updatedAt() })
      return send(res, 405, { error: 'Method not allowed.' })
    } catch (e) {
      return send(res, e.status ?? (e instanceof SyntaxError ? 400 : 500), { error: e instanceof SyntaxError ? 'The request isn’t valid JSON.' : e.status ? e.message : 'Something went wrong.' })
    }
  }
}
