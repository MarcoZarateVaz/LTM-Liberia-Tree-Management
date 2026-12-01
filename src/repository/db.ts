import Dexie, { type Table } from 'dexie'
import { buildDemoData } from '../data/demo'
import { dateFrom, distanceInMeters, EVIDENCE_DISTANCE_LIMIT_M, isPastDue, localDateKey, newRecordId } from '../data/metrics'
import { MAIN_ORG_ID } from '../models'
import type {
  Alert, AlertType, DatabaseData, Inspection, Organization, OrganizationData,
  Plantation, Property, Task, Tree, Verification, Worker,
} from '../models'

class PlantationDatabase extends Dexie {
  organizations!: Table<Organization, string>
  properties!: Table<Property, string>
  plantations!: Table<Plantation, string>
  trees!: Table<Tree, string>
  workers!: Table<Worker, string>
  inspections!: Table<Inspection, string>
  tasks!: Table<Task, string>
  alerts!: Table<Alert, string>
  meta!: Table<{ key: string; value: string }, string>

  constructor() {
    const base = import.meta.env.BASE_URL
    super(base === '/' ? 'ltm-plantation' : `ltm-plantation:${base}`)
    this.version(1).stores({
      organizations: 'id',
      properties: 'id, orgId',
      plantations: 'id, orgId',
      trees: 'id, orgId',
      workers: 'id, orgId',
      inspections: 'id, orgId, treeId, workerId',
      tasks: 'id, orgId, workerId',
      alerts: 'id, orgId, [type+treeId], [type+taskId]',
      meta: 'key',
    })
  }
}

const db = new PlantationDatabase()

async function seedDatabase() {
  const seed = buildDemoData()
  await Promise.all([
    db.organizations.bulkAdd(seed.organizations),
    db.properties.bulkAdd(seed.properties),
    db.plantations.bulkAdd(seed.plantations),
    db.trees.bulkAdd(seed.trees),
    db.workers.bulkAdd(seed.workers),
    db.inspections.bulkAdd(seed.inspections),
    db.tasks.bulkAdd(seed.tasks),
    db.alerts.bulkAdd(seed.alerts),
    db.meta.put({ key: 'seed', value: '1' }),
  ])
}

function requireScope(orgId: string, record: { orgId: string } | undefined) {
  if (!record || record.orgId !== orgId) throw new Error('Record is outside the selected organization')
}

async function requireTreePlantation(tree: Omit<Tree, 'id'>) {
  const plantation = await db.plantations.get(tree.plantationId)
  requireScope(tree.orgId, plantation)
  if (!plantation?.sectors.includes(tree.sector)) throw new Error('Unknown plantation sector')
}

function timestamp(value: string | null) {
  return value ? Date.parse(value) : -Infinity
}

type AlertTarget = { treeId: string; inspectionId?: string } | { taskId: string }

function relatedAlert(orgId: string, type: AlertType, target: AlertTarget) {
  const related = 'treeId' in target
    ? db.alerts.where('[type+treeId]').equals([type, target.treeId])
    : db.alerts.where('[type+taskId]').equals([type, target.taskId])
  return related.filter(alert => alert.orgId === orgId).first()
}

function alertRecord(orgId: string, type: AlertType, target: AlertTarget, id = newRecordId('alert')): Alert {
  return { id, orgId, type, ...target, date: new Date().toISOString(), read: false }
}

async function updateAlert(orgId: string, type: AlertType, target: AlertTarget, triggered: boolean) {
  const previous = await relatedAlert(orgId, type, target)
  if (triggered) {
    await db.alerts.put(alertRecord(orgId, type, target, previous?.id))
  } else if (previous && !previous.resolvedAt) {
    await db.alerts.update(previous.id, { read: true, resolvedAt: new Date().toISOString() })
  }
}

async function maintainTreeAlerts(tree: Tree, previous?: Tree) {
  const target = { treeId: tree.id }
  if (tree.health !== previous?.health) {
    await updateAlert(tree.orgId, 'sickTree', target, tree.health === 'sick')
  }
  if (tree.verification !== previous?.verification) {
    await updateAlert(tree.orgId, 'verificationPending', target, tree.verification === 'pending' || tree.verification === 'reinspect')
    await updateAlert(tree.orgId, 'coordinatesInconsistent', target, tree.verification === 'inconsistent')
    if (tree.verification === 'verified' || tree.verification === 'reinspect') {
      await updateAlert(tree.orgId, 'photoReview', target, false)
    }
  }
  if (tree.nextInspection !== previous?.nextInspection) {
    await updateAlert(tree.orgId, 'inspectionOverdue', target, isPastDue(tree.nextInspection))
  }
}

async function enqueueVerificationTasks(orgId: string, trees: Tree[]) {
  const [workers, tasks] = await Promise.all([
    db.workers.where('orgId').equals(orgId).filter(worker => worker.status === 'active').toArray(),
    db.tasks.where('orgId').equals(orgId).filter(task => task.type === 'verification' && !task.completedAt).toArray(),
  ])
  const assigned = new Set(tasks.flatMap(task => task.treeIds))
  const deadline = new Date()
  deadline.setDate(deadline.getDate() + 7)
  const dueAt = localDateKey(deadline)
  const additions: Task[] = []

  for (const tree of trees) {
    if (assigned.has(tree.id)) continue
    const plantationWorkers = workers.filter(worker => worker.plantationId === tree.plantationId)
    const worker = plantationWorkers.find(worker => worker.sector === tree.sector) ?? plantationWorkers[0]
    if (!worker) continue
    additions.push({
      id: newRecordId('task'), orgId, workerId: worker.id, treeIds: [tree.id],
      type: 'verification', title: '', dueAt, priority: 'high', completedAt: null,
    })
  }

  if (additions.length) await db.tasks.bulkAdd(additions)
}

function sampleTrees(trees: Tree[], count: number) {
  const size = Math.max(0, Math.min(Math.floor(count), trees.length))
  for (let index = 0; index < size; index++) {
    const next = index + Math.floor(Math.random() * (trees.length - index))
    const selected = trees[next]
    trees[next] = trees[index]
    trees[index] = selected
  }
  return trees.slice(0, size)
}

async function nextTreeId(orgId: string) {
  if (orgId !== MAIN_ORG_ID) return newRecordId('TR').toUpperCase()
  const pastIds = await db.trees.where('orgId').equals(orgId).primaryKeys()
  const mostRecent = pastIds.reduce((latest, id) => {
    const sequence = /^LIB-(\d+)$/.exec(id)
    return sequence ? Math.max(latest, Number(sequence[1])) : latest
  }, 0)
  return `LIB-${String(mostRecent + 1).padStart(4, '0')}`
}

export const repository = {
  initialize() {
    return db.transaction('rw', db.tables, async () => {
      if (!(await db.meta.get('seed'))) await seedDatabase()
    })
  },

  reset() {
    return db.transaction('rw', db.tables, async () => {
      await Promise.all(db.tables.map(table => table.clear()))
      await seedDatabase()
    })
  },

  readDatabase(): Promise<DatabaseData> {
    return db.transaction('r', db.tables, async () => {
      const [organizations, properties, plantations, trees, workers, inspections, tasks, alerts] = await Promise.all([
        db.organizations.toArray(), db.properties.toArray(), db.plantations.toArray(),
        db.trees.toArray(), db.workers.toArray(), db.inspections.toArray(),
        db.tasks.toArray(), db.alerts.toArray(),
      ])
      return { organizations, properties, plantations, trees, workers, inspections, tasks, alerts }
    })
  },

  readOrganization(orgId: string): Promise<OrganizationData> {
    return db.transaction('r', db.tables, async () => {
      const [organization, properties, plantations, trees, workers, inspections, tasks, alerts] = await Promise.all([
        db.organizations.get(orgId), db.properties.where('orgId').equals(orgId).toArray(),
        db.plantations.where('orgId').equals(orgId).toArray(), db.trees.where('orgId').equals(orgId).toArray(),
        db.workers.where('orgId').equals(orgId).toArray(), db.inspections.where('orgId').equals(orgId).toArray(),
        db.tasks.where('orgId').equals(orgId).toArray(), db.alerts.where('orgId').equals(orgId).toArray(),
      ])
      return { organization, properties, plantations, trees, workers, inspections, tasks, alerts }
    })
  },

  async readWorkspace(orgId: string) {
    const [organization, alertCount] = await Promise.all([
      db.organizations.get(orgId),
      db.alerts.where('orgId').equals(orgId).filter(alert => !alert.read).count(),
    ])
    return { organization, alertCount }
  },

  async readTree(treeId: string): Promise<Tree | null> {
    return await db.trees.get(treeId) ?? null
  },

  readTreeInspections(treeId: string) {
    return db.inspections.where('treeId').equals(treeId).toArray()
  },

  saveOrganization(organization: Organization) {
    return db.transaction('rw', db.organizations, db.properties, db.plantations, async () => {
      const exists = await db.organizations.get(organization.id)
      await db.organizations.put(organization)
      if (exists) return

      const property: Property = {
        id: newRecordId('property'), orgId: organization.id, name: organization.name, location: organization.location,
      }
      const plantation: Plantation = {
        id: newRecordId('plantation'), orgId: organization.id, propertyId: property.id,
        name: organization.name, sectors: ['Main Block'],
      }
      await db.properties.add(property)
      await db.plantations.add(plantation)
    })
  },

  createTree(record: Omit<Tree, 'id'>): Promise<Tree> {
    return db.transaction('rw', db.plantations, db.trees, db.alerts, async () => {
      await requireTreePlantation(record)
      const tree = { ...record, id: await nextTreeId(record.orgId) }
      await db.trees.add(tree)
      await maintainTreeAlerts(tree)
      return tree
    })
  },

  saveTree(tree: Tree) {
    return db.transaction('rw', db.plantations, db.trees, db.alerts, async () => {
      await requireTreePlantation(tree)
      const previous = await db.trees.get(tree.id)
      if (previous) requireScope(tree.orgId, previous)

      const updated = { ...tree }
      if (previous && timestamp(previous.lastInspection) > timestamp(tree.lastInspection)) {
        updated.lastInspection = previous.lastInspection
        updated.nextInspection = previous.nextInspection
        updated.health = previous.health
        updated.height = previous.height
        updated.diameter = previous.diameter
        updated.circumference = previous.circumference
        updated.verification = previous.verification
      }

      await db.trees.put(updated)
      await maintainTreeAlerts(updated, previous)
    })
  },

  saveWorker(worker: Worker) {
    return db.transaction('rw', db.workers, db.plantations, async () => {
      const [previous, plantation] = await Promise.all([db.workers.get(worker.id), db.plantations.get(worker.plantationId)])
      if (previous) requireScope(worker.orgId, previous)
      requireScope(worker.orgId, plantation)
      if (!plantation?.sectors.includes(worker.sector)) throw new Error('Unknown worker sector')
      await db.workers.put(worker)
    })
  },

  saveTask(task: Task) {
    return db.transaction('rw', db.tasks, db.workers, db.trees, db.alerts, async () => {
      const [previous, worker, trees] = await Promise.all([
        db.tasks.get(task.id), db.workers.get(task.workerId), db.trees.bulkGet(task.treeIds),
      ])
      if (previous) requireScope(task.orgId, previous)
      requireScope(task.orgId, worker)
      for (const tree of trees) {
        requireScope(task.orgId, tree)
        if (tree?.plantationId !== worker?.plantationId) throw new Error('Task trees must belong to the assigned plantation')
      }

      const updated = { ...task, completedAt: previous?.completedAt ?? task.completedAt }
      await db.tasks.put(updated)
      if (!previous || previous.dueAt !== updated.dueAt || previous.completedAt !== updated.completedAt) {
        await updateAlert(task.orgId, 'taskOverdue', { taskId: task.id }, !updated.completedAt && isPastDue(task.dueAt))
      }
    })
  },

  completeTask(taskId: string) {
    return db.transaction('rw', db.tasks, db.alerts, async () => {
      const task = await db.tasks.get(taskId)
      if (!task) throw new Error('Unknown task')
      if (task.completedAt) return
      await db.tasks.update(taskId, { completedAt: new Date().toISOString() })
      await updateAlert(task.orgId, 'taskOverdue', { taskId }, false)
    })
  },

  saveInspection(inspection: Inspection) {
    return db.transaction('rw', db.inspections, db.trees, db.workers, db.alerts, async () => {
      const [existing, tree, worker] = await Promise.all([
        db.inspections.get(inspection.id), db.trees.get(inspection.treeId), db.workers.get(inspection.workerId),
      ])
      requireScope(inspection.orgId, tree)
      requireScope(inspection.orgId, worker)
      if (existing) {
        if (existing.orgId !== inspection.orgId || existing.treeId !== inspection.treeId) throw new Error('Inspection ID already exists')
        return
      }
      if (!tree || !Number.isFinite(Date.parse(inspection.date))) throw new Error('Invalid inspection date')

      await db.inspections.add(inspection)
      if (timestamp(inspection.date) < timestamp(tree.lastInspection)) return

      const inconsistent = inspection.coords && distanceInMeters(tree.coords, inspection.coords) > EVIDENCE_DISTANCE_LIMIT_M
      const received = Boolean(inspection.photo && inspection.coords)
      let verification = tree.verification
      if (inconsistent) {
        verification = 'inconsistent'
      } else if (received && tree.verification !== 'verified') {
        verification = 'evidence'
      }

      const updated: Tree = {
        ...tree, height: inspection.height, diameter: inspection.diameter, circumference: inspection.circumference,
        health: inspection.health, lastInspection: inspection.date, nextInspection: dateFrom(inspection.date, 30),
        verification,
      }
      await db.trees.put(updated)
      await maintainTreeAlerts(updated, tree)
      if (inspection.photo) {
        await updateAlert(tree.orgId, 'photoReview', { treeId: tree.id, inspectionId: inspection.id }, true)
      }
      if (inconsistent && tree.verification === 'inconsistent') {
        await updateAlert(tree.orgId, 'coordinatesInconsistent', { treeId: tree.id }, true)
      }
    })
  },

  setVerification(treeId: string, verification: Verification) {
    return db.transaction('rw', db.trees, db.workers, db.tasks, db.alerts, async () => {
      const tree = await db.trees.get(treeId)
      if (!tree) throw new Error('Unknown tree')
      if (tree.verification !== verification) {
        const updated = { ...tree, verification }
        await db.trees.put(updated)
        await maintainTreeAlerts(updated, tree)
      } else if (verification === 'verified') {
        await updateAlert(tree.orgId, 'photoReview', { treeId }, false)
      }
      if (verification === 'reinspect') await enqueueVerificationTasks(tree.orgId, [tree])
    })
  },

  auditTrees(orgId: string, count: number): Promise<Tree[]> {
    return db.transaction('rw', db.trees, db.workers, db.tasks, db.alerts, async () => {
      if (!Number.isFinite(count) || count < 1) throw new Error('Invalid audit size')
      const trees = await db.trees.where('orgId').equals(orgId).filter(tree => tree.verification !== 'reinspect').toArray()
      const selected = sampleTrees(trees, count)
      const updated = selected.map(tree => ({ ...tree, verification: 'reinspect' as const }))
      if (!updated.length) return updated

      await db.trees.bulkPut(updated)
      await Promise.all(updated.map((tree, index) => maintainTreeAlerts(tree, selected[index])))
      await enqueueVerificationTasks(orgId, updated)
      return updated
    })
  },

  async markAlertRead(alertId: string) {
    await db.alerts.update(alertId, { read: true })
  },
}
