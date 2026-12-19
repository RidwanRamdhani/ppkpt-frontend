import { useEffect, useRef, useState } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import StatusBadge from '../../components/ui/StatusBadge'
import {
  assignCase,
  downloadLetterDraft,
  getAssignments,
  getLetterDefaults,
  getPendingLetters,
  getUnassignedCases,
  listSatgas,
  previewAssignmentLetter,
} from '../../services/admin'
import SignedLetterUpload from './SignedLetterUpload'

const pageSize = 10
const maxLetterMembers = 10

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

// todayISO memakai tanggal kalender WIB agar batas minimal input sesuai
// validasi backend, terlepas dari zona waktu perangkat admin.
function todayISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function formatDueDate(value) {
  if (!value) return ''
  return new Date(`${value}T00:00:00+07:00`).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function formatLetterDate(value) {
  if (!value) return '—'
  return new Date(`${value}T00:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function emptyLetter(defaults) {
  return {
    letterNumber: '',
    letterDate: todayISO(),
    chairName: defaults.chairName || '',
    chairNip: defaults.chairNip || '',
    leadNip: '',
    members: [],
  }
}

// validateForm mencerminkan validasi backend agar admin langsung melihat
// field yang kurang sebelum pratinjau dibuat.
function validateForm({ userId, reviewDue, examDue, letter }) {
  const errors = {}
  const today = todayISO()
  if (!userId) errors.user_id = 'Pilih petugas Satgas penanggung jawab.'
  if (!reviewDue) errors.review_due_at = 'Tenggat penelaahan wajib diisi.'
  else if (reviewDue < today) errors.review_due_at = 'Tenggat tidak boleh di masa lalu.'
  if (!examDue) errors.exam_due_at = 'Tenggat pemeriksaan wajib diisi.'
  else if (examDue < today) errors.exam_due_at = 'Tenggat tidak boleh di masa lalu.'
  if (!letter.letterNumber.trim()) errors['letter.letter_number'] = 'Nomor surat wajib diisi.'
  if (!letter.letterDate) errors['letter.letter_date'] = 'Tanggal surat wajib diisi.'
  if (!letter.chairName.trim()) errors['letter.chair_name'] = 'Nama Ketua Satgas wajib diisi.'
  if (!letter.chairNip.trim()) errors['letter.chair_nip'] = 'NIP Ketua Satgas wajib diisi.'
  if (letter.members.length + 1 > maxLetterMembers) errors['letter.members'] = `Maksimal ${maxLetterMembers} petugas dalam satu surat tugas.`
  return errors
}

export default function AdminCasesPage() {
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const [satgas, setSatgas] = useState([])
  const [letterDefaults, setLetterDefaults] = useState({ chairName: '', chairNip: '' })
  const [selected, setSelected] = useState(null)
  const [userId, setUserId] = useState('')
  const [note, setNote] = useState('')
  const [reviewDue, setReviewDue] = useState('')
  const [examDue, setExamDue] = useState('')
  const [letter, setLetter] = useState(() => emptyLetter({}))
  const [memberToAdd, setMemberToAdd] = useState('')
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  // step "form": admin mengisi data; "preview": PDF hasil generate ditampilkan
  // dan penyimpanan memakai payload persis seperti yang dipratinjau;
  // "upload": penugasan tersimpan, surat menunggu versi bertanda tangan.
  const [step, setStep] = useState('form')
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewPayload, setPreviewPayload] = useState(null)
  const [savedLetter, setSavedLetter] = useState(null)
  const [uploadBusy, setUploadBusy] = useState(false)
  // Surat yang menunggu tanda tangan (daftar terpisah di halaman).
  const [pending, setPending] = useState([])
  const [pendingLoading, setPendingLoading] = useState(true)
  const [pendingError, setPendingError] = useState('')
  const [uploadTarget, setUploadTarget] = useState(null)
  const [downloadingId, setDownloadingId] = useState('')

  const busy = saving || previewing || uploadBusy
  const modalRef = useRef(null)

  // Setiap pindah tahap, tampilkan modal dari atas agar judul dan PDF terlihat.
  useEffect(() => {
    modalRef.current?.scrollTo({ top: 0 })
  }, [step])

  // clearFieldError menghapus pesan error sebuah field begitu admin mengubahnya.
  function clearFieldError(key) {
    setFieldErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  useEffect(() => {
    listSatgas().then(setSatgas).catch(() => setSatgas([]))
    getLetterDefaults().then(setLetterDefaults).catch(() => {})
  }, [])

  async function loadPending() {
    try {
      setPending(await getPendingLetters())
      setPendingError('')
    } catch (loadError) {
      setPendingError(loadError.message || 'Daftar surat menunggu tanda tangan gagal dimuat.')
    } finally {
      setPendingLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    getPendingLetters()
      .then((result) => { if (active) { setPending(result); setPendingError('') } })
      .catch((loadError) => { if (active) setPendingError(loadError.message || 'Daftar surat menunggu tanda tangan gagal dimuat.') })
      .finally(() => { if (active) setPendingLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    getUnassignedCases({ page, pageSize })
      .then((result) => {
        if (!active) return
        setItems(result.items)
        setTotal(result.total)
        setError('')
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Daftar kasus gagal dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, reload])

  // URL blob pratinjau dilepas saat diganti atau komponen ditutup.
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  function retry() {
    setLoading(true)
    setReload((value) => value + 1)
  }

  function goToPage(nextPage) {
    setLoading(true)
    setPage(nextPage)
  }

  useEffect(() => {
    if (!selected && !uploadTarget) return undefined
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || busy) return
      setSelected(null)
      setUploadTarget(null)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [selected, uploadTarget, busy])

  function resetPreview() {
    setPreviewUrl('')
    setPreviewPayload(null)
    setSavedLetter(null)
    setStep('form')
  }

  async function openCase(item) {
    setSelected(item)
    setUserId('')
    setNote('')
    setReviewDue('')
    setExamDue('')
    setLetter(emptyLetter(letterDefaults))
    setMemberToAdd('')
    setFormError('')
    setFieldErrors({})
    setNotice('')
    resetPreview()
    setHistory([])
    setHistoryLoading(true)
    try {
      setHistory(await getAssignments(item.id))
    } catch {
      setHistory([])
    } finally {
      setHistoryLoading(false)
    }
  }

  function closeCase() {
    if (busy) return
    resetPreview()
    setSelected(null)
  }

  const letterErrorKeys = {
    letterNumber: 'letter.letter_number',
    letterDate: 'letter.letter_date',
    chairName: 'letter.chair_name',
    chairNip: 'letter.chair_nip',
    leadNip: 'letter.members.0.nip',
  }

  function updateLetter(field, value) {
    clearFieldError(letterErrorKeys[field])
    setLetter((current) => ({ ...current, [field]: value }))
  }

  function changeLead(nextUserId) {
    clearFieldError('user_id')
    setUserId(nextUserId)
    const officer = satgas.find((user) => user.id === nextUserId)
    setLetter((current) => ({
      ...current,
      leadNip: officer?.nip || '',
      // PJ tidak boleh tercantum dua kali sebagai anggota tambahan.
      members: current.members.filter((member) => member.userId !== nextUserId),
    }))
  }

  function addMember() {
    const officer = satgas.find((user) => user.id === memberToAdd)
    if (!officer) return
    clearFieldError('letter.members')
    setLetter((current) => ({ ...current, members: [...current.members, { userId: officer.id, nip: officer.nip || '' }] }))
    setMemberToAdd('')
  }

  function updateMemberNip(memberId, nip) {
    const index = letter.members.findIndex((member) => member.userId === memberId)
    clearFieldError(`letter.members.${index + 1}.nip`)
    setLetter((current) => ({
      ...current,
      members: current.members.map((member) => (member.userId === memberId ? { ...member, nip } : member)),
    }))
  }

  function removeMember(memberId) {
    clearFieldError('letter.members')
    setLetter((current) => ({ ...current, members: current.members.filter((member) => member.userId !== memberId) }))
  }

  function buildPayload() {
    return {
      userId,
      note: note.trim(),
      reviewDueAt: reviewDue,
      examDueAt: examDue,
      letter: {
        letterNumber: letter.letterNumber.trim(),
        letterDate: letter.letterDate,
        chairName: letter.chairName.trim(),
        chairNip: letter.chairNip.trim(),
        // Baris pertama selalu PJ, sesuai urutan tabel surat tugas.
        members: [{ userId, nip: letter.leadNip.trim() }, ...letter.members.map((member) => ({ ...member, nip: member.nip.trim() }))],
      },
    }
  }

  function applyServerError(requestError, fallback) {
    setFormError(requestError.message || fallback)
    setFieldErrors(requestError.fields || {})
  }

  async function generatePreview(event) {
    event.preventDefault()
    const errors = validateForm({ userId, reviewDue, examDue, letter })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setFormError('Lengkapi data penugasan dan surat tugas terlebih dahulu.')
      return
    }
    const payload = buildPayload()
    setPreviewing(true)
    setFormError('')
    try {
      const blob = await previewAssignmentLetter(selected.id, payload)
      setPreviewUrl(URL.createObjectURL(blob))
      setPreviewPayload(payload)
      setStep('preview')
    } catch (previewError) {
      applyServerError(previewError, 'Surat tugas gagal dibuat.')
    } finally {
      setPreviewing(false)
    }
  }

  function backToForm() {
    resetPreview()
  }

  // saveAssignment menyimpan penugasan dan surat sebagai DRAF. Surat belum
  // dikirim ke Satgas sampai versi bertanda tangan diunggah.
  async function saveAssignment() {
    if (!previewPayload) return
    setSaving(true)
    setFormError('')
    try {
      const result = await assignCase(selected.id, previewPayload)
      const officer = satgas.find((user) => user.id === previewPayload.userId)
      setNotice(
        `Penugasan kasus ${selected.caseNumber} disimpan. ${officer?.name || 'Petugas Satgas'} menjadi penanggung jawab `
        + `(tenggat penelaahan ${formatDueDate(previewPayload.reviewDueAt)}, pemeriksaan ${formatDueDate(previewPayload.examDueAt)}) `
        + `setelah Surat Tugas ${result.letter?.letterNumber || previewPayload.letter.letterNumber} ditandatangani dan diunggah.`,
      )
      setSavedLetter(result.letter || { letterNumber: previewPayload.letter.letterNumber })
      setStep('upload')
      setLetterDefaults({ chairName: previewPayload.letter.chairName, chairNip: previewPayload.letter.chairNip })
      // NIP yang diisi tersimpan di akun; perbarui daftar agar form berikutnya terisi otomatis.
      listSatgas().then(setSatgas).catch(() => {})
      void loadPending()
      const list = await getUnassignedCases({ page, pageSize })
      if (list.items.length === 0 && page > 1) {
        setLoading(true)
        setPage((current) => current - 1)
      } else {
        setItems(list.items)
        setTotal(list.total)
      }
    } catch (saveError) {
      // Kesalahan data (mis. nomor surat sudah dipakai) diperbaiki di form.
      applyServerError(saveError, 'Penugasan gagal disimpan.')
      if (saveError.status === 422) resetPreview()
    } finally {
      setSaving(false)
    }
  }

  function letterSent(letterInfo, caseNumber) {
    const recipients = letterInfo?.members?.length || 0
    const lead = letterInfo?.members?.[0]?.name
    setNotice(
      `Surat Tugas ${letterInfo?.letterNumber || ''} untuk kasus ${caseNumber} telah dikirim ke ${recipients} petugas Satgas`
      + (lead ? `. ${lead} kini menjadi penanggung jawab kasus.` : '.'),
    )
    void loadPending()
  }

  function handleModalUploaded(letterInfo) {
    letterSent(letterInfo, selected.caseNumber)
    resetPreview()
    setSelected(null)
  }

  function handlePendingUploaded(letterInfo) {
    letterSent(letterInfo, uploadTarget.caseNumber)
    setUploadTarget(null)
  }

  async function downloadDraft(item) {
    setDownloadingId(item.caseId)
    try {
      saveBlob(await downloadLetterDraft(item.caseId), `Draf-Surat-Tugas-${item.caseNumber}.pdf`)
    } catch (downloadError) {
      setPendingError(downloadError.message || 'Draf surat gagal diunduh.')
    } finally {
      setDownloadingId('')
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const availableMembers = satgas.filter((user) => user.id !== userId && !letter.members.some((member) => member.userId === user.id))
  const leadOfficer = satgas.find((user) => user.id === userId)
  const nameOf = (id) => satgas.find((user) => user.id === id)?.name || 'Petugas'

  return (
    <div className="staff-page">
      <header className="staff-page-header">
        <h1>Penugasan Kasus</h1>
        <p>Pilih penanggung jawab Satgas dan tenggat penanganan, lalu terbitkan Surat Tugas. Penanggung jawab baru ditetapkan dan surat baru dikirim setelah versi bertanda tangan diunggah.</p>
      </header>

      {notice && <div className="case-alert case-alert-success" role="status">{notice}</div>}
      {error && <div className="case-alert case-alert-error" role="alert">{error}<button type="button" onClick={retry}>Coba lagi</button></div>}

      <section className="card staff-table-card">
        <div className="staff-card-toolbar">
          <div>
            <h2>Kasus belum ditugaskan</h2>
            <p>Kasus di bawah ini belum memiliki penanggung jawab. Penugasan hanya dapat dilakukan admin.</p>
          </div>
          <span className="staff-count-pill">{total} kasus</span>
        </div>

        {loading ? <p className="staff-empty" role="status">Memuat kasus...</p> : items.length === 0 ? (
          <p className="staff-empty">Tidak ada kasus yang belum ditugaskan.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Kode tiket</th><th>Tanggal lapor</th><th>Jenis</th><th>Kanal</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.caseNumber}</td>
                    <td>{formatDate(item.createdAt)}</td>
                    <td>{item.violationTypes || '-'}</td>
                    <td>{item.channel}</td>
                    <td><StatusBadge status={item.status} /></td>
                    <td><Button variant="outline" onClick={() => openCase(item)}>Tugaskan</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="staff-pagination">
          <span>Menampilkan {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} dari {total} kasus</span>
          <div>
            <Button variant="outline" disabled={page <= 1 || loading} onClick={() => goToPage(page - 1)}>Sebelumnya</Button>
            <span aria-live="polite">{page} / {pageCount}</span>
            <Button variant="outline" disabled={page >= pageCount || loading} onClick={() => goToPage(page + 1)}>Berikutnya</Button>
          </div>
        </div>
      </section>

      <section className="card staff-table-card" style={{ marginTop: 20 }}>
        <div className="staff-card-toolbar">
          <div>
            <h2>Surat tugas menunggu tanda tangan</h2>
            <p>Unduh draf, minta tanda tangan Ketua Satgas, lalu upload PDF bertanda tangan. Setelah diunggah, calon PJ ditetapkan sebagai penanggung jawab dan surat dikirim ke Satgas.</p>
          </div>
          <span className="staff-count-pill">{pending.length} surat</span>
        </div>
        {pendingError && <div className="case-alert case-alert-error" role="alert">{pendingError}<button type="button" onClick={() => { setPendingLoading(true); void loadPending() }}>Coba lagi</button></div>}
        {pendingLoading ? <p className="staff-empty" role="status">Memuat surat...</p> : pending.length === 0 ? (
          <p className="staff-empty">Tidak ada surat tugas yang menunggu tanda tangan.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Kode tiket</th><th>Nomor surat</th><th>Tanggal surat</th><th>Calon PJ</th><th>Petugas</th><th>Aksi</th></tr></thead>
              <tbody>
                {pending.map((item) => (
                  <tr key={item.id}>
                    <td>{item.caseNumber}</td>
                    <td>{item.letterNumber}</td>
                    <td>{formatLetterDate(item.letterDate)}</td>
                    <td>{item.members[0]?.name || '—'}</td>
                    <td>{item.members.map((member) => member.name).join(', ')}</td>
                    <td>
                      <div className="pending-letter-actions">
                        <Button variant="outline" onClick={() => downloadDraft(item)} disabled={downloadingId === item.caseId}>{downloadingId === item.caseId ? 'Mengunduh...' : 'Unduh draf'}</Button>
                        <Button onClick={() => { setNotice(''); setUploadTarget(item) }}>Upload TTD</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {uploadTarget && (
        <div className="case-modal-backdrop" role="presentation" onClick={() => { if (!uploadBusy) setUploadTarget(null) }}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-dialog-title"
            className="card admin-assign-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h2 id="upload-dialog-title">Upload Surat Tugas bertanda tangan</h2>
                <p className="staff-note">Kasus {uploadTarget.caseNumber} · Surat {uploadTarget.letterNumber}. Setelah diunggah, {uploadTarget.members[0]?.name || 'calon PJ'} menjadi penanggung jawab dan surat dikirim ke: {uploadTarget.members.map((member) => member.name).join(', ')}.</p>
              </div>
              <button type="button" className="modal-close" aria-label="Tutup" onClick={() => setUploadTarget(null)} disabled={uploadBusy}>×</button>
            </div>
            <SignedLetterUpload
              caseId={uploadTarget.caseId}
              idPrefix="pending"
              onUploaded={handlePendingUploaded}
              onCancel={() => setUploadTarget(null)}
              onBusyChange={setUploadBusy}
            />
          </section>
        </div>
      )}

      {selected && (
        <div className="case-modal-backdrop" role="presentation" onClick={closeCase}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-dialog-title"
            ref={modalRef}
            className={`card admin-assign-modal ${step === 'preview' ? 'admin-assign-modal-wide' : ''}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h2 id="assign-dialog-title">
                  {step === 'preview' ? `Pratinjau Surat Tugas — ${selected.caseNumber}`
                    : step === 'upload' ? `Upload Surat Tugas bertanda tangan — ${selected.caseNumber}`
                      : `Tugaskan kasus ${selected.caseNumber}`}
                </h2>
                <p className="staff-note">
                  {step === 'preview'
                    ? 'Periksa isi surat tugas. Menyimpan belum menetapkan penanggung jawab dan belum mengirim surat: surat harus ditandatangani Ketua Satgas terlebih dahulu.'
                    : step === 'upload'
                      ? 'Penugasan tersimpan sebagai draf. Unduh draf, minta tanda tangan Ketua Satgas, lalu upload PDF bertanda tangan.'
                      : 'Isi data penugasan dan surat tugas, lalu susun surat untuk diperiksa sebelum menyimpan.'}
                </p>
              </div>
              <button type="button" className="modal-close" aria-label="Tutup" onClick={closeCase} disabled={busy}>×</button>
            </div>

            <ol className="assign-steps" aria-label="Tahap penugasan">
              <li className={step === 'form' ? 'is-active' : 'is-done'}>1. Isi data</li>
              <li className={step === 'preview' ? 'is-active' : step === 'upload' ? 'is-done' : ''}>2. Pratinjau &amp; simpan</li>
              <li className={step === 'upload' ? 'is-active' : ''}>3. Upload TTD &amp; kirim</li>
            </ol>

            {step === 'upload' ? (
              <div>
                <div className="case-alert case-alert-success" role="status">
                  Penugasan tersimpan sebagai draf. {nameOf(previewPayload?.userId)} belum menjadi penanggung jawab dan Surat Tugas {savedLetter?.letterNumber} belum dikirim.
                </div>
                <ol className="signed-steps">
                  <li>
                    {previewUrl && <a className="btn btn-outline" href={previewUrl} download={`Draf-Surat-Tugas-${selected.caseNumber}.pdf`}>Unduh draf</a>}
                  </li>
                  <li>Upload PDF yang sudah ditandatangani. {nameOf(previewPayload?.userId)} langsung menjadi penanggung jawab, dan surat dikirim ke email setiap petugas serta tampil di detail kasus.</li>
                </ol>
                <SignedLetterUpload
                  caseId={selected.id}
                  idPrefix="assign"
                  onUploaded={handleModalUploaded}
                  onCancel={closeCase}
                  cancelLabel="Upload nanti"
                  onBusyChange={setUploadBusy}
                />
                <p className="staff-note" style={{ marginTop: 10 }}>Memilih &quot;Upload nanti&quot; menyimpan surat di daftar &quot;Surat tugas menunggu tanda tangan&quot;.</p>
              </div>
            ) : step === 'preview' ? (
              <div>
                <div className="letter-preview-frame">
                  <iframe title="Pratinjau PDF Surat Tugas" src={`${previewUrl}#view=FitH`} />
                </div>
                <dl className="letter-preview-summary">
                  <div><dt>Nomor surat</dt><dd>{previewPayload?.letter.letterNumber}</dd></div>
                  <div><dt>Akan dikirim kepada (setelah ditandatangani)</dt><dd>{previewPayload?.letter.members.map((member) => nameOf(member.userId)).join(', ')}</dd></div>
                </dl>
                {formError && <div className="case-alert case-alert-error" role="alert" style={{ marginTop: 16 }}>{formError}</div>}
                <div className="staff-form-footer">
                  <Button variant="outline" onClick={backToForm} disabled={saving}>Kembali ubah data</Button>
                  <a className="btn btn-outline" href={previewUrl} download={`Draf-Surat-Tugas-${selected.caseNumber}.pdf`}>Unduh draf</a>
                  <Button onClick={saveAssignment} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan penugasan'}</Button>
                </div>
              </div>
            ) : (
              <>
                <dl className="admin-assign-summary">
                  <div><dt>Jenis</dt><dd>{selected.violationTypes || '-'}</dd></div>
                  <div><dt>Kanal</dt><dd>{selected.channel}</dd></div>
                  <div><dt>Status</dt><dd><StatusBadge status={selected.status} /></dd></div>
                </dl>

                <form onSubmit={generatePreview} noValidate>
                  <fieldset className="assign-fieldset">
                    <legend>Penugasan</legend>
                    {satgas.length === 0 ? (
                      <p className="staff-note">Belum ada akun Satgas aktif. Tambahkan akun Satgas terlebih dahulu sebelum menugaskan kasus.</p>
                    ) : (
                      <Select
                        label="Petugas Satgas penanggung jawab *"
                        id="assign-user"
                        value={userId}
                        onChange={(event) => changeLead(event.target.value)}
                        error={fieldErrors.user_id}
                        required
                      >
                        <option value="">Pilih petugas...</option>
                        {satgas.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.username})</option>)}
                      </Select>
                    )}

                    <div className="staff-form-grid" style={{ marginTop: 16 }}>
                      <Input
                        label="Tenggat penelaahan *"
                        id="assign-review-due"
                        type="date"
                        min={todayISO()}
                        value={reviewDue}
                        onChange={(event) => { clearFieldError('review_due_at'); setReviewDue(event.target.value) }}
                        error={fieldErrors.review_due_at}
                        required
                      />
                      <Input
                        label="Tenggat pemeriksaan *"
                        id="assign-exam-due"
                        type="date"
                        min={todayISO()}
                        value={examDue}
                        onChange={(event) => { clearFieldError('exam_due_at'); setExamDue(event.target.value) }}
                        error={fieldErrors.exam_due_at}
                        required
                      />
                    </div>
                    <p className="staff-note" style={{ marginTop: 8 }}>
                      Tenggat disimpan khusus untuk kasus ini dan dihitung per hari kalender (WIB).
                    </p>

                    <div style={{ marginTop: 16 }}>
                      <Input label="Catatan internal (opsional, tidak dicetak di surat)" id="assign-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} error={fieldErrors.note} />
                    </div>
                  </fieldset>

                  <fieldset className="assign-fieldset">
                    <legend>Surat Tugas</legend>
                    <p className="staff-note" style={{ marginBottom: 14 }}>
                      Nomor laporan ({selected.caseNumber}) dan nama petugas diisi otomatis dari sistem sesuai format template surat tugas.
                    </p>
                    <div className="staff-form-grid">
                      <Input
                        label="Nomor surat *"
                        id="letter-number"
                        placeholder="mis. 012/ST/PPKPT/XII/2026"
                        value={letter.letterNumber}
                        onChange={(event) => updateLetter('letterNumber', event.target.value)}
                        maxLength={100}
                        error={fieldErrors['letter.letter_number']}
                        required
                      />
                      <Input
                        label="Tanggal surat *"
                        id="letter-date"
                        type="date"
                        value={letter.letterDate}
                        onChange={(event) => updateLetter('letterDate', event.target.value)}
                        error={fieldErrors['letter.letter_date']}
                        required
                      />
                      <Input
                        label="Nama Ketua Satgas (penanda tangan) *"
                        id="letter-chair-name"
                        value={letter.chairName}
                        onChange={(event) => updateLetter('chairName', event.target.value)}
                        maxLength={100}
                        error={fieldErrors['letter.chair_name']}
                        required
                      />
                      <Input
                        label="NIP Ketua Satgas *"
                        id="letter-chair-nip"
                        inputMode="numeric"
                        value={letter.chairNip}
                        onChange={(event) => updateLetter('chairNip', event.target.value)}
                        maxLength={30}
                        error={fieldErrors['letter.chair_nip']}
                        required
                      />
                    </div>

                    <h3 className="assign-subheading">Petugas yang ditugaskan</h3>
                    <p className="staff-note">Penanggung jawab otomatis berada di baris pertama. NIP/NIM yang diisi disimpan ke akun petugas untuk surat berikutnya.</p>
                    <div className="letter-member-list">
                      <div className="letter-member-row">
                        <div className="letter-member-name">
                          <strong>{leadOfficer ? leadOfficer.name : 'Pilih penanggung jawab di atas'}</strong>
                          <span>Anggota Satgas (Penanggung Jawab)</span>
                        </div>
                        <Input
                          id="letter-lead-nip"
                          aria-label="NIP/NIM penanggung jawab (opsional)"
                          placeholder="mis. 12345678"
                          value={letter.leadNip}
                          onChange={(event) => updateLetter('leadNip', event.target.value)}
                          maxLength={30}
                          disabled={!userId}
                          error={fieldErrors['letter.members.0.nip']}
                        />
                      </div>
                      {letter.members.map((member, index) => (
                        <div className="letter-member-row" key={member.userId}>
                          <div className="letter-member-name">
                            <strong>{nameOf(member.userId)}</strong>
                            <span>Anggota Satgas</span>
                          </div>
                          <Input
                            id={`letter-member-nip-${member.userId}`}
                            aria-label={`NIP/NIM ${nameOf(member.userId)} (opsional)`}
                            placeholder="mis. 12345678"
                            value={member.nip}
                            onChange={(event) => updateMemberNip(member.userId, event.target.value)}
                            maxLength={30}
                            error={fieldErrors[`letter.members.${index + 1}.nip`]}
                          />
                          <Button variant="outline" onClick={() => removeMember(member.userId)} aria-label={`Hapus ${nameOf(member.userId)}`}>Hapus</Button>
                        </div>
                      ))}
                    </div>

                    <div className="letter-member-add">
                      <Select
                        label="Tambah anggota tim (opsional)"
                        id="letter-add-member"
                        value={memberToAdd}
                        onChange={(event) => setMemberToAdd(event.target.value)}
                        disabled={availableMembers.length === 0 || letter.members.length + 1 >= maxLetterMembers}
                      >
                        <option value="">{availableMembers.length === 0 ? 'Tidak ada petugas lain' : 'Pilih petugas...'}</option>
                        {availableMembers.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.username})</option>)}
                      </Select>
                      <Button variant="outline" onClick={addMember} disabled={!memberToAdd}>Tambah</Button>
                    </div>
                    {fieldErrors['letter.members'] && <div className="error-text" role="alert">{fieldErrors['letter.members']}</div>}
                  </fieldset>

                  {formError && <div className="case-alert case-alert-error" role="alert" style={{ marginTop: 16 }}>{formError}</div>}

                  <div className="staff-form-footer">
                    <Button variant="outline" onClick={closeCase} disabled={busy}>Batal</Button>
                    <Button type="submit" disabled={busy || satgas.length === 0}>{previewing ? 'Membuat surat...' : 'Susun Surat Tugas'}</Button>
                  </div>
                </form>

                <div className="admin-assign-history">
                  <h3>Riwayat penugasan</h3>
                  {historyLoading ? <p className="staff-note">Memuat riwayat...</p> : history.length === 0 ? <p className="staff-note">Belum ada riwayat penugasan.</p> : (
                    <ul className="admin-history-list">
                      {history.map((entry) => (
                        <li key={entry.id}>
                          <strong>{entry.assignedTo}</strong>
                          <span>Ditugaskan oleh {entry.assignedBy} · {new Date(entry.assignedAt).toLocaleString('id-ID')}</span>
                          {entry.note && <p>{entry.note}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
