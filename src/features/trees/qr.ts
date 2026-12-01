import QRCode from 'qrcode'

export function treeQrUrl(treeId: string) {
  const url = new URL(import.meta.env.BASE_URL, window.location.href)
  url.search = ''
  url.hash = `/trees/${encodeURIComponent(treeId)}`
  return url.href
}

const qrCache = new Map<string, Promise<string>>()

export function generateTreeQr(treeId: string) {
  const url = treeQrUrl(treeId)
  const cached = qrCache.get(url)
  if (cached) return cached

  const result = QRCode.toDataURL(url, {
    errorCorrectionLevel: 'M',
    width: 360,
    margin: 3,
    color: { dark: '#17372b', light: '#ffffff' },
  }).catch((error: unknown) => {
    qrCache.delete(url)
    throw error
  })
  qrCache.set(url, result)
  return result
}

export function downloadQr(treeCode: string, dataUrl: string) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `${treeCode}-QR.png`
  link.click()
}
