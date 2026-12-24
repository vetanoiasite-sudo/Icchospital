/** Labeled form control with inline validation message. */
export default function Field({ label, error, children, className = '' }) {
  return (
    <label className={`field ${error ? 'has-error' : ''} ${className}`}>
      {label && <span className="field-label">{label}</span>}
      {children}
      {error && <span className="field-error">{typeof error === 'string' && error.length > 20 ? error : 'يرجى التحقق من هذا الحقل'}</span>}
    </label>
  );
}
