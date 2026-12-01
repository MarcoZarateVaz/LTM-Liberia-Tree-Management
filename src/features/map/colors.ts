import type { Tree } from '../../models'

export const MAP_STATUSES = [
  { value: 'healthy', label: 'Healthy', es: 'Saludable', color: '#55aa77' },
  { value: 'observation', label: 'Watch', es: 'En observación', color: '#e7c257' },
  { value: 'sick', label: 'Sick', es: 'Enfermo', color: '#e08a4d' },
  { value: 'dead', label: 'Dead', es: 'Muerto', color: '#d46961' },
  { value: 'pending', label: 'Pending verification', es: 'Verificación pendiente', color: '#a4aea6' },
] as const

export type MapStatus = typeof MAP_STATUSES[number]['value']

export function markerStatus(tree: Tree): MapStatus {
  return tree.verification === 'pending' ? 'pending' : tree.health
}

export function markerColor(status: MapStatus) {
  return MAP_STATUSES.find((entry) => entry.value === status)?.color ?? MAP_STATUSES[0].color
}
