import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminApi, siteApi, apiError } from '../../services/api';
import { ImageField, TreeEditor, Toast, useToast } from './ui';

const norm = (s) => String(s || '').toLowerCase()
  .replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/(^|[\s./\-_])(ا\.?د|د|ا|prof|dr)(?=[\s./\-_])/g, ' ').replace(/[^a-z0-9ء-ي]+/g, '');
const slugify = (n) => String(n).replace(/[/.]/g, ' ').trim().split(/\s+/).join('-');

/* ---------- bulk photo upload ---------- */
function BulkUpload({ doctors, onClose, onDone }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState('');
  const input = useRef(null);

  const match = (file) => {
    const stem = file.name.replace(/\.[^.]+$/, '');
    if (/^\d+$/.test(stem)) return doctors[Number(stem) - 1]?.id || '';
    const n = norm(stem);
    if (n.length < 3) return '';
    const hit = doctors.find((d) => norm(d.name) === n || norm(d.slug) === n)
      || doctors.find((d) => norm(d.name).includes(n) || n.includes(norm(d.name)));
    return hit?.id || '';
  };

  const add = (files) => setRows((r) => [...r, ...[...files].filter((f) => f.type.startsWith('image/')).map((f) => ({ file: f, url: URL.createObjectURL(f), doctor: match(f), state: '' }))]);

  const run = async () => {
    setBusy(true);
    let ok = 0;
    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i];
      if (!r.doctor || r.state === 'ok') continue;
      try {
        const { path } = await adminApi.upload(r.file);
        await adminApi.update('doctors', r.doctor, { image: path });
        ok += 1;
        setRows((x) => x.map((y, yi) => (yi === i ? { ...y, state: 'ok' } : y)));
      } catch (e) {
        setRows((x) => x.map((y, yi) => (yi === i ? { ...y, state: apiError(e).message } : y)));
      }
    }
    setLog(`تم ربط ${ok} صورة.`);
    setBusy(false);
    onDone();
  };

  return (
    <div className="adm-modal top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="adm-form wide">
        <div className="adm-bar"><h2>رفع صور الأطباء دفعة واحدة</h2><button className="adm-ghost" onClick={onClose}>إغلاق</button></div>
        <p className="adm-muted">اختر عدة صور مرة واحدة. الصورة المسماة <b>01.png</b> تذهب للطبيب رقم 1 (الرقم ظاهر على بطاقة كل طبيب)، أو سمِّ الملف باسم الطبيب. يمكنك تصحيح الطبيب لكل صورة قبل الرفع.</p>
        <div
          className="adm-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
          onClick={() => input.current.click()}
        >اسحب الصور هنا أو اضغط للاختيار</div>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
        {rows.length > 0 && (
          <div className="adm-bulk">
            {rows.map((r, i) => (
              <div key={i} className="adm-bulk-row">
                <img src={r.url} alt="" />
                <span className="adm-bulk-name">{r.file.name}</span>
                <select value={r.doctor} onChange={(e) => setRows(rows.map((x, xi) => (xi === i ? { ...x, doctor: Number(e.target.value) || '' } : x)))}>
                  <option value="">— اختر الطبيب —</option>
                  {doctors.map((d, di) => <option key={d.id} value={d.id}>{String(di + 1).padStart(2, '0')} · {d.name}</option>)}
                </select>
                <b className={r.state === 'ok' ? 'adm-ok' : 'adm-err'}>{r.state === 'ok' ? '✓' : r.state}</b>
                <button type="button" className="adm-ghost sm danger" onClick={() => setRows(rows.filter((_, xi) => xi !== i))}>✕</button>
              </div>
            ))}
          </div>
        )}
        {log && <p className="adm-ok">{log}</p>}
        <div className="adm-form-actions">
          <button className="adm-btn" disabled={busy || !rows.some((r) => r.doctor && r.state !== 'ok')} onClick={run}>{busy ? 'جارٍ الرفع...' : 'رفع وربط الصور'}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- single doctor form ---------- */
function DoctorForm({ row, specs, onClose, onSaved, notify }) {
  const isNew = !row.id;
  const [v, setV] = useState({ status: 'publish', position: 0, featured: 0, book_enabled: 1, stats: [], sections: [], image: '', ...row, specialty_ids: (row.specialties || []).map((s) => s.id) });
  const [busy, setBusy] = useState(false);
  const set = (k, val) => setV((s) => ({ ...s, [k]: val }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        name: v.name, slug: v.slug || slugify(v.name), specialty_summary: v.specialty_summary, image: v.image || null, profile_image: v.profile_image || null, avatar_image: v.avatar_image || null, bio: v.bio,
        stats: v.stats, sections: v.sections, seo_description: v.seo_description, featured: v.featured ? 1 : 0, book_enabled: v.book_enabled ? 1 : 0,
        position: Number(v.position) || 0, status: v.status, specialty_ids: v.specialty_ids,
      };
      if (isNew) await adminApi.create('doctors', body); else await adminApi.update('doctors', row.id, body);
      notify('تم الحفظ');
      onSaved();
    } catch (er) { notify(apiError(er).message, 'err'); } finally { setBusy(false); }
  };

  const del = async () => {
    if (!window.confirm('حذف هذا الطبيب نهائياً؟')) return;
    await adminApi.remove('doctors', row.id);
    notify('تم الحذف');
    onSaved();
  };

  return (
    <div className="adm-modal top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="adm-form wide" onSubmit={save}>
        <div className="adm-bar"><h2>{isNew ? 'إضافة طبيب' : v.name}</h2><button type="button" className="adm-ghost" onClick={onClose}>إغلاق</button></div>
        <div className="adm-doc-grid">
          <div>
            <span className="adm-tree-label">1) صورة البطاقة (القوائم والرئيسية)</span>
            <ImageField value={v.image} onChange={(x) => set('image', x)} />
            <p className="adm-muted">تظهر في كروت الأطباء. يفضّل بنسبة 3:4 والخلفية الزرقاء داخل الصورة.</p>
            <span className="adm-tree-label" style={{ marginTop: 14 }}>2) صورة البروفايل (صفحة الدكتور)</span>
            <ImageField value={v.profile_image} onChange={(x) => set('profile_image', x)} />
            <p className="adm-muted">تظهر كبيرة في أعلى صفحة الدكتور، يفضّل صورة مقصوصة (PNG شفاف). لو تركتها فارغة تُستخدم صورة البطاقة.</p>
            <span className="adm-tree-label" style={{ marginTop: 14 }}>3) صورة صغيرة (دائرية — صفحة الدكتور على الموبايل)</span>
            <ImageField value={v.avatar_image} onChange={(x) => set('avatar_image', x)} />
            <p className="adm-muted">صورة مربعة (1:1) والوجه في المنتصف، 400×400 أو أكبر. تُقصّ دائرياً وتظهر بجانب الاسم على الموبايل. لو تركتها فارغة تُستخدم صورة البطاقة.</p>
          </div>
          <div className="adm-fields">
            <label><span>الاسم</span><input required value={v.name || ''} onChange={(e) => set('name', e.target.value)} /></label>
            <label><span>التخصص (يظهر تحت الاسم)</span><input value={v.specialty_summary || ''} onChange={(e) => set('specialty_summary', e.target.value)} /></label>
            <label><span>الرابط (slug) — اتركه فارغاً ليُنشأ تلقائياً</span><input dir="ltr" value={v.slug || ''} onChange={(e) => set('slug', e.target.value)} /></label>
            <div className="adm-row">
              <label className="grow"><span>الترتيب</span><input type="number" value={v.position} onChange={(e) => set('position', e.target.value)} /></label>
              <label className="grow"><span>الحالة</span><select value={v.status} onChange={(e) => set('status', e.target.value)}><option value="publish">منشور</option><option value="draft">مخفي</option></select></label>
              <label className="check"><input type="checkbox" checked={!!Number(v.featured)} onChange={(e) => set('featured', e.target.checked ? 1 : 0)} /><span>يظهر في الرئيسية</span></label>
              <label className="check"><input type="checkbox" checked={Number(v.book_enabled ?? 1) !== 0} onChange={(e) => set('book_enabled', e.target.checked ? 1 : 0)} /><span>زر حجز استشارة</span></label>
            </div>
          </div>
        </div>
        <span className="adm-tree-label">التخصصات</span>
        <div className="adm-chips">
          {specs.map((s) => {
            const on = v.specialty_ids.includes(s.id);
            return <button type="button" key={s.id} className={on ? 'on' : ''} onClick={() => set('specialty_ids', on ? v.specialty_ids.filter((x) => x !== s.id) : [...v.specialty_ids, s.id])}>{s.name}</button>;
          })}
        </div>
        <label><span>نبذة</span><textarea rows="4" value={v.bio || ''} onChange={(e) => set('bio', e.target.value)} /></label>
        <details open><summary>الإحصائيات (الأرقام الصغيرة في الصفحة)</summary><TreeEditor value={v.stats || []} onChange={(x) => set('stats', x)} /></details>
        <details><summary>الأقسام (المؤهلات والخبرات)</summary><TreeEditor value={v.sections || []} onChange={(x) => set('sections', x)} /></details>
        <label><span>وصف SEO</span><textarea rows="2" value={v.seo_description || ''} onChange={(e) => set('seo_description', e.target.value)} /></label>
        <div className="adm-form-actions">
          <button className="adm-btn" disabled={busy}>حفظ</button>
          {!isNew && <button type="button" className="adm-ghost danger" onClick={del}>حذف الطبيب</button>}
        </div>
      </form>
    </div>
  );
}

/* ---------- list ---------- */
export default function DoctorsAdmin() {
  const [sp, setSp] = useSearchParams();
  const [rows, setRows] = useState(null);
  const [specs, setSpecs] = useState([]);
  const [q, setQ] = useState('');
  const [noPhoto, setNoPhoto] = useState(sp.get('nophoto') === '1');
  const [edit, setEdit] = useState(null);
  const [bulk, setBulk] = useState(false);
  const [toast, notify, clear] = useToast();

  const load = () => adminApi.list('doctors', { per_page: 200 }).then((r) => setRows(r.items));
  useEffect(() => { load(); siteApi.specialties().then((r) => setSpecs(r.items)); }, []);
  useEffect(() => { if (sp.get('nophoto')) setSp({}, { replace: true }); }, []); // eslint-disable-line

  const shown = useMemo(() => (rows || []).map((d, i) => ({ ...d, n: i + 1 }))
    .filter((d) => (!noPhoto || !d.image) && (!q || norm(d.name).includes(norm(q)))), [rows, q, noPhoto]);

  const open = (d) => adminApi.get('doctors', d.id).then(setEdit);

  return (
    <div>
      <div className="adm-bar">
        <h1>الأطباء <small>({rows?.length ?? '…'})</small></h1>
        <div className="adm-row">
          <button className="adm-ghost" onClick={() => setBulk(true)}>رفع صور دفعة واحدة</button>
          <button className="adm-btn" onClick={() => setEdit({})}>+ إضافة طبيب</button>
        </div>
      </div>
      <div className="adm-row filters">
        <input placeholder="بحث باسم الطبيب" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="check"><input type="checkbox" checked={noPhoto} onChange={(e) => setNoPhoto(e.target.checked)} /><span>بدون صورة فقط</span></label>
      </div>
      {!rows ? <p>...</p> : (
        <div className="adm-doc-cards">
          {shown.map((d) => (
            <button type="button" key={d.id} className={`adm-doc${d.status === 'draft' ? ' draft' : ''}`} onClick={() => open(d)}>
              <i className="num">{String(d.n).padStart(2, '0')}</i>
              <div className="ph">{d.image ? <img src={d.image} alt="" loading="lazy" /> : <span>بدون صورة</span>}</div>
              <b>{d.name}</b>
              <small>{d.specialty_summary}</small>
              {!!Number(d.featured) && <em>الرئيسية</em>}
              {Number(d.book_enabled ?? 1) === 0 && <em className="nobook">بدون حجز</em>}
            </button>
          ))}
          {!shown.length && <p>لا يوجد أطباء مطابقون.</p>}
        </div>
      )}
      {edit && <DoctorForm row={edit} specs={specs} notify={notify} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      {bulk && <BulkUpload doctors={rows || []} onClose={() => setBulk(false)} onDone={load} />}
      <Toast msg={toast.msg} kind={toast.kind} onDone={clear} />
    </div>
  );
}
