const salt = new Uint8Array([35, 19, 86, 234, 66, 51, 139, 107, 13, 97, 208, 151, 93, 209, 244, 20])
const verifier = 'cc80c76c1c5a06fa0b5ecb40f4a3116027ab9814597503cfc1fca03575ff4e1e'

// This browser-side check provides a demo prompt. It does not authorize access to private data.
export async function verifyOwnerPassword(password: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'],
  )
  const digest = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 200_000,
  }, key, 256)
  const candidate = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  return candidate === verifier
}
