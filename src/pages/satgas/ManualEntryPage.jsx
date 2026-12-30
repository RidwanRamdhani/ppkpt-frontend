import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import FileUpload from '../../components/ui/FileUpload'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { useViolationCatalog } from '../../hooks/useViolationCatalog'
import { createCase } from '../../services/cases'

const newRowId = () => (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `row-${Date.now()}-${Math.random().toString(16).slice(2)}`)

const initialForm = {
  channel: '', receivedAt: '', receivedBy: '', sourceUnit: '',
  reporterIdentityHidden: false, reporterName: '', reporterAge: '', reporterGender: '', reporterStatus: '', reporterInstitution: '', reporterContact: '', reporterEmail: '',
  victimName: '', victimGender: '', victimStatus: '', victimFaculty: '', victimContact: '',
  perpetratorName: '', perpetratorIdentity: '', perpetratorFaculty: '', perpetratorContact: '',
  incidentDate: '', incidentLocation: '', incidentDescription: '', violationTypes: [],
  evidenceLinks: [],
  witnesses: [],
  officerNote: '', assignToMe: false, evidences: [],
}

export default function ManualEntryPage() {
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const violations = useViolationCatalog()

  function update(key, value) { setForm((current) => ({ ...current, [key]: value })) }
  function updateRow(key, index, field, value) {
    setForm((current) => ({ ...current, [key]: current[key].map((row, i) => i === index ? { ...row, [field]: value } : row) }))
  }
  function addRow(key, factory) { setForm((current) => ({ ...current, [key]: [...current[key], factory()] })) }
  function removeRow(key, index, minimum = 0) {
    setForm((current) => current[key].length <= minimum ? current : { ...current, [key]: current[key].filter((_, i) => i !== index) })
  }

  async function submit(event) {
    event.preventDefault()
    const nextErrors = {}
    if (!form.channel) nextErrors.channel = 'Pilih kanal laporan'
    if (form.channel === 'Rujukan unit' && !form.sourceUnit.trim()) nextErrors.sourceUnit = 'Unit / pihak perujuk wajib diisi untuk kanal rujukan unit.'
    if (!form.receivedAt) nextErrors.receivedAt = 'Tanggal diterima wajib diisi'
    if (!form.receivedBy.trim()) nextErrors.receivedBy = 'Petugas penerima wajib diisi'
    if (!form.reporterName.trim()) nextErrors.reporterName = 'Nama pelapor wajib diisi untuk pencatatan rahasia'
    if (!form.reporterAge || Number(form.reporterAge) < 15 || Number(form.reporterAge) > 100) nextErrors.reporterAge = 'Masukkan usia antara 15 sampai 100 tahun'
    if (!form.reporterGender) nextErrors.reporterGender = 'Pilih jenis kelamin pelapor'
    if (!form.reporterStatus) nextErrors.reporterStatus = 'Pilih status pelapor'
    if (!form.reporterInstitution.trim()) nextErrors.reporterInstitution = 'Institusi pelapor wajib diisi'
    if (!form.reporterContact.trim()) nextErrors.reporterContact = 'Nomor WhatsApp pelapor wajib diisi'
    if (!form.victimName.trim()) nextErrors.victimName = 'Nama korban wajib diisi'
    if (!form.perpetratorName.trim()) nextErrors.perpetratorName = 'Nama atau identifikasi terlapor wajib diisi'
    if (!form.incidentDate) nextErrors.incidentDate = 'Tanggal kejadian wajib diisi'
    if (!form.incidentLocation.trim()) nextErrors.incidentLocation = 'Lokasi wajib diisi'
    if (!form.incidentDescription.trim()) nextErrors.incidentDescription = 'Uraian kejadian wajib diisi'
    if (!form.violationTypes.length) nextErrors.violationTypes = 'Pilih minimal satu jenis dugaan'
    if (form.witnesses.some((witness) => !witness.name.trim())) nextErrors.witnesses = 'Nama saksi wajib diisi pada setiap baris'
    if (form.evidenceLinks.some((link) => link.url && !/^https?:\/\/[^\s]+$/i.test(link.url.trim()))) nextErrors.evidenceLinks = 'Tautan bukti harus diawali http:// atau https://'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setLoading(true)
    try {
      const saved = await createCase({
        channel: form.channel,
        receivedAt: form.receivedAt,
        receivedBy: form.receivedBy,
        sourceUnit: form.sourceUnit.trim(),
        reporter: {
          identityHidden: form.reporterIdentityHidden,
          name: form.reporterName,
          age: form.reporterAge,
          gender: form.reporterGender,
          status: form.reporterStatus,
          institution: form.reporterInstitution,
          contact: form.reporterContact,
          email: form.reporterEmail,
        },
        victim: { name: form.victimName, gender: form.victimGender, status: form.victimStatus, faculty: form.victimFaculty, contact: form.victimContact },
        perpetrator: { name: form.perpetratorName, identity: form.perpetratorIdentity, faculty: form.perpetratorFaculty, contact: form.perpetratorContact },
        incidents: [{ dateStart: form.incidentDate, location: form.incidentLocation, description: form.incidentDescription }],
        violationTypes: form.violationTypes,
        evidenceLinks: form.evidenceLinks.filter((link) => link.url).map((link) => ({ url: link.url, note: link.note })),
        witnesses: form.witnesses.filter((witness) => witness.name).map((witness) => ({ name: witness.name, contact: witness.contact, involvement: witness.involvement, note: witness.note })),
        officerNote: form.officerNote,
        assignToMe: form.assignToMe,
        evidences: form.evidences,
      })
      setResult(saved)
      setErrors({})
    } catch (error) {
      const fieldMap = {
        channel: 'channel',
        referral_unit: 'sourceUnit',
        received_at: 'receivedAt',
        'reporter.name': 'reporterName',
        'reporter.age': 'reporterAge',
        'reporter.gender': 'reporterGender',
        'reporter.category': 'reporterStatus',
        'reporter.institution': 'reporterInstitution',
        'reporter.phone': 'reporterContact',
        'reporter.email': 'reporterEmail',
        'victim.name': 'victimName',
        'victim.gender': 'victimGender',
        'victim.category': 'victimStatus',
        'victim.faculty': 'victimFaculty',
        'victim.contact': 'victimContact',
        'accused[0].name': 'perpetratorName',
        'accused[0].id_number': 'perpetratorIdentity',
        'accused[0].faculty': 'perpetratorFaculty',
        'accused[0].contact': 'perpetratorContact',
        'incidents[0].date_start': 'incidentDate',
        'incidents[0].location': 'incidentLocation',
        'incidents[0].description': 'incidentDescription',
        violation_types: 'violationTypes',
        evidence_links: 'evidenceLinks',
        witnesses: 'witnesses',
        evidences: 'submit',
      }
      const nextErrors = {}
      const details = []
      for (const [field, message] of Object.entries(error.fields || {})) {
        const target = fieldMap[field] || fieldMap[field.replace(/\[\d+\]/g, '[0]')] || 'submit'
        nextErrors[target] = message
        details.push(message)
      }
      const baseMessage = error.message || 'Laporan manual gagal disimpan.'
      nextErrors.submit = details.length > 0 ? `${baseMessage} ${details.join(' ')}` : baseMessage
      setErrors(nextErrors)
    } finally { setLoading(false) }
  }

  function reset() { setForm(initialForm); setErrors({}); setResult(null) }

  const grid = 'report-grid'
  const identityStatuses = ['Mahasiswa', 'Dosen', 'Tenaga kependidikan', 'Lainnya']

  if (result) return <section style={{ maxWidth: 720, margin: '32px auto' }}><div className="card" style={{ padding: 'clamp(20px, 5vw, 32px)', textAlign: 'center' }}><h1 style={{ fontSize: 28, margin: '0 0 12px' }}>Laporan manual tersimpan</h1><p style={{ color: 'var(--muted)' }}>Berikan kode tiket dan PIN ini kepada pelapor agar dapat memantau status.</p><div className="manual-result-codes"><div className="card" style={{ padding: 16 }}><span style={{ color: 'var(--muted)' }}>Kode tiket</span><strong>{result.caseNumber}</strong></div><div className="card" style={{ padding: 16 }}><span style={{ color: 'var(--muted)' }}>PIN</span><strong>{result.pin}</strong></div></div><div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 20, flexWrap: 'wrap' }}><Button variant="outline" onClick={reset}>Input laporan lain</Button><Link className="btn btn-primary" to="/satgas/kasus" style={{ textDecoration: 'none' }}>Kembali ke daftar kasus</Link></div></div></section>

  return <div style={{ display: 'grid', gap: 18 }}>
    <header><h1 style={{ fontSize: 28, margin: 0 }}>Input Manual</h1><p style={{ color: 'var(--muted)', marginTop: 4 }}>Untuk laporan yang masuk lewat hotline, tatap muka, atau rujukan unit.</p></header>
    <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
      <section className="card manual-section"><h2>1. Sumber laporan</h2><div className={grid}><Select label="Kanal masuk *" id="manual-channel" value={form.channel} error={errors.channel} onChange={(e) => update('channel', e.target.value)}><option value="">Pilih kanal</option>{['Hotline', 'Tatap muka', 'Rujukan unit'].map((value) => <option key={value}>{value}</option>)}</Select><Input label="Tanggal diterima *" id="received-at" type="date" value={form.receivedAt} error={errors.receivedAt} onChange={(e) => update('receivedAt', e.target.value)} /><Input label="Petugas penerima *" id="received-by" placeholder="Nama petugas" value={form.receivedBy} error={errors.receivedBy} onChange={(e) => update('receivedBy', e.target.value)} /><Input label="Unit / pihak perujuk (jika rujukan)" id="source-unit" placeholder="Contoh: Fakultas Informatika" value={form.sourceUnit} error={errors.sourceUnit} onChange={(e) => update('sourceUnit', e.target.value)} /></div></section>

      <section className="card manual-section"><h2>2. Pelapor</h2><Checkbox label="Rahasiakan identitas pelapor dari tampilan kasus" checked={form.reporterIdentityHidden} onChange={(e) => update('reporterIdentityHidden', e.target.checked)} /><p className="muted-copy">Identitas tetap dicatat dengan akses terbatas agar laporan bisa ditangani.</p><div className={grid}><Input label="Nama pelapor *" id="reporter-name" value={form.reporterName} error={errors.reporterName} onChange={(e) => update('reporterName', e.target.value)} /><Input label="Usia *" id="reporter-age" type="number" min="15" max="100" value={form.reporterAge} error={errors.reporterAge} onChange={(e) => update('reporterAge', e.target.value)} /><Select label="Jenis kelamin *" id="reporter-gender" value={form.reporterGender} error={errors.reporterGender} onChange={(e) => update('reporterGender', e.target.value)}><option value="">Pilih</option><option>Perempuan</option><option>Laki-laki</option><option>Lainnya</option></Select><Select label="Status *" id="reporter-status" value={form.reporterStatus} error={errors.reporterStatus} onChange={(e) => update('reporterStatus', e.target.value)}><option value="">Pilih status</option>{identityStatuses.map((value) => <option key={value}>{value}</option>)}</Select><Input label="Institusi *" id="reporter-institution" value={form.reporterInstitution} error={errors.reporterInstitution} onChange={(e) => update('reporterInstitution', e.target.value)} /><Input label="Nomor WhatsApp *" id="reporter-contact" placeholder="08..." value={form.reporterContact} error={errors.reporterContact} onChange={(e) => update('reporterContact', e.target.value)} /><Input label="Email (opsional)" id="reporter-email" type="email" value={form.reporterEmail} onChange={(e) => update('reporterEmail', e.target.value)} /></div></section>

      <section className="card manual-section"><h2>3. Korban</h2><div className={grid}><Input label="Nama korban *" id="victim-name" value={form.victimName} error={errors.victimName} onChange={(e) => update('victimName', e.target.value)} /><Select label="Jenis kelamin" id="victim-gender" value={form.victimGender} onChange={(e) => update('victimGender', e.target.value)}><option value="">Pilih</option><option>Perempuan</option><option>Laki-laki</option><option>Lainnya</option></Select><Select label="Status" id="victim-status" value={form.victimStatus} onChange={(e) => update('victimStatus', e.target.value)}><option value="">Pilih status</option>{identityStatuses.map((value) => <option key={value}>{value}</option>)}</Select><Input label="Fakultas / unit" id="victim-faculty" value={form.victimFaculty} onChange={(e) => update('victimFaculty', e.target.value)} /><Input label="Nomor kontak" id="victim-contact" value={form.victimContact} onChange={(e) => update('victimContact', e.target.value)} /></div></section>

      <section className="card manual-section"><h2>4. Terlapor</h2><p style={{ color: 'var(--muted)', margin: '-8px 0 16px' }}>Isi nama atau identifikasi yang diketahui; data identitas lain boleh tidak lengkap.</p><div className={grid}><Input label="Nama / identifikasi terlapor *" id="perpetrator-name" value={form.perpetratorName} error={errors.perpetratorName} onChange={(e) => update('perpetratorName', e.target.value)} /><Input label="NIM / NIP / NIK" id="perpetrator-id" value={form.perpetratorIdentity} onChange={(e) => update('perpetratorIdentity', e.target.value)} /><Input label="Fakultas / unit" id="perpetrator-faculty" value={form.perpetratorFaculty} onChange={(e) => update('perpetratorFaculty', e.target.value)} /><Input label="Nomor kontak" id="perpetrator-contact" value={form.perpetratorContact} onChange={(e) => update('perpetratorContact', e.target.value)} /></div></section>

      <section className="card manual-section"><h2>5. Kejadian</h2><div className={grid}><Input label="Tanggal kejadian *" id="incident-date" type="date" value={form.incidentDate} error={errors.incidentDate} onChange={(e) => update('incidentDate', e.target.value)} /><Input label="Lokasi *" id="incident-location" value={form.incidentLocation} error={errors.incidentLocation} onChange={(e) => update('incidentLocation', e.target.value)} /></div><div style={{ marginTop: 16 }}><Textarea label="Uraian kejadian *" id="incident-description" value={form.incidentDescription} error={errors.incidentDescription} onChange={(e) => update('incidentDescription', e.target.value)} /></div><div style={{ marginTop: 12 }}><b>Jenis dugaan kekerasan *</b><div className="manual-checks">{violations.map((item) => <Checkbox key={item.id} label={item.label} checked={form.violationTypes.includes(item.id)} onChange={(e) => update('violationTypes', e.target.checked ? [...form.violationTypes, item.id] : form.violationTypes.filter((value) => value !== item.id))} />)}</div>{errors.violationTypes && <div className="error-text" role="alert">{errors.violationTypes}</div>}</div>

        <p className="muted-copy">Urutan kejadian diambil dari tanggal kejadian dan menjadi dasar berita acara kronologis.</p></section>

      <section className="card manual-section"><h2>6. Bukti, saksi, dan catatan</h2><FileUpload files={form.evidences} onChange={(files) => update('evidences', files)} /><div style={{ marginTop: 16 }}><b>Tautan video bukti (opsional)</b><p className="muted-copy">Gunakan tautan untuk video agar tidak perlu mengunggah berkas besar.</p>{form.evidenceLinks.map((link, index) => <div key={link.id} className={grid} style={{ marginBottom: 10 }}><Input label="URL tautan" placeholder="https://" value={link.url} onChange={(e) => updateRow('evidenceLinks', index, 'url', e.target.value)} /><Input label="Keterangan" value={link.note} onChange={(e) => updateRow('evidenceLinks', index, 'note', e.target.value)} /><Button variant="outline" type="button" style={{ minHeight: 36, padding: '6px 10px', alignSelf: 'end' }} onClick={() => removeRow('evidenceLinks', index)}>Hapus</Button></div>)}{errors.evidenceLinks && <div className="error-text" role="alert">{errors.evidenceLinks}</div>}<Button variant="outline" type="button" onClick={() => addRow('evidenceLinks', () => ({ id: newRowId(), url: '', note: '' }))}>+ Tambah tautan</Button></div>

        <div style={{ marginTop: 16 }}><b>Saksi (opsional)</b>{form.witnesses.map((witness, index) => <div key={witness.id} style={{ marginBottom: 12 }}><div className={grid}><Input label="Nama saksi *" value={witness.name} onChange={(e) => updateRow('witnesses', index, 'name', e.target.value)} /><Input label="Kontak" value={witness.contact} onChange={(e) => updateRow('witnesses', index, 'contact', e.target.value)} /><Input label="Keterlibatan" value={witness.involvement} onChange={(e) => updateRow('witnesses', index, 'involvement', e.target.value)} /></div><div style={{ marginTop: 8 }}><Textarea label="Catatan" value={witness.note} onChange={(e) => updateRow('witnesses', index, 'note', e.target.value)} /></div><Button variant="outline" type="button" style={{ minHeight: 36, padding: '6px 10px', marginTop: 8 }} onClick={() => removeRow('witnesses', index)}>Hapus saksi</Button></div>)}{errors.witnesses && <div className="error-text" role="alert">{errors.witnesses}</div>}<Button variant="outline" type="button" onClick={() => addRow('witnesses', () => ({ id: newRowId(), name: '', contact: '', involvement: '', note: '' }))}>+ Tambah saksi</Button></div>

        <div style={{ marginTop: 16 }}><Textarea label="Catatan petugas" id="officer-note" value={form.officerNote} onChange={(e) => update('officerNote', e.target.value)} /></div><Checkbox label="Saya yang menangani kasus ini" checked={form.assignToMe} onChange={(e) => update('assignToMe', e.target.checked)} />{errors.submit && <div className="error-text" role="alert">{errors.submit}</div>}</section>

      <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 12 }}><Link to="/satgas/kasus" className="btn btn-outline" style={{ textDecoration: 'none' }}>Batal</Link><Button type="submit" disabled={loading}>{loading ? 'Menyimpan...' : 'Simpan laporan'}</Button></div>
    </form>
  </div>
}
