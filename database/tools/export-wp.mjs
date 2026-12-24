// Exports content from the (read-only) public WordPress REST API into database/seed/data.json
// and downloads referenced media into backend/uploads. The WordPress site itself is never modified.
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://vetanoia.com/icc';
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const UPLOADS = path.join(ROOT, 'backend', 'uploads');
const SEED = path.join(ROOT, 'database', 'seed');
fs.mkdirSync(SEED, { recursive: true });

const media = new Set();
const get = async (u) => {
  let last;
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(u);
      if (r.ok) return r;
      if (r.status === 404) throw new Error(u + ' 404');
      last = new Error(u + ' ' + r.status);
    } catch (e) { last = e; if (/ 404$/.test(e.message)) throw e; }
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  throw last;
};
const json = async (u) => (await get(u)).json();
const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

// rewrite a WP upload URL to a local /uploads path and remember it for download
function loc(url) {
  if (!url) return null;
  const m = /\/wp-content\/uploads\/(.+?)(?:\?.*)?$/.exec(url);
  if (!m) return url;
  const rel = dec(m[1]);
  media.add(rel);
  return '/uploads/' + rel.split('/').map(encodeURIComponent).join('/');
}
const txt = ($, e) => $(e).text().replace(/\s+/g, ' ').trim();

// ---------- pages ----------
const PAGES = [
  { id: 2192, key: 'home', template: 'home' },
  { id: 2200, key: 'about', template: 'about' },
  { id: 2202, key: 'doctors', template: 'doctors' },
  { id: 2203, key: 'departments', template: 'departments' },
  { id: 2206, key: 'contact', template: 'contact' },
  { id: 5594, key: 'outpatient-schedule', template: 'schedule' },
  { id: 5344, key: 'patient-rights', template: 'content' },
  { id: 2377, key: 'terms', template: 'content' },
  { id: 2378, key: 'privacy', template: 'content' },
  { id: 2229, key: 'landing-page-final', template: 'landing' },
];

// Generic parser for text-heavy Elementor pages -> ordered blocks
function parseBlocks(html) {
  const $ = cheerio.load(html);
  $('style,script,svg').remove();
  const blocks = [];
  $('[data-widget_type], [data-e-type="widget"]:not([data-widget_type])').each((_, el) => {
    const tag = el.tagName.toLowerCase();
    let w = ($(el).attr('data-widget_type') || '').split('.')[0];
    if (!w) {
      // Elementor atomic (v4) widgets: plain <p>/<h*> elements
      if (tag === 'p') w = 'atomic-p';
      else if (/^h[1-6]$/.test(tag)) w = 'atomic-h';
      else return;
    }
    const id = $(el).closest('[id]').attr('id') || null;
    const anchor = $(el).attr('id') || id;
    if (w === 'atomic-p') {
      const t = txt($, el);
      if (t) blocks.push({ type: 'text', text: t, html: '<p>' + $(el).html().trim() + '</p>' });
    } else if (w === 'atomic-h') {
      const t = txt($, el);
      if (t) blocks.push({ type: 'heading', level: +tag[1], text: t, id: null });
    } else if (w === 'heading') {
      const tag = ($(el).find('h1,h2,h3,h4,h5,h6').get(0)?.tagName || 'h2').toLowerCase();
      const t = txt($, $(el).find('.elementor-heading-title'));
      if (t) blocks.push({ type: 'heading', level: +tag[1], text: t, id: anchor });
    } else if (w === 'text-editor') {
      const t = txt($, el);
      if (t) blocks.push({ type: 'text', text: t, html: $(el).find('.elementor-widget-container').html().trim() });
    } else if (w === 'icon-list') {
      const items = $(el).find('.elementor-icon-list-text').map((i, e) => txt($, e)).get().filter(Boolean);
      if (items.length) blocks.push({ type: 'list', items });
    } else if (w === 'image') {
      const src = $(el).find('img').attr('src');
      if (src) blocks.push({ type: 'image', src: loc(src), alt: $(el).find('img').attr('alt') || '' });
    } else if (w === 'button') {
      const a = $(el).find('a');
      blocks.push({ type: 'button', text: txt($, a), href: a.attr('href') });
    } else if (w === 'icon-box') {
      const t = txt($, $(el).find('.elementor-icon-box-title'));
      const d = txt($, $(el).find('.elementor-icon-box-description'));
      if (t) blocks.push({ type: 'eyebrow', text: t, description: d || null, id: anchor });
    } else if (w === 'counter') {
      const n = $(el).find('.elementor-counter-number');
      blocks.push({
        type: 'stat', value: n.attr('data-to-value'),
        prefix: txt($, $(el).find('.elementor-counter-number-prefix')),
        suffix: txt($, $(el).find('.elementor-counter-number-suffix')),
        label: txt($, $(el).find('.elementor-counter-title')),
      });
    }
  });
  // drop desktop/mobile duplicates in the intro segment (before the first anchored section)
  const firstId = blocks.findIndex((b) => b.id && !/^elementor/.test(b.id));
  const seen = new Set();
  const out = blocks.filter((b, i) => {
    if (firstId >= 0 && i >= firstId) return true;
    const k = JSON.stringify([b.type, b.text, b.src, b.href]);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return out;
}

// ---------- departments ----------
function parseDepartments(html) {
  const $ = cheerio.load(html);
  $('style,script,svg').remove();
  const blocks = parseBlocks(html);
  return blocks;
}

// ---------- doctors ----------
function parseDoctor(post) {
  const $ = cheerio.load(post.content.rendered);
  $('style,script,svg').remove();
  const seenStat = new Set();
  const stats = [];
  $('.elementor-widget-counter').each((_, el) => {
    const label = txt($, $(el).find('.elementor-counter-title'));
    if (!label || seenStat.has(label)) return;
    seenStat.add(label);
    const n = $(el).find('.elementor-counter-number');
    stats.push({
      value: n.attr('data-to-value'),
      prefix: txt($, $(el).find('.elementor-counter-number-prefix')),
      suffix: txt($, $(el).find('.elementor-counter-number-suffix')),
      label,
    });
  });
  const texts = $('.elementor-widget-text-editor').map((i, e) => txt($, e)).get();
  const bio = texts.filter((t) => t.length > 60).sort((a, b) => b.length - a.length)[0] || '';
  const sections = [];
  const seenH = new Set();
  const skip = /احجز موعدك|نصائح تحمي/;
  $('[data-widget_type]').each((_, el) => {
    const w = $(el).attr('data-widget_type').split('.')[0];
    if (w === 'heading') {
      const t = txt($, el);
      if (t && !skip.test(t) && !seenH.has(t)) { seenH.add(t); sections.push({ title: t, items: [] }); }
      else if (skip.test(t)) sections.push({ title: null, items: [] });
    } else if (w === 'icon-list' && sections.length) {
      const cur = sections[sections.length - 1];
      if (cur.title) cur.items.push(...$(el).find('.elementor-icon-list-text').map((i, e) => txt($, e)).get());
    }
  });
  const images = $('img').map((i, e) => $(e).attr('src')).get().filter((s) => s && /uploads/.test(s));
  return {
    stats: stats.slice(0, 3),
    bio,
    sections: sections.filter((s) => s.title && s.items.length),
    profile_image: images.length ? loc(images[0]) : null,
  };
}

const plain = (s) => cheerio.load('<div>' + s + '</div>')('div').text().replace(/\s+/g, ' ').trim();

(async () => {
  console.log('categories');
  const cats = await json(`${BASE}/wp-json/wp/v2/categories?per_page=100&_fields=id,name,slug,parent,count`);
  const catById = Object.fromEntries(cats.map((c) => [c.id, c]));

  console.log('pages');
  const pages = [];
  for (const p of PAGES) {
    const j = await json(`${BASE}/wp-json/wp/v2/pages/${p.id}`);
    const html = j.content.rendered;
    for (const m of html.matchAll(/\/wp-content\/uploads\/([^"'\s)\;,]+\.(?:png|jpe?g|webp|svg|gif))/gi)) {
      if (!/-\d+x\d+\.\w+$/.test(m[1])) loc('/wp-content/uploads/' + m[1]);
    }
    const title = plain(j.title.rendered);
    const page = {
      wp_id: p.id,
      key: p.key,
      template: p.template,
      slug: dec(j.slug),
      title,
      language: 'ar',
      published: j.date,
      modified: j.modified,
      seo_title: `${title} – ICC`,
      seo_description: plain(j.excerpt?.rendered || '').slice(0, 300),
      blocks: ['content', 'departments', 'schedule'].includes(p.template) ? parseBlocks(html) : null,
    };
    pages.push(page);
  }

  console.log('doctors / testimonials');
  const posts = [];
  for (let pg = 1; ; pg++) {
    let batch;
    try { batch = await json(`${BASE}/wp-json/wp/v2/posts?per_page=100&page=${pg}&_embed=wp:featuredmedia`); } catch { break; }
    posts.push(...batch);
    if (batch.length < 100) break;
  }
  const doctors = [];
  const testimonials = [];
  for (const p of posts) {
    if (p.categories.includes(21)) {
      const parsed = parseDoctor(p);
      const fm = p._embedded?.['wp:featuredmedia']?.[0]?.source_url;
      const spec = p.categories.filter((c) => catById[c]?.parent === 24);
      const specNames = spec.map((c) => catById[c].name);
      doctors.push({
        wp_id: p.id,
        slug: dec(p.slug),
        name: plain(p.title.rendered).replace(/ /g, ' ').trim(),
        specialty_summary: plain(p.excerpt.rendered),
        category_ids: spec,
        image: loc(fm) || parsed.profile_image,
        bio: parsed.bio,
        stats: parsed.stats,
        sections: parsed.sections,
        published: p.date,
        modified: p.modified,
        seo_description: parsed.bio.slice(0, 160),
        _spec_names: specNames,
      });
    } else if (p.categories.includes(19)) {
      testimonials.push({
        wp_id: p.id,
        author: 'مريض',
        content: plain(p.content.rendered),
        published: p.date,
        rating: 5,
      });
    }
  }

  const specialties = cats
    .filter((c) => c.parent === 24)
    .map((c) => ({ wp_id: c.id, slug: dec(c.slug), name: c.name }));

  // ---------- media download ----------
  console.log('media', media.size);
  // always-needed assets (home / design)
  [
    '2026/04/BG-Hero-scaled.png', '2026/04/TOP-1-scaled.png', '2026/03/BOTTOM-1-scaled.png',
    '2026/03/Logo.png', '2026/03/Logo-60x60.png', '2026/05/Frame.png',
  ].forEach((m) => media.add(m));
  for (const f of [...media]) {
    const out = path.join(UPLOADS, f);
    if (fs.existsSync(out) && fs.statSync(out).size > 0) continue;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    try {
      const url = `${BASE}/wp-content/uploads/` + f.split('/').map(encodeURIComponent).join('/');
      const buf = Buffer.from(await (await get(url)).arrayBuffer());
      fs.writeFileSync(out, buf);
    } catch (e) { console.warn('  missing', f, e.message); }
  }

  fs.writeFileSync(
    path.join(SEED, 'data.json'),
    JSON.stringify({ pages, doctors, testimonials, specialties }, null, 1)
  );
  console.log('done', { pages: pages.length, doctors: doctors.length, testimonials: testimonials.length, specialties: specialties.length, media: media.size });
})();
