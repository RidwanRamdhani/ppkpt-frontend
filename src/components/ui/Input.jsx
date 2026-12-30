export default function Input({ label, id, error, className = '', adornment, ...props }) {
  return (
    <div className={className}>
      {label && <label htmlFor={id} style={{ display: 'block', fontWeight: 700, marginBottom: 8 }}>{label}</label>}
      <div className={adornment ? 'input-adornment-wrap' : undefined}>
        <input id={id} className={`field ${error ? 'field-error' : ''}`} {...props} />
        {adornment}
      </div>
      {error && <div className="error-text" role="alert">{error}</div>}
    </div>
  )
}
