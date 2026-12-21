import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Checkbox from '../../components/ui/Checkbox'
import Stepper from '../../components/ui/Stepper'
import FileUpload from '../../components/ui/FileUpload'
import Button from '../../components/ui/Button'
import TurnstileWidget from '../../components/ui/TurnstileWidget'
import { useReport } from '../../features/report-form/useReport'
import { useViolationCatalog } from '../../hooks/useViolationCatalog'
import { REPORTED_TO_OPTIONS } from '../../constants/options'
import { createReport } from '../../services/reports'

const steps = ['Pelapor', 'Korban', 'Terlapor', 'Kejadian', 'Bukti', 'Persetujuan']
const captchaSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''

// Label ramah untuk pesan validasi backend (key mengikuti JSON API).
const FIELD_LABELS = {
  'reporter.name': 'Nama pelapor',
  'reporter.age': 'Usia',
  'reporter.gender': 'Jenis kelamin',
  'reporter.category': 'Status',
  'reporter.institution': 'Asal kampus',
  'reporter.phone': 'Nomor WhatsApp',
  'reporter.email': 'Email',
  'victim.name': 'Nama korban',
  'accused.name': 'Nama terlapor',
  'incidents.date_start': 'Tanggal kejadian',
  'incidents.date_end': 'Tanggal akhir',
  'incidents.location': 'Lokasi',
  'incidents.description': 'Uraian kejadian',
  'evidence_links.url': 'Tautan bukti',
  'evidence_links.note': 'Keterangan tautan',
  'witnesses.name': 'Nama saksi',
  'witnesses.contact': 'Kontak saksi',
  'witnesses.involvement': 'Keterlibatan saksi',
  'witnesses.note': 'Catatan saksi',
  violation_types: 'Jenis dugaan',
  additional_description: 'Deskripsi tambahan',
  reported_to: 'Pihak yang sudah dituju',
  expectation: 'Harapan',
  consent: 'Persetujuan',
  consent_text_version: 'Versi persetujuan',
  evidences: 'Bukti',
}

function fieldLabel(field) {
  const key = String(field).replace(/\[\d+\]/g, '')
  return FIELD_LABELS[key] || field
}

function submitErrorMessage(error) {
  if (error?.status === 429) return error.message || 'Terlalu sering mengirim. Coba lagi nanti.'
  const details = error?.fields
    ? Object.entries(error.fields).map(([field, message]) => `${fieldLabel(field)}: ${message}`)
    : []
  if (details.length > 0) return `Laporan belum bisa dikirim. ${details.join(' ')}`
  return error?.message || 'Laporan gagal dikirim.'
}

// ID stabil dipakai sebagai key React agar nilai input tidak tertukar saat
// baris dihapus.
function newRowId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `row-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const emptyParty = () => ({
  id: newRowId(),
  name: '',
  gender: '',
  identity: '',
  campus: '',
  faculty: '',
  program: '',
  contact: '',
  relation: '',
  birth: '',
})

const emptyIncident = () => ({
  id: newRowId(),
  dateStart: '',
  dateEnd: '',
  time: '',
  location: '',
  description: '',
})

const emptyLink = () => ({ id: newRowId(), url: '', note: '' })
const emptyWitness = () => ({ id: newRowId(), name: '', contact: '', involvement: '', note: '' })

// Kolom opsional boleh dilewati; reassure dulu (laporan tetap diproses),
// baru sebutkan manfaat melengkapi. Istilah dokumen internal tidak
// ditampilkan ke pelapor.
function OptionalNote() {
  return <p style={{ color: 'var(--muted)', fontSize: 13, margin: '12px 0 0' }}>Kolom bertanda (opsional) dapat Anda lewati — laporan Anda tetap diproses. Jika Anda mengetahuinya, data ini membantu Satgas menindaklanjuti laporan Anda lebih cepat.</p>
}

const isHttpUrl = (value) => /^https?:\/\/[^\s]+$/i.test(String(value || '').trim())

export default function ReportWizard() {
  const { data, setData, step, setStep } = useReport()
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaReset, setCaptchaReset] = useState(0)
  const violations = useViolationCatalog()
  const navigate = useNavigate()

  const required = (value) => String(value || '').trim().length > 0
  const setNested = (key, field, value) => setData((current) => ({ ...current, [key]: { ...current[key], [field]: value } }))
  const setArrayItem = (key, index, field, value) => setData((current) => ({ ...current, [key]: current[key].map((item, i) => i === index ? { ...item, [field]: value } : item) }))

  const clearError = (...keys) => setErrors((current) => {
    const next = { ...current }
    for (const key of keys) delete next[key]
    return next
  })

  const addRow = (key, factory) => {
    setData((current) => ({ ...current, [key]: [...current[key], factory()] }))
    clearError('submit')
  }

  const removeRow = (key, index, minimum = 1) => {
    setData((current) => current[key].length <= minimum
      ? current
      : { ...current, [key]: current[key].filter((_, itemIndex) => itemIndex !== index) })
    clearError(key, 'submit')
  }

  const toggleViolation = (id, checked) => setData((current) => ({
    ...current,
    violationTypes: checked
      ? [...current.violationTypes, id]
      : current.violationTypes.filter((item) => item !== id),
  }))

  const changeReportedTo = (value) => setData((current) => ({
    ...current,
    evidence: {
      ...current.evidence,
      reportedTo: value === 'Lainnya' ? '' : value,
      reportedToIsOther: value === 'Lainnya',
    },
  }))

  const validate = () => {
    const next = {}
    if (step === 1) {
      ;['name', 'age', 'gender', 'status', 'identity', 'campus', 'faculty', 'program', 'whatsapp', 'email'].forEach((field) => { if (!required(data.reporter[field])) next[field] = 'Wajib diisi' })
    }
    if (step === 2 && !data.reporterIsVictim) {
      ;['name', 'gender', 'status', 'faculty', 'program', 'contact', 'relation'].forEach((field) => { if (!required(data.victim[field])) next[field] = 'Wajib diisi' })
    }
    if (step === 3) data.parties.forEach((party, index) => { if (!required(party.name)) next[`party${index}`] = 'Nama terlapor wajib diisi' })
    if (step === 4) {
      if (!data.incidents.some((item) => required(item.dateStart) && required(item.description) && required(item.location))) next.incidents = 'Lengkapi minimal satu kejadian'
      if (data.violationTypes.length === 0) next.violationTypes = 'Pilih minimal satu jenis dugaan'
    }
    if (step === 5) {
      const hasFiles = data.evidence.files.length > 0
      const links = data.evidenceLinks.filter((link) => required(link.url))
      if (!hasFiles && links.length === 0) next.files = 'Lampirkan minimal satu bukti: unggah berkas atau tautan video'
      if (data.evidenceLinks.some((link) => required(link.url) && !isHttpUrl(link.url))) next.evidenceLinks = 'Tautan bukti harus diawali http:// atau https://'
      if (data.witnesses.some((witness) => !required(witness.name))) next.witnesses = 'Nama saksi wajib diisi pada setiap baris'
      const reportedTo = data.evidence.reportedToIsOther ? data.evidence.reportedToOther : data.evidence.reportedTo
      if (data.evidence.reportedElsewhere && !required(reportedTo)) next.reportedTo = 'Pilih atau isi pihak yang sudah dituju'
    }
    if (step === 6) {
      if (!data.consent || data.consentVersion !== '1.0') next.consent = 'Persetujuan wajib dicentang'
      if (captchaSiteKey && !captchaToken) next.captcha = 'Selesaikan verifikasi keamanan terlebih dahulu'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const next = () => { if (validate()) setStep((current) => Math.min(6, current + 1)) }

  const submit = async () => {
    if (!validate()) return
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('data', JSON.stringify(data))
      data.evidence.files.forEach((file) => formData.append('evidences', file))
      const result = await createReport(formData, captchaToken)
      navigate('/lapor/berhasil', { state: result })
    } catch (error) {
      // Token captcha sekali pakai; minta widget membuat token baru untuk retry.
      setCaptchaToken('')
      setCaptchaReset((current) => current + 1)
      setErrors({ submit: submitErrorMessage(error) })
    } finally { setLoading(false) }
  }

  return <section style={{ maxWidth: 1180, margin: '0 auto', padding: '38px 24px' }}><h1 style={{ fontSize: 32, margin: '0 0 24px' }}>Formulir Pelaporan</h1><Stepper steps={steps} current={step} /><div className="card" style={{ padding: 28 }}>
    {step === 1 && <><h2 style={{ marginBottom: 20 }}>Langkah 1: Data pelapor</h2><div className="report-grid">{['name', 'age', 'gender', 'status', 'identity', 'campus', 'faculty', 'program', 'whatsapp', 'email'].map((field) => field === 'gender' || field === 'status' ? <Select key={field} label={{ gender: 'Jenis kelamin', status: 'Status' }[field]} id={field} value={data.reporter[field]} error={errors[field]} onChange={(e) => setNested('reporter', field, e.target.value)}><option value="">Pilih</option>{(field === 'gender' ? ['Laki-laki', 'Perempuan', 'Lainnya'] : ['Mahasiswa', 'Dosen', 'Tenaga kependidikan', 'Lainnya']).map((value) => <option key={value}>{value}</option>)}</Select> : <Input key={field} label={{ name: 'Nama lengkap', age: 'Usia', identity: 'NIM / NIP / NIK', campus: 'Asal kampus / instansi', faculty: 'Fakultas / direktorat', program: 'Program studi / bagian', whatsapp: 'Nomor WhatsApp', email: 'Email' }[field]} id={field} value={data.reporter[field]} error={errors[field]} onChange={(e) => setNested('reporter', field, e.target.value)} />)}<Input label="Tempat, tanggal lahir (opsional)" id="birth" placeholder="Contoh: Bandung, 1 Januari 2004" value={data.reporter.birth} onChange={(e) => setNested('reporter', 'birth', e.target.value)} /></div><OptionalNote /></>}

    {step === 2 && <><h2>Langkah 2: Korban</h2><div style={{ display: 'grid', gap: 8, margin: '12px 0 20px' }}><Checkbox label="Ya, saya korban langsung" id="is-victim" checked={data.reporterIsVictim} onChange={(e) => setData((c) => ({ ...c, reporterIsVictim: e.target.checked }))} /><Checkbox label="Tidak, saya melapor untuk orang lain" checked={!data.reporterIsVictim} onChange={(e) => setData((c) => ({ ...c, reporterIsVictim: !e.target.checked }))} /></div>{!data.reporterIsVictim && <div className="report-grid"><Input label="Nama korban" id="victim-name" value={data.victim.name} error={errors.name} onChange={(e) => setNested('victim', 'name', e.target.value)} /><Select label="Jenis kelamin" id="victim-gender" value={data.victim.gender} error={errors.gender} onChange={(e) => setNested('victim', 'gender', e.target.value)}><option value="">Pilih</option><option>Laki-laki</option><option>Perempuan</option></Select><Select label="Status" id="victim-status" value={data.victim.status} error={errors.status} onChange={(e) => setNested('victim', 'status', e.target.value)}><option value="">Pilih</option><option>Mahasiswa</option><option>Dosen</option><option>Tenaga kependidikan</option></Select><Input label="Fakultas / direktorat" id="victim-faculty" value={data.victim.faculty} error={errors.faculty} onChange={(e) => setNested('victim', 'faculty', e.target.value)} /><Input label="Program studi / bagian" id="victim-program" value={data.victim.program} error={errors.program} onChange={(e) => setNested('victim', 'program', e.target.value)} /><Input label="Nomor kontak" id="victim-contact" value={data.victim.contact} error={errors.contact} onChange={(e) => setNested('victim', 'contact', e.target.value)} /><Input label="Hubungan dengan terlapor" id="victim-relation" value={data.victim.relation} error={errors.relation} onChange={(e) => setNested('victim', 'relation', e.target.value)} /><Input label="Tempat, tanggal lahir korban (opsional)" id="victim-birth" placeholder="Contoh: Bandung, 1 Januari 2004" value={data.victim.birth} onChange={(e) => setNested('victim', 'birth', e.target.value)} /><Input label="Hubungan Anda dengan korban (opsional)" id="reporter-relation" placeholder="Contoh: teman sekelas, orang tua" value={data.reporter.relationToVictim} onChange={(e) => setNested('reporter', 'relationToVictim', e.target.value)} /></div>}{!data.reporterIsVictim && <OptionalNote />}</>}

    {step === 3 && <><h2>Langkah 3: Terlapor</h2>{data.parties.map((party, index) => <div key={party.id ?? index} style={{ marginBottom: 18, paddingBottom: 18, borderBottom: '1px solid var(--border)' }}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}><h3 style={{ fontSize: 16, margin: 0 }}>Terlapor {index + 1}</h3>{data.parties.length > 1 && <Button variant="outline" style={{ minHeight: 36, padding: '6px 10px' }} aria-label={`Hapus terlapor ${index + 1}`} onClick={() => removeRow('parties', index)}>Hapus</Button>}</div><div className="report-grid"><Input label="Nama terlapor" value={party.name} error={errors[`party${index}`]} onChange={(e) => setArrayItem('parties', index, 'name', e.target.value)} /><Select label="Jenis kelamin" value={party.gender} onChange={(e) => setArrayItem('parties', index, 'gender', e.target.value)}><option value="">Pilih</option><option>Laki-laki</option><option>Perempuan</option></Select><Input label="NIM / NIP / NIK" value={party.identity} onChange={(e) => setArrayItem('parties', index, 'identity', e.target.value)} /><Input label="Asal instansi" value={party.campus} onChange={(e) => setArrayItem('parties', index, 'campus', e.target.value)} /><Input label="Fakultas / direktorat" value={party.faculty} onChange={(e) => setArrayItem('parties', index, 'faculty', e.target.value)} /><Input label="Program studi / bagian" value={party.program} onChange={(e) => setArrayItem('parties', index, 'program', e.target.value)} /><Input label="Nomor WhatsApp terlapor (opsional)" value={party.contact} onChange={(e) => setArrayItem('parties', index, 'contact', e.target.value)} /><Input label="Tempat, tanggal lahir terlapor (opsional)" placeholder="Jika diketahui" value={party.birth} onChange={(e) => setArrayItem('parties', index, 'birth', e.target.value)} /></div></div>)}<Button variant="outline" onClick={() => addRow('parties', emptyParty)}>+ Tambah terlapor</Button><OptionalNote /></>}

    {step === 4 && <><h2>Langkah 4: Kejadian</h2>{data.incidents.map((incident, index) => <div key={incident.id ?? index} style={{ marginBottom: 20 }}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}><h3 style={{ fontSize: 16, margin: 0 }}>Kejadian {index + 1}</h3>{data.incidents.length > 1 && <Button variant="outline" style={{ minHeight: 36, padding: '6px 10px' }} aria-label={`Hapus kejadian ${index + 1}`} onClick={() => removeRow('incidents', index)}>Hapus</Button>}</div><div className="report-grid"><Input label="Tanggal kejadian" type="date" value={incident.dateStart} onChange={(e) => setArrayItem('incidents', index, 'dateStart', e.target.value)} /><Input label="Sampai tanggal (jika rentang)" type="date" value={incident.dateEnd} onChange={(e) => setArrayItem('incidents', index, 'dateEnd', e.target.value)} /><Input label="Waktu / jam (opsional)" placeholder="Contoh: sekitar pukul 19.00" value={incident.time} onChange={(e) => setArrayItem('incidents', index, 'time', e.target.value)} /><Input label="Lokasi" value={incident.location} onChange={(e) => setArrayItem('incidents', index, 'location', e.target.value)} /></div><div style={{ marginTop: 16 }}><Textarea label="Uraian kejadian" value={incident.description} onChange={(e) => setArrayItem('incidents', index, 'description', e.target.value)} /></div></div>)}<Button variant="outline" onClick={() => addRow('incidents', emptyIncident)}>+ Tambah kejadian</Button>

      <div style={{ marginTop: 24 }}><b>Jenis dugaan kekerasan *</b><p style={{ color: 'var(--muted)', margin: '4px 0 8px' }}>Pilih satu atau lebih. Landasan hukum ditampilkan sesuai jenis yang dipilih.</p><div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 8 }}>{violations.map((item) => <div key={item.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10 }}><Checkbox label={item.label} checked={data.violationTypes.includes(item.id)} onChange={(e) => toggleViolation(item.id, e.target.checked)} />{item.description && <p style={{ color: 'var(--muted)', fontSize: 13, margin: '4px 0 0' }}>{item.description}</p>}{data.violationTypes.includes(item.id) && item.legal_basis && <div style={{ marginTop: 6, fontSize: 13 }}><span style={{ color: 'var(--muted)' }}>Landasan hukum: {item.legal_basis.regulation || item.legal_basis.version_id}{item.legal_basis.number ? ` No. ${item.legal_basis.number}` : ''}, Pasal {item.legal_basis.locator}</span>{item.legal_basis.review_status === 'PENDING_LEGAL_APPROVAL' && <div style={{ color: '#9a6700', fontSize: 12 }}>Menunggu persetujuan unit hukum</div>}</div>}</div>)}</div>{errors.violationTypes && <div className="error-text" role="alert">{errors.violationTypes}</div>}</div></>}

    {step === 5 && <><h2>Langkah 5: Bukti</h2><div style={{ marginTop: 16 }}><Textarea label="Deskripsi tambahan (opsional)" value={data.evidence.additionalDescription} onChange={(e) => setNested('evidence', 'additionalDescription', e.target.value)} /></div>

      <div style={{ marginTop: 20 }}><b>Tautan video bukti (YouTube, Google Drive, dll.)</b><p style={{ color: 'var(--muted)', margin: '4px 0 8px' }}>Gunakan tautan untuk video agar tidak perlu mengunggah berkas besar; dokumen/foto tetap bisa diunggah sebagai berkas.</p>{data.evidenceLinks.map((link, index) => <div key={link.id ?? index} className="report-grid" style={{ marginBottom: 10 }}><Input label="URL tautan" placeholder="https://" value={link.url} onChange={(e) => setArrayItem('evidenceLinks', index, 'url', e.target.value)} /><Input label="Keterangan" value={link.note} onChange={(e) => setArrayItem('evidenceLinks', index, 'note', e.target.value)} /><Button variant="outline" style={{ minHeight: 36, padding: '6px 10px', alignSelf: 'end' }} aria-label={`Hapus tautan ${index + 1}`} onClick={() => removeRow('evidenceLinks', index, 0)}>Hapus</Button></div>)}<Button variant="outline" onClick={() => addRow('evidenceLinks', emptyLink)}>+ Tambah tautan</Button>{errors.evidenceLinks && <div className="error-text" role="alert">{errors.evidenceLinks}</div>}</div>

      <div style={{ marginTop: 20 }}><b>Saksi</b><p style={{ color: 'var(--muted)', margin: '4px 0 8px' }}>Opsional. Data saksi hanya dapat diakses petugas yang berwenang.</p>{data.witnesses.map((witness, index) => <div key={witness.id ?? index} style={{ marginBottom: 12, paddingBottom: 12, borderBottom: '1px dashed var(--border)' }}><div className="report-grid"><Input label="Nama saksi" value={witness.name} onChange={(e) => setArrayItem('witnesses', index, 'name', e.target.value)} /><Input label="Kontak (opsional)" value={witness.contact} onChange={(e) => setArrayItem('witnesses', index, 'contact', e.target.value)} /><Input label="Keterlibatan (opsional)" value={witness.involvement} onChange={(e) => setArrayItem('witnesses', index, 'involvement', e.target.value)} /></div><div style={{ marginTop: 10 }}><Textarea label="Catatan (opsional)" value={witness.note} onChange={(e) => setArrayItem('witnesses', index, 'note', e.target.value)} /></div><Button variant="outline" style={{ minHeight: 36, padding: '6px 10px', marginTop: 8 }} aria-label={`Hapus saksi ${index + 1}`} onClick={() => removeRow('witnesses', index, 0)}>Hapus saksi</Button></div>)}<Button variant="outline" onClick={() => addRow('witnesses', emptyWitness)}>+ Tambah saksi</Button>{errors.witnesses && <div className="error-text" role="alert">{errors.witnesses}</div>}</div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 20 }}><Checkbox label="Sudah melapor ke pihak lain" checked={data.evidence.reportedElsewhere} onChange={(e) => setNested('evidence', 'reportedElsewhere', e.target.checked)} />{data.evidence.reportedElsewhere && <Select label="Pihak yang sudah dituju" value={data.evidence.reportedToIsOther ? 'Lainnya' : data.evidence.reportedTo} error={errors.reportedTo} onChange={(e) => changeReportedTo(e.target.value)}><option value="">Pilih pihak</option>{REPORTED_TO_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}</Select>}{data.evidence.reportedElsewhere && data.evidence.reportedToIsOther && <Input label="Sebutkan pihak lainnya" value={data.evidence.reportedToOther} error={errors.reportedTo} onChange={(e) => setNested('evidence', 'reportedToOther', e.target.value)} />}<Textarea label="Harapan terhadap penanganan" value={data.evidence.expectation} onChange={(e) => setNested('evidence', 'expectation', e.target.value)} /></div>

      <div style={{ marginTop: 16 }}><b>Berkas bukti</b><p style={{ color: 'var(--muted)', margin: '4px 0 8px' }}>Dokumen/foto. Minimal satu bukti secara keseluruhan: berkas atau tautan video.</p><FileUpload files={data.evidence.files} error={errors.files} onChange={(files) => setNested('evidence', 'files', files)} /></div></>}

    {step === 6 && <><h2>Langkah 6: Persetujuan</h2><div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 8, padding: 16, marginBottom: 16 }}>Saya menyatakan bahwa data dan bukti yang saya sampaikan adalah benar.</div><Checkbox label="Saya menyetujui pernyataan di atas" checked={data.consent} onChange={(e) => { setData((c) => ({ ...c, consent: e.target.checked, consentVersion: '1.0' })) }} /><TurnstileWidget siteKey={captchaSiteKey} resetSignal={captchaReset} onToken={setCaptchaToken} onExpire={() => setCaptchaToken('')} />{errors.captcha && <div className="error-text" role="alert">{errors.captcha}</div>}{errors.consent && <div className="error-text" role="alert">{errors.consent}</div>}{errors.submit && <div className="error-text" role="alert">{errors.submit}</div>}</>}

    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, borderTop: '1px solid var(--border)', paddingTop: 20 }}><Button variant="outline" onClick={() => step === 1 ? navigate('/') : setStep(step - 1)}>Kembali</Button>{step < 6 ? <Button onClick={next}>Lanjut</Button> : <Button onClick={submit} disabled={loading}>{loading ? 'Mengirim...' : 'Kirim Laporan'}</Button>}</div>
  </div></section>
}
