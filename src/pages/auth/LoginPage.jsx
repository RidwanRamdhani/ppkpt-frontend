import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useAuth } from '../../hooks/useAuth'
import {
  changePassword,
  enableMFA,
  login as authLogin,
  setupMFA,
  verifyMFA,
} from '../../services/auth'

function destination(role) {
  if (role === 'SATGAS') return '/satgas/dashboard'
  if (role === 'ADMIN') return '/admin/kasus'
  return '/pejabat/kasus'
}

const RECOVERY_COMPACT = /^[A-Z2-9]{16}$/

// isRecoveryCodeInput mendeteksi tempelan kode pemulihan (16 karakter dari
// alfabet bebas ambigu, boleh berspasi/strip) agar tidak dihancurkan oleh
// pembersihan digit pada kolom TOTP.
function isRecoveryCodeInput(value) {
  const compact = value.replace(/[\s-]/g, '').toUpperCase()
  return RECOVERY_COMPACT.test(compact) && /[A-Z]/.test(compact)
}

function mfaErrorMessage(error) {
  if (error?.status === 429) {
    return 'Terlalu banyak percobaan. Tunggu beberapa saat, lalu masuk ulang.'
  }
  if (error?.status === 401) {
    return 'Kode pemulihan salah atau sudah pernah dipakai. Gunakan kode lain atau masuk ulang.'
  }
  if (error?.code === 'VALIDATION_ERROR' && error.message) return error.message
  return error?.message || 'Verifikasi 2FA gagal.'
}

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pendingSession, setPendingSession] = useState(null)
  const [challenge, setChallenge] = useState(null)
  const [mfaSetup, setMfaSetup] = useState(null)
  const [mfaCode, setMfaCode] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState([])
  const [sessionAfterMFA, setSessionAfterMFA] = useState(null)
  const [error, setError] = useState(useLocation().state?.message || '')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState('')
  const copyTimer = useRef(null)
  const navigate = useNavigate()
  const { login } = useAuth()

  useEffect(() => () => {
    if (copyTimer.current) window.clearTimeout(copyTimer.current)
  }, [])

  async function copyValue(value, key) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const area = document.createElement('textarea')
        area.value = value
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        document.body.removeChild(area)
      }
      setError('')
      setCopied(key)
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(''), 2000)
    } catch {
      setError('Nilai gagal disalin. Pilih dan salin teksnya secara manual.')
    }
  }

  function finishLogin(result) {
    if (result.mustChangePassword) {
      setPendingSession(result)
      setChallenge(null)
      setMfaSetup(null)
      return
    }
    login(result.role, result.user)
    navigate(destination(result.role), { replace: true })
  }

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const result = await authLogin({ username, password })
      if (result.mfaRequired) {
        if (result.enrollmentRequired) {
          const setup = await setupMFA()
          setMfaSetup(setup)
        } else {
          setMfaSetup(null)
        }
        setMfaCode('')
        setChallenge(result)
        return
      }
      finishLogin(result)
    } catch (submitError) {
      setError(submitError.status === 423 ? 'Akun terkunci sementara' : submitError.message)
    } finally {
      setLoading(false)
    }
  }

  async function submitMFA(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    const code = mfaCode.trim()
    const recovery = recoveryCode.trim()
    try {
      let result
      if (challenge.enrollmentRequired) {
        result = await enableMFA({ code })
      } else {
        if (code && recovery) {
          setError('Isi salah satu saja: kode authenticator atau kode pemulihan.')
          return
        }
        if (!code && !recovery) {
          setError('Masukkan kode authenticator atau kode pemulihan.')
          return
        }
        result = await verifyMFA(recovery ? { recoveryCode: recovery } : { code })
      }
      if (result.recoveryCodes?.length) {
        setRecoveryCodes(result.recoveryCodes)
        setSessionAfterMFA(result)
        setChallenge(null)
        return
      }
      finishLogin(result)
    } catch (submitError) {
      setError(mfaErrorMessage(submitError))
    } finally {
      setLoading(false)
    }
  }

  function handleMFACodeInput(event) {
    const value = event.target.value
    if (!challenge?.enrollmentRequired && isRecoveryCodeInput(value)) {
      setRecoveryCode(value.trim())
      setMfaCode('')
      return
    }
    setMfaCode(value.replace(/\D/g, '').slice(0, 6))
  }

  function downloadRecoveryCodes() {
    const content = [
      'Kode pemulihan PPKPT',
      'Setiap kode hanya dapat dipakai satu kali. Simpan di tempat aman.',
      '',
      ...recoveryCodes,
      '',
    ].join('\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'ppkpt-kode-pemulihan.txt'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  async function submitNewPassword(event) {
    event.preventDefault()
    setError('')
    if (newPassword.length < 12) {
      setError('Password baru minimal 12 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password tidak sama.')
      return
    }
    setLoading(true)
    try {
      await changePassword({ currentPassword: password, newPassword })
      login(pendingSession.role, { ...pendingSession.user, mustChangePassword: false })
      navigate(destination(pendingSession.role), { replace: true })
    } catch (submitError) {
      setError(submitError.message || 'Password gagal diperbarui.')
    } finally {
      setLoading(false)
    }
  }

  function continueAfterMFA() {
    const result = sessionAfterMFA
    setRecoveryCodes([])
    setSessionAfterMFA(null)
    finishLogin(result)
  }

  const isChangingPassword = Boolean(pendingSession)
  const isVerifyingMFA = Boolean(challenge)
  const title = recoveryCodes.length
    ? 'Simpan kode pemulihan'
    : isChangingPassword
      ? 'Ganti password'
      : isVerifyingMFA
        ? challenge.enrollmentRequired ? 'Aktifkan 2FA' : 'Verifikasi 2FA'
        : 'Masuk petugas'

  return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
    <form
      className="card"
      onSubmit={recoveryCodes.length ? (event) => { event.preventDefault(); continueAfterMFA() } : isChangingPassword ? submitNewPassword : isVerifyingMFA ? submitMFA : submit}
      style={{ width: 'min(420px, 100%)', padding: 28 }}
    >
      <div style={{ color: 'var(--accent)', fontWeight: 800, marginBottom: 18 }}>Satgas PPKPT</div>
      <h1 style={{ fontSize: 26, margin: '0 0 24px' }}>{title}</h1>
      {error && <div className="error-text" role="alert" style={{ marginBottom: 12 }}>{error}</div>}

      {recoveryCodes.length > 0 ? <>
        <p>Simpan kode ini di tempat aman. Setiap kode hanya dapat digunakan satu kali.</p>
        <pre className="card" style={{ padding: 16, whiteSpace: 'pre-wrap', userSelect: 'all' }}>{recoveryCodes.join('\n')}</pre>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <Button variant="outline" onClick={() => copyValue(recoveryCodes.join('\n'), 'recovery')}>{copied === 'recovery' ? 'Kode tersalin' : 'Salin semua kode'}</Button>
          <Button variant="outline" onClick={downloadRecoveryCodes}>Unduh sebagai berkas</Button>
        </div>
        <Button type="submit" style={{ width: '100%', marginTop: 18 }}>Saya sudah menyimpan kode</Button>
      </> : isChangingPassword ? <>
        <p style={{ color: 'var(--muted)', marginBottom: 16 }}>Buat password baru minimal 12 karakter untuk melanjutkan.</p>
        <Input label="Password baru" id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
        <div style={{ marginTop: 16 }}><Input label="Konfirmasi password baru" id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></div>
        <Button type="submit" style={{ width: '100%', marginTop: 18 }} disabled={loading}>{loading ? 'Memuat...' : 'Simpan password'}</Button>
      </> : isVerifyingMFA ? <>
        {challenge.enrollmentRequired && mfaSetup && <div className="notice-box" style={{ marginBottom: 16 }}>
          <p>Pindai kode QR berikut dengan aplikasi authenticator, lalu masukkan kode 6 digit yang muncul.</p>
          {mfaSetup.otpauthUrl && <div style={{ display: 'flex', justifyContent: 'center', margin: '12px 0', padding: 12, background: 'white', border: '1px solid var(--border)', borderRadius: 8 }}>
            <QRCodeSVG value={mfaSetup.otpauthUrl} size={168} level="M" marginSize={2} title="QR pendaftaran authenticator" />
          </div>}
          <p style={{ marginBottom: 6 }}>Tidak bisa memindai? Masukkan kunci ini secara manual:</p>
          <strong style={{ display: 'block', wordBreak: 'break-all', marginBottom: 10 }}>{mfaSetup.secret}</strong>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="outline" onClick={() => copyValue(mfaSetup.secret, 'secret')}>{copied === 'secret' ? 'Kunci tersalin' : 'Salin kunci setup'}</Button>
            {mfaSetup.otpauthUrl && <Button variant="outline" onClick={() => copyValue(mfaSetup.otpauthUrl, 'uri')}>{copied === 'uri' ? 'Tautan tersalin' : 'Salin tautan otpauth'}</Button>}
          </div>
        </div>}
        <Input label="Kode authenticator" id="mfa-code" inputMode="numeric" autoComplete="one-time-code" value={mfaCode} onChange={handleMFACodeInput} placeholder="6 digit atau tempel kode pemulihan" required />
        {!challenge.enrollmentRequired && <div style={{ marginTop: 16 }}><Input label="Atau kode pemulihan" id="recovery-code" autoComplete="one-time-code" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" /></div>}
        <Button type="submit" style={{ width: '100%', marginTop: 18 }} disabled={loading}>{loading ? 'Memeriksa...' : challenge.enrollmentRequired ? 'Aktifkan 2FA' : 'Verifikasi'}</Button>
      </> : <>
        <Input label="Nama pengguna atau email" id="username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
        <div style={{ marginTop: 16 }}><Input label="Password" id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
        <Button type="submit" style={{ width: '100%', marginTop: 18 }} disabled={loading}>{loading ? 'Memuat...' : 'Masuk'}</Button>
        <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 16 }}>Akun dibuat oleh pengelola sistem.</p>
      </>}
    </form>
  </div>
}
