// Admin → SEO & AI search: one screen where the site owner edits how the site appears in Google and in AI answers
// (ChatGPT, Perplexity, Gemini, Claude), sees a score for every page, and audits the live site.
//
//   import { SeoAdmin } from '<seo-module>/src/react/SeoAdmin.jsx'
//   import '<seo-module>/src/react/seo-admin.css'
//   <SeoAdmin config={seoConfig} adapter={httpAdapter({ base: '/api' })} />
//
// Tabs: Pages (score and checks, keyphrase, title, description, hide from search, share title/text/image,
// previews, the page's FAQ) · Business info (what structured data and AI files say) · Settings (Search Console and
// Bing codes, block AI training). At the top: the site score with one Audit button, what changed since the last
// audit, and Publish (when the backend can rebuild the site).

import { useEffect, useMemo, useRef, useState } from 'react'
import { SITE_KEY, compareAudits, keepAudit, lastAudit, runAudit } from '../core/audit.js'
import { checkPage, summarize } from '../core/checks.js'
import { cleanDraft, draftFrom, pageUrl, resolveSeo, siteUrlOf } from '../core/seo.js'

const clone = (v) => JSON.parse(JSON.stringify(v))
const lines = (arr) => (arr ?? []).join('\n')
const toLines = (s) => s.split('\n')

const BUSINESS_TYPES = [
  'LocalBusiness', 'Organization', 'ProfessionalService', 'Store', 'OnlineStore', 'Restaurant', 'Hotel', 'Dentist',
  'Hospital', 'MedicalClinic', 'MedicalOrganization', 'LegalService', 'RealEstateAgent', 'EducationalOrganization', 'Corporation', 'HealthAndBeautyBusiness',
  'HomeAndConstructionBusiness', 'AutomotiveBusiness', 'FinancialService', 'TravelAgency',
]

const GROUPS = [
  ['search', 'Search'],
  ['read', 'Readability'],
  ['live', 'Live page (from the audit)'],
  ['site', 'Whole site (from the audit)'],
]
const ORDER = ['bad', 'ok', 'good']
const STATE_NAME = { good: 'Good', ok: 'Could be better', bad: 'Needs work' }
const RUNNING = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending'])

const ago = (d) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000))
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(d).toLocaleDateString()
}

// ---------------------------------------------------------------------------------------------------------------
// Small form parts (kept here so the page needs nothing from the host app).

function Field({ label, hint, as = 'input', ...props }) {
  const Tag = as
  return (
    <label className="seo-field">
      <span className="seo-field__label">{label}</span>
      <Tag className="seo-field__input" {...props} />
      {hint && <span className="seo-field__hint">{hint}</span>}
    </label>
  )
}

function Checkbox({ label, hint, ...props }) {
  return (
    <label className="seo-check">
      <input type="checkbox" {...props} />
      <span>
        <span className="seo-check__label">{label}</span>
        {hint && <span className="seo-field__hint">{hint}</span>}
      </span>
    </label>
  )
}

function ErrorBanner({ error }) {
  if (!error) return null
  return (
    <p className="seo-error" role="alert">
      {error.message || String(error)}
    </p>
  )
}

function Light({ state }) {
  return <span className={`seo-light is-${state ?? 'none'}`} role="img" aria-label={STATE_NAME[state] ?? 'Not checked'} />
}

function ConfirmDialog({ open, title, message, confirmLabel, busy, onConfirm, onCancel }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal?.()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="seo-dialog" onCancel={(e) => (e.preventDefault(), onCancel())}>
      <h2>{title}</h2>
      <p>{message}</p>
      <div className="seo-row">
        <button type="button" className="seo-btn" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="seo-btn seo-btn--primary" onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

const moveIn = (list, from, to) => {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function RowTools({ index, count, onMove, onDelete, label }) {
  return (
    <span className="seo-rowtools">
      <button type="button" className="seo-btn seo-btn--small seo-btn--quiet" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${label} up`}>
        ↑
      </button>
      <button type="button" className="seo-btn seo-btn--small seo-btn--quiet" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${label} down`}>
        ↓
      </button>
      <button type="button" className="seo-btn seo-btn--small seo-btn--danger" onClick={() => onDelete(index)} aria-label={`Delete ${label}`}>
        Delete
      </button>
    </span>
  )
}

function FaqList({ items, onChange, dir }) {
  return (
    <div className="seo-list">
      {items.map((f, i) => (
        <div key={i} className="seo-item">
          <div className="seo-item__head">
            <strong>Question {i + 1}</strong>
            <RowTools index={i} count={items.length} label={`question ${i + 1}`} onMove={(a, b) => onChange(moveIn(items, a, b))} onDelete={(x) => onChange(items.filter((_, j) => j !== x))} />
          </div>
          <Field label="Question (as people ask it)" dir={dir} value={f.q} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} />
          <Field label="Answer (short and direct: 30–60 words)" as="textarea" rows={3} dir={dir} value={f.a} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} />
        </div>
      ))}
      <button type="button" className="seo-btn seo-btn--small" onClick={() => onChange([...items, { q: '', a: '' }])}>
        + Add a question
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

/** A page's checks: its own content checks plus the last audit's live checks (or the site-wide ones). */
function pageResult(config, path, draft, seo, content, audit) {
  if (path === SITE_KEY) return summarize(audit?.siteChecks ?? [])
  const own = checkPage(config, path, { ...seo.pages[path], ...draft.pages[path] }, content, seo).checks
  return summarize([...own, ...(audit?.pages?.[path]?.checks ?? [])])
}

function AuditButton({ auditing, onAudit }) {
  return (
    <button type="button" className="seo-btn seo-btn--primary seo-auditbtn" onClick={onAudit} disabled={auditing} aria-busy={auditing}>
      {auditing && <span className="seo-spin" aria-hidden="true" />}
      {auditing ? 'Auditing…' : 'Audit'}
    </button>
  )
}

/** The whole site's score with the one Audit button that checks everything live. */
function AuditPanel({ config, paths, draft, content, audit, auditing, onAudit, auditError }) {
  const seo = useMemo(() => resolveSeo(config, draft), [config, draft])
  const keys = [...paths, ...(audit ? [SITE_KEY] : [])]
  const results = keys.map((k) => pageResult(config, k, draft, seo, content, audit))
  const score = Math.round(results.reduce((n, r) => n + r.score, 0) / Math.max(1, results.length))
  const light = score >= 90 ? 'good' : score >= 70 ? 'ok' : 'bad'
  const green = results.filter((r) => r.light === 'good').length
  const checks = results.flatMap((r) => r.checks)
  return (
    <section className={`seo-card seo-score seo-overall is-${light}`}>
      <div className="seo-score__head">
        <span className="seo-score__num">{score}</span>
        <div className="seo-score__text">
          <h2>Site score</h2>
          <p className="seo-muted">
            {green} of {results.length} {audit ? 'pages (and the whole site)' : 'pages'} all green · {checks.filter((c) => c.state === 'good').length} of {checks.length} checks passed ·{' '}
            {audit ? `last audit ${ago(audit.at)}` : 'live site not audited yet'}
          </p>
        </div>
        <AuditButton auditing={auditing} onAudit={onAudit} />
      </div>
      <p className="seo-muted">Audit checks everything at once: all {paths.length} pages and the whole site, live, the way Google, social apps and AI tools read them.</p>
      <ErrorBanner error={auditError} />
    </section>
  )
}

function AuditChanges({ changes, pages, onClose }) {
  if (!changes) return null
  const { fixed, worse, first, total, failing, previousAt } = changes
  const row = (c, i) => (
    <li key={i}>
      <Light state={c.state} />
      <span>
        <strong>{c.pageName}:</strong> {c.label}
      </span>
    </li>
  )
  return (
    <section className="seo-card seo-changes" aria-live="polite">
      <div className="seo-row seo-row--between">
        <h2>Audit done</h2>
        <button type="button" className="seo-btn seo-btn--small seo-btn--quiet" onClick={onClose}>
          Close
        </button>
      </div>
      {first ? (
        <p>
          First audit: {total} checks across the {pages} pages and the whole site; {failing ? `${failing} could be better (listed under each page).` : 'all of them pass.'}
        </p>
      ) : (
        <>
          <p>
            Since the last audit ({ago(previousAt)}): {fixed.length} fixed, {worse.length} got worse or new. {failing ? `${failing} checks could still be better.` : 'Everything passes.'}
          </p>
          {fixed.length > 0 && (
            <>
              <h3 className="seo-subhead">Fixed</h3>
              <ul className="seo-checks">{fixed.map(row)}</ul>
            </>
          )}
          {worse.length > 0 && (
            <>
              <h3 className="seo-subhead">Worse or new</h3>
              <ul className="seo-checks">{worse.map(row)}</ul>
            </>
          )}
          {!fixed.length && !worse.length && <p className="seo-muted">Nothing changed since then.</p>}
        </>
      )}
    </section>
  )
}

function ShareImage({ config, image, fallback, onChange, upload }) {
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState(null)
  async function pick(file) {
    if (!file) return
    setError(null)
    setBusy(0.01)
    try {
      onChange(await upload(file, (f) => setBusy(Math.max(0.01, f))))
    } catch (e) {
      setError(e)
    } finally {
      setBusy(0)
    }
  }
  const shown = image || fallback
  return (
    <div className="seo-share">
      <Field label="Share image address (best 1200 × 630)" value={image} onChange={(e) => onChange(e.target.value.trim())} placeholder={fallback || 'https://…/share.jpg'} hint="Left empty, the site’s default share image is used." />
      {shown && <img src={shown.replace(siteUrlOf(config), '')} alt="" />}
      {upload && (
        <label className="seo-btn seo-btn--small">
          <input type="file" accept="image/*" hidden onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
          {busy ? `Uploading ${Math.round(busy * 100)}%` : 'Upload an image'}
        </label>
      )}
      <ErrorBanner error={error} />
    </div>
  )
}

function PagesTab({ config, paths, draft, setDraft, content, audit, upload }) {
  // `?page=/some-path` in the admin address opens that page first (used by "edit SEO" links elsewhere in the admin)
  const [path, setPath] = useState(() => {
    const want = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('page') : null
    return want && paths.includes(want) ? want : (paths[0] ?? '/')
  })
  const seo = useMemo(() => resolveSeo(config, draft), [config, draft])
  const onSite = path === SITE_KEY
  const page = onSite ? null : draft.pages[path]
  const meta = seo.pages[path] ?? {}
  const name = (p) => seo.pages[p]?.name ?? p
  const result = pageResult(config, path, draft, seo, content, audit)
  const update = (k, value) => setDraft((d) => ({ ...d, pages: { ...d.pages, [path]: { ...d.pages[path], [k]: value } } }))
  const set = (k) => (e) => update(k, e.target.value)
  const dir = meta.lang && /^(ar|he|fa|ur)/.test(meta.lang) ? 'rtl' : 'auto'
  const words = audit?.pages?.[path]?.words
  const fallbackImage = config.defaultShareImage ? (/^https?:/.test(config.defaultShareImage) ? config.defaultShareImage : `${siteUrlOf(config)}${config.defaultShareImage}`) : ''
  const shareImage = page ? page.image || fallbackImage : ''
  return (
    <div className="seo-pages">
      <nav className="seo-pagelist" aria-label="Pages">
        <button type="button" className={onSite ? 'is-on' : ''} onClick={() => setPath(SITE_KEY)}>
          <Light state={audit ? pageResult(config, SITE_KEY, draft, seo, content, audit).light : null} />
          Whole site
        </button>
        {paths.map((p) => (
          <button key={p} type="button" className={p === path ? 'is-on' : ''} onClick={() => setPath(p)}>
            <Light state={pageResult(config, p, draft, seo, content, audit).light} />
            {name(p)}
          </button>
        ))}
      </nav>
      <div className="seo-pageedit">
        <section className={`seo-card seo-score is-${onSite && !audit ? 'none' : result.light}`}>
          <div className="seo-score__head">
            <span className="seo-score__num">{onSite && !audit ? '–' : result.score}</span>
            <div className="seo-score__text">
              <h2>
                {onSite ? 'Whole site: ' : `${name(path)}: `}
                {onSite && !audit ? 'not audited yet' : STATE_NAME[result.light]}
              </h2>
              <p className="seo-muted">
                {result.checks.filter((c) => c.state === 'good').length} of {result.checks.length} checks passed
                {words != null && ` · ${words} words on the live page`}
                {' · '}
                {audit ? `last audit ${ago(audit.at)}` : 'live site not audited yet'}
              </p>
            </div>
          </div>
          {GROUPS.map(([g, label]) => {
            const list = result.checks.filter((c) => c.group === g).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state))
            if (!list.length) return null
            return (
              <div key={g} className="seo-group">
                <h3 className="seo-subhead">
                  {label} <span className="seo-muted">({list.filter((c) => c.state === 'good').length}/{list.length})</span>
                </h3>
                <ul className="seo-checks">
                  {list.map((c) => (
                    <li key={c.id}>
                      <Light state={c.state} />
                      {c.label}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
          {!audit && <p className="seo-muted">Press Audit at the top to also check the live site the way Google, social apps and AI tools read it: speed, tags, structured data, links, the sitemap and more.</p>}
        </section>

        {!onSite && (
          <>
            <section className="seo-card">
              <h2>{name(path)}</h2>
              <p className="seo-muted">{pageUrl(config, path)}</p>
              <Field label="Keyphrase: what people type in Google to find this page" dir={dir} value={page.keyphrase} onChange={set('keyphrase')} />
              <Field
                label="Other keyphrases (one per line: other ways people search for this page)"
                as="textarea"
                rows={3}
                dir={dir}
                value={lines(page.related)}
                onChange={(e) => update('related', toLines(e.target.value))}
                hint="Checked above too. The main keyphrase matters most; keep these close to it."
              />
              <Field label={`Title in Google (${page.title.length} characters, best 50–60)`} dir={dir} value={page.title} onChange={set('title')} />
              <Field label={`Description in Google (${page.description.length} characters, best 120–160)`} as="textarea" rows={3} dir={dir} value={page.description} onChange={set('description')} />
              <Checkbox
                label="Hide this page from search"
                hint="Google and AI search stop listing it, and it leaves the sitemap and llms.txt. Visitors can still open it."
                checked={page.noindex}
                onChange={(e) => update('noindex', e.target.checked)}
              />
            </section>

            <section className="seo-card">
              <h2>When shared (WhatsApp, Facebook, X, LinkedIn)</h2>
              <p className="seo-muted">Optional: a warmer title and text for shared links. Left empty, Google’s title and description are used.</p>
              <Field label={`Share title (${page.socialTitle.length} characters, best 70 or fewer)`} dir={dir} value={page.socialTitle} onChange={set('socialTitle')} placeholder={page.title} />
              <Field label={`Share text (${page.socialDescription.length} characters)`} as="textarea" rows={2} dir={dir} value={page.socialDescription} onChange={set('socialDescription')} placeholder={page.description} />
              <ShareImage config={config} image={page.image} fallback={fallbackImage} upload={upload} onChange={(image) => update('image', image)} />
            </section>

            <section className="seo-card">
              <h2>Questions on this page (FAQ)</h2>
              <p className="seo-muted">Shown on this page and marked up as an FAQ, which AI answers and Google use. Answer the questions people really ask, in plain words.</p>
              <FaqList items={page.faq ?? []} dir={dir} onChange={(faq) => update('faq', faq)} />
            </section>

            <section className="seo-card">
              <h2>Preview</h2>
              <div className="seo-google" dir={dir}>
                <span className="seo-google__site">{config.siteName ?? draft.business.name}</span>
                <span className="seo-google__url">{pageUrl(config, path).replace(/^https?:\/\//, '').replace(/\/$/, '').replace(/\//g, ' › ')}</span>
                <span className="seo-google__title">{page.title.length > 62 ? `${page.title.slice(0, 60)}…` : page.title}</span>
                <span className="seo-google__desc">{page.description.length > 160 ? `${page.description.slice(0, 157)}…` : page.description}</span>
              </div>
              <div className="seo-social" dir={dir}>
                {shareImage && <img src={shareImage.replace(siteUrlOf(config), '')} alt="" />}
                <div>
                  <span className="seo-social__domain">{new URL(siteUrlOf(config)).host.toUpperCase()}</span>
                  <strong>{page.socialTitle.trim() || page.title}</strong>
                  <span>{page.socialDescription.trim() || page.description}</span>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  )
}

function BusinessTab({ draft, setDraft }) {
  const b = draft.business
  const set = (k, value) => setDraft((d) => ({ ...d, business: { ...d.business, [k]: value } }))
  const text = (k) => (e) => set(k, e.target.value)
  const founder = b.founder ?? { name: '', role: '', profiles: [] }
  const setFounder = (k, value) => set('founder', { ...founder, [k]: value })
  const type = [].concat(b.type ?? '').join(', ')
  return (
    <>
      <section className="seo-card">
        <h2>Business info</h2>
        <p className="seo-muted">What Google and AI assistants (ChatGPT, Perplexity, Gemini, Claude) read about the business on every page. Write only facts you’re happy for them to repeat.</p>
        <Field label="Business name" value={b.name} onChange={text('name')} />
        <Field label="Other names (one per line)" as="textarea" rows={2} value={lines(b.alternateName)} onChange={(e) => set('alternateName', toLines(e.target.value))} />
        <Field label={`Who you are, in one or two sentences (${b.description.length} characters)`} as="textarea" rows={4} value={b.description} onChange={text('description')} hint="AI assistants often quote this sentence as it is: name the business, what it does, where, and for whom." />
        <Field
          label="Kind of business (schema.org type; several separated by commas)"
          list="seo-business-types"
          value={type}
          onChange={(e) => {
            const list = e.target.value.split(',').map((x) => x.trim())
            set('type', list.length > 1 ? list : list[0])
          }}
        />
        <datalist id="seo-business-types">
          {BUSINESS_TYPES.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <Field label="Logo address" value={b.logo} onChange={text('logo')} placeholder="/logo.png" />
      </section>

      <section className="seo-card">
        <h2>Founder or lead person (optional)</h2>
        <p className="seo-muted">A named, real person behind the business is a strong trust signal for Google and AI answers. Leave the name empty to leave it out.</p>
        <div className="seo-row">
          <Field label="Name" value={founder.name} onChange={(e) => setFounder('name', e.target.value)} />
          <Field label="Role" value={founder.role} onChange={(e) => setFounder('role', e.target.value)} />
        </div>
        <Field label="Their profiles (one per line: LinkedIn, Instagram…)" as="textarea" rows={2} value={lines(founder.profiles)} onChange={(e) => setFounder('profiles', toLines(e.target.value))} />
      </section>

      <section className="seo-card">
        <h2>Contact and place</h2>
        <div className="seo-row">
          <Field label="Phone (international, e.g. +15551234567)" value={b.phone} onChange={text('phone')} />
          <Field label="Email" type="email" value={b.email} onChange={text('email')} />
        </div>
        <Field label="Street address (only if customers may visit)" value={b.street} onChange={text('street')} />
        <div className="seo-row">
          <Field label="City" value={b.city} onChange={text('city')} />
          <Field label="Region / state" value={b.region} onChange={text('region')} />
        </div>
        <div className="seo-row">
          <Field label="Postal code" value={b.postalCode} onChange={text('postalCode')} />
          <Field label="Country code (e.g. US, EG, AE)" value={b.country} onChange={text('country')} />
        </div>
        <Field label="Price range (optional, e.g. $$ or 100–500 USD)" value={b.priceRange} onChange={text('priceRange')} />
      </section>

      <section className="seo-card">
        <h2>Where and what</h2>
        <Field label="Places you serve (one per line)" as="textarea" rows={4} value={lines(b.areaServed)} onChange={(e) => set('areaServed', toLines(e.target.value))} />
        <Field label="Services or products (one per line)" as="textarea" rows={4} value={lines(b.services)} onChange={(e) => set('services', toLines(e.target.value))} />
        <Field
          label="Profiles and links (one per line: Instagram, Facebook, LinkedIn, YouTube, Google Business, directories…)"
          as="textarea"
          rows={4}
          value={lines(b.profiles)}
          onChange={(e) => set('profiles', toLines(e.target.value))}
          hint="They tell Google and AI tools these accounts are the same business (sameAs)."
        />
      </section>
    </>
  )
}

function SettingsTab({ draft, setDraft }) {
  const s = draft.settings
  const set = (k, value) => setDraft((d) => ({ ...d, settings: { ...d.settings, [k]: value } }))
  return (
    <>
      <section className="seo-card">
        <h2>Search Console &amp; Bing</h2>
        <p className="seo-muted">
          Paste only the code: from <code>&lt;meta name="google-site-verification" content="<strong>abc123</strong>" /&gt;</code> copy <strong>abc123</strong>. Save (and publish, if your site has
          Publish), then press Verify in Google / Bing.
        </p>
        <Field label="Google Search Console code" value={s.googleVerification} onChange={(e) => set('googleVerification', e.target.value.trim())} />
        <Field label="Bing Webmaster code" value={s.bingVerification} onChange={(e) => set('bingVerification', e.target.value.trim())} />
      </section>
      <section className="seo-card">
        <h2>AI training</h2>
        <Checkbox
          label="Block AI training bots"
          hint="Turns away crawlers that collect pages to train AI models (GPTBot, Google-Extended, CCBot, ClaudeBot…). AI search and assistants (ChatGPT search, Perplexity, Google) still read the site, so it keeps showing in AI answers."
          checked={Boolean(s.blockAiTraining)}
          onChange={(e) => set('blockAiTraining', e.target.checked)}
        />
      </section>
    </>
  )
}

/** Publish: rebuilds the pages search engines and AI tools read, with everything saved. Hidden when not set up. */
function PublishPanel({ adapter, dirty, savedTick, texts }) {
  const [status, setStatus] = useState(null)
  const [builtAt, setBuiltAt] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const timer = useRef(null)

  async function refresh() {
    try {
      setStatus(adapter.publishStatus ? await adapter.publishStatus() : { configured: false })
    } catch (e) {
      setError(e)
    }
    const info = await adapter.buildInfo?.()
    if (info?.builtAt) setBuiltAt(info.builtAt)
  }
  useEffect(() => {
    refresh()
  }, [savedTick]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = status?.lastRun
  const running = run && RUNNING.has(run.status)
  useEffect(() => {
    clearInterval(timer.current)
    if (running) timer.current = setInterval(refresh, 15000)
    return () => clearInterval(timer.current)
  }, [running]) // eslint-disable-line react-hooks/exhaustive-deps

  async function publish() {
    setBusy(true)
    setError(null)
    try {
      await adapter.publish()
      setConfirm(false)
      setTimeout(refresh, 4000)
    } catch (e) {
      setError(e)
      setConfirm(false)
    } finally {
      setBusy(false)
    }
  }

  const waiting = status?.contentUpdatedAt && builtAt && new Date(status.contentUpdatedAt) > new Date(builtAt)
  return (
    <section className="seo-card seo-publish">
      <div>
        <h2>{status && !status.configured ? 'When your changes show' : 'Publish'}</h2>
        {!status ? (
          <p className="seo-muted">Checking…</p>
        ) : !status.configured ? (
          <p>{texts.notConfigured}</p>
        ) : running ? (
          <p>
            <Light state="ok" /> Publishing… started {ago(run.createdAt)}. The site updates in a few minutes.
          </p>
        ) : (
          <p>
            {waiting ? (
              <>
                <Light state="ok" /> Saved changes not published yet. Publish so search engines and AI tools read them.
              </>
            ) : (
              <>
                <Light state="good" /> Everything saved is published{builtAt ? ` (${ago(builtAt)})` : ''}.
              </>
            )}
            {run?.conclusion === 'failure' && <> The last publish failed{run.url ? <> (<a href={run.url} target="_blank" rel="noopener noreferrer">details</a>)</> : null}.</>}
          </p>
        )}
        <ErrorBanner error={error} />
      </div>
      {status?.configured && (
        <button type="button" className="seo-btn seo-btn--primary" disabled={running || busy || dirty} onClick={() => setConfirm(true)} title={dirty ? 'Save your changes first' : undefined}>
          {running ? 'Publishing…' : 'Publish'}
        </button>
      )}
      <ConfirmDialog
        open={confirm}
        title="Publish the website?"
        message="The pages search engines and AI tools read are rebuilt with everything saved, then the site restarts. It takes a few minutes."
        confirmLabel="Publish"
        busy={busy}
        onConfirm={publish}
        onCancel={() => setConfirm(false)}
      />
    </section>
  )
}

const DEFAULT_TEXTS = {
  title: 'SEO & AI search',
  subtitle: 'How the site appears in Google and in AI answers (ChatGPT, Perplexity, Gemini, Claude).',
  saved: 'Saved.',
  notConfigured: 'What you save shows on the site after the next website update. AI assistants and link previews read the pages as they were last built.',
}

/**
 * The admin screen. Props: `config` (the site's seo.config.js), `adapter` (httpAdapter() or your own),
 * `texts` (override any of DEFAULT_TEXTS), `storeKey` (where the last audit is kept in this browser),
 * `onDirtyChange(dirty)` (to warn before leaving with unsaved changes in your router).
 */
export function SeoAdmin({ config, adapter, texts: ownTexts, storeKey = 'seo-module-audit', onDirtyChange }) {
  const texts = { ...DEFAULT_TEXTS, ...(ownTexts ?? {}) }
  const paths = useMemo(() => Object.keys(config.pages ?? {}), [config])
  const [state, setState] = useState({ loading: true, error: null })
  const [draft, setDraft] = useState(null)
  const [content, setContent] = useState({})
  const [tab, setTab] = useState('pages')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [justSaved, setJustSaved] = useState(false)
  const [savedTick, setSavedTick] = useState(0)
  const savedJson = useRef(null)
  const [audit, setAudit] = useState(() => lastAudit(storeKey))
  const [auditing, setAuditing] = useState(false)
  const [auditError, setAuditError] = useState(null)
  const [changes, setChanges] = useState(null)
  const dirty = Boolean(draft) && JSON.stringify(draft) !== savedJson.current

  useEffect(() => {
    onDirtyChange?.(dirty)
    if (dirty) setJustSaved(false)
    if (!dirty) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, onDirtyChange])

  async function load() {
    setState({ loading: true, error: null })
    try {
      const [saved, c] = await Promise.all([adapter.loadSeo(), adapter.loadContent?.() ?? {}])
      const d = draftFrom(config, saved)
      savedJson.current = JSON.stringify(d)
      setDraft(d)
      setContent(c ?? {})
      setState({ loading: false, error: null })
    } catch (e) {
      setState({ loading: false, error: e })
    }
  }
  useEffect(() => {
    load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** Audit: opens the live site through the backend, checks it, then says what changed since the last audit. */
  async function runAuditNow() {
    setAuditing(true)
    setAuditError(null)
    try {
      const [savedRaw, fresh, info] = await Promise.all([adapter.loadSeo(), adapter.loadContent?.() ?? {}, adapter.auditSite?.()])
      setContent(fresh ?? {})
      // The live site carries what's saved (not unsaved edits): compare it with the saved SEO.
      const saved = resolveSeo(config, savedRaw)
      const result = await runAudit({ config, saved, fetchAll: adapter.auditFetch, site: info?.site, pages: paths })
      const flat = {}
      for (const p of paths) {
        const name = saved.pages[p]?.name ?? p
        for (const c of [...checkPage(config, p, saved.pages[p], fresh ?? {}, saved).checks, ...result.pages[p].checks]) flat[`${p}|${c.id}`] = { pageName: name, label: c.label, state: c.state }
      }
      for (const c of result.siteChecks) flat[`${SITE_KEY}|${c.id}`] = { pageName: 'Whole site', label: c.label, state: c.state }
      const before = audit?.flat
      const diff = before ? compareAudits(before, flat) : { fixed: [], worse: [] }
      const all = Object.values(flat)
      setChanges({ ...diff, first: !before, previousAt: audit?.at, total: all.length, failing: all.filter((c) => c.state !== 'good').length })
      const next = { ...result, flat }
      setAudit(next)
      keepAudit(next, storeKey)
    } catch (e) {
      setAuditError(e)
    } finally {
      setAuditing(false)
    }
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await adapter.saveSeo(cleanDraft(draft))
      savedJson.current = JSON.stringify(draft)
      setJustSaved(true)
      setSavedTick((t) => t + 1)
    } catch (e) {
      setError(e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="seo-admin">
      <header className="seo-header">
        <h1>{texts.title}</h1>
        <p className="seo-muted">{texts.subtitle}</p>
      </header>
      {state.loading && <p className="seo-muted"><span className="seo-spin" aria-hidden="true" /> Loading…</p>}
      {state.error && (
        <div className="seo-card">
          <ErrorBanner error={state.error} />
          <button type="button" className="seo-btn" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {draft && (
        <form
          className="seo-form"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          {(adapter.publishStatus || adapter.buildInfo) && <PublishPanel adapter={adapter} dirty={dirty} savedTick={savedTick} texts={texts} />}
          <AuditPanel config={config} paths={paths} draft={draft} content={content} audit={audit} auditing={auditing} onAudit={runAuditNow} auditError={auditError} />
          <AuditChanges changes={changes} pages={paths.length} onClose={() => setChanges(null)} />
          <div className="seo-tabs" role="tablist" aria-label="SEO sections">
            {[
              ['pages', 'Pages'],
              ['business', 'Business info'],
              ['settings', 'Settings'],
            ].map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {label}
              </button>
            ))}
          </div>
          {tab === 'pages' && <PagesTab config={config} paths={paths} draft={draft} setDraft={setDraft} content={content} audit={audit} upload={adapter.uploadImage} />}
          {tab === 'business' && <BusinessTab draft={draft} setDraft={setDraft} />}
          {tab === 'settings' && <SettingsTab draft={draft} setDraft={setDraft} />}
          <ErrorBanner error={error} />
          <div className="seo-save">
            <span className="seo-muted" aria-live="polite">
              {dirty ? 'Unsaved changes' : justSaved ? texts.saved : ''}
            </span>
            <button type="submit" className="seo-btn seo-btn--primary" disabled={!dirty || saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export default SeoAdmin
