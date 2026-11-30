import { useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import { getDecisionHistory } from '../../services/cases'

const pageSize = 10

export default function DecisionHistoryPage() {
  const [filters, setFilters] = useState({ search: '', date: '', status: '' })
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [summary, setSummary] = useState({ sanctions: 0, notProven: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    getDecisionHistory({ ...filters, page, pageSize })
      .then((result) => {
        if (!active) return
        setItems(result.items)
        setTotal(result.total)
        setSummary(result.summary || { sanctions: 0, notProven: 0 })
        setError('')
      })
      .catch(() => {
        if (active) setError('Riwayat keputusan gagal dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [filters, page, reload])

  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const updateFilter = (key, value) => {
    setLoading(true)
    setPage(1)
    setFilters((current) => ({ ...current, [key]: value }))
  }

  return <div className="official-page">
    <header className="official-page-header"><h1>Riwayat Keputusan Kasus</h1><p>Ringkasan keputusan yang sudah dicatat oleh pejabat.</p></header>
    {!loading && !error && <div className="official-history-summary"><div className="card"><span>Total keputusan</span><strong>{total}</strong></div><div className="card"><span>Sanksi sesuai rekomendasi</span><strong>{summary.sanctions}</strong></div><div className="card"><span>Tidak terbukti</span><strong>{summary.notProven}</strong></div></div>}
    <section className="card official-table-card">
      <h2>Filter riwayat</h2>
      <div className="official-history-filters">
        <Input aria-label="Cari kode tiket" placeholder="Cari kode tiket" inputMode="numeric" value={filters.search} onChange={(event) => updateFilter('search', event.target.value.replace(/\D/g, ''))} />
        <Input aria-label="Tanggal keputusan" type="date" value={filters.date} onChange={(event) => updateFilter('date', event.target.value)} />
        <Select aria-label="Status keputusan" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}><option value="">Semua status</option><option value="Sanksi sesuai rekomendasi">Sanksi sesuai rekomendasi</option><option value="Tidak terbukti">Tidak terbukti</option></Select>
      </div>
      {error && <div role="alert" className="case-alert case-alert-error">{error}<button type="button" onClick={() => { setLoading(true); setReload((value) => value + 1) }}>Coba lagi</button></div>}
      {loading ? <p role="status" className="official-empty">Memuat riwayat keputusan...</p> : items.length === 0 ? <p className="official-empty">Belum ada riwayat yang sesuai dengan filter.</p> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Tanggal</th><th>Kode tiket</th><th>Keputusan</th><th>Tindak lanjut</th></tr></thead><tbody>{items.map((item) => <tr key={`${item.caseNumber}-${item.date}`}><td>{item.date}</td><td>{item.caseNumber}</td><td>{item.outcome}</td><td>{item.followUp}</td></tr>)}</tbody></table></div>}
      <div className="official-pagination"><span>Menampilkan {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} dari {total} keputusan</span><div><Button variant="outline" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((value) => value - 1) }}>Sebelumnya</Button><span aria-live="polite">{page} / {pageCount}</span><Button variant="outline" disabled={page >= pageCount || loading} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Berikutnya</Button></div></div>
    </section>
  </div>
}
