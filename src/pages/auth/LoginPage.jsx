import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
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
  return role === 'SATGAS' ? '/satgas/dashboard' : '/pejabat/kasus'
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
  const navigate = useNavigate()
  const { login } = useAuth()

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
        setChallenge(result)
        if (result.enrollmentRequired) setMfaSetup(await setupMFA())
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
    try {
      const result = challenge.enrollmentRequired
        ? await enableMFA({ code: mfaCode })
        : await verifyMFA({ code: mfaCode, recoveryCode })
      if (result.recoveryCodes?.length) {
        setRecoveryCodes(result.recoveryCodes)
        setSessionAfterMFA(result)
        setChallenge(null)
        return
      }
      finishLogin(result)
    } catch (submitError) {
      setError(submitError.message || 'Verifikasi 2FA gagal.')
    } finally {
      setLoading(false)
    }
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
        <Button type="submit" style={{ width: '100%', marginTop: 18 }}>Saya sudah menyimpan kode</Button>
      </> : isChangingPassword ? <>
        <p style={{ color: 'var(--muted)', marginBottom: 16 }}>Buat password baru minimal 12 karakter untuk melanjutkan.</p>
        <Input label="Password baru" id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
        <div style={{ marginTop: 16 }}><Input label="Konfirmasi password baru" id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></div>
        <Button type="submit" style={{ width: '100%', marginTop: 18 }} disabled={loading}>{loading ? 'Memuat...' : 'Simpan password'}</Button>
      </> : isVerifyingMFA ? <>
        {challenge.enrollmentRequired && mfaSetup && <div className="notice-box" style={{ marginBottom: 16 }}>
          <p>Tambahkan akun ini ke aplikasi authenticator menggunakan kunci berikut:</p>
          <strong style={{ wordBreak: 'break-all' }}>{mfaSetup.secret}</strong>
          {mfaSetup.otpauthUrl && <p><a href={mfaSetup.otpauthUrl}>Buka tautan setup authenticator</a></p>}
        </div>}
        <Input label="Kode authenticator" id="mfa-code" inputMode="numeric" autoComplete="one-time-code" value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required />
        {!challenge.enrollmentRequired && <div style={{ marginTop: 16 }}><Input label="Atau kode pemulihan" id="recovery-code" autoComplete="one-time-code" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} /></div>}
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
