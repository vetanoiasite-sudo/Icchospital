import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, apiError } from '../../services/api';
import { Toast, useToast } from './ui';

const photo = (d) => d.image || d.avatar_image;

/** Pick the doctors of each specialty (the list under "التخصصات", including any added later). Shown on the site's "أطباؤنا" page. */
export default function SpecialtyDoctors() {
  const [data, setData] = useState(null);
  const [sel, setSel] = useState({}); // { specialtyId: [doctorId, ...] }
  const [orig, setOrig] = useState('{}');
  const [cur, setCur] = useState(null);
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false); // false: only doctors that have no specialty yet
  const [busy, setBusy] = useState(false);
  const [toast, notify, clear] = useToast();

  const load = (r) => {
    setData(r);
    const known = new Set(r.doctors.map((d) => d.id));
    const s = Object.fromEntries(Object.entries(Array.isArray(r.selection) ? {} : r.selection).map(([k, v]) => [k, v.filter((id) => known.has(id))]));
    setSel(s); setOrig(JSON.stringify(norm(s)));
    setCur((c) => c ?? r.specialties[0]?.id ?? null);
  };
  useEffect(() => { adminApi.specialtyDoctors().then(load).catch((e) => notify(apiError(e).message, 'err')); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = JSON.stringify(norm(sel)) !== orig;
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const byId = useMemo(() => Object.fromEntries((data?.doctors || []).map((d) => [d.id, d])), [data]);
  if (!data) return <p>...</p>;
  if (!data.specialties.length) return <p className="adm-muted">لا توجد تخصصات. أضف تخصصاً من "التخصصات" أولاً.</p>;

  const ids = (sel[cur] || []).filter((id) => byId[id]);
  const setIds = (fn) => setSel((s) => ({ ...s, [cur]: fn(s[cur] || []) }));
  const add = (id) => setIds((a) => (a.includes(id) ? a : [...a, id]));
  const remove = (id) => setIds((a) => a.filter((x) => x !== id));
  const move = (i, d) => setIds((a) => { const b = [...a]; const j = i + d; if (j < 0 || j >= b.length) return a; [b[i], b[j]] = [b[j], b[i]]; return b; });
  // move the doctor at index i to the 1-based position n (clamped to the list)
  const moveTo = (i, n) => setIds((a) => {
    const to = Math.min(Math.max(parseInt(n, 10) || 1, 1), a.length) - 1;
    if (to === i) return a;
    const b = [...a]; const [x] = b.splice(i, 1); b.splice(to, 0, x); return b;
  });

  const save = async () => {
    setBusy(true);
    try {
      const body = Object.fromEntries(data.specialties.map((s) => [s.id, sel[s.id] || []]));
      load(await adminApi.saveSpecialtyDoctors(body));
      notify('تم الحفظ — حدّث صفحة أطباؤنا لرؤية التغييرات');
    } catch (e) { notify(apiError(e).message, 'err'); } finally { setBusy(false); }
  };

  const spec = data.specialties.find((s) => s.id === cur);
  const assigned = new Set(Object.values(sel).flat().filter((id) => byId[id]));
  const unassigned = data.doctors.filter((d) => !assigned.has(d.id));
  const pool = showAll ? data.doctors.filter((d) => !ids.includes(d.id)) : unassigned;
  const others = pool.filter((d) => !q || (d.name + ' ' + (d.specialty_summary || '')).includes(q));
  const specsOf = (id) => data.specialties.filter((x) => (sel[x.id] || []).includes(id)).map((x) => x.name).join('، ');

  return (
    <div className="adm-pageed">
      <div className="adm-stickybar">
        <div>
          <h1>أطباء التخصصات{dirty && <small className="adm-dirty"> • تعديلات غير محفوظة</small>}</h1>
          <span className="adm-muted">اختر تخصص من القايمة (أي تخصص جديد تضيفه من "التخصصات" هيظهر هنا)، وحدد أطباءه ورتّبهم (أول طبيب على اليمين). بيظهروا في صفحة "أطباؤنا" كل تخصص في تبويب.</span>
        </div>
        <div className="adm-row">
          <Link className="adm-ghost" to="/admin-dashboard/specialties">إدارة التخصصات</Link>
          <a className="adm-ghost" href="/أطباؤنا" target="_blank" rel="noreferrer">عرض في الموقع ↗</a>
          <button className="adm-btn" disabled={busy || !dirty} onClick={save}>{busy ? '...' : 'حفظ'}</button>
        </div>
      </div>

      <section className="adm-panel">
        <div className="adm-row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {data.specialties.map((s) => (
            <button key={s.id} type="button" className={s.id === cur ? 'adm-btn sm' : 'adm-ghost'} onClick={() => { setCur(s.id); setQ(''); }}>
              {s.name} <b>({(sel[s.id] || []).filter((id) => byId[id]).length})</b>
            </button>
          ))}
        </div>
      </section>

      <section className="adm-panel">
        <h3>أطباء {spec?.name} <span className="adm-count">{ids.length}</span></h3>
        {!ids.length ? <p className="adm-muted">لسه ما اخترتش أطباء لهذا التخصص. اضغط "+ أضف" على أي طبيب تحت. لو سيبته فاضي مش هيظهر في الموقع.</p> : (
          <div className="adm-hd-grid small" dir="rtl">
            {ids.map((id, i) => {
              const d = byId[id];
              return (
                <div key={id} className={`adm-hd${d.status === 'draft' ? ' hidden' : ''}`}>
                  <span className="adm-hd-num">{i + 1}</span>
                  {d.status === 'draft' && <em className="adm-hd-off">مخفي</em>}
                  <div className="adm-hd-ph">{photo(d) ? <img src={photo(d)} alt="" loading="lazy" /> : <span>بدون صورة</span>}</div>
                  <b>{d.name}</b>
                  <small>{d.specialty_summary}</small>
                  <div className="adm-hd-tools">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} title="حرّكه يمين">→</button>
                    <label className="adm-pos" title="اكتب رقم المكان واضغط Enter">
                      <span>رقم</span>
                      <input key={`${id}-${i}`} type="number" min="1" max={ids.length} defaultValue={i + 1} aria-label="ترتيب الطبيب"
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); moveTo(i, e.currentTarget.value); } }}
                        onBlur={(e) => moveTo(i, e.currentTarget.value)} />
                    </label>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === ids.length - 1} title="حرّكه شمال">←</button>
                    <button type="button" className="danger" onClick={() => remove(id)} title="إزالة من التخصص">✕</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="adm-panel">
        <div className="adm-bar">
          <h3>{showAll ? 'كل الأطباء' : 'أطباء بدون تخصص'} ({others.length})</h3>
          <div className="adm-row" style={{ gap: 8 }}>
            <button type="button" className="adm-ghost" onClick={() => setShowAll((v) => !v)}>{showAll ? 'عرض الأطباء بدون تخصص فقط' : `عرض كل الأطباء (${data.doctors.length})`}</button>
            <input placeholder="بحث بالاسم أو التخصص" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {!showAll && !unassigned.length && <p className="adm-muted">✓ كل الأطباء ليهم تخصص. لو عايز تضيف طبيب لتخصص تاني، اضغط "عرض كل الأطباء".</p>}
        <div className="adm-hd-grid small" dir="rtl">
          {others.map((d) => (
            <div key={d.id} className={`adm-hd${d.status === 'draft' ? ' hidden' : ''}`}>
              {d.status === 'draft' && <em className="adm-hd-off">مخفي</em>}
              <div className="adm-hd-ph">{photo(d) ? <img src={photo(d)} alt="" loading="lazy" /> : <span>بدون صورة</span>}</div>
              <b>{d.name}</b>
              <small>{d.specialty_summary}</small>
              {showAll && specsOf(d.id) && <small className="adm-muted">في: {specsOf(d.id)}</small>}
              <div className="adm-hd-tools"><button type="button" className="adm-btn sm" onClick={() => add(d.id)}>+ أضف للتخصص</button></div>
            </div>
          ))}
          {!others.length && (showAll || unassigned.length > 0) && <p className="adm-muted">لا نتائج.</p>}
        </div>
      </section>
      <Toast msg={toast.msg} kind={toast.kind} onDone={clear} />
    </div>
  );
}

/** Comparable form: ids per specialty IN ORDER, empty specialties dropped. */
function norm(o) {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [...(v || [])]]).filter(([, v]) => v.length).sort(([a], [b]) => a - b));
}
