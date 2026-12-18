const BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers)
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (options.body != null && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  })

  let payload = null
  if (response.status !== 204) {
    try { payload = await response.json() } catch { payload = null }
  }

  if (!response.ok) {
    // Backend mengirim {"error":{"code","message","fields"}}.
    const detail = payload?.error ?? payload
    const error = new Error(detail?.message || 'Terjadi kesalahan pada sistem')
    error.status = response.status
    error.code = detail?.code
    error.fields = detail?.fields || null
    error.payload = payload
    throw error
  }
  return payload
}

export function normalizeError(error) {
  return { status: error?.status || 500, message: error?.message || 'Terjadi kesalahan pada sistem' }
}

// apiRequestBlob dipakai untuk respons berkas (mis. PDF surat tugas). Respons
// sukses dikembalikan sebagai Blob; respons gagal tetap dibaca sebagai JSON
// error backend agar pesan dan field error sama dengan apiRequest.
export async function apiRequestBlob(path, options = {}) {
  const headers = new Headers(options.headers)
  if (options.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  })

  if (!response.ok) {
    let payload = null
    try { payload = await response.json() } catch { payload = null }
    const detail = payload?.error ?? payload
    const error = new Error(detail?.message || 'Terjadi kesalahan pada sistem')
    error.status = response.status
    error.code = detail?.code
    error.fields = detail?.fields || null
    error.payload = payload
    throw error
  }
  return response.blob()
}
