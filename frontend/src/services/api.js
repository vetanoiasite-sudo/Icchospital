import axios from 'axios';

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || '') + '/api',
  headers: { Accept: 'application/json' },
  timeout: 20000,
});

const TOKEN_KEY = 'icc_admin_token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

api.interceptors.request.use((cfg) => {
  const t = getToken();
  if (t && cfg.url.startsWith('/admin')) cfg.headers.Authorization = `Bearer ${t}`;
  if (t && cfg.url.startsWith('/auth/')) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

/** Normalised error: { message, status, fields } */
export function apiError(e) {
  const d = e?.response?.data;
  return { message: d?.error || e.message || 'Error', status: e?.response?.status, fields: d?.errors || {} };
}

// Static demo build (VITE_STATIC_DEMO=1): public GETs are served from /demo-data.json, forms are disabled.
const DEMO = import.meta.env.VITE_STATIC_DEMO === '1';
let demoCache;
const demo = () => (demoCache ||= fetch('/demo-data.json').then((r) => r.json()));
const demoOff = () => Promise.reject({ response: { status: 503, data: { error: 'غير متاح في النسخة التجريبية' } } });
// Demo-only: forward form submissions through FormSubmit (no account needed) so the static demo can be tested end to end.
// The destination is set at build time via VITE_DEMO_FORM_EMAIL; the production build uses the real PHP backend instead.
const DEMO_FORM_EMAIL = import.meta.env.VITE_DEMO_FORM_EMAIL;
const demoForm = (subject) => (payload) =>
  !DEMO_FORM_EMAIL
    ? demoOff()
    : fetch(`https://formsubmit.co/ajax/${DEMO_FORM_EMAIL}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', ...payload }),
      })
        .then((r) => r.json())
        .then((r) => (r.success === 'true' || r.success === true ? { ok: true } : Promise.reject({ response: { status: 502, data: { error: r.message || 'تعذر الإرسال' } } })));
const norm = (v) => String(v || '').toLowerCase();

const liveSite = {
  bootstrap: () => api.get('/bootstrap').then((r) => r.data),
  page: (key) => api.get(`/pages/${encodeURIComponent(key)}`).then((r) => r.data),
  doctors: (params) => api.get('/doctors', { params }).then((r) => r.data),
  doctor: (slug) => api.get(`/doctors/${encodeURIComponent(slug)}`).then((r) => r.data),
  specialties: () => api.get('/specialties').then((r) => r.data),
  book: (payload) => api.post('/appointments', payload).then((r) => r.data),
  contact: (payload) => api.post('/contact', payload).then((r) => r.data),
  subscribe: (email) => api.post('/subscribe', { email }).then((r) => r.data),
};

const demoSite = {
  bootstrap: () => demo().then((d) => d.bootstrap),
  page: (key) => demo().then((d) => d.pages[key] || Promise.reject({ response: { status: 404, data: { error: 'Not found' } } })),
  doctors: (params = {}) =>
    demo().then((d) => {
      let items = d.doctors;
      if (params.q) items = items.filter((x) => norm(x.name).includes(norm(params.q)));
      if (params.specialty) items = items.filter((x) => (x.specialties || []).some((sp) => sp.slug === params.specialty || sp.name === params.specialty));
      return { items, total: items.length, page: 1, per_page: 100, pages: 1 };
    }),
  doctor: (slug) => demo().then((d) => d.doctorDetail[slug] || Promise.reject({ response: { status: 404, data: { error: 'Doctor not found' } } })),
  specialties: () => demo().then((d) => d.specialties),
  book: demoForm('طلب حجز - نسخة تجريبية'),
  contact: demoForm('رسالة تواصل - نسخة تجريبية'),
  subscribe: demoOff,
};

export const siteApi = DEMO ? demoSite : liveSite;

export const adminApi = {
  login: (username, password) => api.post('/auth/login', { username, password }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  list: (res, params) => api.get(`/admin/${res}`, { params }).then((r) => r.data),
  get: (res, id) => api.get(`/admin/${res}/${id}`).then((r) => r.data),
  create: (res, body) => api.post(`/admin/${res}`, body).then((r) => r.data),
  update: (res, id, body) => api.put(`/admin/${res}/${id}`, body).then((r) => r.data),
  remove: (res, id) => api.delete(`/admin/${res}/${id}`).then((r) => r.data),
  settings: () => api.get('/admin/settings').then((r) => r.data),
  saveSettings: (body) => api.put('/admin/settings', body).then((r) => r.data),
  stats: () => api.get('/admin/stats').then((r) => r.data),
  homeDoctors: () => api.get('/admin/home-doctors').then((r) => r.data),
  saveHomeDoctors: (ids) => api.put('/admin/home-doctors', { ids }).then((r) => r.data),
  specialtyDoctors: () => api.get('/admin/specialty-doctors').then((r) => r.data),
  saveSpecialtyDoctors: (selection) => api.put('/admin/specialty-doctors', { selection }).then((r) => r.data),
  media: () => api.get('/admin/media').then((r) => r.data),
  deleteMedia: (path) => api.delete('/admin/media', { params: { path } }).then((r) => r.data),
  menus: () => api.get('/admin/menus').then((r) => r.data),
  saveMenu: (slug, items) => api.put(`/admin/menus/${slug}`, { items }).then((r) => r.data),
  pageSections: (key) => api.get(`/admin/pages/${key}/sections`).then((r) => r.data),
  saveSection: (key, section, data) => api.put(`/admin/pages/${key}/sections/${section}`, data).then((r) => r.data),
  upload: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post('/admin/upload', fd).then((r) => r.data);
  },
};

export default api;
