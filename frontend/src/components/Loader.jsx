export default function Loader({ full = false }) {
  return (
    <div className={`loader ${full ? 'loader-full' : ''}`} role="status" aria-label="loading">
      <span className="pulse-heart" />
    </div>
  );
}
