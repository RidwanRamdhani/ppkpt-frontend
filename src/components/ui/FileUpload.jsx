import { useId, useState } from 'react'

const MAX_FILES = 10
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png']

export default function FileUpload({ label = 'Unggah bukti', files = [], onChange, accept = '.pdf,.jpg,.jpeg,.png', maxSize = 10 * 1024 * 1024, error, disabled = false }) {
  const inputId = useId()
  const [validationError, setValidationError] = useState('')
  const [dragActive, setDragActive] = useState(false)

  function addFiles(incoming) {
    if (disabled || incoming.length === 0) return
    const accepted = incoming.filter((file) => ALLOWED_TYPES.includes(file.type) && file.size <= maxSize)
    if (accepted.length !== incoming.length) {
      setValidationError('Beberapa berkas tidak sesuai. Gunakan PDF, JPG, atau PNG dengan ukuran maksimal 10 MB per berkas.')
    } else {
      setValidationError('')
    }
    if (files.length + accepted.length > MAX_FILES) {
      setValidationError('Maksimal 10 berkas dapat diunggah.')
      onChange([...files, ...accepted].slice(0, MAX_FILES))
    } else {
      onChange([...files, ...accepted])
    }
  }

  function handleFiles(event) {
    addFiles(Array.from(event.target.files || []))
    event.target.value = ''
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragActive(false)
    addFiles(Array.from(event.dataTransfer?.files || []))
  }

  function handleDragOver(event) {
    event.preventDefault()
    if (!disabled) setDragActive(true)
  }

  return <div>
    <div
      className="card"
      style={{ borderStyle: 'dashed', borderRadius: 8, padding: 20, textAlign: 'center', borderColor: dragActive ? 'var(--accent)' : undefined }}
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
    >
      <div style={{ color: 'var(--muted)', marginBottom: 10 }}>{label} · PDF, JPG, PNG, maksimal 10 MB per berkas</div>
      <input id={inputId} type="file" accept={accept} multiple disabled={disabled} onChange={handleFiles} />
      <label htmlFor={inputId} className="btn btn-outline" style={{ margin: '10px auto 0', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? .6 : 1 }}>Pilih berkas</label>
      <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 8 }}>atau seret berkas ke area ini</div>
    </div>
    {(error || validationError) && <div className="error-text" role="alert">{error || validationError}</div>}
    <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>{files.map((file, index) => <div key={`${file.name}-${index}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px' }}><span>{file.name}</span><button type="button" className="btn btn-outline" style={{ minHeight: 36, padding: '6px 10px' }} disabled={disabled} onClick={() => onChange(files.filter((_, i) => i !== index))}>Hapus</button></div>)}</div>
  </div>
}
