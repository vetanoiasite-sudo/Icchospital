import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../services/api';

const Card = ({ to, n, label, hot }) => (
  <Link to={to} className={`adm-stat${hot ? ' hot' : ''}`}><b>{n}</b><span>{label}</span></Link>
);

export default function Dashboard({ pages }) {
  const [d, setD] = useState(null);
  useEffect(() => { adminApi.stats().then(setD); }, []);
  if (!d) return <p>...</p>;
  const c = d.counts;
  return (
    <div>
      <div className="adm-bar"><h1>الرئيسية</h1></div>
      <h2 className="adm-h2">المحتوى</h2>
      <div className="adm-stats">
        <Card to="/admin-dashboard/doctors" n={c.doctors} label="طبيب" />
        <Card to="/admin-dashboard/doctors?nophoto=1" n={c.doctors_no_photo} label="أطباء بدون صورة" hot={c.doctors_no_photo > 0} />
        <Card to="/admin-dashboard/testimonials" n={c.testimonials} label="قصة نجاح" />
        <Card to="/admin-dashboard/partners" n={c.partners} label="شريك" />
      </div>
      <h2 className="adm-h2">صفحات الموقع <small>اضغط على أي صفحة لتعديل نصوصها وصورها</small></h2>
      <div className="adm-pagelist">
        {(pages || []).map((p) => (
          <Link key={p.id} to={`/admin-dashboard/pages/${p.page_key}`} className="adm-pagecard">
            <b>{p.title}</b><small>{p.page_key === 'home' ? '/' : `/${p.slug}`}</small>{p.status === 'draft' && <em>مخفية</em>}
          </Link>
        ))}
      </div>
      <h2 className="adm-h2">اختصارات</h2>
      <div className="adm-shortcuts">
        <Link to="/admin-dashboard/doctors">تغيير صور الأطباء</Link>
        <Link to="/admin-dashboard/home-doctors">ترتيب أطباء الرئيسية ★</Link>
        <Link to="/admin-dashboard/specialty-doctors">أطباء التخصصات</Link>
        <Link to="/admin-dashboard/menus">القوائم</Link>
        <Link to="/admin-dashboard/media">مكتبة الصور</Link>
        <Link to="/admin-dashboard/seo">SEO</Link>
        <Link to="/admin-dashboard/settings">بيانات التواصل والإعدادات</Link>
      </div>
    </div>
  );
}
