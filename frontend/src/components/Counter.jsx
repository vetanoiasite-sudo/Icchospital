import { useEffect, useRef, useState } from 'react';

/** Animated count-up number (replaces Elementor's counter widget). */
export default function Counter({ value, prefix = '', suffix = '', duration = 1200 }) {
  const ref = useRef(null);
  const target = Number(value);
  const [n, setN] = useState(0);

  useEffect(() => {
    if (Number.isNaN(target)) return;
    const el = ref.current;
    let raf;
    const start = () => {
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / duration);
        setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    if (!('IntersectionObserver' in window)) return start();
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        start();
        io.disconnect();
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target, duration]);

  return (
    <span ref={ref} className="counter" dir="ltr">
      {prefix}
      {Number.isNaN(target) ? value : n}
      {suffix}
    </span>
  );
}
