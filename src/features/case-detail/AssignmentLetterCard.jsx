import { useEffect, useState } from 'react'
import { downloadAssignmentLetter, getAssignmentLetter } from '../../services/cases'

function formatLetterDate(value) {
  if (!value) return ''
  return new Date(`${value}T00:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

// AssignmentLetterCard menampilkan Surat Tugas yang diterbitkan admin saat
// menugaskan kasus. Petugas dapat melihat PDF langsung atau mengunduhnya.
export default function AssignmentLetterCard({ caseId, caseNumber }) {
  const [letter, setLetter] = useState(null)
  const [pdfUrl, setPdfUrl] = useState('')
  const [showPdf, setShowPdf] = useState(false)
  const [loadingPdf, setLoadingPdf] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getAssignmentLetter(caseId)
      .then((result) => { if (active) setLetter(result) })
      .catch(() => { if (active) setLetter(null) })
    return () => { active = false }
  }, [caseId])

  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl) }, [pdfUrl])

  async function ensurePdf() {
    if (pdfUrl) return pdfUrl
    setLoadingPdf(true)
    setError('')
    try {
      const url = URL.createObjectURL(await downloadAssignmentLetter(caseId))
      setPdfUrl(url)
      return url
    } catch (downloadError) {
      setError(downloadError.message || 'Surat tugas gagal dimuat.')
      return ''
    } finally {
      setLoadingPdf(false)
    }
  }

  async function togglePdf() {
    if (showPdf) {
      setShowPdf(false)
      return
    }
    if (await ensurePdf()) setShowPdf(true)
  }

  async function download() {
    const url = await ensurePdf()
    if (!url) return
    const link = document.createElement('a')
    link.href = url
    link.download = `Surat-Tugas-${caseNumber || caseId}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  if (!letter) return null

  return (
    <section className="card assignment-letter-card" aria-labelledby="assignment-letter-title">
      <div className="assignment-letter-head">
        <div>
          <h2 id="assignment-letter-title">Surat Tugas</h2>
          <p>
            Nomor <strong>{letter.letterNumber}</strong> · {formatLetterDate(letter.letterDate)} · ditandatangani {letter.chairName}
            {letter.signedAt && ` · dikirim ${new Date(letter.signedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`}
          </p>
          <p>Petugas: {letter.members.map((member) => member.name).join(', ')}</p>
        </div>
        <div className="assignment-letter-actions">
          <button type="button" className="btn btn-outline" onClick={togglePdf} disabled={loadingPdf}>
            {loadingPdf ? 'Memuat...' : showPdf ? 'Sembunyikan' : 'Lihat surat'}
          </button>
          <button type="button" className="btn btn-primary" onClick={download} disabled={loadingPdf}>Unduh PDF</button>
        </div>
      </div>
      {error && <div className="case-alert case-alert-error" role="alert">{error}</div>}
      {showPdf && pdfUrl && (
        <div className="letter-preview-frame">
          <iframe title={`Surat Tugas ${letter.letterNumber}`} src={`${pdfUrl}#view=FitH`} />
        </div>
      )}
    </section>
  )
}
