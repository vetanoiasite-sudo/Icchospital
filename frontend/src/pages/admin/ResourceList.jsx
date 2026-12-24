import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { adminApi, apiError } from '../../services/api';
import { RESOURCES } from './config';
import ResourceForm from './ResourceForm';

const short = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v).slice(0, 40) : String(v).slice(0, 70));
const STATUS = { new: 'جديد', confirmed: 'مؤكد', cancelled: 'ملغي', done: 'تمت', publish: 'منشور', draft: 'مخفي' };

function cell(k, v, kind) {
  if (kind === 'img') return v ? <img className="adm-thumb" src={v} alt="" /> : '—';
  if (k === 'status') return <span className={`adm-badge ${v}`}>{STATUS[v] || v}</span>;
  if (k === 'is_read') return Number(v) ? '✓' : <b className="adm-badge new">جديدة</b>;
  return short(v);
}

export default function ResourceList() {
  const { resource } = useParams();
  const cfg = RESOURCES[resource];
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // row | {} (new)
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    if (!cfg) return;
    adminApi.list(resource, { page, per_page: 50 }).then((r) => { setRows(r.items); setTotal(r.total); }).catch((e) => setMsg(apiError(e).message));
  }, [resource, page, cfg]);

  useEffect(() => { setPage(1); setEditing(null); }, [resource]);
  useEffect(load, [load]);

  if (!cfg) return <p>غير موجود</p>;

  const del = async (row) => {
    if (!window.confirm('حذف هذا العنصر نهائياً؟')) return;
    try { await adminApi.remove(resource, row.id); load(); } catch (e) { setMsg(apiError(e).message); }
  };

  const exportCsv = async () => {
    const all = await adminApi.list(resource, { page: 1, per_page: 200 });
    const cols = cfg.columns.map(([k]) => k);
    const esc = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...all.items.map((r) => cols.map((k) => esc(r[k])).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${resource}.csv`;
    a.click();
  };

  /** Printable report (save as PDF from the browser print dialog): all rows, readable Arabic, hospital header. */
  const printPdf = async () => {
    const all = await adminApi.list(resource, { page: 1, per_page: 200 });
    const cols = cfg.columns.filter(([, , kind]) => kind !== 'img');
    const h = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const val = (k, v) => (k === 'status' ? STATUS[v] || v : k === 'is_read' ? (Number(v) ? 'مقروءة' : 'جديدة') : typeof v === 'object' && v ? JSON.stringify(v) : v);
    const date = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
    const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${h(cfg.title)} - ICC</title><style>
      @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}
      body{font-family:Almarai,Tahoma,Arial,sans-serif;color:#0f2c4c;margin:0;font-size:12px}
      header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #1e5592;padding-bottom:8px;margin-bottom:12px}
      h1{margin:0;font-size:20px}.sub{color:#5b6b7d;font-size:12px}.brand{font-weight:700;color:#1e5592;font-size:15px}
      table{width:100%;border-collapse:collapse}th{background:#0f2c4c;color:#fff;text-align:right;padding:6px 8px;font-size:12px}
      td{padding:6px 8px;border-bottom:1px solid #dbe3ec;vertical-align:top;word-break:break-word}tr:nth-child(even) td{background:#f5f8fb}
      thead{display:table-header-group}tr{page-break-inside:avoid}
    </style></head><body><header><div><div class="brand">مركز القلب الدولي ICC</div><h1>${h(cfg.title)}</h1></div>
      <div class="sub">${h(date)} — ${all.items.length} سجل</div></header>
      <table><thead><tr>${cols.map(([, l]) => `<th>${h(l)}</th>`).join('')}</tr></thead><tbody>
      ${all.items.map((r) => `<tr>${cols.map(([k]) => `<td>${h(val(k, r[k]))}</td>`).join('')}</tr>`).join('')}
      </tbody></table></body></html>`;
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    const go = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 1500); };
    (f.contentDocument.fonts?.ready || Promise.resolve()).then(() => setTimeout(go, 150));
  };

  const openRow = (r) => adminApi.get(resource, r.id).then((row) => {
    setEditing(row);
    if (resource === 'messages' && !Number(r.is_read)) adminApi.update('messages', r.id, { is_read: 1 }).then(load);
  });

  return (
    <div>
      <div className="adm-bar">
        <h1>{cfg.title} <small>({total})</small></h1>
        <div className="adm-row">{!cfg.noExport && <><button className="adm-ghost" onClick={exportCsv}>تصدير CSV</button><button className="adm-ghost" onClick={printPdf}>طباعة / PDF</button></>}{!cfg.noCreate && <button className="adm-btn" onClick={() => setEditing({})}>+ إضافة</button>}</div>
      </div>
      {msg && <p className="adm-err">{msg}</p>}
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead><tr>{cfg.columns.map(([k, l]) => <th key={k}>{l}</th>)}<th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                {cfg.columns.map(([k, , kind]) => <td key={k}>{cell(k, r[k], kind)}</td>)}
                <td className="adm-actions">
                  {!cfg.noEdit && <button onClick={() => openRow(r)}>{cfg.detail ? 'عرض' : 'تعديل'}</button>}
                  <button className="danger" onClick={() => del(r)}>حذف</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 50 && (
        <div className="adm-pager">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>السابق</button>
          <span>{page}</span>
          <button disabled={page * 50 >= total} onClick={() => setPage(page + 1)}>التالي</button>
        </div>
      )}
      {editing && <ResourceForm resource={resource} cfg={cfg} row={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}
