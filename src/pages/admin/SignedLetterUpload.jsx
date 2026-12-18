import { useState } from 'react'
import Button from '../../components/ui/Button'
import { uploadSignedLetter } from '../../services/admin'

const maxBytes = 10 * 1024 * 1024

// SignedLetterUpload mengunggah PDF Surat Tugas yang sudah ditandatangani
// Ketua Satgas. Surat baru dikirim ke Satgas setelah unggahan berhasil.
export default function SignedLetterUpload({ caseId, idPrefix, onUploaded, onCancel, cancelLabel = 'Batal', onBusyChange }) {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  function setBusy(value) {
    setUploading(value)
    onBusyChange?.(value)
  }

  function pickFile(event) {
    const picked = event.target.files?.[0] || null
    setError('')
    if (picked && !(picked.type === 'application/pdf' || picked.name.toLowerCase().endsWith('.pdf'))) {
      setError('Berkas harus berformat PDF.')
      setFile(null)
      return
    }
    if (picked && picked.size > maxBytes) {
      setError('Ukuran berkas maksimal 10 MB.')
      setFile(null)
      return
    }
    setFile(picked)
  }

  async function submit() {
    if (!file) {
      setError('Pilih berkas PDF surat tugas yang sudah ditandatangani.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const letter = await uploadSignedLetter(caseId, file)
      onUploaded?.(letter)
    } catch (uploadError) {
      setError(uploadError.fields?.file || uploadError.message || 'Surat gagal diunggah.')
    } finally {
      setBusy(false)
    }
  }

  const inputId = `${idPrefix}-signed-file`
  return (
    <div className="signed-upload">
      <label htmlFor={inputId} className="signed-upload-label">PDF surat bertanda tangan (maks. 10 MB) *</label>
      <input id={inputId} type="file" accept="application/pdf,.pdf" className="field" onChange={pickFile} disabled={uploading} />
      {file && <p className="staff-note">Dipilih: {file.name} ({(file.size / 1024).toFixed(0)} KB)</p>}
      {error && <div className="error-text" role="alert">{error}</div>}
      <div className="staff-form-footer">
        <Button variant="outline" onClick={onCancel} disabled={uploading}>{cancelLabel}</Button>
        <Button onClick={submit} disabled={uploading || !file}>{uploading ? 'Mengunggah...' : 'Upload & kirim ke Satgas'}</Button>
      </div>
    </div>
  )
}
