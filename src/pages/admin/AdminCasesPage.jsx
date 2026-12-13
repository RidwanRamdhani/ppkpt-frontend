import { useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import StatusBadge from '../../components/ui/StatusBadge'
import { assignCase, getAssignments, getUnassignedCases, listSatgas } from '../../services/admin'

const pageSize = 10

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

export default function AdminCasesPage() {
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const [satgas, setSatgas] = useState([])
  const [selected, setSelected] = useState(null)
  const [userId, setUserId] = useState('')
  const [note, setNote] = useState('')
  const [reviewDue, setReviewDue] = useState('')
  const [examDue, setExamDue] = useState('')
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    listSatgas().then(setSatgas).catch(() => setSatgas([]))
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

  function retry() {
    setLoading(true)
    setReload((value) => value + 1)
  }

  function goToPage(nextPage) {
    setLoading(true)
    setPage(nextPage)
  }

  useEffect(() => {
    if (!selected) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !saving) setSelected(null)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [selected, saving])

  async function openCase(item) {
    setSelected(item)
    setUserId('')
    setNote('')
    setReviewDue('')
    setExamDue('')
    setFormError('')
    setNotice('')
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
    if (!saving) setSelected(null)
  }

  async function submitAssignment(event) {
    event.preventDefault()
    if (!userId) {
      setFormError('Pilih petugas Satgas terlebih dahulu.')
      return
    }
    const today = todayISO()
    if (!reviewDue || !examDue) {
      setFormError('Tenggat penelaahan dan pemeriksaan wajib diisi.')
      return
    }
    if (reviewDue < today || examDue < today) {
      setFormError('Tenggat tidak boleh di masa lalu.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await assignCase(selected.id, userId, note.trim(), reviewDue, examDue)
      const officer = satgas.find((user) => user.id === userId)
      setNotice(
        `Kasus ${selected.caseNumber} ditugaskan kepada ${officer?.name || 'petugas Satgas'} `
        + `(tenggat penelaahan ${formatDueDate(reviewDue)}, pemeriksaan ${formatDueDate(examDue)}).`,
      )
      setSelected(null)
      const result = await getUnassignedCases({ page, pageSize })
      if (result.items.length === 0 && page > 1) {
        setLoading(true)
        setPage((current) => current - 1)
      } else {
        setItems(result.items)
        setTotal(result.total)
      }
    } catch (saveError) {
      setFormError(saveError.message || 'Penugasan gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="staff-page">
      <header className="staff-page-header">
        <h1>Penugasan Kasus</h1>
        <p>Tetapkan penanggung jawab Satgas beserta tenggat penanganan untuk kasus yang belum ditangani.</p>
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

      {selected && (
        <div className="case-modal-backdrop" role="presentation" onClick={closeCase}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-dialog-title"
            className="card admin-assign-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h2 id="assign-dialog-title">Tugaskan kasus {selected.caseNumber}</h2>
                <p className="staff-note">Pilih petugas Satgas dan tentukan tenggat penanganan kasus ini.</p>
              </div>
              <button type="button" className="modal-close" aria-label="Tutup" onClick={closeCase} disabled={saving}>×</button>
            </div>

            <dl className="admin-assign-summary">
              <div><dt>Jenis</dt><dd>{selected.violationTypes || '-'}</dd></div>
              <div><dt>Kanal</dt><dd>{selected.channel}</dd></div>
              <div><dt>Status</dt><dd><StatusBadge status={selected.status} /></dd></div>
            </dl>

            <form onSubmit={submitAssignment}>
              {satgas.length === 0 ? (
                <p className="staff-note">Belum ada akun Satgas aktif. Tambahkan akun Satgas terlebih dahulu sebelum menugaskan kasus.</p>
              ) : (
                <Select
                  label="Petugas Satgas"
                  id="assign-user"
                  value={userId}
                  onChange={(event) => setUserId(event.target.value)}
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
                  onChange={(event) => setReviewDue(event.target.value)}
                  required
                />
                <Input
                  label="Tenggat pemeriksaan *"
                  id="assign-exam-due"
                  type="date"
                  min={todayISO()}
                  value={examDue}
                  onChange={(event) => setExamDue(event.target.value)}
                  required
                />
              </div>
              <p className="staff-note" style={{ marginTop: 8 }}>
                Tenggat disimpan khusus untuk kasus ini dan dihitung per hari kalender (WIB).
              </p>

              <div style={{ marginTop: 16 }}>
                <Input label="Catatan (opsional)" id="assign-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} />
              </div>

              {formError && <div className="case-alert case-alert-error" role="alert" style={{ marginTop: 16 }}>{formError}</div>}

              <div className="staff-form-footer">
                <Button variant="outline" onClick={closeCase} disabled={saving}>Batal</Button>
                <Button type="submit" disabled={saving || satgas.length === 0}>{saving ? 'Menyimpan...' : 'Konfirmasi penugasan'}</Button>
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
          </section>
        </div>
      )}
    </div>
  )
}
