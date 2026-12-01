import type { Coordinates, Tree } from '../../models'

export function findScannedTree(value: string, trees: Tree[]) {
  let id = value.trim()
  try {
    const { hash } = new URL(id)
    const route = hash.match(/^#\/trees\/([^/?#]+)(?:\?.*)?$/)
    if (route) id = decodeURIComponent(route[1])
  } catch {
    // An individual tree ID is also a valid QR payload.
  }
  return trees.find(tree => tree.id.toLowerCase() === id.toLowerCase())
}

export function getDemoCoordinates(coords: Coordinates): Coordinates {
  return {
    lat: Math.round((coords.lat + 0.000018) * 1e6) / 1e6,
    lng: Math.round((coords.lng - 0.000025) * 1e6) / 1e6,
  }
}

export function requestCoordinates(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation unavailable'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    )
  })
}

export async function preparePhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const photo = new Image()
    photo.src = url
    await photo.decode()

    const scale = Math.min(1, 1400 / Math.max(photo.naturalWidth, photo.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale))

    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image conversion unavailable')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(photo, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        blob => blob ? resolve(blob) : reject(new Error('Image conversion failed')),
        'image/jpeg',
        0.83,
      )
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}
