import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

const fmt = (d) => (d ? new Date(d.replace(' ', 'T')).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' }) : '');

/** Circular carousel of patient stories: one card is active (blue) and always sits in the middle; every step moves the ring by one card. */
export default function Testimonials({ items = [] }) {
  const n = items.length;
  const [active, setActive] = useState(0);
  const prev = useRef({});

  const offset = (i) => {
    let d = (((i - active) % n) + n) % n;
    if (d > n / 2) d -= n;
    return d;
  };
  const offsets = items.map((_, i) => offset(i));
  useEffect(() => { items.forEach((t, i) => { prev.current[t.id] = offsets[i]; }); });

  const [paused, setPaused] = useState(false);
  const touch = useRef(null);
  const go = (d) => setActive((a) => (a + d + n) % n);

  // moves on by itself (smoothly, one card at a time); stops while the visitor hovers, touches or has reduced-motion on
  useEffect(() => {
    if (n < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setActive((a) => (a + 1) % n), 4500);
    return () => clearInterval(t);
  }, [n, paused]);

  // swipe sideways on touch screens; vertical swipes still scroll the page
  const onTouchStart = (e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; setPaused(true); };
  const onTouchEnd = (e) => {
    const s0 = touch.current; touch.current = null;
    setTimeout(() => setPaused(false), 6000);
    if (!s0) return;
    const t = e.changedTouches[0]; const dx = t.clientX - s0.x; const dy = t.clientY - s0.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1); // RTL: swipe left = next
  };

  if (!n) return null;

  return (
    <div className="tcar" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <button className="slider-btn prev" aria-label="السابق" onClick={() => go(-1)}><Icon name="right" /></button>
      <div className="tcar-track">
        {items.map((t, i) => {
          const d = offsets[i];
          const before = prev.current[t.id];
          const jump = before !== undefined && Math.abs(d - before) > 2;
          const hidden = Math.abs(d) > 2;
          return (
            <figure
              key={t.id}
              className={`tcard${d === 0 ? ' on' : ''}${jump ? ' jump' : ''}${hidden ? ' away' : ''}`}
              style={{ '--d': d }}
              onClick={() => setActive(i)}
              aria-current={d === 0}
              aria-hidden={hidden}
            >
              <svg className="quote" width="44" height="44" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 7H5a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2a3 3 0 0 1-3 3v2a5 5 0 0 0 5-5V9a2 2 0 0 0-2-2zm10 0h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2a3 3 0 0 1-3 3v2a5 5 0 0 0 5-5V9a2 2 0 0 0-2-2z" /></svg>
              <blockquote>{t.content}</blockquote>
              <figcaption><span><Icon name="user" size={14} /> {t.author}</span><span><Icon name="calendar" size={14} /> {fmt(t.published_at)}</span></figcaption>
            </figure>
          );
        })}
      </div>
      <button className="slider-btn next" aria-label="التالي" onClick={() => go(1)}><Icon name="left" /></button>
      <div className="tcar-dots" role="tablist">
        {items.map((t, i) => <button key={t.id} role="tab" aria-selected={i === active} aria-label={`${i + 1}`} className={i === active ? 'on' : ''} onClick={() => setActive(i)} />)}
      </div>
    </div>
  );
}
