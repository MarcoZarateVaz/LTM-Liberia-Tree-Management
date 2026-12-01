// A deterministic topographic drawing for the demonstration. It is not a satellite image
// or an approximation of the real landscape at any of the simulated coordinates.
const WIDTH = 1000
const HEIGHT = 640
let terrainImage: string | undefined

function hash(x: number, y: number) {
  const value = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  return ((Math.imul(value ^ (value >>> 13), 1274126177) >>> 0) % 65536) / 65535
}

function noise(x: number, y: number) {
  const left = Math.floor(x)
  const top = Math.floor(y)
  const dx = x - left
  const dy = y - top
  const sx = dx * dx * (3 - 2 * dx)
  const sy = dy * dy * (3 - 2 * dy)
  const north = hash(left, top) * (1 - sx) + hash(left + 1, top) * sx
  const south = hash(left, top + 1) * (1 - sx) + hash(left + 1, top + 1) * sx
  return north * (1 - sy) + south * sy
}

function relief(x: number, y: number) {
  return (
    0.6 * noise(4 * x + 5, 4 * y + 7) +
    0.3 * noise(10 * x + 21, 10 * y + 25) +
    0.1 * noise(23 * x + 31, 23 * y + 34)
  )
}

export function getTerrainImage() {
  if (terrainImage) return terrainImage

  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (!context) return undefined

  const image = context.createImageData(WIDTH, HEIGHT)
  for (let row = 0; row < HEIGHT; row += 1) {
    for (let column = 0; column < WIDTH; column += 1) {
      const x = column / WIDTH
      const y = row / HEIGHT
      const elevation = relief(x, y)
      const grain = hash(column, row) - 0.5
      const hillshade = Math.min(1, Math.max(0, 0.6 + (elevation - relief(x + 0.004, y - 0.004)) * 15))
      const contour = (elevation * 26) % 1 < 0.05 ? 6 : 0
      const light = elevation * 31 + hillshade * 18 + grain * 11 - contour
      const offset = (row * WIDTH + column) * 4
      image.data[offset] = 20 + light
      image.data[offset + 1] = 41 + light
      image.data[offset + 2] = 22 + light * 0.76
      image.data[offset + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)

  const river = new Path2D('M -20,514 C 155,420 152,330 218,292 S 353,271 402,207 S 419,69 478,-18')
  context.lineCap = 'round'
  context.lineWidth = 24
  context.strokeStyle = 'rgba(26,51,36,0.34)'
  context.stroke(river)
  context.lineWidth = 9
  context.strokeStyle = 'rgba(105,145,134,0.35)'
  context.stroke(river)
  context.lineWidth = 2
  context.strokeStyle = 'rgba(173,194,162,0.26)'
  context.stroke(river)

  const paths = new Path2D('M 1005,443 C 830,440 875,476 739,415 S 611,366 558,353 S 361,340 245,406 S 130,490 -10,476 M 831,644 C 743,548 703,483 689,388 S 660,216 594,157 S 449,119 396,36 M 315,616 C 347,516 424,480 457,422 S 490,316 524,273 S 605,213 646,209')
  context.lineWidth = 9
  context.strokeStyle = 'rgba(46,58,33,0.58)'
  context.stroke(paths)
  context.lineWidth = 3
  context.strokeStyle = 'rgba(210,192,134,0.48)'
  context.stroke(paths)

  terrainImage = canvas.toDataURL('image/webp', 0.82)
  return terrainImage
}
