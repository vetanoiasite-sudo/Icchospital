import { useEffect } from 'react';

/**
 * Scroll animations: adds the "in" class to .reveal elements once visible.
 * A MutationObserver picks up elements rendered after async data loads.
 */
export default function useReveal() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.reveal').forEach((e) => e.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            io.unobserve(en.target);
          }
        }),
      { threshold: 0.1 }
    );
    const scan = (root) => {
      if (root.nodeType !== 1) return;
      if (root.matches?.('.reveal:not(.in)')) io.observe(root);
      root.querySelectorAll?.('.reveal:not(.in)').forEach((e) => io.observe(e));
    };
    scan(document.body);
    const mo = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(scan)));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
}
