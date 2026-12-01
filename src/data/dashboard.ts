import { HEALTH_STATES } from '../models'
import type { OrganizationData } from '../models'
import { isPastDue, localDateKey, recordDateKey } from './metrics'

export function summarizePlantation(data: OrganizationData, locale: string, now = new Date()) {
  const { trees, inspections, workers } = data
  const total = trees.length
  const health = HEALTH_STATES.map((key) => ({ key, count: trees.filter(tree => tree.health === key).length }))
  const verified = trees.filter(tree => tree.verification === 'verified').length
  const inspected = new Set(inspections.map(inspection => inspection.treeId)).size
  const today = localDateKey(now)
  const species = new Map<string, number>()
  let overdue = 0
  let pending = 0
  for (const tree of trees) {
    const missed = isPastDue(tree.nextInspection, today)
    if (missed) overdue++
    if (missed || tree.lastInspection === null) pending++
    species.set(tree.species, (species.get(tree.species) ?? 0) + 1)
  }

  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'short' })
  const monthly = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    return {
      key: localDateKey(date).slice(0, 7), label: monthLabel.format(date),
      heightSum: 0, diameterSum: 0, count: 0,
    }
  })
  const monthByKey = new Map(monthly.map(month => [month.key, month]))
  const workerCounts = new Map<string, number>()
  for (const inspection of inspections) {
    const month = monthByKey.get(recordDateKey(inspection.date).slice(0, 7))
    if (month) {
      month.count++
      month.heightSum += inspection.height
      month.diameterSum += inspection.diameter
    }
    workerCounts.set(inspection.workerId, (workerCounts.get(inspection.workerId) ?? 0) + 1)
  }

  return {
    total, health, verified, inspected, overdue, pending, completed: inspections.length,
    activeWorkers: workers.filter(worker => worker.status === 'active').length,
    verificationPercent: total ? Math.round(100 * verified / total) : 0,
    coverage: total ? Math.round(100 * inspected / total) : 0,
    species: [...species].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    months: monthly.map(({ label, count, heightSum, diameterSum }) => ({
      label, count, height: count ? Number((heightSum / count).toFixed(2)) : null,
      diameter: count ? Number((diameterSum / count).toFixed(2)) : null,
    })),
    workerActivity: workers.map(worker => ({ name: worker.name, count: workerCounts.get(worker.id) ?? 0 })).sort((a, b) => b.count - a.count),
  }
}
