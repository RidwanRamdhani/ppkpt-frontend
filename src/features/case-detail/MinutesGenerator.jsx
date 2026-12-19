import { useEffect, useRef, useState } from 'react'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import Textarea from '../../components/ui/Textarea'
import { getMinutesDraft, previewMinutes } from '../../services/cases'

// Isian identitas sesuai template "[Draft] BAP Kasus.docx".
const personFields = [
  ['name', 'Nama Lengkap'],
  ['gender', 'Jenis Kelamin'],
  ['id_number', 'NIM/NIP/NIK'],
  ['unit', 'Jurusan/Fakultas/Unit Kerja'],
  ['relation', null], // label tergantung pihak
  ['campus', 'Asal Kampus'],
  ['phone', 'Nomor WA'],
  ['birth', 'Tempat, Tanggal Lahir'],
]

const emptyPerson = { name: '', gender: '', id_number: '', unit: '', relation: '', campus: '', phone: '', birth: '' }

// emptyClass menandai isian wajib yang masih kosong agar mudah dilengkapi.
function emptyClass(value) {
  return String(value ?? '').trim() === '' ? 'minutes-empty' : ''
}

// countEmpty menghitung isian wajib yang masih kosong (sama dengan aturan
// wajib backend, termasuk kejadian dan pihak yang dihubungi bila relevan).
function countEmpty(form) {
  if (!form) return 0
  const personKeys = (withRelation) => personFields.map(([key]) => key).filter((key) => key !== 'relation' || withRelation)
  let empty = 0
  const add = (value) => { if (String(value ?? '').trim() === '') empty += 1 }
  ;['subject', 'violence_types', 'evidence_types', 'evidence_note', 'efforts', 'expectation', 'reporter_name', 'author', 'acknowledged_by', 'attachments'].forEach((key) => add(form[key]))
  personKeys(true).forEach((key) => add(form.reporter?.[key]))
  ;(form.accused || []).forEach((person) => personKeys(false).forEach((key) => add(person[key])))
  ;(form.victims || []).forEach((person) => personKeys(true).forEach((key) => add(person[key])))
  const incidents = form.incidents || []
  if (incidents.length === 0) empty += 1
  incidents.forEach((incident) => { ['date_start', 'location', 'description'].forEach((key) => add(incident[key])) })
  if (form.reported_elsewhere) add(form.reported_to)
  return empty
}

function PersonFields({ prefix, person, relationLabel, errors, onChange }) {
  return (
    <div className="staff-form-grid">
      {personFields.map(([key, label]) => {
        if (key === 'relation' && !relationLabel) return null
        return (
          <Input
            key={key}
            className={emptyClass(person[key])}
            id={`${prefix}-${key}`}
            label={`${key === 'relation' ? relationLabel : label} *`}
            value={person[key] || ''}
            placeholder={key === 'birth' ? 'mis. Bandung, 1 Januari 2004' : undefined}
            maxLength={200}
            error={errors[`${prefix}.${key}`]}
            onChange={(event) => onChange({ ...person, [key]: event.target.value })}
          />
        )
      })}
    </div>
  )
}

function PeopleSection({ title, noun, prefix, list, relationLabel, errors, onChange }) {
  return (
    <fieldset className="assign-fieldset">
      <legend>{title}</legend>
      {list.length === 0 && <p className="staff-note" style={{ marginBottom: 12 }}>Belum ada data {noun.toLowerCase()} di kasus ini. Tambahkan minimal satu {noun.toLowerCase()}.</p>}
      {list.map((person, index) => (
        <div className="minutes-person" key={index}>
          {list.length > 1 && <h4>{noun} {index + 1}</h4>}
          <PersonFields
            prefix={`${prefix}.${index}`}
            person={person}
            relationLabel={relationLabel}
            errors={errors}
            onChange={(next) => onChange(list.map((item, i) => (i === index ? next : item)))}
          />
          <Button variant="outline" onClick={() => onChange(list.filter((_, i) => i !== index))} style={{ marginTop: 10 }}>Hapus {noun.toLowerCase()}</Button>
        </div>
      ))}
      <Button variant="outline" onClick={() => onChange([...list, { ...emptyPerson }])} disabled={list.length >= 10}>+ Tambah {noun.toLowerCase()}</Button>
      {errors[prefix] && <div className="error-text" role="alert">{errors[prefix]}</div>}
    </fieldset>
  )
}

// MinutesGenerator membuat Berita Acara Pengaduan dari data kasus: draf diisi
// otomatis oleh backend, Satgas melengkapi data yang tidak tersimpan di
// sistem, mempratinjau PDF, lalu menyimpannya sebagai berkas BAI.
export default function MinutesGenerator({ caseId, caseNumber, onSave, onClose }) {
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [step, setStep] = useState('form')
  const [previewUrl, setPreviewUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const modalRef = useRef(null)

  const [reloading, setReloading] = useState(false)

  useEffect(() => {
    let active = true
    getMinutesDraft(caseId)
      .then((draft) => { if (active) setForm(draft) })
      .catch((loadError) => { if (active) setError(loadError.message || 'Data berita acara gagal dimuat.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [caseId])

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])
  useEffect(() => { modalRef.current?.scrollTo({ top: 0 }) }, [step])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !busy) onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [busy, onClose])

  // reloadFromCase menyusun ulang draf dari data kasus terbaru, mengabaikan
  // isian berita acara terakhir yang tersimpan.
  async function reloadFromCase() {
    setReloading(true)
    setError('')
    setFieldErrors({})
    try {
      setForm(await getMinutesDraft(caseId, { fresh: true }))
    } catch (loadError) {
      setError(loadError.message || 'Data kasus gagal dimuat.')
    } finally {
      setReloading(false)
    }
  }

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function setIncident(index, key, value) {
    setForm((current) => ({
      ...current,
      incidents: current.incidents.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }))
  }

  function addIncident() {
    setForm((current) => ({
      ...current,
      incidents: [...current.incidents, { date_start: '', date_end: '', time: '', location: '', description: '' }],
    }))
  }

  function removeIncident(index) {
    setForm((current) => current.incidents.length <= 1
      ? current
      : { ...current, incidents: current.incidents.filter((_, i) => i !== index) })
  }

  async function generate(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setFieldErrors({})
    try {
      const blob = await previewMinutes(caseId, form)
      setPreviewUrl(URL.createObjectURL(blob))
      setStep('preview')
    } catch (previewError) {
      setError(previewError.message || 'Berita acara gagal dibuat.')
      setFieldErrors(previewError.fields || {})
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    setBusy(true)
    setError('')
    const ok = await onSave(form)
    setBusy(false)
    if (ok) onClose()
  }

  const field = (key, label, props = {}, required = true) => (
    <Input id={`minutes-${key}`} className={emptyClass(form[key])} label={required ? `${label} *` : label} value={form[key] || ''} maxLength={200} error={fieldErrors[key]} onChange={(event) => set(key, event.target.value)} {...props} />
  )
  const area = (key, label, props = {}, required = true) => (
    <Textarea id={`minutes-${key}`} className={emptyClass(form[key])} label={required ? `${label} *` : label} value={form[key] || ''} maxLength={5000} error={fieldErrors[key]} onChange={(event) => set(key, event.target.value)} {...props} />
  )
  const emptyCount = countEmpty(form)
  const savedAt = form?.saved_at ? new Date(form.saved_at).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

  return (
    <div className="case-modal-backdrop" role="presentation" onClick={() => { if (!busy) onClose() }}>
      <section
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="minutes-dialog-title"
        className={`card admin-assign-modal ${step === 'preview' ? 'admin-assign-modal-wide' : 'minutes-modal'}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-heading">
          <div>
            <h2 id="minutes-dialog-title">{step === 'preview' ? 'Pratinjau Berita Acara' : 'Susun Berita Acara'} — {caseNumber}</h2>
            <p className="staff-note">
              {step === 'preview'
                ? 'Periksa isi berita acara. Setelah disimpan, berkas tercatat sebagai berita acara kasus ini.'
                : 'Data diisi otomatis dari laporan. Lengkapi semua isian wajib sebelum menyusun berita acara.'}
            </p>
          </div>
          <button type="button" className="modal-close" aria-label="Tutup" onClick={onClose} disabled={busy}>×</button>
        </div>

        {loading && <p role="status">Memuat data kasus...</p>}
        {!loading && !form && <div className="case-alert case-alert-error" role="alert">{error || 'Data berita acara tidak tersedia.'}</div>}

        {form && step === 'preview' && (
          <div>
            <div className="letter-preview-frame">
              <iframe title="Pratinjau PDF Berita Acara" src={`${previewUrl}#view=FitH`} />
            </div>
            {error && <div className="case-alert case-alert-error" role="alert" style={{ marginTop: 16 }}>{error}</div>}
            <div className="staff-form-footer">
              <Button variant="outline" onClick={() => setStep('form')} disabled={busy}>Kembali ubah data</Button>
              <a className="btn btn-outline" href={previewUrl} download={`Berita-Acara-Pengaduan-${caseNumber}.pdf`}>Unduh</a>
              <Button onClick={save} disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan Berita Acara'}</Button>
            </div>
          </div>
        )}

        {form && step === 'form' && (
          <form onSubmit={generate} noValidate>
            {savedAt && (
              <div className="case-alert case-alert-info minutes-saved-note">
                <span>Form memakai isian Berita Acara terakhir ({savedAt}), termasuk data yang dilengkapi manual.</span>
                <Button variant="outline" onClick={reloadFromCase} disabled={reloading || busy}>{reloading ? 'Memuat...' : 'Muat ulang dari data kasus'}</Button>
              </div>
            )}
            {emptyCount > 0 && (
              <div className="notice-box minutes-empty-note">
                <strong>{emptyCount} isian wajib belum terisi</strong> (ditandai kuning) — lengkapi sebelum menyusun berita acara.
              </div>
            )}

            <fieldset className="assign-fieldset">
              <legend>Kepala berita acara</legend>
              <div className="staff-form-grid">
                {field('subject', 'Perihal')}
              </div>
              <p className="staff-note" style={{ marginTop: 8 }}>Nomor berita acara diterbitkan otomatis saat disimpan.</p>
            </fieldset>

            <fieldset className="assign-fieldset">
              <legend>1. Identitas Pelapor</legend>
              <PersonFields prefix="reporter" person={form.reporter} relationLabel="Hubungan dengan Korban" errors={fieldErrors} onChange={(next) => set('reporter', next)} />
            </fieldset>

            <PeopleSection title="2. Identitas Terlapor" noun="Terlapor" prefix="accused" list={form.accused} errors={fieldErrors} onChange={(next) => set('accused', next)} />
            <PeopleSection title="3. Identitas Korban" noun="Korban" prefix="victims" list={form.victims} relationLabel="Hubungan dengan Terlapor" errors={fieldErrors} onChange={(next) => set('victims', next)} />

            <fieldset className="assign-fieldset">
              <legend>4. Kronologi Kejadian</legend>
              <p className="staff-note" style={{ marginBottom: 12 }}>Isi tiap kejadian seperti pada form pelaporan; beberapa kejadian ditambahkan satu per satu.</p>
              {form.incidents.map((incident, index) => (
                <div className="minutes-person" key={index}>
                  {form.incidents.length > 1 && <h4>Kejadian {index + 1}</h4>}
                  <div className="staff-form-grid">
                    <Input
                      id={`minutes-incident-${index}-date-start`}
                      type="date"
                      label="Tanggal kejadian *"
                      className={emptyClass(incident.date_start)}
                      value={incident.date_start || ''}
                      error={fieldErrors[`incidents.${index}.date_start`]}
                      onChange={(event) => setIncident(index, 'date_start', event.target.value)}
                    />
                    <Input
                      id={`minutes-incident-${index}-date-end`}
                      type="date"
                      label="Sampai tanggal (jika rentang)"
                      value={incident.date_end || ''}
                      error={fieldErrors[`incidents.${index}.date_end`]}
                      onChange={(event) => setIncident(index, 'date_end', event.target.value)}
                    />
                    <Input
                      id={`minutes-incident-${index}-time`}
                      label="Waktu / jam (opsional)"
                      placeholder="mis. sekitar pukul 19.00"
                      value={incident.time || ''}
                      maxLength={200}
                      error={fieldErrors[`incidents.${index}.time`]}
                      onChange={(event) => setIncident(index, 'time', event.target.value)}
                    />
                    <Input
                      id={`minutes-incident-${index}-location`}
                      label="Lokasi *"
                      className={emptyClass(incident.location)}
                      value={incident.location || ''}
                      maxLength={200}
                      error={fieldErrors[`incidents.${index}.location`]}
                      onChange={(event) => setIncident(index, 'location', event.target.value)}
                    />
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <Textarea
                      id={`minutes-incident-${index}-description`}
                      label="Uraian kejadian *"
                      className={emptyClass(incident.description)}
                      value={incident.description || ''}
                      maxLength={5000}
                      error={fieldErrors[`incidents.${index}.description`]}
                      onChange={(event) => setIncident(index, 'description', event.target.value)}
                    />
                  </div>
                  <Button variant="outline" onClick={() => removeIncident(index)} disabled={form.incidents.length <= 1} style={{ marginTop: 10 }}>Hapus kejadian</Button>
                </div>
              ))}
              {fieldErrors.incidents && <div className="error-text" role="alert">{fieldErrors.incidents}</div>}
              <Button variant="outline" onClick={addIncident} disabled={form.incidents.length >= 50}>+ Tambah kejadian</Button>
              <div style={{ marginTop: 14 }}>{field('violence_types', 'Jenis Kekerasan yang Dilakukan')}</div>
            </fieldset>

            <fieldset className="assign-fieldset">
              <legend>5. Bukti yang Dilampirkan</legend>
              {area('evidence_types', 'Jenis Bukti (Chat/Email/Rekaman/Foto, dll)')}
              <div style={{ marginTop: 12 }}>{area('evidence_note', 'Penjelasan Singkat Bukti')}</div>
            </fieldset>

            <fieldset className="assign-fieldset">
              <legend>6. Tindakan yang Telah Dilakukan</legend>
              <Checkbox id="minutes-reported-elsewhere" label="Sudah melapor ke pihak lain" checked={Boolean(form.reported_elsewhere)} onChange={(event) => set('reported_elsewhere', event.target.checked)} />
              {field('reported_to', form.reported_elsewhere ? 'Pihak yang dihubungi' : 'Pihak yang dihubungi (bila sudah melapor)', {}, Boolean(form.reported_elsewhere))}
              <div style={{ marginTop: 12 }}>{area('efforts', 'Upaya yang telah dilakukan pelapor')}</div>
            </fieldset>

            <fieldset className="assign-fieldset">
              <legend>7. Harapan Pelapor</legend>
              {area('expectation', 'Harapan terhadap penanganan kasus')}
            </fieldset>

            <fieldset className="assign-fieldset">
              <legend>8. Pernyataan Pelapor</legend>
              <div className="staff-form-grid">
                {field('reporter_name', 'Nama Pelapor')}
                {field('author', 'Penyusun Berita Acara')}
                {field('acknowledged_by', 'Nama Ketua Satuan Tugas PPKPT')}
              </div>
              <div style={{ marginTop: 12 }}>{area('attachments', 'Lampiran')}</div>
            </fieldset>

            {error && <div className="case-alert case-alert-error" role="alert">{error}</div>}
            <div className="staff-form-footer">
              <Button variant="outline" onClick={onClose} disabled={busy}>Batal</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Membuat berita acara...' : 'Susun Berita Acara'}</Button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
