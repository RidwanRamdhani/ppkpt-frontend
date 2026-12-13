import { useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import { getAuditActions, getAuditLogs } from '../../services/admin'

const pageSize = 25
const emptyFilters = { username: '', action: '', dateFrom: '', dateTo: '' }

export default function AuditLogsPage() {
  const [filters, setFilters] = useState(emptyFilters)
  const [applied, setApplied] = useState(emptyFilters)
  const [actions, setActions] = useState([])
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    getAuditActions().then(setActions).catch(() => setActions([]))
  }, [])

  useEffect(() => {
    let active = true
    getAuditLogs({ ...applied, page, pageSize })
      .then((result) => {
        if (!active) return
        setItems(result.items)
        setTotal(result.total)
        setError('')
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Log audit gagal dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [applied, page, reload])

  function applyFilters(event) {
    event.preventDefault()
    setLoading(true)
    setPage(1)
    setApplied({ ...filters })
  }

  function reset() {
    setLoading(true)
    setFilters(emptyFilters)
    setPage(1)
    setApplied(emptyFilters)
  }

  function retry() {
    setLoading(true)
    setReload((value) => value + 1)
  }

  function goToPage(nextPage) {
    setLoading(true)
    setPage(nextPage)
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="staff-page">
      <header className="staff-page-header">
        <h1>Log Audit</h1>
        <p>Aktivitas sistem dicatat permanen. Hanya admin yang dapat membuka halaman ini; setiap pembukaan ikut tercatat.</p>
      </header>

      <form className="card staff-table-card" onSubmit={applyFilters}>
        <div className="staff-card-toolbar">
          <div>
            <h2>Filter log</h2>
            <p>Persempit catatan berdasarkan pengguna, aksi, atau rentang tanggal.</p>
          </div>
          <span className="staff-count-pill">{total} entri</span>
        </div>
        <div className="staff-filter-grid">
          <Input label="Pengguna" id="filter-user" value={filters.username} onChange={(event) => setFilters((f) => ({ ...f, username: event.target.value }))} placeholder="username atau email" />
          <Select label="Aksi" id="filter-action" value={filters.action} onChange={(event) => setFilters((f) => ({ ...f, action: event.target.value }))}>
            <option value="">Semua aksi</option>
            {actions.map((action) => <option key={action} value={action}>{action}</option>)}
          </Select>
          <Input label="Dari tanggal" id="filter-from" type="date" value={filters.dateFrom} onChange={(event) => setFilters((f) => ({ ...f, dateFrom: event.target.value }))} />
          <Input label="Sampai tanggal" id="filter-to" type="date" value={filters.dateTo} onChange={(event) => setFilters((f) => ({ ...f, dateTo: event.target.value }))} />
        </div>
        <div className="staff-form-footer" style={{ justifyContent: 'flex-start' }}>
          <Button type="submit">Terapkan</Button>
          <Button variant="outline" onClick={reset}>Reset</Button>
        </div>
      </form>

      {error && <div className="case-alert case-alert-error" role="alert">{error}<button type="button" onClick={retry}>Coba lagi</button></div>}

      <section className="card staff-table-card">
        {loading ? <p className="staff-empty" role="status">Memuat log...</p> : items.length === 0 ? (
          <p className="staff-empty">Tidak ada log sesuai filter.</p>
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Entitas</th><th>Detail</th></tr></thead>
                <tbody>
                  {items.map((entry) => (
                    <tr key={entry.id}>
                      <td>{new Date(entry.created_at).toLocaleString('id-ID')}</td>
                      <td>{entry.username || entry.actor_type}</td>
                      <td>{entry.action}</td>
                      <td>{entry.entity || '-'}{entry.entity_id ? ` #${entry.entity_id}` : ''}</td>
                      <td>{entry.detail
                        ? <details className="audit-detail"><summary>Lihat detail</summary><pre>{JSON.stringify(entry.detail, null, 2)}</pre></details>
                        : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="staff-pagination">
              <span>Menampilkan {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} dari {total} entri</span>
              <div>
                <Button variant="outline" disabled={page <= 1 || loading} onClick={() => goToPage(page - 1)}>Sebelumnya</Button>
                <span aria-live="polite">{page} / {pageCount}</span>
                <Button variant="outline" disabled={page >= pageCount || loading} onClick={() => goToPage(page + 1)}>Berikutnya</Button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
