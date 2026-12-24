/** Partner / insurer logos: two endless marquee rows moving in opposite directions. */
function Row({ items, reverse }) {
  return (
    <div className={`marquee${reverse ? ' rev' : ''}`}>
      <ul className="marquee-track">
        {[...items, ...items].map((p, i) => (
          <li key={`${p.id}-${i}`} className="partner" aria-hidden={i >= items.length ? 'true' : undefined}>
            <img src={p.logo} alt={i < items.length ? p.name : ''} loading="lazy" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Partners({ items = [], title }) {
  if (!items.length) return null;
  const half = Math.ceil(items.length / 2);
  return (
    <section className="partners">
      <div className="container">
        <h2 className="section-title center reveal">{title}</h2>
      </div>
      <div className="marquee-rows">
        <Row items={items.slice(0, half)} />
        <Row items={items.slice(half)} reverse />
      </div>
    </section>
  );
}
