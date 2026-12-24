import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi, apiError } from '../../services/api';
import { TreeEditor, Toast, useToast } from './ui';

export const SECTION_NAMES = {
  hero: 'الغلاف (Hero)', intro: 'مقدمة الصفحة (الغلاف)', services: 'الخدمات', technology: 'التقنيات', story: 'قصتنا', team: 'الفريق الطبي',
  testimonials: 'قصص النجاح', partners: 'الشركاء', newsletter: 'النشرة البريدية', contact: 'التواصل', about: 'عن المركز', timeline: 'الخط الزمني',
  vision: 'الرؤية والرسالة', departments: 'الأقسام', numbers: 'الأرقام', gallery: 'معرض الصور', info: 'بيانات التواصل', form: 'نموذج التواصل',
  stats: 'الأرقام', table: 'جدول العيادات',
};
const sectionName = (k) => SECTION_NAMES[k] || k;
export const pageHref = (p) => (p.page_key === 'home' ? '/' : `/${p.slug}`);

/** Hook: list of all site pages (used by the sidebar, the dashboard and the editor). */
export function usePagesList(enabled = true) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    adminApi.list('pages', { per_page: 100 }).then((r) => setRows(r.items)).catch(() => setRows([]));
  }, [enabled]);
  return rows;
}

/** One page: SEO data + every section (texts and images) + free content blocks, each in its own panel. */
export function PageEditor() {
  const { key } = useParams();
  const [page, setPage] = useState(null);
  const [orig, setOrig] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState({});
  const [toast, notify, clear] = useToast();
  const refs = useRef({});

  useEffect(() => {
    setPage(null);
    adminApi.pageSections(key).then((p) => {
      setPage(p);
      setOrig(JSON.stringify({ t: p.title, s: p.seo_title, d: p.seo_description, st: p.status, b: p.blocks, sec: p.sections }));
      const first = Object.keys(p.sections || {})[0];
      setOpen(first ? { [first]: true } : { __blocks: true });
    }).catch((e) => notify(apiError(e).message, 'err'));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const snapshot = (p) => JSON.stringify({ t: p.title, s: p.seo_title, d: p.seo_description, st: p.status, b: p.blocks, sec: p.sections });
  const dirty = page && snapshot(page) !== orig;
  const sectionDirty = useMemo(() => {
    if (!page) return {};
    const before = JSON.parse(orig || '{}').sec || {};
    return Object.fromEntries(Object.entries(page.sections || {}).map(([k, v]) => [k, JSON.stringify(before[k]) !== JSON.stringify(v)]));
  }, [page, orig]);

  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!page) return <p>...</p>;

  const setSection = (k, val) => setPage((p) => ({ ...p, sections: { ...p.sections, [k]: val } }));
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const keys = Object.keys(page.sections || {});
  const hasBlocks = page.blocks && (Array.isArray(page.blocks) ? page.blocks.length : Object.keys(page.blocks).length);
  const jump = (k) => {
    setOpen((o) => ({ ...o, [k]: true }));
    setTimeout(() => {
      const el = refs.current[k];
      if (!el) return;
      // keep the section title clear of the sticky save bar (its height changes with the window width)
      const bar = document.querySelector('.adm-stickybar');
      el.style.scrollMarginTop = `${(bar ? bar.offsetHeight : 90) + 20}px`;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const save = async () => {
    setBusy(true);
    try {
      await adminApi.update('pages', page.id, { title: page.title, seo_title: page.seo_title, seo_description: page.seo_description, status: page.status, blocks: page.blocks });
      const before = JSON.parse(orig).sec || {};
      for (const [k, val] of Object.entries(page.sections)) {
        if (JSON.stringify(before[k]) !== JSON.stringify(val)) await adminApi.saveSection(page.page_key, k, val);
      }
      setOrig(snapshot(page));
      notify('تم الحفظ — حدّث صفحة الموقع لرؤية التغيير');
    } catch (e) { notify(apiError(e).message, 'err'); } finally { setBusy(false); }
  };

  return (
    <div className="adm-pageed">
      <div className="adm-stickybar">
        <div>
          <Link to="/admin-dashboard/pages" className="adm-crumb">← كل الصفحات</Link>
          <h1>{page.title}{dirty && <small className="adm-dirty"> • تعديلات غير محفوظة</small>}</h1>
        </div>
        <div className="adm-row">
          <a className="adm-ghost" href={pageHref(page)} target="_blank" rel="noreferrer">عرض الصفحة ↗</a>
          <button className="adm-btn" disabled={busy || !dirty} onClick={save}>{busy ? '...' : 'حفظ التعديلات'}</button>
        </div>
      <nav className="adm-secnav" aria-label="أقسام الصفحة">
        <button type="button" onClick={() => jump('__seo')}>اسم الصفحة وحالتها</button>
        {keys.map((k) => <button type="button" key={k} onClick={() => jump(k)}>{sectionName(k)}{sectionDirty[k] && <i />}</button>)}
        {hasBlocks && <button type="button" onClick={() => jump('__blocks')}>محتوى الصفحة</button>}
        <span className="adm-secnav-end">
          <button type="button" onClick={() => setOpen(Object.fromEntries([...keys, '__seo', '__blocks'].map((k) => [k, true])))}>فتح الكل</button>
          <button type="button" onClick={() => setOpen({})}>طي الكل</button>
        </span>
      </nav>
      </div>

      <section className="adm-panel adm-sec" ref={(el) => { refs.current.__seo = el; }}>
        <button type="button" className="adm-sec-head" onClick={() => toggle('__seo')} aria-expanded={!!open.__seo}><b>اسم الصفحة وحالتها</b><span>{open.__seo ? '−' : '+'}</span></button>
        {open.__seo && (
          <div className="adm-fields">
            <label><span>اسم الصفحة (للوحة الإدارة)</span><input value={page.title || ''} onChange={(e) => setPage({ ...page, title: e.target.value })} /></label>
            <label><span>الحالة</span><select value={page.status} onChange={(e) => setPage({ ...page, status: e.target.value })}><option value="publish">منشورة</option><option value="draft">مخفية</option></select></label>
            <p className="adm-muted">عنوان الصفحة ووصفها في جوجل وبحث الذكاء الاصطناعي بيتعدّلوا من شاشة SEO فقط.</p>
            <Link className="adm-ghost" to={`/admin-dashboard/seo?page=${encodeURIComponent(pageHref(page))}`}>عدّل SEO لهذه الصفحة ←</Link>
          </div>
        )}
      </section>

      {keys.map((k) => (
        <section key={k} className="adm-panel adm-sec" ref={(el) => { refs.current[k] = el; }}>
          <button type="button" className="adm-sec-head" onClick={() => toggle(k)} aria-expanded={!!open[k]}>
            <b>{sectionName(k)}{sectionDirty[k] && <em className="adm-dirty-dot">معدّل</em>}</b><span>{open[k] ? '−' : '+'}</span>
          </button>
          {open[k] && <TreeEditor value={page.sections[k]} onChange={(x) => setSection(k, x)} />}
        </section>
      ))}

      {hasBlocks && (
        <section className="adm-panel adm-sec" ref={(el) => { refs.current.__blocks = el; }}>
          <button type="button" className="adm-sec-head" onClick={() => toggle('__blocks')} aria-expanded={!!open.__blocks}><b>محتوى الصفحة</b><span>{open.__blocks ? '−' : '+'}</span></button>
          {open.__blocks && <TreeEditor value={page.blocks} onChange={(x) => setPage({ ...page, blocks: x })} />}
        </section>
      )}
      <Toast msg={toast.msg} kind={toast.kind} onDone={clear} />
    </div>
  );
}

/** Index: every page as a card that opens its own editor. */
export default function PagesEditor() {
  const rows = usePagesList();
  return (
    <div>
      <div className="adm-bar"><h1>صفحات الموقع</h1></div>
      <p className="adm-muted">اختر صفحة لتعديل نصوصها وصورها وبيانات الـ SEO. كل صفحة لها محرّر مستقل أيضاً من القائمة الجانبية.</p>
      {!rows ? <p>...</p> : (
        <div className="adm-pagelist">
          {rows.map((p) => (
            <Link key={p.id} to={`/admin-dashboard/pages/${p.page_key}`} className="adm-pagecard">
              <b>{p.title}</b><small>{pageHref(p)}</small>{p.status === 'draft' && <em>مخفية</em>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
