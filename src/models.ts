export const MAIN_ORG_ID = 'liberia-plantation'
export const HEALTH_STATES = ['healthy', 'observation', 'sick', 'dead'] as const
export const VERIFICATION_STATES = ['pending', 'evidence', 'review', 'verified', 'reinspect', 'inconsistent'] as const
export const TASK_TYPES = ['inspection', 'watering', 'fertilization', 'pruning', 'verification', 'pestControl', 'qrReplacement', 'photography', 'measurement'] as const
export const PRIORITIES = ['low', 'normal', 'high'] as const
export const ALERT_TYPES = ['sickTree', 'inspectionOverdue', 'verificationPending', 'coordinatesInconsistent', 'taskOverdue', 'photoReview'] as const

export type Health = typeof HEALTH_STATES[number]
export type Verification = typeof VERIFICATION_STATES[number]
export type TaskType = typeof TASK_TYPES[number]
export type Priority = typeof PRIORITIES[number]
export type AlertType = typeof ALERT_TYPES[number]
export type OrganizationStatus = 'active' | 'prospect' | 'paused'
export type WorkerStatus = 'active' | 'inactive'
export type Role = 'owner' | 'investor' | 'worker'

export interface Coordinates {
  lat: number
  lng: number
}

export interface Measurements {
  height: number
  diameter: number
  circumference: number
}

export interface Organization {
  id: string
  name: string
  location: string
  contact: string
  status: OrganizationStatus
  createdAt: string
}

export interface Property {
  id: string
  orgId: string
  name: string
  location: string
}

export interface Plantation {
  id: string
  orgId: string
  propertyId: string
  name: string
  sectors: string[]
}

export interface Tree extends Measurements {
  id: string
  orgId: string
  plantationId: string
  species: string
  sector: string
  health: Health
  verification: Verification
  plantedAt: string
  lastInspection: string | null
  nextInspection: string
  coords: Coordinates
  photos: string[]
  notes: string
}

export interface Worker {
  id: string
  orgId: string
  plantationId: string
  name: string
  sector: string
  status: WorkerStatus
}

export interface Inspection extends Measurements {
  id: string
  orgId: string
  treeId: string
  workerId: string
  date: string
  coords: Coordinates | null
  locationSource: 'gps' | 'demo' | 'none'
  photo: Blob | string | null
  photoSource: 'capture' | 'demo' | 'none'
  health: Health
  leaves: string
  pests: boolean
  damage: boolean
  notes: string
}

export interface Task {
  id: string
  orgId: string
  workerId: string
  treeIds: string[]
  type: TaskType
  title: string
  dueAt: string
  priority: Priority
  completedAt: string | null
}

export interface Alert {
  id: string
  orgId: string
  type: AlertType
  date: string
  treeId?: string
  taskId?: string
  inspectionId?: string
  read: boolean
  resolvedAt?: string
}

export interface OrganizationData {
  organization?: Organization
  properties: Property[]
  plantations: Plantation[]
  trees: Tree[]
  workers: Worker[]
  inspections: Inspection[]
  tasks: Task[]
  alerts: Alert[]
}

export interface DatabaseData {
  organizations: Organization[]
  properties: Property[]
  plantations: Plantation[]
  trees: Tree[]
  workers: Worker[]
  inspections: Inspection[]
  tasks: Task[]
  alerts: Alert[]
}
