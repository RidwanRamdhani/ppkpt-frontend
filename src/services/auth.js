import { apiRequest } from './apiClient'
import { mockResponse } from './mock'

const useMock = import.meta.env.VITE_USE_MOCK !== 'false'

function normalizeUser(user) {
  return {
    ...user,
    id: String(user.id),
    mustChangePassword: Boolean(user.must_change_password ?? user.mustChangePassword),
    totpEnabled: Boolean(user.totp_enabled ?? user.totpEnabled),
    teamName: user.role === 'SATGAS' ? user.name : undefined,
  }
}

export async function login(credentials) {
  if (useMock) {
    const role = credentials.username.toLowerCase().includes('pejabat') ? 'PEJABAT' : 'SATGAS'
    return mockResponse({
      role,
      user: {
        name: credentials.username,
        id: role === 'SATGAS' ? 'satgas-a' : 'pejabat-1',
        teamName: role === 'SATGAS' ? 'Satgas A' : undefined,
      },
      mustChangePassword: credentials.password === 'GantiPassword123!',
    }, 450)
  }
  const result = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: credentials.username, password: credentials.password }),
  })
  if (result.mfa_required) {
    return {
      mfaRequired: true,
      enrollmentRequired: Boolean(result.enrollment_required),
    }
  }
  const user = normalizeUser(result.user)
  return { role: user.role, user, mustChangePassword: user.mustChangePassword }
}

export async function getCurrentUser() {
  if (useMock) return mockResponse(null)
  const result = await apiRequest('/api/auth/me')
  const user = normalizeUser(result.user)
  return { role: user.role, user, mustChangePassword: user.mustChangePassword }
}

export async function setupMFA() {
  if (useMock) throw new Error('Penyiapan MFA memerlukan koneksi backend.')
  const result = await apiRequest('/api/auth/2fa/setup', { method: 'POST' })
  return { secret: result.secret, otpauthUrl: result.otpauth_url }
}

export async function enableMFA(payload) {
  if (useMock) return mockResponse({ user: null, recoveryCodes: [] })
  const result = await apiRequest('/api/auth/2fa/enable', {
    method: 'POST',
    body: JSON.stringify({ code: payload.code }),
  })
  const user = normalizeUser(result.user)
  return {
    role: user.role,
    user,
    mustChangePassword: user.mustChangePassword,
    recoveryCodes: result.recovery_codes || [],
  }
}

export async function verifyMFA(payload) {
  if (useMock) return mockResponse({ role: 'SATGAS', user: { role: 'SATGAS' }, mustChangePassword: false })
  const body = payload.recoveryCode
    ? { recovery_code: payload.recoveryCode }
    : { code: payload.code }
  const result = await apiRequest('/api/auth/2fa/verify', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  const user = normalizeUser(result.user)
  return { role: user.role, user, mustChangePassword: user.mustChangePassword }
}

export async function logout() {
  if (useMock) return mockResponse({ ok: true })
  return apiRequest('/api/auth/logout', { method: 'POST' })
}
export async function changePassword(payload) {
  if (useMock) return mockResponse({ ok: true })
  return apiRequest('/api/auth/password', {
    method: 'PUT',
    body: JSON.stringify({ current_password: payload.currentPassword, new_password: payload.newPassword }),
  })
}
