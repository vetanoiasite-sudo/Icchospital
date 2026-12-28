import { useCallback, useEffect, useRef, useState } from 'react';
import SectionHead from './SectionHead';

/** Full-width facility photo strip: two endless rows moving in opposite directions. */
const photo = (n) => `/uploads/facility/facility-${String(n).padStart(2, '0')}.jpg`;
/* Similar shots (ER, ICU, labs, echo rooms...) are split across both rows and never sit side by side. */
const ROW_A = [9, 2, 11, 23, 13, 4, 15, 7, 18, 28, 25, 30, 26, 29, 22].map(photo);
const ROW_B = [10, 1, 12, 21, 14, 3, 6, 17, 16, 24, 20, 8, 19, 5, 27].map(photo);

const DEFAULT_HEAD = {
  eyebrow: 'جولة بداخل المركز',
  title: 'صور من مركز القلب الدولي',
  text: 'نظرة من داخل المركز على مرافقنا وأجهزتنا الحديثة وبيئة الرعاية المتميزة.',
};

/** Spread extra photos evenly through a row. */
function spread(base, extra) {
  const out = [...base];
  extra.forEach((src, k) => out.splice(Math.floor(((k + 0.5) * base.length) / extra.length) + k, 0, src));
  return out;
}

/** Thumbnail -> full-size version (kept separate so the strip stays light). */
const full = (src) => src.replace('/uploads/facility/facility-', '/uploads/facility/large/facility-');

function Row({ items, reverse, onOpen }) {
  return (
    <div className={`pmarquee${reverse ? ' rev' : ''}`}>
      <ul className="pmarquee-track">
        {[...items, ...items].map((src, i) => (
          <li key={`${src}-${i}`} aria-hidden={i >= items.length ? 'true' : undefined}>
            <button type="button" className="pm-open" onClick={() => onOpen(src)} tabIndex={i >= items.length ? -1 : 0} aria-label="تكبير الصورة">
              <img src={src} alt={i < items.length ? 'من داخل مركز القلب الدولي' : ''} loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Lightbox({ list, index, onClose, onGo }) {
  const touch = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') onGo(-1);
      else if (e.key === 'ArrowRight') onGo(1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose, onGo]);

  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (Math.abs(dx) > 50) onGo(dx > 0 ? -1 : 1);
  };

  return (
    <div className="pm-lb" role="dialog" aria-modal="true" aria-label="معرض الصور" onClick={onClose}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}>
      <button type="button" className="pm-lb-close" onClick={onClose} aria-label="إغلاق">&times;</button>
      <button type="button" className="pm-lb-nav prev" onClick={(e) => { e.stopPropagation(); onGo(-1); }} aria-label="السابقة">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <img className="pm-lb-img" src={full(list[index])} alt="من داخل مركز القلب الدولي" onClick={(e) => e.stopPropagation()} />
      <button type="button" className="pm-lb-nav next" onClick={(e) => { e.stopPropagation(); onGo(1); }} aria-label="التالية">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
      </button>
      <span className="pm-lb-count">{index + 1} / {list.length}</span>
    </div>
  );
}

export default function PhotoMarquee({ head = DEFAULT_HEAD, extra = [], padBottom = false }) {
  const more = Array.isArray(extra) ? extra : [];
  const a = spread(ROW_A, more.filter((_, i) => i % 2 === 0));
  const b = spread(ROW_B, more.filter((_, i) => i % 2 === 1));
  const list = [...a, ...b];
  const [open, setOpen] = useState(null);
  const close = useCallback(() => setOpen(null), []);
  const go = useCallback((d) => setOpen((i) => (i == null ? i : (i + d + list.length) % list.length)), [list.length]);
  return (
    <section className={`pmarquee-sec${padBottom ? ' pad-b' : ''}`} aria-label={head.title}>
      <div className="container">
        <SectionHead eyebrow={head.eyebrow} title={head.title} text={head.text} />
      </div>
      <div className="pmarquee-rows">
        <Row items={a} onOpen={(src) => setOpen(list.indexOf(src))} />
        <Row items={b} reverse onOpen={(src) => setOpen(list.indexOf(src))} />
      </div>
      {open != null && <Lightbox list={list} index={open} onClose={close} onGo={go} />}
    </section>
  );
}
