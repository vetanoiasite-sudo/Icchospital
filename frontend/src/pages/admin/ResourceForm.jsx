import { useEffect, useState } from 'react';
import { adminApi, siteApi, apiError } from '../../services/api';
import { ImageField } from './ui';

export default function ResourceForm({ resource, cfg, row, onClose, onSaved }) {
  const isNew = !row.id;
  const [v, setV] = useState(() => {
    const base = { ...(cfg.defaults || {}), ...row };
    if (row.specialties) base.specialty_ids = row.specialties.map((s) => s.id);
    // JSON fields are edited as text
    cfg.fields.forEach(([k, , t]) => { if (t === 'json') base[k] = JSON.stringify(base[k] ?? null, null, 2); });
    return base;
  });
  const [specs, setSpecs] = useState([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (cfg.fields.some((f) => f[2] === 'specialties')) siteApi.specialties().then((r) => setSpecs(r.items));
  }, [cfg]);

  const set = (k, val) => setV((s) => ({ ...s, [k]: val }));

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const body = {};
      for (const [k, , t] of cfg.fields) {
        let val = v[k];
        if (t === 'json') {
          try { val = JSON.parse(val || 'null'); } catch { throw new Error(`JSON غير صالح في الحقل ${k}`); }
        }
        if (t === 'checkbox') val = val ? 1 : 0;
        body[k] = val;
      }
      if (resource === 'testimonials' && isNew) body.published_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      if (isNew) await adminApi.create(resource, body);
      else await adminApi.update(resource, row.id, body);
      onSaved();
    } catch (er) {
      setErr(er.response ? apiError(er).message : er.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-modal top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="adm-form" onSubmit={save}>
        <h2>{isNew ? 'إضافة' : 'تعديل'} – {cfg.title}</h2>
        {cfg.detail && (
          <dl className="adm-detail">
            {cfg.columns.map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{String(row[k] ?? '—')}</dd></div>)}
            {row.message && !cfg.columns.some(([k]) => k === 'message') && <div><dt>الرسالة</dt><dd>{row.message}</dd></div>}
          </dl>
        )}
        {cfg.fields.map(([k, label, type]) => (
          <label key={k}>
            <span>{label}</span>
            {type === 'text' && <input value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} />}
            {type === 'number' && <input type="number" value={v[k] ?? 0} onChange={(e) => set(k, e.target.value)} />}
            {type === 'textarea' && <textarea rows="4" value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} />}
            {type === 'json' && <textarea rows="8" dir="ltr" className="mono" value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} />}
            {type === 'checkbox' && <input type="checkbox" checked={!!Number(v[k])} onChange={(e) => set(k, e.target.checked ? 1 : 0)} />}
            {type === 'status' && <select value={v[k]} onChange={(e) => set(k, e.target.value)}><option value="publish">منشور</option><option value="draft">مسودة</option></select>}
            {type === 'appt-status' && (
              <select value={v[k]} onChange={(e) => set(k, e.target.value)}>
                {['new', 'confirmed', 'cancelled', 'done'].map((s) => <option key={s}>{s}</option>)}
              </select>
            )}
            {type === 'specialties' && (
              <select multiple size="6" value={(v[k] || []).map(String)} onChange={(e) => set(k, [...e.target.selectedOptions].map((o) => Number(o.value)))}>
                {specs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
            {type === 'image' && <ImageField value={v[k]} onChange={(x) => set(k, x)} />}
          </label>
        ))}
        {err && <p className="adm-err">{err}</p>}
        <div className="adm-form-actions">
          <button className="adm-btn" disabled={busy}>حفظ</button>
          <button type="button" onClick={onClose}>إلغاء</button>
        </div>
      </form>
    </div>
  );
}
