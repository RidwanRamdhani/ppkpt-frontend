import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button'
import DeadlineCell from '../../components/ui/DeadlineCell'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import StatusBadge from '../../components/ui/StatusBadge'
import { CASE_STATUSES } from '../../constants/options'
import { getStaffStatus } from '../../constants/status'
import { getCases } from '../../services/cases'
import DuplicateBadge from '../../components/ui/DuplicateBadge'

const violationOptions = ['Fisik', 'Psikis', 'Perundungan', 'Seksual', 'Diskriminasi dan intoleransi']
const channels = ['Portal', 'Hotline', 'Tatap muka', 'Rujukan unit']
const pageSize = 10

const views = [
  ['all', 'Semua'],
  ['mine', 'Kasus saya'],
  ['action', 'Perlu tindakan'],
]

const DAY_MS = 24 * 60 * 60 * 1000

// wibDate mengembalikan tanggal kalender WIB (YYYY-MM-DD) untuk offset hari
// dari hari ini, agar preset rentang tanggal selaras dengan created_at (WIB)
// yang dibandingkan backend.
function wibDate(offsetDays = 0) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(Date.now() + offsetDays * DAY_MS))
}

function presetRange(daysBack) {
  return { dateFrom: wibDate(-daysBack), dateTo: wibDate(0) }
}

const datePresets = [
  { key: '7', label: '7 hari terakhir', daysBack: 6 },
  { key: '30', label: '30 hari terakhir', daysBack: 29 },
]

function formatEntryDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  })
}

export default function CasesPage() {
  const [view, setView] = useState('all')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [filters, setFilters] = useState({ status: '', violationType: '', channel: '', dateFrom: '', dateTo: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (search === debouncedSearch) return undefined
    const timer = window.setTimeout(() => {
      setRefreshing(true)
      setFieldErrors({})
      setDebouncedSearch(search)
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search, debouncedSearch])

  useEffect(() => {
    let active = true
    getCases({
      ...filters,
      search: debouncedSearch,
      page,
      pageSize,
      assigned: view === 'mine' ? 'me' : undefined,
      needsAction: view === 'action',
    })
      .then((result) => {
        if (!active) return
        setItems(result.items)
        setTotal(result.total)
        setError('')
        setFieldErrors({})
      })
      .catch((loadError) => {
        if (!active) return
        if (loadError?.status === 422 && loadError.fields) {
          setFieldErrors(loadError.fields)
          setError('')
          return
        }
        setError('Daftar kasus gagal dimuat. Silakan coba kembali.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
        setRefreshing(false)
      })
    return () => { active = false }
  }, [filters, debouncedSearch, page, reload, view])

  function updateFilter(key, value) {
    setRefreshing(true)
    setPage(1)
    setFieldErrors({})
    setFilters((current) => ({ ...current, [key]: value }))
  }

  function applyPreset(preset) {
    setRefreshing(true)
    setPage(1)
    setFieldErrors({})
    setFilters((current) => ({ ...current, ...presetRange(preset.daysBack) }))
  }

  function clearDates() {
    setRefreshing(true)
    setPage(1)
    setFieldErrors({})
    setFilters((current) => ({ ...current, dateFrom: '', dateTo: '' }))
  }

  function changeView(nextView) {
    if (nextView === view) return
    setRefreshing(true)
    setPage(1)
    setFieldErrors({})
    setView(nextView)
  }

  function goToPage(nextPage) {
    setRefreshing(true)
    setPage(nextPage)
  }

  function retry() {
    setRefreshing(true)
    setReload((value) => value + 1)
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const activePreset = datePresets.find((preset) => {
    const range = presetRange(preset.daysBack)
    return filters.dateFrom === range.dateFrom && filters.dateTo === range.dateTo
  })?.key || ''

  return <div style={{ display: 'grid', gap: 20 }}>
    <header><h1 style={{ fontSize: 28, margin: 0 }}>Daftar Kasus</h1></header>
    <div className="case-tabs-scroll">
      <div className="case-tabs" role="tablist" aria-label="Tampilan daftar kasus">
        {views.map(([key, label]) => <button type="button" key={key} role="tab" aria-selected={view === key} onClick={() => changeView(key)}>{label}</button>)}
      </div>
    </div>
    <section className="card" style={{ padding: 20 }}>
      <div className="case-filters">
        <Input aria-label="Cari kode tiket" placeholder="Cari kode tiket" inputMode="numeric" value={search} error={fieldErrors.q} onChange={(event) => setSearch(event.target.value.replace(/\D/g, ''))} />
        <Select aria-label="Filter status" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}><option value="">Semua status</option>{CASE_STATUSES.map((status) => <option key={status} value={status}>{getStaffStatus(status)}</option>)}</Select>
        <Select aria-label="Filter jenis kekerasan" value={filters.violationType} onChange={(event) => updateFilter('violationType', event.target.value)}><option value="">Semua jenis</option>{violationOptions.map((item) => <option key={item}>{item}</option>)}</Select>
        <Select aria-label="Filter kanal" value={filters.channel} onChange={(event) => updateFilter('channel', event.target.value)}><option value="">Semua kanal</option>{channels.map((item) => <option key={item}>{item}</option>)}</Select>
      </div>
      <div className="case-date-filters" role="group" aria-label="Filter tanggal masuk">
        <Input className="case-date-field" label="Tanggal masuk dari" id="case-date-from" type="date" value={filters.dateFrom} error={fieldErrors.date_from} onChange={(event) => updateFilter('dateFrom', event.target.value)} />
        <Input className="case-date-field" label="Sampai tanggal" id="case-date-to" type="date" value={filters.dateTo} error={fieldErrors.date_to} onChange={(event) => updateFilter('dateTo', event.target.value)} />
        <div className="case-date-presets">
          {datePresets.map((preset) => <Button key={preset.key} variant={activePreset === preset.key ? 'primary' : 'outline'} style={{ minHeight: 44, padding: '8px 12px' }} aria-pressed={activePreset === preset.key} onClick={() => applyPreset(preset)}>{preset.label}</Button>)}
          {(filters.dateFrom || filters.dateTo) && <Button variant="outline" style={{ minHeight: 44, padding: '8px 12px' }} onClick={clearDates}>Hapus tanggal</Button>}
        </div>
      </div>
      {error && <div role="alert" className="error-text" style={{ margin: '14px 0' }}>{error} <button type="button" onClick={retry} style={{ border: 0, background: 'none', color: 'var(--accent)', cursor: 'pointer' }}>Coba lagi</button></div>}
      {loading ? <p role="status" style={{ padding: 24 }}>Memuat daftar kasus...</p> : items.length === 0 ? <div style={{ padding: 28, textAlign: 'center', color: 'var(--muted)' }}>Tidak ada kasus yang sesuai dengan filter.</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Kode tiket</th><th>Jenis</th><th>Kanal</th><th>Tanggal masuk</th><th>Tenggat</th><th>Status</th><th>Penanggung jawab</th><th>Aksi</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td>{item.caseNumber}{item.caseCondition === 'DARURAT' && <span className="case-urgent-badge">Darurat</span>}{item.possibleDuplicateOf && <DuplicateBadge caseNumber={item.possibleDuplicateOf} style={{ marginLeft: 6 }} />}</td><td>{item.violationType}</td><td>{item.channel}</td><td>{formatEntryDate(item.createdAt)}</td><DeadlineCell deadline={item.deadline} /><td><StatusBadge status={item.status} /></td><td>{item.assignedTo || 'Belum ada'}</td><td><Link className="btn btn-outline" style={{ textDecoration: 'none' }} to={`/satgas/kasus/${item.id}`}>Buka</Link></td></tr>)}</tbody></table></div>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
        <span style={{ color: 'var(--muted)', fontSize: 13 }}>Menampilkan {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} dari {total} kasus</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Button variant="outline" disabled={page <= 1 || refreshing} onClick={() => goToPage(page - 1)}>Sebelumnya</Button><span aria-live="polite">{page} / {pageCount}</span><Button variant="outline" disabled={page >= pageCount || refreshing} onClick={() => goToPage(page + 1)}>Berikutnya</Button></div>
      </div>
    </section>
  </div>
}
