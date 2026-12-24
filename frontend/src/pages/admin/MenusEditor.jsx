import { useEffect, useState } from 'react';
import { adminApi, apiError } from '../../services/api';
import { Toast, useToast } from './ui';

export default function MenusEditor() {
  const [menus, setMenus] = useState(null);
  const [toast, notify, clear] = useToast();
  useEffect(() => { adminApi.menus().then(setMenus); }, []);
  if (!menus) return <p>...</p>;

  const setItems = (slug, items) => setMenus({ ...menus, [slug]: { ...menus[slug], items } });
  const move = (slug, i, d) => { const a = [...menus[slug].items]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setItems(slug, a); };
  const save = async (slug) => {
    try { await adminApi.saveMenu(slug, menus[slug].items); notify('تم حفظ القائمة'); } catch (e) { notify(apiError(e).message, 'err'); }
  };
  const names = { primary: 'القائمة الرئيسية (الهيدر)', footer: 'روابط الفوتر', legal: 'الروابط القانونية' };

  return (
    <div>
      <div className="adm-bar"><h1>القوائم</h1></div>
      {Object.entries(menus).map(([slug, m]) => (
        <section key={slug} className="adm-panel">
          <h3>{names[slug] || m.name}</h3>
          {m.items.map((it, i) => (
            <div key={i} className="adm-menu-row">
              <input placeholder="الاسم" value={it.label} onChange={(e) => setItems(slug, m.items.map((x, xi) => (xi === i ? { ...x, label: e.target.value } : x)))} />
              <input dir="ltr" placeholder="/الرابط" value={it.url} onChange={(e) => setItems(slug, m.items.map((x, xi) => (xi === i ? { ...x, url: e.target.value } : x)))} />
              <button type="button" onClick={() => move(slug, i, -1)}>↑</button>
              <button type="button" onClick={() => move(slug, i, 1)}>↓</button>
              <button type="button" className="danger" onClick={() => setItems(slug, m.items.filter((_, xi) => xi !== i))}>✕</button>
            </div>
          ))}
          <div className="adm-row">
            <button className="adm-ghost sm" onClick={() => setItems(slug, [...m.items, { label: '', url: '/' }])}>+ إضافة رابط</button>
            <button className="adm-btn sm" onClick={() => save(slug)}>حفظ</button>
          </div>
        </section>
      ))}
      <Toast msg={toast.msg} kind={toast.kind} onDone={clear} />
    </div>
  );
}
