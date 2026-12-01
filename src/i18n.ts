export type Translate = (english: string, spanish: string) => string

const labels: Record<string, [string, string]> = {
  healthy: ['Healthy', 'Saludable'],
  observation: ['Under observation', 'En observación'],
  sick: ['Sick', 'Enfermo'],
  dead: ['Dead', 'Muerto'],
  pending: ['Pending', 'Pendiente'],
  evidence: ['Evidence received', 'Evidencia recibida'],
  review: ['Under review', 'En revisión'],
  verified: ['Verified', 'Verificado'],
  reinspect: ['Reinspection needed', 'Requiere nueva inspección'],
  inconsistent: ['Inconsistent evidence', 'Evidencia inconsistente'],
  active: ['Active', 'Activo'],
  inactive: ['Inactive', 'Inactivo'],
  prospect: ['Prospect', 'Prospecto'],
  paused: ['Paused', 'En pausa'],
  low: ['Low', 'Baja'],
  normal: ['Normal', 'Normal'],
  high: ['High', 'Alta'],
  inspection: ['Inspection', 'Inspección'],
  watering: ['Watering', 'Riego'],
  fertilization: ['Fertilization', 'Fertilización'],
  pruning: ['Pruning', 'Poda'],
  verification: ['Physical verification', 'Verificación física'],
  pestControl: ['Pest control', 'Control de plagas'],
  qrReplacement: ['QR replacement', 'Reposición de QR'],
  photography: ['Photograph', 'Captura fotográfica'],
  measurement: ['Measurement', 'Medición'],
  sickTree: ['Sick tree', 'Árbol enfermo'],
  inspectionOverdue: ['Overdue inspection', 'Inspección vencida'],
  verificationPending: ['Tree awaiting verification', 'Árbol pendiente de verificar'],
  coordinatesInconsistent: ['Coordinate discrepancy', 'Coordenadas inconsistentes'],
  taskOverdue: ['Overdue task', 'Tarea vencida'],
  photoReview: ['Photo awaiting review', 'Fotografía pendiente de revisión'],
  owner: ['Platform Owner', 'Propietario de la plataforma'],
  investor: ['Investor / Administrator', 'Inversionista / Administrador'],
  worker: ['Field Worker', 'Trabajador de campo'],
}

export function getLabel(key: string, t: Translate) {
  const label = labels[key]
  return label ? t(...label) : key
}
