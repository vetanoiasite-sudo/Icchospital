// How the admin page talks to the site's backend. httpAdapter() matches the endpoints in backend/aspnet and
// backend/node; a site with other endpoints passes its own object with the same functions.
//
//   loadSeo()            → the saved SEO (or null)                GET  {base}/admin/seo
//   saveSeo(seo)         → saves it                               PUT  {base}/admin/seo
//   loadContent()        → the site's content, for the text checks (optional; e.g. your CMS's content API)
//   auditSite()          → { site } the address the audit opens   GET  {base}/admin/seo/audit
//   auditFetch(urls)     → the answers                            POST {base}/admin/seo/audit
//   publishStatus()      → { configured, lastRun, contentUpdatedAt }   GET  {base}/admin/seo/publish   (optional)
//   publish()            → starts a rebuild                       POST {base}/admin/seo/publish  (optional)
//   buildInfo()          → { builtAt } of the pages online        GET  /build-info.json

/** An error with the server's message (ProblemDetails `detail`/`title`, or `{ error }`). */
async function failure(res) {
  let message = `The server answered ${res.status}.`
  try {
    const body = await res.json()
    message = body.detail || body.error || body.title || message
  } catch {
    /* not JSON */
  }
  const err = new Error(message)
  err.status = res.status
  return err
}

export function httpAdapter({ base = '/api', fetch: f = (...a) => globalThis.fetch(...a), headers = {}, credentials = 'include', loadContent, publish = true } = {}) {
  async function call(path, { method = 'GET', body } = {}) {
    const res = await f(`${base}${path}`, {
      method,
      credentials,
      headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(typeof headers === 'function' ? headers() : headers) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
    if (!res.ok) throw await failure(res)
    return res.status === 204 || res.status === 202 ? null : res.json().catch(() => null)
  }
  return {
    loadSeo: () => call('/admin/seo'),
    saveSeo: (seo) => call('/admin/seo', { method: 'PUT', body: seo }),
    loadContent: loadContent ?? (async () => ({})),
    auditSite: () => call('/admin/seo/audit'),
    auditFetch: (urls) => call('/admin/seo/audit', { method: 'POST', body: { urls } }),
    ...(publish
      ? {
          publishStatus: () => call('/admin/seo/publish'),
          publish: () => call('/admin/seo/publish', { method: 'POST' }),
        }
      : {}),
    buildInfo: async () => {
      try {
        const r = await f('/build-info.json', { cache: 'no-store' })
        return r.ok ? await r.json() : null
      } catch {
        return null
      }
    },
  }
}
