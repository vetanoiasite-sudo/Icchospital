import { useEffect, useRef, useState } from 'react';
import { adminApi, apiError } from '../../services/api';
import { Toast, useToast } from './ui';

const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

export default function MediaLibrary() {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, notify, clear] = useToast();
  const file = useRef(null);

  const load = () => adminApi.media().then((r) => setItems(r.items));
  useEffect(() => { load(); }, []);

  const upload = async (files) => {
    setBusy(true);
    try { for (const f of files) await adminApi.upload(f); notify('تم الرفع'); await load(); } catch (e) { notify(apiError(e).message, 'err'); } finally { setBusy(false); }
  };
  const del = async (i) => {
    if (!window.confirm('حذف الصورة نهائياً؟ قد تكون مستخدمة في الموقع.')) return;
    await adminApi.deleteMedia(i.path); setSel(null); notify('تم الحذف'); load();
  };
  const copy = (p) => { navigator.clipboard?.writeText(p); notify('تم نسخ المسار'); };

  const list = (items || []).filter((i) => !q || i.path.toLowerCase().includes(q.toLowerCase()));
  return (
    <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload([...e.dataTransfer.files]); }}>
      <div className="adm-bar">
        <h1>مكتبة الصور <small>({items?.length ?? '…'})</small></h1>
        <div className="adm-row">
          <input placeholder="بحث" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="adm-btn" disabled={busy} onClick={() => file.current.click()}>{busy ? '...' : '+ رفع صور'}</button>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => upload([...e.target.files])} />
        </div>
      </div>
      <p className="adm-muted">يمكنك سحب الصور وإفلاتها في أي مكان بالصفحة للرفع.</p>
      {!items ? <p>...</p> : (
        <div className="adm-media-grid big">
          {list.map((i) => (
            <button type="button" key={i.path} className="adm-media-item" onClick={() => setSel(i)}>
              <img src={i.path} alt="" loading="lazy" /><span>{i.name}</span>
            </button>
          ))}
        </div>
      )}
      {sel && (
        <div className="adm-modal top" onMouseDown={(e) => e.target === e.currentTarget && setSel(null)}>
          <div className="adm-form">
            <img className="adm-prev" src={sel.path} alt="" />
            <p dir="ltr" className="mono">{sel.path}</p>
            <p className="adm-muted">{kb(sel.size)}</p>
            <div className="adm-form-actions">
              <button className="adm-btn" onClick={() => copy(sel.path)}>نسخ المسار</button>
              <button className="adm-ghost danger" onClick={() => del(sel)}>حذف</button>
              <button className="adm-ghost" onClick={() => setSel(null)}>إغلاق</button>
            </div>
          </div>
        </div>
      )}
      <Toast msg={toast.msg} kind={toast.kind} onDone={clear} />
    </div>
  );
}
