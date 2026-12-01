import {
  MAIN_ORG_ID, TASK_TYPES,
  type Alert, type Coordinates, type DatabaseData, type Health, type Inspection, type Measurements,
  type Organization, type Plantation, type Priority, type Task, type Tree, type Verification, type Worker,
} from '../models'
import { dateFrom } from './metrics'

export const DEMO_CENTER = { lat: 7.0082, lng: -9.5903 }
export const DEMO_PHOTOS = [1, 2, 3, 4].map(number => `${import.meta.env.BASE_URL}images/tree-${number}.webp`)
export const DEMO_SPECIES = ['Teak', 'African Mahogany', 'Rubber', 'Framiré', 'Iroko']
export const DEMO_SECTORS = ['North Ridge', 'East Grove', 'South Slope', 'West Valley', 'Central Block', 'River Bend']
export const SECTOR_CENTERS: Record<string, Coordinates> = {
  'North Ridge': { lat: 7.0125, lng: -9.5903 },
  'East Grove': { lat: 7.0125, lng: -9.5816 },
  'South Slope': { lat: 7.0039, lng: -9.5903 },
  'West Valley': { lat: 7.0125, lng: -9.5990 },
  'Central Block': { lat: 7.0039, lng: -9.5990 },
  'River Bend': { lat: 7.0039, lng: -9.5816 },
}

const MAIN_PROPERTY = 'bong-estate'
const MAIN_PLANTATION = 'bong-county'
const TREE_COUNT = 1800

const REFERENCE_NOTES: Record<Health, string> = {
  healthy: 'Canopy is developing evenly along the main stem.',
  observation: 'Light discoloration on lower leaves. Check again on the next visit.',
  sick: 'Leaf damage is visible on several branches. Follow-up requested.',
  dead: 'No live foliage observed during the reference inspection.',
}

function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let mixed = Math.imul(seed ^ (seed >>> 15), seed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function rankWithOverrides(index: number, multiplier: number, offset: number, firstRanks: number[]): number {
  const regularRank = (position: number) => (position * multiplier + offset) % TREE_COUNT
  if (index < firstRanks.length) return firstRanks[index]

  let rank = regularRank(index)
  let displaced = firstRanks.indexOf(rank)
  while (displaced >= 0) {
    rank = regularRank(displaced)
    displaced = firstRanks.indexOf(rank)
  }
  return rank
}

function getHealth(index: number): Health {
  const rank = rankWithOverrides(index, 727, 123, [42, 1516, 1602, 1741])
  if (rank < 1548) return 'healthy'
  if (rank < 1716) return 'observation'
  if (rank < 1780) return 'sick'
  return 'dead'
}

function getVerification(index: number): Verification {
  const rank = rankWithOverrides(index, 613, 71, [20, 80, 1735, 1475])
  if (rank < 1428) return 'verified'
  if (rank < 1704) return 'pending'
  if (rank < 1748) return 'evidence'
  if (rank < 1770) return 'review'
  if (rank < 1789) return 'reinspect'
  return 'inconsistent'
}

function treeSpecies(index: number): string {
  if (index < 4) return DEMO_SPECIES[index]
  const rank = (index * 47 + Math.floor(index / 6) * 3) % 100
  if (rank < 36) return DEMO_SPECIES[0]
  if (rank < 59) return DEMO_SPECIES[1]
  if (rank < 77) return DEMO_SPECIES[2]
  if (rank < 91) return DEMO_SPECIES[3]
  return DEMO_SPECIES[4]
}

function round(value: number, decimals = 1) {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

function treeMeasurements(random: () => number): Measurements {
  const height = round(6.1 + random() * 7.4)
  const diameter = round(8 + height * 0.9 + random() * 8.8)
  return { height, diameter, circumference: round(diameter * Math.PI) }
}

function historicalMeasurements(tree: Tree, stepsBack: number, variation: number): Measurements {
  const height = round(tree.height * (1 - stepsBack * (0.04 + variation * 0.012)))
  const diameter = round(tree.diameter * (1 - stepsBack * (0.036 + variation * 0.013)))
  return { height, diameter, circumference: round(diameter * Math.PI) }
}

function createWorkers(): Worker[] {
  const names = [
    'Moses Kollie', 'Faith Johnson', 'Daniel Kpaka', 'Esther Kamara',
    'Emmanuel Yarkpawolo', 'Agnes Sando', 'Joseph Flomo', 'Mary Konneh',
  ]

  return names.map((name, index) => ({
    id: `WRK-${String(index + 1).padStart(3, '0')}`,
    orgId: MAIN_ORG_ID,
    plantationId: MAIN_PLANTATION,
    name,
    sector: DEMO_SECTORS[index % DEMO_SECTORS.length],
    status: index === 7 ? 'inactive' : 'active',
  }))
}

function simulatedCoordinates(index: number, sector: string, random: () => number): Coordinates {
  const sectorIndex = Math.floor(index / DEMO_SECTORS.length)
  const row = Math.floor(sectorIndex / 20)
  const column = sectorIndex % 20
  const center = SECTOR_CENTERS[sector]

  return {
    lat: round(center.lat + (row - 7) * 0.00046 + (column - 9.5) * 0.000025 + (random() - 0.5) * 0.00014, 6),
    lng: round(center.lng + (column - 9.5) * 0.00035 - (row - 7) * 0.000021 + (random() - 0.5) * 0.00014, 6),
  }
}

function createTrees(anchor: Date, workers: Worker[]): Pick<DatabaseData, 'trees' | 'inspections'> {
  const trees: Tree[] = []
  const inspections: Inspection[] = []

  for (let index = 0; index < TREE_COUNT; index++) {
    const random = seededRandom(197703 + index * 71)
    const id = `LIB-${String(index + 1).padStart(4, '0')}`
    const sector = DEMO_SECTORS[index % DEMO_SECTORS.length]
    const health = getHealth(index)
    const verification = getVerification(index)
    const measurement = treeMeasurements(random)
    const daysSinceInspection = index < 4 ? 2 + index * 3 : index % 17 === 0 ? 31 + Math.floor(random() * 24) : Math.floor(random() * 27) + 1
    const isNew = index >= 4 && verification === 'pending' && random() < 0.72
    const lastInspection = isNew ? null : dateFrom(anchor, -daysSinceInspection)
    const photoIndex = index % DEMO_PHOTOS.length
    const tree: Tree = {
      id,
      orgId: MAIN_ORG_ID,
      plantationId: MAIN_PLANTATION,
      species: treeSpecies(index),
      sector,
      health,
      verification,
      plantedAt: dateFrom(anchor, -790 - Math.floor(random() * 370)),
      lastInspection,
      nextInspection: dateFrom(lastInspection ?? anchor, lastInspection ? 30 : Math.floor(random() * 22) - 4),
      coords: simulatedCoordinates(index, sector, random),
      photos: [DEMO_PHOTOS[photoIndex], DEMO_PHOTOS[(photoIndex + 1) % DEMO_PHOTOS.length]],
      notes: index < 4 || index % 29 === 0 ? REFERENCE_NOTES[health] : '',
      ...measurement,
    }
    trees.push(tree)

    if (!lastInspection) continue
    const records = index < 4 ? 6 : 2 + Math.floor(random() * 4)
    const worker = workers[index % DEMO_SECTORS.length]
    for (let record = 0; record < records; record++) {
      const isLatest = record === 0
      const inconsistent = isLatest && verification === 'inconsistent'
      inspections.push({
        id: `INSP-${id}-${record + 1}`,
        orgId: MAIN_ORG_ID,
        treeId: id,
        workerId: worker.id,
        date: dateFrom(lastInspection, -record * (70 + Math.floor(random() * 15))),
        coords: {
          lat: round(tree.coords.lat + (inconsistent ? 0.0019 : (random() - 0.5) * 0.00018), 6),
          lng: round(tree.coords.lng + (random() - 0.5) * 0.00018, 6),
        },
        locationSource: 'demo',
        photo: isLatest || index < 4 ? tree.photos[record % tree.photos.length] : null,
        photoSource: isLatest || index < 4 ? 'demo' : 'none',
        health: isLatest ? health : health === 'dead' ? 'observation' : 'healthy',
        leaves: isLatest && (health === 'sick' || health === 'dead') ? 'poor' : isLatest && health === 'observation' ? 'fair' : 'good',
        pests: isLatest && health === 'sick' && index % 2 === 0,
        damage: isLatest && (health === 'dead' || (health === 'sick' && index % 3 === 0)),
        notes: isLatest ? tree.notes : '',
        ...(isLatest ? measurement : historicalMeasurements(tree, record, random())),
      })
    }
  }

  return { trees, inspections }
}

function createTasks(anchor: Date, trees: Tree[], workers: Worker[]): Task[] {
  const priorities: Priority[] = ['high', 'normal', 'normal', 'low']
  const dueOffsets = [1, -2, 4, 6, 0, 8, -3, 2, 11, 10, 9, -7, -13, -15, -22, -30]

  return dueOffsets.map((offset, index) => {
    const worker = workers[index % 6]
    const tree = trees[index * 13]
    const assignedTrees = trees.filter(candidate => candidate.sector === worker.sector)
    return {
      id: `TASK-${String(index + 1).padStart(3, '0')}`,
      orgId: MAIN_ORG_ID,
      workerId: worker.id,
      treeIds: [tree.sector === worker.sector ? tree.id : assignedTrees[index * 3].id],
      type: TASK_TYPES[index % TASK_TYPES.length],
      title: '',
      dueAt: dateFrom(anchor, offset).slice(0, 10),
      priority: priorities[index % priorities.length],
      completedAt: index < 11 ? null : dateFrom(anchor, offset + 1),
    }
  })
}

function createAlerts(anchor: Date, trees: Tree[], tasks: Task[]): Alert[] {
  const date = (days: number) => dateFrom(anchor, -days)
  const overdueTasks = tasks.filter(task => !task.completedAt && task.dueAt < anchor.toISOString().slice(0, 10))
  const records: Array<Omit<Alert, 'id' | 'orgId' | 'read'>> = [
    { type: 'sickTree', date: date(0), treeId: trees[3].id },
    { type: 'coordinatesInconsistent', date: date(0), treeId: trees.find(tree => tree.verification === 'inconsistent')?.id },
    { type: 'inspectionOverdue', date: date(1), treeId: trees.find(tree => tree.nextInspection < anchor.toISOString())?.id },
    { type: 'taskOverdue', date: date(1), taskId: overdueTasks[0]?.id },
    { type: 'photoReview', date: date(2), treeId: trees[2].id },
    { type: 'verificationPending', date: date(2), treeId: trees[3].id },
    { type: 'photoReview', date: date(3), treeId: trees.find(tree => tree.verification === 'review')?.id },
    { type: 'verificationPending', date: date(4), treeId: trees.find(tree => tree.verification === 'pending' && !tree.lastInspection)?.id },
    { type: 'taskOverdue', date: date(5), taskId: overdueTasks[1]?.id },
  ]

  return records.map((record, index) => ({
    ...record,
    id: `ALERT-${String(index + 1).padStart(3, '0')}`,
    orgId: MAIN_ORG_ID,
    read: index >= 6,
  }))
}

/** The local calendar day anchors dates; all record IDs, coordinates and values are seeded. */
export function buildDemoData(launchDate = new Date()): DatabaseData {
  const anchor = new Date(Date.UTC(launchDate.getFullYear(), launchDate.getMonth(), launchDate.getDate(), 10))

  const organizations: Organization[] = [
    { id: MAIN_ORG_ID, name: 'Liberia Plantation', location: 'Bong County, Liberia', contact: 'Jordan Ellis', status: 'active', createdAt: dateFrom(anchor, -210) },
    { id: 'cape-mount-agroforestry', name: 'Cape Mount Agroforestry', location: 'Grand Cape Mount County, Liberia', contact: 'Taylor Morgan', status: 'prospect', createdAt: dateFrom(anchor, -38) },
    { id: 'nimba-forest-partners', name: 'Nimba Forest Partners', location: 'Nimba County, Liberia', contact: 'Riley Carter', status: 'paused', createdAt: dateFrom(anchor, -75) },
  ]
  const properties = [
    { id: MAIN_PROPERTY, orgId: MAIN_ORG_ID, name: 'Bong Estate', location: 'Bong County, Liberia' },
    { id: 'cape-mount-estate', orgId: organizations[1].id, name: 'Cape Mount Estate', location: organizations[1].location },
  ]
  const plantations: Plantation[] = [
    { id: MAIN_PLANTATION, orgId: MAIN_ORG_ID, propertyId: MAIN_PROPERTY, name: 'Bong County Plantation', sectors: [...DEMO_SECTORS] },
    { id: 'cape-mount-grove', orgId: organizations[1].id, propertyId: properties[1].id, name: 'Cape Mount Grove', sectors: ['Main Block'] },
  ]
  const workers = createWorkers()
  const { trees, inspections } = createTrees(anchor, workers)
  const tasks = createTasks(anchor, trees, workers)
  const alerts = createAlerts(anchor, trees, tasks)

  return { organizations, properties, plantations, trees, workers, inspections, tasks, alerts }
}
