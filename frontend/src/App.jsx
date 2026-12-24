import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useSite } from './context/SiteContext';
import MainLayout from './layouts/MainLayout';
import Home from './pages/Home';
import About from './pages/About';
import Doctors from './pages/Doctors';
import DoctorDetail from './pages/DoctorDetail';
import Departments from './pages/Departments';
import Contact from './pages/Contact';
import Schedule from './pages/Schedule';
import ContentPage from './pages/ContentPage';
import NotFound from './pages/NotFound';
import Loader from './components/Loader';

const AdminApp = lazy(() => import('./pages/admin/AdminApp'));

// page template (from the `pages` table) -> React page component
const TEMPLATES = {
  home: Home,
  landing: Home,
  about: About,
  doctors: Doctors,
  departments: Departments,
  contact: Contact,
  schedule: Schedule,
  content: ContentPage,
};

export default function App() {
  const { site, error } = useSite();

  return (
    <Routes>
      <Route
        path="/admin-dashboard/*"
        element={
          <Suspense fallback={<Loader />}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route element={<MainLayout />}>
        {!site && !error && <Route path="*" element={<Loader full />} />}
        {error && <Route path="*" element={<div className="container err-box">تعذر الاتصال بالخادم. حاول لاحقاً.</div>} />}
        {site &&
          site.pages.map((p) => {
            const Comp = TEMPLATES[p.template] || ContentPage;
            const path = p.template === 'home' ? '/' : '/' + p.slug;
            return <Route key={p.page_key} path={path} element={<Comp pageKey={p.page_key} />} />;
          })}
        {/* Doctor profiles live at /<doctor-slug> exactly like the WordPress site */}
        {site && <Route path="/:slug" element={<DoctorDetail />} />}
        {site && <Route path="*" element={<NotFound />} />}
      </Route>
    </Routes>
  );
}
