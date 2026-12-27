import { useEffect, useState } from 'react';
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import { adminApi, getToken, setToken, apiError } from '../../services/api';
import { RESOURCES } from './config';
import Dashboard from './Dashboard';
import DoctorsAdmin from './DoctorsAdmin';
import PagesEditor, { PageEditor, usePagesList } from './PagesEditor';
import MenusEditor from './MenusEditor';
import MediaLibrary from './MediaLibrary';
import ResourceList from './ResourceList';
import SettingsEditor from './SettingsEditor';
import SeoPanel from './SeoPanel';
import HomeDoctors from './HomeDoctors';
import SpecialtyDoctors from './SpecialtyDoctors';
import { useNoIndex } from '../../../seo-module/src/react/SeoHead.jsx';
import '../../styles/admin.css';

function Login({ onLogin }) {
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const { token } = await adminApi.login(f.username, f.password);
      setToken(token);
      onLogin();
    } catch (er) {
      setErr(apiError(er).status === 401 ? 'بيانات الدخول غير صحيحة' : 'تعذر الاتصال');
    }
  };
  return (
    <div className="adm-login">
      <form onSubmit={submit}>
        <h1>لوحة التحكم</h1>
        <input placeholder="اسم المستخدم" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} autoComplete="username" />
        <input type="password" placeholder="كلمة المرور" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" />
        {err && <p className="adm-err">{err}</p>}
        <button>دخول</button>
      </form>
    </div>
  );
}

export default function AdminApp() {
  const [state, setState] = useState(getToken() ? 'check' : 'out');
  const nav = useNavigate();
  useNoIndex();
  const pages = usePagesList(state === 'in');

  useEffect(() => {
    if (state !== 'check') return;
    adminApi.me().then(() => setState('in')).catch(() => { setToken(null); setState('out'); });
  }, [state]);

  if (state === 'out') return <Login onLogin={() => setState('in')} />;
  if (state === 'check') return <div className="adm-login">...</div>;

  const logout = async () => { await adminApi.logout().catch(() => {}); setToken(null); setState('out'); nav('/admin-dashboard'); };

  return (
    <div className="adm">
      <aside className="adm-side">
        <h2>ICC Admin</h2>
        <NavLink end to="/admin-dashboard">لوحة التحكم</NavLink>
        <p className="adm-grp">صفحات الموقع</p>
        <NavLink end to="/admin-dashboard/pages" className="adm-all">كل الصفحات</NavLink>
        {(pages || []).map((p) => <NavLink key={p.id} to={`/admin-dashboard/pages/${p.page_key}`} className="adm-sub">{p.title}</NavLink>)}
        <p className="adm-grp">المحتوى</p>
        <NavLink to="/admin-dashboard/doctors">الأطباء</NavLink>
        <NavLink to="/admin-dashboard/home-doctors">أطباء الرئيسية ★</NavLink>
        <NavLink to="/admin-dashboard/specialties">التخصصات</NavLink>
        <NavLink to="/admin-dashboard/specialty-doctors">أطباء التخصصات</NavLink>
        <NavLink to="/admin-dashboard/testimonials">قصص النجاح</NavLink>
        <NavLink to="/admin-dashboard/partners">الشركاء</NavLink>
        <NavLink to="/admin-dashboard/menus">القوائم</NavLink>
        <NavLink to="/admin-dashboard/media">مكتبة الصور</NavLink>
        <p className="adm-grp">الموقع</p>
        <NavLink to="/admin-dashboard/seo">SEO وبحث الذكاء الاصطناعي</NavLink>
        <NavLink to="/admin-dashboard/settings">الإعدادات</NavLink>
        <a href="/" target="_blank" rel="noreferrer">عرض الموقع ↗</a>
        <button onClick={logout}>تسجيل الخروج</button>
      </aside>
      <section className="adm-main">
        <Routes>
          <Route index element={<Dashboard pages={pages} />} />
          <Route path="doctors" element={<DoctorsAdmin />} />
          <Route path="home-doctors" element={<HomeDoctors />} />
          <Route path="specialty-doctors" element={<SpecialtyDoctors />} />
          <Route path="pages" element={<PagesEditor />} />
          <Route path="pages/:key" element={<PageEditor />} />
          <Route path="menus" element={<MenusEditor />} />
          <Route path="media" element={<MediaLibrary />} />
          <Route path="seo" element={<SeoPanel />} />
          <Route path="settings" element={<SettingsEditor />} />
          <Route path=":resource" element={<ResourceList />} />
        </Routes>
      </section>
    </div>
  );
}
