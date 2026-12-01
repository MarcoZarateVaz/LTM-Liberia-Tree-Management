import { latLngBounds, type LatLngBounds } from 'leaflet'
import type { Tree } from '../../models'

export function isMappable(tree: Tree) {
  return (
    Number.isFinite(tree.coords.lat) && Math.abs(tree.coords.lat) <= 85 &&
    Number.isFinite(tree.coords.lng) && Math.abs(tree.coords.lng) <= 180
  )
}

export function treeBounds(trees: readonly Tree[]) {
  return latLngBounds(trees.map(({ coords }) => [coords.lat, coords.lng]))
}

export function sectorGroups(trees: readonly Tree[]) {
  const groups = new Map<string, Tree[]>()
  for (const tree of trees) {
    const group = groups.get(tree.sector)
    if (group) group.push(tree)
    else groups.set(tree.sector, [tree])
  }
  return groups
}

export function expandBounds(bounds: LatLngBounds, minimum: number, factor: number) {
  const center = bounds.getCenter()
  const halfHeight = Math.max(minimum, (bounds.getNorth() - bounds.getSouth()) * factor * 0.5)
  const halfWidth = Math.max(minimum, (bounds.getEast() - bounds.getWest()) * factor * 0.5)
  return latLngBounds([center.lat - halfHeight, center.lng - halfWidth], [center.lat + halfHeight, center.lng + halfWidth])
}
