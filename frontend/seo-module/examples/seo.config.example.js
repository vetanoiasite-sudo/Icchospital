// Example seo.config.js for one website. Copy it into the site (e.g. src/seo.config.js), then change every value.
// Everything the engine knows about the site is here; the admin's saved changes are laid over these values.
// Only write facts the business confirms: Google and AI assistants repeat them.

export default {
  siteUrl: 'https://www.example-clinic.com', // the public address (https, with or without www: the one you keep)
  siteName: 'Example Dental Clinic',
  language: 'en', // the site's main language (a page can have its own `lang`)
  trailingSlash: true, // pages are written as folders (/about/index.html) and answer at /about/
  defaultShareImage: '/share.jpg', // shown in WhatsApp / Facebook / X previews when a page has none (1200×630)

  // A random key of 32 letters/digits for IndexNow (Bing, Yandex, Seznam hear about changes right away).
  // Make a new one per site, e.g. node -e "console.log(crypto.randomUUID().replace(/-/g,''))"
  indexNowKey: '',

  // Never in search results (also noindex in the browser): admin, accounts, private links, the API.
  privatePrefixes: ['/admin', '/account', '/api/'],
  robots: { allow: ['/api/public/'] }, // paths inside a private prefix that crawlers may still read

  // Who the business is: structured data, llms.txt and the footer the crawlers read. Editable in the admin.
  business: {
    type: 'Dentist', // schema.org type: LocalBusiness, Organization, Store, Restaurant, ProfessionalService…
    name: 'Example Dental Clinic',
    alternateName: ['Example Dental'],
    description:
      'Example Dental Clinic is a family dental practice in Springfield offering check-ups, implants, whitening and emergency care, led by Dr. Jane Doe with over 15 years of experience.',
    logo: '/logo.png',
    phone: '+15551234567',
    email: 'hello@example-clinic.com',
    street: '12 Main Street',
    city: 'Springfield',
    region: 'IL',
    postalCode: '62701',
    country: 'US',
    areaServed: ['Springfield', 'Chatham', 'Rochester'],
    services: ['Dental check-ups', 'Dental implants', 'Teeth whitening', 'Emergency dental care'],
    priceRange: '$$',
    profiles: ['https://www.instagram.com/exampleclinic', 'https://www.facebook.com/exampleclinic'],
    founder: { name: 'Dr. Jane Doe', role: 'Founder & Lead Dentist', profiles: ['https://www.linkedin.com/in/example'] },
  },

  // Every public page. Config-only fields: name (admin list, breadcrumbs, menu), type (schema.org page type),
  // lang, textPage (judged on 300+ words), changefreq, priority, schemaTypes (extra kinds the audit expects).
  // Editable in the admin (these are the starting values): title, description, keyphrase, related, image,
  // socialTitle, socialDescription, noindex, faq.
  pages: {
    '/': {
      name: 'Home',
      title: 'Example Dental Clinic — Family Dentist in Springfield, IL',
      description: 'Family dentist in Springfield, IL: check-ups, implants, whitening and same-day emergency care at Example Dental Clinic. Book online in a minute.',
      keyphrase: 'dentist in Springfield',
    },
    '/about': {
      name: 'About',
      type: 'AboutPage',
      textPage: true,
      title: 'About Example Dental Clinic — Dr. Jane Doe & Team',
      description: 'Meet Dr. Jane Doe and the Example Dental Clinic team: 15+ years of gentle, modern family dentistry in Springfield, IL.',
      keyphrase: 'Dr. Jane Doe',
    },
    '/services/dental-implants': {
      name: 'Dental implants',
      type: 'WebPage',
      textPage: true,
      title: 'Dental Implants in Springfield — Example Dental Clinic',
      description: 'Dental implants in Springfield, IL: a free consultation, 3D planning and a fixed price before we start. Ask Example Dental Clinic about implants today.',
      keyphrase: 'dental implants in Springfield',
      faq: [
        { q: 'How long do dental implants last?', a: 'With good care, a dental implant usually lasts for decades. The crown on top may need replacing after 10 to 15 years.' },
        { q: 'Do dental implants hurt?', a: 'The placement is done under local anaesthetic, so you feel pressure but no pain. Most patients return to work the next day.' },
      ],
    },
    '/contact': {
      name: 'Contact',
      type: 'ContactPage',
      title: 'Contact & Book — Example Dental Clinic, Springfield',
      description: 'Book a visit at Example Dental Clinic in Springfield, IL: call, email or use the online form. Open Monday to Saturday, with same-day emergency slots.',
      keyphrase: 'book a dentist Springfield',
    },
  },

  /**
   * The words each page shows, for the admin's checks and (unless pageHtml is given) the crawler text:
   * { h1, heads: [headings], paras: [paragraphs] }. `content` is what loadContent returned (your CMS's content).
   * Keep it to the same words the page really shows.
   */
  pageText(path, { content, page }) {
    const c = content?.pages?.[path] ?? {}
    return { h1: c.h1 ?? page.title, heads: c.headings ?? [], paras: c.paragraphs ?? [] }
  },

  /**
   * Optional: the page's crawler HTML (inside <main>), when you want more than headings and paragraphs (images with
   * alt text and sizes, lists, links). Helpers: esc(), pageUrl(). The page's FAQ is added after it automatically.
   */
  // pageHtml(path, { content, seo, page, esc }) { return `<h1>${esc(page.title)}</h1>…` },

  /** Optional: extra data for a page's structured data (e.g. its products), passed to schema() as ctx.data. */
  // pageData(path, { content }) { return {} },

  /** Optional: extra schema.org nodes for a page (Service, Product, VideoObject, Event, ImageGallery…). */
  schema(path, { ids, url }) {
    if (path === '/services/dental-implants')
      return { '@type': 'Service', '@id': `${url}#service`, name: 'Dental implants', provider: { '@id': ids.organization }, areaServed: 'Springfield, IL' }
    return null
  },

  /** Optional: language versions of a page, for hreflang tags and the sitemap. */
  // alternates(path) { return [{ lang: 'en', href: '…' }, { lang: 'ar', href: '…' }, { lang: 'x-default', href: '…' }] },

  /** Optional: the menu the crawler text links with ([path, label]); default: every page with a name. */
  // nav: [['/', 'Home'], ['/about', 'About'], ['/contact', 'Contact']],

  /** Old addresses (a previous site) → their new page: the build writes a forwarding page at each. */
  oldUrls: { '/about-us': '/about', '/implants': '/services/dental-implants' },

  audit: {
    oldAddress: ['/about-us/', '/about/'], // one old address the audit checks still forwards (or leave out)
    unknownPath: '/seo-audit-no-such-page/', // must answer 404
    minWords: 30, // words a page that isn't a textPage should have
  },

  endpoints: { publicSeo: '/api/public/seo' }, // where the build reads the admin's saved SEO

  /** Optional: how the build reads the site's content for pageText / pageHtml ({ source, getJson }). */
  async loadContent({ getJson }) {
    return (await getJson('/api/public/content')) ?? {}
  },

  build: {
    headMarker: '<!--seo-head-->', // in dist/index.html's <head>
    root: '<div id="root"></div>', // the app's mount point
    faqTitle: 'Frequently asked questions',
    // robots: false, sitemap: false,  // when the backend serves them live instead
  },
}
