export default function Eyebrow({ children, light = false }) {
  if (!children) return null;
  return (
    <span className={`eyebrow ${light ? 'eyebrow-light' : ''}`}>
      <i className="eyebrow-dot" />
      {children}
    </span>
  );
}
