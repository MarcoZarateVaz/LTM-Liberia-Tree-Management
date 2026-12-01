import type { Coordinates } from '../models'

export const EVIDENCE_DISTANCE_LIMIT_M = 75

export function distanceInMeters(from: Coordinates, to: Coordinates): number {
  const toRadians = Math.PI / 180
  const dLat = (to.lat - from.lat) * toRadians
  const dLng = (to.lng - from.lng) * toRadians
  const haversine = Math.sin(dLat / 2) ** 2
    + Math.cos(from.lat * toRadians) * Math.cos(to.lat * toRadians) * Math.sin(dLng / 2) ** 2

  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, haversine)))
}

export function dateFrom(date: string | Date, days: number): string {
  const shifted = new Date(date)
  shifted.setUTCDate(shifted.getUTCDate() + days)
  return shifted.toISOString()
}

export function localDateKey(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function recordDateKey(value: string): string {
  return value.length === 10 ? value : localDateKey(new Date(value))
}

export function isPastDue(value: string, today = localDateKey()): boolean {
  return recordDateKey(value) < today
}

export function newRecordId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  return `${prefix}-${uuid}`
}
