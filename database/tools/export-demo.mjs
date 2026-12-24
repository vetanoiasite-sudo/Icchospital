// Exports the public API (read-only GET endpoints) to frontend/public/demo-data.json
// for a static, backend-less demo build.  Usage: node database/tools/export-demo.mjs [apiBase]
import { writeFileSync, mkdirSync } from 'node:fs';
const base = process.argv[2] || 'http://localhost:8000/api';
const get = async (p) => { const r = await fetch(base + p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };

const bootstrap = await get('/bootstrap');
const pages = {};
for (const p of bootstrap.pages) pages[p.page_key] = await get('/pages/' + encodeURIComponent(p.page_key));
const list = (await get('/doctors?per_page=100')).items;
const doctors = {};
for (const d of list) doctors[d.slug] = await get('/doctors/' + encodeURIComponent(d.slug));
const specialties = await get('/specialties');

mkdirSync('frontend/public', { recursive: true });
writeFileSync('frontend/public/demo-data.json', JSON.stringify({ bootstrap, pages, doctors: list, doctorDetail: doctors, specialties }));
console.log('pages', Object.keys(pages).length, 'doctors', list.length);
