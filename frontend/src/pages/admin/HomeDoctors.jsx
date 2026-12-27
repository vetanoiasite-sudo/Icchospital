import { useEffect, useMemo, useState } from 'react';
import { adminApi, apiError } from '../../services/api';
import { Toast, useToast } from './ui';

const photo = (d) => d.image || d.avatar_image;

/** Pick which doctors appear in the home page team section and set their order (first = rightmost on the site). */
export default function HomeDoctors() {
  const [all, setAll] = useState(null);
  const [limit, setLimit] = useState(10);
  const [sel, setSel] = useState([]); // ordered ids
  const [orig, setOrig] = useState('[]');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, notify, clear] = useToast();

  useEffect(() => {
    adminApi.homeDoctors().then((r) => {
      setAll(r.items); setLimit(r.limit || 10);
      const ids = r.items.filter((d) => Number(d.featured)).map((d) => d.id);
      setSel(ids); setOrig(JSON.stringify(ids));
    }).catch((e) => notify(apiError(e).message, 'err'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const byId = useMemo(() => Object.fromEntries((all || []).map((d) => [d.id, d])), [all]);
  const dirty = JSON.stringify(sel) !== orig;
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!all) return <p>...</p>;

  const move = (i, d) => setSel((a) => { const b = [...a]; const j = i + d; if (j < 0 || j >= b.length) return a; [b[i], b[j]] = [b[j], b[i]]; return b; });
  // move the doctor at index i to the 1-based position n (clamped to the list)
  const moveTo = (i, n) => setSel((a) => {
    const to = Math.min(Math.max(parseInt(n, 10) || 1, 1), a.length) - 1;
    if (to === i) return a;
    const b = [...a]; const [x] = b.splice(i, 1); b.splice(to, 0, x); return b;
  });
  const add = (id) => setSel((a) => (a.includes(id) ? a : [...a, id]));
  const remove = (id) => setSel((a) => a.filter((x) => x !== id));

  const save = async () => {
    setBusy(true);
    try {
      const r = await adminApi.saveHomeDoctors(sel);
      setAll(r.items);
      const ids = r.items.filter((d) => Number(d.featured)).map((d) => d.id);
      setSel(ids); setOrig(JSON.stringify(ids));
      notify('تم الحفظ — حدّث الصفحة الرئيسية لرؤية الترتيب');
    } catch (e) { notify(apiError(e).message, 'err'); } finally { setBusy(false); }
  };

  const others = all.filter((d) => !sel.includes(d.id) && (!q || (d.name + ' ' + (d.specialty_summary || '')).includes(q)));

  return (
    <div className="adm-pageed">
      <div className="adm-stickybar">
        <div>
          <h1>أطباء الرئيسية ★{dirty && <small className="adm-dirty"> • تعديلات غير محفوظة</small>}</h1>
          <span className="adm-muted">اختر الأطباء اللي يظهروا في قسم "فريقنا الطبي" بالصفحة الرئيسية ورتّبهم. أول طبيب على اليمين.</span>
        </div>
        <div className="adm-row">
          <a className="adm-ghost" href="/" target="_blank" rel="noreferrer">عرض الرئيسية ↗</a>
          <button className="adm-btn" disabled={busy || !dirty} onClick={save}>{busy ? '...' : 'حفظ الترتيب'}</button>
        </div>
      </div>

      <section className="adm-panel">
        <h3>الظاهرون في الرئيسية <span className={`adm-count${sel.length > limit ? ' over' : ''}`}>{sel.length} / {limit}</span></h3>
        {sel.length > limit && <p className="adm-err">الرئيسية بتعرض أول {limit} أطباء بس، والباقي (المعلّمين بـ "لن يظهر") مخزّنين ومش هيتعرضوا.</p>}
        {!sel.length ? <p className="adm-muted">لسه ما اخترتش حد. اضغط "★ أضف" على أي طبيب تحت.</p> : (
          <div className="adm-hd-grid" dir="rtl">
            {sel.map((id, i) => {
              const d = byId[id]; if (!d) return null;
              return (
                <div key={id} className={`adm-hd${i >= limit ? ' hidden' : ''}`}>
                  <span className="adm-hd-num">{i + 1}</span>
                  {i >= limit && <em className="adm-hd-off">لن يظهر</em>}
                  <div className="adm-hd-ph">{photo(d) ? <img src={photo(d)} alt="" loading="lazy" /> : <span>بدون صورة</span>}</div>
                  <b>{d.name}</b>
                  <small>{d.specialty_summary}</small>
                  <div className="adm-hd-tools">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="يمين (أبكر)" title="حرّكه يمين">→</button>
                    <label className="adm-pos" title="اكتب رقم المكان واضغط Enter">
                      <span>رقم</span>
                      <input key={`${id}-${i}`} type="number" min="1" max={sel.length} defaultValue={i + 1} aria-label="ترتيب الطبيب"
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); moveTo(i, e.currentTarget.value); } }}
                        onBlur={(e) => moveTo(i, e.currentTarget.value)} />
                    </label>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === sel.length - 1} aria-label="شمال (أبعد)" title="حرّكه شمال">←</button>
                    <button type="button" className="danger" onClick={() => remove(id)} aria-label="إزالة" title="إزالة من الرئيسية">✕</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="adm-panel">
        <div className="adm-bar"><h3>باقي الأطباء ({others.length})</h3><input placeholder="بحث بالاسم أو التخصص" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="adm-hd-grid small" dir="rtl">
          {others.map((d) => (
            <div key={d.id} className={`adm-hd${d.status === 'draft' ? ' hidden' : ''}`}>
              {d.status === 'draft' && <em className="adm-hd-off">مخفي</em>}
              <div className="adm-hd-ph">{photo(d) ? <img src={photo(d)} alt="" loading="lazy" /> : <span>بدون صورة</span>}</div>
              <b>{d.name}</b>
              <small>{d.specialty_summary}</small>
              <div className="adm-hd-tools"><button type="button" className="adm-btn sm" onClick={() => add(d.id)}>★ أضف للرئيسية</button></div>
            </div>
          ))}
          {!others.length && <p className="adm-muted">لا نتائج.</p>}
        </div>
      </section>
      <Toast msg={toast.msg} kind={toast.kind} onDone={clear} />
    </div>
  );
}
