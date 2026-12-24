import { useEffect, useRef, useState } from 'react';

/** Center-focus photo slider: the active photo is large, neighbours shrink into dimmed slices. */
export default function GallerySlider({ images = [], label = '' }) {
  const [active, setActive] = useState(Math.floor(images.length / 2));
  const hover = useRef(false);

  useEffect(() => {
    if (images.length < 2) return undefined;
    const t = setInterval(() => { if (!hover.current) setActive((a) => (a + 1) % images.length); }, 4500);
    return () => clearInterval(t);
  }, [images.length]);

  if (!images.length) return null;
  return (
    <div className="gslider" onMouseEnter={() => { hover.current = true; }} onMouseLeave={() => { hover.current = false; }}>
      <div className="gslider-track">
        {images.map((src, i) => {
          const d = Math.abs(i - active);
          return (
            <button type="button" key={src + i} className={`gslide d${Math.min(d, 3)}${d === 0 ? ' on' : ''}`} onClick={() => setActive(i)} aria-label={`${label} ${i + 1}`} aria-current={d === 0}>
              <img src={src} alt={`${label} ${i + 1}`} loading="lazy" />
            </button>
          );
        })}
      </div>
      <div className="gslider-dots">
        {images.map((_, i) => <button type="button" key={i} className={i === active ? 'on' : ''} onClick={() => setActive(i)} aria-label={`${i + 1}`} />)}
      </div>
    </div>
  );
}
