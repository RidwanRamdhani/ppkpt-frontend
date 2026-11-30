import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import StatusBadge from '../../components/ui/StatusBadge'
import Button from '../../components/ui/Button'
import { getOfficialCases } from '../../services/cases'
import { getStaffStatus } from '../../constants/status'
import { CASE_STATUSES } from '../../constants/options'

const tabs = [
  ['all', 'Semua'],
  ['pending', 'Menunggu keputusan'],
  ['decided', 'Sudah diputuskan'],
  ['in-progress', 'Dalam penanganan'],
]
const pageSize = 10

export default function OfficialCasesPage() {
  const [view, setView] = useState('all')
  const [filters, setFilters] = useState({ search: '', status: '', date: '', violationType: '' })
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    getOfficialCases({ ...filters, view, page, pageSize })
      .then((result) => {
        if (!active) return
        setItems(result.items)
        setTotal(result.total)
        setError('')
      })
      .catch(() => {
        if (active) setError('Daftar kasus gagal dimuat. Silakan coba kembali.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [filters, view, page, reload])

  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const updateFilter = (key, value) => {
    setLoading(true)
    setPage(1)
    setFilters((current) => ({ ...current, [key]: value }))
  }

  return <div className="official-page">
    <header className="official-page-header"><h1>Daftar Kasus</h1><p>Tinjau status kasus dan rekomendasi yang telah diajukan.</p></header>
    <div className="official-tabs" role="tablist" aria-label="Filter daftar kasus">{tabs.map(([key, label]) => <button type="button" key={key} role="tab" aria-selected={view === key} onClick={() => { setView(key); setPage(1); setLoading(true) }}>{label}</button>)}</div>
    <section className="card official-table-card">
      <div className="official-filter-grid">
        <Input aria-label="Cari kode tiket" placeholder="Cari kode tiket" inputMode="numeric" value={filters.search} onChange={(event) => updateFilter('search', event.target.value.replace(/\D/g, ''))} />
        <Input aria-label="Tanggal laporan" type="date" value={filters.date || ''} onChange={(event) => updateFilter('date', event.target.value)} />
        <Select aria-label="Filter jenis kekerasan" value={filters.violationType || ''} onChange={(event) => updateFilter('violationType', event.target.value)}><option value="">Semua jenis</option>{['Fisik', 'Psikis', 'Perundungan', 'Seksual', 'Diskriminasi dan intoleransi'].map((type) => <option key={type}>{type}</option>)}</Select>
        <Select aria-label="Filter status" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}><option value="">Semua status</option>{CASE_STATUSES.map((status) => <option key={status} value={status}>{getStaffStatus(status)}</option>)}</Select>
      </div>
      <p className="official-note">Pejabat dapat melihat ringkasan kasus; rekomendasi dan lampiran tersedia setelah diajukan Satgas.</p>
      {error && <div role="alert" className="case-alert case-alert-error">{error}<button type="button" onClick={() => { setLoading(true); setReload((value) => value + 1) }}>Coba lagi</button></div>}
      {loading ? <p role="status" className="official-empty">Memuat daftar kasus...</p> : items.length === 0 ? <p className="official-empty">Tidak ada kasus yang sesuai dengan filter.</p> : <div className="table-scroll"><table className="data-table official-table"><thead><tr><th>Kode tiket</th><th>Tanggal lapor</th><th>Jenis</th><th>Kanal</th><th>Status</th><th>Satgas</th><th>Kesimpulan</th><th>Tingkat</th><th>Aksi</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td>{item.caseNumber}</td><td>{item.createdAt || '—'}</td><td>{item.violationType}</td><td>{item.channel}</td><td><StatusBadge status={item.status} /></td><td>{item.assignedTo || 'Belum ada'}</td><td>{item.recommendationSubmitted ? item.conclusionResult === 'TERBUKTI' ? 'Terbukti' : 'Tidak terbukti' : '—'}</td><td>{item.recommendationSubmitted ? item.severity || '—' : '—'}</td><td>{item.recommendationSubmitted ? <Link className="btn btn-outline" style={{ textDecoration: 'none' }} to={`/pejabat/kasus/${item.id}`}>{item.status === 'REKOMENDASI' ? 'Tinjau' : 'Lihat'}</Link> : <Button variant="outline" disabled title="Rekomendasi belum diajukan Satgas">Belum diajukan</Button>}</td></tr>)}</tbody></table></div>}
      <div className="official-pagination"><span>Menampilkan {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} dari {total} kasus</span><div><Button variant="outline" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((value) => value - 1) }}>Sebelumnya</Button><span aria-live="polite">{page} / {pageCount}</span><Button variant="outline" disabled={page >= pageCount || loading} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Berikutnya</Button></div></div>
    </section>
  </div>
}
