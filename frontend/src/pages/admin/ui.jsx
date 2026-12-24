import { useEffect, useRef, useState } from 'react';
import { adminApi, apiError } from '../../services/api';

/* ---------- toast ---------- */
export function Toast({ msg, kind = 'ok', onDone }) {
  useEffect(() => { if (!msg) return undefined; const t = setTimeout(onDone, 3200); return () => clearTimeout(t); }, [msg, onDone]);
  if (!msg) return null;
  return <div className={`adm-toast ${kind}`}>{msg}</div>;
}

export function useToast() {
  const [t, setT] = useState({ msg: '', kind: 'ok' });
  return [t, (msg, kind = 'ok') => setT({ msg, kind }), () => setT({ msg: '', kind: 'ok' })];
}

/* ---------- media library picker ---------- */
export function MediaPicker({ onPick, onClose }) {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef(null);

  const load = () => adminApi.media().then((r) => setItems(r.items));
  useEffect(() => { load(); }, []);

  const up = async (files) => {
    setBusy(true);
    try {
      for (const f of files) { const { path } = await adminApi.upload(f); onPick(path); return; }
    } catch (e) { alert(apiError(e).message); } finally { setBusy(false); }
  };

  const list = (items || []).filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="adm-modal top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="adm-form wide">
        <div className="adm-bar">
          <h2>مكتبة الصور</h2>
          <div className="adm-row">
            <input placeholder="بحث باسم الملف" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="button" className="adm-btn" disabled={busy} onClick={() => file.current.click()}>{busy ? '...' : '+ رفع صورة جديدة'}</button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => up([...e.target.files])} />
            <button type="button" className="adm-ghost" onClick={onClose}>إغلاق</button>
          </div>
        </div>
        {!items ? <p>...</p> : (
          <div className="adm-media-grid">
            {list.map((i) => (
              <button type="button" key={i.path} className="adm-media-item" onClick={() => onPick(i.path)} title={i.name}>
                <img src={i.path} alt="" loading="lazy" />
                <span>{i.name}</span>
              </button>
            ))}
            {!list.length && <p>لا توجد صور.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- image field: preview + upload + pick from library ---------- */
export function ImageField({ value, onChange, compact }) {
  const [pick, setPick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const file = useRef(null);

  const up = async (f) => {
    if (!f) return;
    setBusy(true);
    try { const { path } = await adminApi.upload(f); onChange(path); } catch (e) { alert(apiError(e).message); } finally { setBusy(false); }
  };

  return (
    <div
      className={`adm-imgf${over ? ' over' : ''}${compact ? ' compact' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); up(e.dataTransfer.files[0]); }}
    >
      <div className="adm-imgf-prev">{value ? <img src={value} alt="" /> : <span>اسحب صورة هنا</span>}</div>
      <div className="adm-imgf-side">
        <div className="adm-row">
          <button type="button" className="adm-btn sm" disabled={busy} onClick={() => file.current.click()}>{busy ? '...' : 'رفع من جهازك'}</button>
          <button type="button" className="adm-ghost sm" onClick={() => setPick(true)}>من المكتبة</button>
          {value && <button type="button" className="adm-ghost sm danger" onClick={() => onChange('')}>إزالة</button>}
        </div>
        {!compact && <input dir="ltr" placeholder="/uploads/..." value={value || ''} onChange={(e) => onChange(e.target.value)} />}
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => up(e.target.files[0])} />
      </div>
      {pick && <MediaPicker onClose={() => setPick(false)} onPick={(p) => { onChange(p); setPick(false); }} />}
    </div>
  );
}

/* ---------- generic JSON tree editor ---------- */
const LABELS = {
  eyebrow: 'العنوان الصغير', title: 'العنوان', subtitle: 'العنوان الفرعي', text: 'النص', description: 'الوصف', image: 'الصورة', logo: 'الشعار',
  cta: 'نص الزر', button: 'نص الزر', url: 'الرابط', label: 'العنوان', name: 'الاسم', items: 'العناصر', cards: 'البطاقات', placeholder: 'النص الإرشادي',
  note: 'ملاحظة', privacy_url: 'رابط الخصوصية', value: 'القيمة', prefix: 'قبل الرقم', suffix: 'بعد الرقم', badge: 'الشارة', icon: 'الأيقونة',
  address: 'العنوان', phone: 'الهاتف', fax: 'الفاكس', email: 'البريد', hotline: 'الخط الساخن', map: 'الخريطة', copyright: 'حقوق النشر',
  site_name: 'اسم الموقع', site_tagline: 'وصف الموقع', working_hours: 'ساعات العمل', hours_label: 'عنوان ساعات العمل', emergency_number: 'رقم الهاتف (الهيدر)',
  emergency_label: 'عنوان الهاتف (الهيدر)', book_button: 'زر الحجز', footer_links_title: 'عنوان روابط الفوتر', footer_contact_title: 'عنوان التواصل', social: 'السوشيال ميديا',
};
const labelOf = (k) => LABELS[k] || k;
const isImageKey = (k, v) => /(^|_)(image|img|logo|photo|bg|background|cover|thumbnail|avatar)$/i.test(String(k)) || (typeof v === 'string' && /^\/uploads\/.+\.(png|jpe?g|webp|gif|svg)$/i.test(v));

function emptyLike(v) {
  if (Array.isArray(v)) return [];
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, emptyLike(x)]));
  if (typeof v === 'number') return 0;
  if (typeof v === 'boolean') return false;
  return '';
}

export function TreeEditor({ value, onChange, name = '' }) {
  if (Array.isArray(value)) {
    const move = (i, d) => { const a = [...value]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
    const primitive = !value.length || typeof value[0] !== 'object' || value[0] === null;
    return (
      <div className="adm-tree-list">
        {value.map((it, i) => (
          <div key={i} className={`adm-tree-item${primitive ? ' prim' : ''}`}>
            <div className="adm-tree-tools">
              <span>{i + 1}</span>
              <button type="button" onClick={() => move(i, -1)} aria-label="up">↑</button>
              <button type="button" onClick={() => move(i, 1)} aria-label="down">↓</button>
              <button type="button" className="danger" onClick={() => onChange(value.filter((_, x) => x !== i))} aria-label="remove">✕</button>
            </div>
            <div className="adm-tree-body"><TreeEditor name={name} value={it} onChange={(v) => onChange(value.map((x, xi) => (xi === i ? v : x)))} /></div>
          </div>
        ))}
        <button type="button" className="adm-ghost sm" onClick={() => onChange([...value, value.length ? emptyLike(value[value.length - 1]) : ''])}>+ إضافة عنصر</button>
      </div>
    );
  }
  if (value && typeof value === 'object') {
    return (
      <div className="adm-tree">
        {Object.entries(value).map(([k, v]) => (
          <div key={k} className="adm-tree-field">
            <span className="adm-tree-label">{labelOf(k)}</span>
            <TreeEditor name={k} value={v} onChange={(nv) => onChange({ ...value, [k]: nv })} />
          </div>
        ))}
      </div>
    );
  }
  if (typeof value === 'boolean') return <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />;
  if (typeof value === 'number') return <input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} />;
  const s = value ?? '';
  if (isImageKey(name, s)) return <ImageField compact={false} value={s} onChange={onChange} />;
  if (String(s).length > 70 || String(s).includes('\n')) return <textarea rows={Math.min(8, Math.ceil(String(s).length / 70) + 1)} value={s} onChange={(e) => onChange(e.target.value)} />;
  return <input value={s} onChange={(e) => onChange(e.target.value)} />;
}
