// Reads the site's public API and writes the two files the SEO module needs:
//   src/seo.pages.json        every public page (pages + doctors) with title, description, image  -> seo.config.js
//   public/seo-content.json   the words each page shows (h1, headings, paragraphs)                -> checks + crawler text
// Run before every build (npm run build does it).  API base: SEO_API (default http://localhost:8000/api).
// If the API cannot be reached the existing files are kept, so a build still works.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = (process.env.SEO_API || 'http://localhost:8000/api').replace(/\/+$/, '');
const get = async (p) => {
  const r = await fetch(base + p, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${p} -> ${r.status}`);
  return r.json();
};

// Page-level titles/descriptions worth writing by hand (the WordPress ones are cut off mid-sentence). Editable later in the SEO admin.
const HAND = {
  home: {
    title: 'مركز القلب الدولي ICC بالإسكندرية – قلبك في أيدٍ أمينة',
    description: 'في مركز القلب الدولي ICC بالإسكندرية نعتني بقلبك بأحدث تقنيات القسطرة وجراحة القلب المفتوح، مع نخبة من كبار الاستشاريين. احجز كشفك الآن.',
    keyphrase: 'مركز القلب الدولي ICC',
    faq: [
      { q: 'كيف أحجز موعداً في مركز القلب الدولي ICC؟', a: 'تستطيع الحجز بالاتصال بالخط الساخن 03-4207320، وهو الرقم الذي يظهر عند الضغط على زر حجز موعد في أعلى الموقع. وفي الحالات الطارئة اتصل مباشرة برقم الطوارئ 16822 دون انتظار.' },
      { q: 'أين يقع المركز وما مواعيد العمل؟', a: 'يقع المركز في ٢٤ شارع بهاء الدين الغاتوري بمنطقة سموحة في الإسكندرية. مواعيد العمل من السبت إلى الخميس من التاسعة صباحاً حتى السادسة مساءً، بينما تتوفر الطوارئ القلبية على مدار الساعة.' },
      { q: 'ما الخدمات التي يقدمها المركز؟', a: 'يقدم المركز القسطرة القلبية وجراحات القلب المفتوح وفحوصات القلب الشاملة والعيادات الخارجية والمعمل والرعاية الداخلية، إضافة إلى طوارئ قلبية على مدار الساعة، بإشراف نخبة من كبار الاستشاريين.' },
    ],
  },
  about: {
    title: 'عن مركز القلب الدولي ICC – رحلة ثلاثين عاماً مع القلب',
    description: 'تعرّف على قصة مركز القلب الدولي ICC: ثلاثون عاماً من الخبرة في رعاية القلب بالإسكندرية، وفريق طبي وأجهزة حديثة تقف إلى جانبك.',
    keyphrase: 'مركز القلب الدولي',
    faq: [
      { q: 'منذ متى يعمل مركز القلب الدولي ICC؟', a: 'بدأت فكرة المركز عام 1995 لتقديم أفضل رعاية طبية للقلب في مصر، وكان عام 1998 نقطة الانطلاق لتكوين شراكة لبناء مركز متخصص، ومنذ ذلك الوقت يخدم المركز مرضى القلب في الإسكندرية.' },
    ],
  },
  doctors: {
    title: 'أطباء القلب في الإسكندرية – تعرّف على فريق ICC الطبي',
    description: 'أطباء القلب في الإسكندرية بين يديك: تعرّف على استشاريي القلب والقسطرة وجراحة الصدر في مركز ICC، وابحث عن الأنسب لحالتك واحجز في دقائق.',
    keyphrase: 'أطباء القلب في الإسكندرية',
    faq: [
      { q: 'كيف أختار الطبيب المناسب لحالتي؟', a: 'يمكنك البحث باسم الطبيب أو اختيار التخصص من القائمة أعلى الصفحة لعرض الأطباء المتاحين، ثم فتح ملف كل طبيب لمعرفة خبراته ومؤهلاته. وإن لم تكن متأكداً فاتصل بنا على 03-4207320 وسنرشدك للتخصص الأنسب.' },
      { q: 'هل يمكنني حجز استشارة مع طبيب بعينه؟', a: 'نعم، اضغط على زر حجز الاستشارة بجوار الطبيب الذي تريده ليظهر لك رقم الخط الساخن 03-4207320، ثم اتصل به لتحديد الموعد المناسب لك مع هذا الطبيب.' },
    ],
  },
  departments: {
    title: 'أقسام مركز القلب الدولي ICC – رعاية متكاملة لقلبك',
    description: 'أقسام مركز القلب الدولي ICC: من العيادات والمعمل إلى القسطرة والرعاية الداخلية، كل ما يحتاجه قلبك في مكان واحد بالإسكندرية.',
    keyphrase: 'أقسام مركز القلب',
  },
  contact: {
    title: 'حجز موعد واتصل بنا – مركز القلب الدولي ICC الإسكندرية',
    description: 'حجز موعد أسهل مما تتوقع: اتصل بالخط الساخن 03-4207320 أو بالطوارئ 16822، أو اترك لنا رسالة. مركز القلب الدولي ICC – سموحة، الإسكندرية.',
    keyphrase: 'حجز موعد',
    faq: [
      { q: 'كيف أتواصل مع المركز بأسرع طريقة؟', a: 'أسرع طريقة هي الاتصال بالخط الساخن 03-4207320 خلال مواعيد العمل، أو بالطوارئ 16822 في أي وقت. يمكنك أيضاً مراسلتنا على icc@icchospital.com.eg أو ترك رسالة من نموذج التواصل في هذه الصفحة.' },
      { q: 'ما رقم الطوارئ وهل يعمل طوال اليوم؟', a: 'رقم الطوارئ هو 16822، وخدمة الطوارئ القلبية في المركز متاحة على مدار الساعة طوال أيام الأسبوع. إذا شعرت بألم شديد في الصدر أو ضيق في التنفس فلا تنتظر واتصل فوراً.' },
    ],
  },
  'outpatient-schedule': {
    title: 'جدول العيادات الخارجية – مركز القلب الدولي ICC بالإسكندرية',
    description: 'جدول العيادات الخارجية بمركز القلب الدولي ICC: مواعيد الأطباء والعيادات على مدار الأسبوع. تعرّف على المواعيد واحجز موعدك مسبقاً.',
    keyphrase: 'جدول العيادات الخارجية',
  },
  'patient-rights': {
    title: 'حقوق وواجبات المريض – مركز القلب الدولي ICC بالإسكندرية',
    description: 'حقوق وواجبات المريض في مركز القلب الدولي ICC: تعرّف على حقوقك أثناء العلاج والتزاماتك لضمان رعاية آمنة وبيئة علاج محترمة للجميع.',
    keyphrase: 'حقوق وواجبات المريض',
  },
  terms: {
    title: 'الشروط والأحكام – مركز القلب الدولي ICC بالإسكندرية',
    description: 'الشروط والأحكام لاستخدام موقع مركز القلب الدولي ICC وخدماته: اقرأ الشروط المنظّمة للحجز والاستخدام وحدود المسؤولية قبل استخدام الموقع.',
    keyphrase: 'الشروط والأحكام',
  },
  privacy: {
    title: 'سياسة الخصوصية – مركز القلب الدولي ICC بالإسكندرية',
    description: 'سياسة الخصوصية لمركز القلب الدولي ICC: كيف نجمع معلوماتك الشخصية والطبية ونستخدمها ونحميها عند استخدام الموقع أو زيارة المركز.',
    keyphrase: 'سياسة الخصوصية',
  },
};
const TYPE = { about: 'AboutPage', contact: 'ContactPage', doctors: 'CollectionPage', departments: 'CollectionPage' };

/** WordPress text cleaned for use as a description: no kashida, single spaces, cut at a word near 155 characters. */
function tidy(text, max = 155) {
  const t = String(text || '').replace(/ـ/g, '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), 60)).trim();
}

/** Doctor description: starts with the name and specialty, then the bio, padded to a useful length. */
function doctorDesc(d, bio) {
  const base = `تعرّف على ${d.name} (${d.specialty_summary}) في مركز القلب الدولي ICC بالإسكندرية.`;
  const t = tidy(`${base} ${d.seo_description || bio}`, 155);
  return t.length >= 120 ? t : `${base} تعرّف على خبراته ومؤهلاته واحجز موعدك الآن.`;
}

const isUrl = (s) => /^(\/|https?:|data:)/.test(s) && !/\s/.test(s);
const HEAD_KEYS = new Set(['title', 'heading', 'name', 'eyebrow', 'label']);

/** Walks a sections object and gathers the visible words: short titles -> headings, longer text -> paragraphs. */
function words(node, out = { heads: [], paras: [] }, key = '') {
  if (typeof node === 'string') {
    const s = node.replace(/\u0640/g, '').replace(/\s+/g, ' ').trim();
    if (s.length < 3 || isUrl(s)) return out;
    if (HEAD_KEYS.has(key) && s.length <= 80) out.heads.push(s);
    else if (s.length >= 40) out.paras.push(s);
  } else if (Array.isArray(node)) node.forEach((x) => words(x, out, key));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) words(v, out, k);
  return out;
}
/** Content pages (privacy, terms...) keep their text as blocks: { type:'heading'|'list'|'paragraph', text, items }. */
function blockWords(blocks, out = { heads: [], paras: [] }) {
  for (const b of blocks || []) {
    const clean = (t) => String(t || '').replace(/\u0640/g, '').replace(/\s+/g, ' ').trim();
    if (b.type === 'heading') out.heads.push(clean(b.text));
    else if (Array.isArray(b.items)) out.paras.push(...b.items.map((i) => clean(typeof i === 'string' ? i : i?.text)));
    else if (b.text) out.paras.push(clean(b.text));
  }
  out.heads = out.heads.filter(Boolean);
  out.paras = out.paras.filter(Boolean);
  return out;
}
const uniq = (a, n) => [...new Set(a)].slice(0, n);

let bootstrap, list;
try {
  bootstrap = await get('/bootstrap');
  list = (await get('/doctors?per_page=100')).items;
} catch (e) {
  const have = existsSync(resolve(root, 'src/seo.pages.json')) && existsSync(resolve(root, 'public/seo-content.json'));
  console.warn(`seo data: API not reachable (${e.message}).${have ? ' Keeping the existing files.' : ' No files exist yet - the build will fail.'}`);
  process.exit(have ? 0 : 1);
}

const pages = {};
const content = {};

for (const p of bootstrap.pages) {
  const full = await get('/pages/' + encodeURIComponent(p.page_key));
  const path = p.template === 'home' ? '/' : '/' + p.slug;
  const hand = HAND[p.page_key] || {};
  const w = words(full.sections || {});
  const b = blockWords(full.blocks);
  w.heads.push(...b.heads);
  w.paras.push(...b.paras);
  if (p.page_key === 'departments') w.heads.push(...(await get('/specialties')).items.map((x) => x.name));
  pages[path] = {
    name: p.title,
    type: TYPE[p.page_key] || 'WebPage',
    textPage: ['about', 'privacy', 'terms', 'patient-rights'].includes(p.page_key),
    title: hand.title || tidy(p.seo_title || `${p.title} – ICC`, 70),
    description: hand.description || tidy(p.seo_description || w.paras[0] || ''),
    keyphrase: hand.keyphrase || '',
    ...(hand.faq ? { faq: hand.faq } : {}),
    // The marketing landing page repeats the home page: kept out of search results.
    ...(p.template === 'landing' ? { noindex: true } : {}),
  };
  // The H1 the page really shows (plus its hidden keyphrase, see components/SeoKeyphrase.jsx).
  const sec = full.sections || {};
  const shown = (p.template === 'home' ? (sec.hero?.title_lines || []).join(' ') : sec.intro?.title || (full.blocks || []).find((b) => b.type === 'heading' && b.level === 1)?.text || p.title)
    .replace(/\u0640/g, '').replace(/\s+/g, ' ').trim();
  const h1 = pages[path].keyphrase && !shown.includes(pages[path].keyphrase) ? `${shown} – ${pages[path].keyphrase}` : shown;
  content[path] = { h1, heads: uniq(w.heads, 40), paras: uniq(w.paras, 80) };
}

for (const item of list) {
  const d = await get('/doctors/' + encodeURIComponent(item.slug));
  const path = '/' + d.slug;
  const w = words(d.sections || {});
  const bio = String(d.bio || '').trim();
  pages[path] = {
    name: d.name,
    type: 'ProfilePage',
    textPage: false,
    title: (() => { const sp = d.specialties?.[0]?.name || d.specialty_summary; const full = `${d.name} – ${sp} | مركز القلب الدولي ICC`; return full.length <= 60 ? full : tidy(`${d.name} – ${sp} | ICC`, 60); })(),
    description: doctorDesc(d, bio),
    keyphrase: d.name,
    image: d.image || '',
  };
  content[path] = {
    h1: d.name,
    heads: uniq([d.specialty_summary, ...w.heads].filter(Boolean), 20),
    paras: uniq([bio, ...(d.stats || []).map((s) => s.label), ...w.paras].filter(Boolean), 40),
  };
}

// Patient stories shown on the home page, as review markup. Identical texts are written once.
const seen = new Set();
const reviews = [];
const homeFull = await get('/pages/home');
for (const t of homeFull.testimonials || []) {
  const body = String(t.content || '').replace(/\s+/g, ' ').trim();
  if (!body || seen.has(body)) continue;
  seen.add(body);
  reviews.push({ author: t.author || 'مريض', body, rating: Number(t.rating) || 5, date: String(t.published_at || '').slice(0, 10) });
}
writeFileSync(resolve(root, 'src/seo.reviews.json'), JSON.stringify(reviews, null, 1));

// Doctors are listed in the menu/crawler navigation only through the doctors page, not one by one.
mkdirSync(resolve(root, 'public'), { recursive: true });
writeFileSync(resolve(root, 'src/seo.pages.json'), JSON.stringify(pages, null, 1));
writeFileSync(resolve(root, 'public/seo-content.json'), JSON.stringify(content));
console.log(`seo data: ${Object.keys(pages).length} pages (${bootstrap.pages.length} site pages + ${list.length} doctors)`);
