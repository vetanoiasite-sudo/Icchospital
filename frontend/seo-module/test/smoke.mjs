// Quick check of the engine with the example config:   node test/smoke.mjs
// Runs the build step into a temporary folder and checks every file it writes. No dependencies.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import config from '../examples/seo.config.example.js'
import { checkPage, cleanDraft, draftFrom, llmsTxt, pageUrl, phraseIn, readability, resolveSeo, robotsTxt, schemaGraph, sitemapXml, summarize } from '../src/core/index.js'
import { prerender } from '../src/build/prerender.mjs'

let passed = 0
const ok = (cond, msg) => {
  assert.ok(cond, msg)
  passed++
}

// Addresses and saved values over the config.
ok(pageUrl(config, '/') === 'https://www.example-clinic.com/', 'home address')
ok(pageUrl(config, '/about') === 'https://www.example-clinic.com/about/', 'page address with slash')
ok(pageUrl({ ...config, trailingSlash: false }, '/about') === 'https://www.example-clinic.com/about', 'page address without slash')
const saved = { pages: { '/about': { title: 'Saved title for the About page of the clinic', noindex: false, faq: [] }, '/contact': { noindex: true } }, business: { phone: '+1 (555) 000-1111' }, settings: { blockAiTraining: true } }
const seo = resolveSeo(config, saved)
ok(seo.pages['/about'].title === 'Saved title for the About page of the clinic', 'saved title wins')
ok(seo.pages['/about'].description === config.pages['/about'].description, 'blank keeps the config value')
ok(seo.pages['/about'].type === 'AboutPage' && seo.pages['/about'].name === 'About', 'config-only fields kept')
ok(seo.business.phone === '+15550001111', 'phone cleaned')
ok(seo.business.sameAs.length === 2, 'sameAs from profiles')
ok(resolveSeo(config, { pages: { '/not-a-page': { title: 'x' } } }).pages['/not-a-page'] === undefined, 'unknown saved pages ignored')

// Admin draft round trip.
const draft = draftFrom(config, saved)
ok(Object.keys(draft.pages).length === 4 && draft.pages['/contact'].noindex === true, 'draft has every page')
draft.pages['/'].related = ['  family dentist ', '', 'emergency dentist']
draft.business.areaServed = ['Springfield', '', ' Chatham ']
const body = cleanDraft(draft)
ok(body.pages['/'].related.join('|') === 'family dentist|emergency dentist', 'related lines cleaned')
ok(body.business.areaServed.join('|') === 'Springfield|Chatham', 'list lines cleaned')

// Checks.
ok(phraseIn('The best dentist in Springfield, IL', 'dentist in Springfield') === 'exact', 'phrase exact')
ok(phraseIn('Springfield has a great dentist', 'dentist in Springfield') === 'words', 'phrase words')
ok(phraseIn('مصور زفاف في مصر', 'مصور زفاف في مصر') === 'exact', 'Arabic phrase')
const content = {
  pages: {
    '/': {
      h1: 'Family dentist in Springfield',
      headings: ['Gentle care for the whole family'],
      paragraphs: [
        'We are a family dentist in Springfield. Because we keep our schedule calm, you never feel rushed. Then we explain every step before we start.',
        'Our team offers check-ups, implants and whitening. So you can bring the whole family to one place. Also, we keep same-day slots for emergencies.',
        'Parking is free, and the clinic is open six days a week. When you book online, you choose the time that suits you.',
      ],
    },
  },
}
const home = checkPage(config, '/', seo.pages['/'], content, seo)
ok(home.checks.some((c) => c.id === 'key-h1' && c.state === 'good'), 'keyphrase found in H1')
ok(home.checks.some((c) => c.group === 'read'), 'readability judged')
ok(!home.checks.some((c) => c.id === 'key-url'), 'no address check on the home page')
const implants = checkPage(config, '/services/dental-implants', seo.pages['/services/dental-implants'], {}, seo)
ok(implants.checks.some((c) => c.id === 'key-url'), 'address check on other pages')
ok(readability(['Short text.'], 'en').length === 0, 'too little text is not judged')
ok(summarize([{ state: 'good' }, { state: 'ok' }]).score === 75, 'score counts ok as half')

// Structured data.
const graph = schemaGraph(config, seo, '/services/dental-implants')['@graph']
const kinds = graph.flatMap((n) => [].concat(n['@type']))
for (const k of ['Dentist', 'Person', 'WebSite', 'WebPage', 'BreadcrumbList', 'FAQPage', 'Service']) ok(kinds.includes(k), `schema has ${k}`)
const crumbs = graph.find((n) => n['@type'] === 'BreadcrumbList').itemListElement
ok(crumbs.length === 2 && crumbs[0].name === 'Home', 'breadcrumbs skip missing parents')
ok(!schemaGraph(config, seo, '/')['@graph'].some((n) => n['@type'] === 'BreadcrumbList'), 'no breadcrumbs on home')

// Files.
const robots = robotsTxt(config, seo)
ok(robots.includes('User-agent: OAI-SearchBot') && robots.includes('User-agent: GPTBot\nDisallow: /'), 'robots: AI search allowed, training blocked')
ok(robots.includes('Disallow: /admin') && robots.includes('Sitemap: https://www.example-clinic.com/sitemap.xml'), 'robots: private + sitemap')
const map = sitemapXml(config, seo)
ok(map.includes('<loc>https://www.example-clinic.com/about/</loc>') && !map.includes('/contact/'), 'sitemap leaves out hidden pages')
ok(!llmsTxt(config, seo).includes('Contact & Book'), 'llms.txt leaves out hidden pages')

// The build step.
const dist = await mkdtemp(join(tmpdir(), 'seo-module-'))
try {
  await writeFile(join(dist, 'index.html'), '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <!--seo-head-->\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/assets/app.js"></script>\n  </body>\n</html>\n')
  const priced = { ...config, pages: { ...config.pages, '/': { ...config.pages['/'], description: config.pages['/'].description.replace('Book online', () => 'From $$99 and $& — book online') } } }
  await prerender({ config: priced, dist, saved, content, log: () => {} })
  const read = (p) => readFile(join(dist, p), 'utf8')
  const index = await read('index.html')
  ok(index.includes('<title>Example Dental Clinic — Family Dentist in Springfield, IL</title>'), 'home title written')
  ok(index.includes('From $$99 and $&amp;'), '$ in text written as is')
  ok(index.includes('<h1>Family dentist in Springfield</h1>'), 'home text written')
  ok(index.includes('<link rel="canonical" href="https://www.example-clinic.com/" />'), 'canonical')
  ok(index.includes('application/ld+json'), 'structured data')
  ok(index.includes('<script type="module" src="/assets/app.js"></script>'), 'app script kept')
  const implantsHtml = await read('services/dental-implants/index.html')
  ok(implantsHtml.includes('<h3>How long do dental implants last?</h3>'), 'FAQ written as text')
  ok((await read('contact/index.html')).includes('content="noindex, follow"'), 'hidden page noindex')
  ok((await read('app.html')).includes('noindex'), 'app.html noindex')
  ok((await read('about-us/index.html')).includes('url=/about/'), 'old address forwards')
  ok((await read('robots.txt')).includes('Sitemap:'), 'robots.txt written')
  ok((await read('sitemap.xml')).includes('<urlset'), 'sitemap.xml written')
  ok((await read('llms.txt')).includes('# Example Dental Clinic'), 'llms.txt written')
  ok((await read('llms-full.txt')).includes('# Family dentist in Springfield'), 'llms-full.txt written')
  ok(JSON.parse(await read('build-info.json')).builtAt, 'build-info.json written')
} finally {
  await rm(dist, { recursive: true, force: true })
}

console.log(`seo-module smoke test: ${passed} checks passed`)
