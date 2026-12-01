import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Inbox, X } from 'lucide-react'
import { useApp } from '../../app/context'
import type { AlertType, OrganizationStatus, Priority, TaskType, Verification } from '../../models'

type Translate = (english: string, spanish: string) => string

export const taskLabels: Record<TaskType, [string, string]> = {
  inspection: ['Inspection', 'Inspección'], watering: ['Watering', 'Riego'],
  fertilization: ['Fertilization', 'Fertilización'], pruning: ['Pruning', 'Poda'],
  verification: ['Physical verification', 'Verificación física'], pestControl: ['Pest control', 'Control de plagas'],
  qrReplacement: ['QR replacement', 'Reposición de QR'], photography: ['Photo capture', 'Captura fotográfica'],
  measurement: ['Measurement', 'Medición'],
}

export const priorityLabels: Record<Priority, [string, string]> = {
  low: ['Low', 'Baja'], normal: ['Normal', 'Normal'], high: ['High', 'Alta'],
}

export const verificationLabels: Record<Verification, [string, string]> = {
  pending: ['Pending', 'Pendiente'], evidence: ['Evidence received', 'Evidencia recibida'],
  review: ['Under review', 'En revisión'], verified: ['Verified', 'Verificado'],
  reinspect: ['Reinspection requested', 'Requiere nueva inspección'], inconsistent: ['Inconsistent evidence', 'Evidencia inconsistente'],
}

export const organizationLabels: Record<OrganizationStatus, [string, string]> = {
  active: ['Active', 'Activa'], prospect: ['Prospect', 'Prospecto'], paused: ['Paused', 'Pausada'],
}

export const alertLabels: Record<AlertType, [string, string]> = {
  sickTree: ['Sick tree', 'Árbol enfermo'], inspectionOverdue: ['Overdue inspection', 'Inspección vencida'],
  verificationPending: ['Verification pending', 'Verificación pendiente'], coordinatesInconsistent: ['Inconsistent coordinates', 'Coordenadas inconsistentes'],
  taskOverdue: ['Overdue task', 'Tarea vencida'], photoReview: ['Photo awaiting review', 'Fotografía por revisar'],
}

export function formatDate(value: string | null | undefined, t: Translate, showTime = false) {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value)
  return new Intl.DateTimeFormat(t('en-US', 'es'), {
    dateStyle: 'medium', ...(showTime ? { timeStyle: 'short' } : {}),
  }).format(date)
}

export function formatNumber(value: number, t: Translate) {
  return new Intl.NumberFormat(t('en-US', 'es')).format(value)
}

export function exportCsv(file: string, rows: (string | number | null | undefined)[][]) {
  const escape = (value: string | number | null | undefined) => {
    let cell = String(value ?? '')
    if (typeof value === 'string' && /^[\s\uFEFF]*[=+@-]/.test(cell)) cell = `'${cell}`
    return `"${cell.replaceAll('"', '""')}"`
  }
  const blob = new Blob(['\uFEFF', rows.map(row => row.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const download = document.createElement('a')
  download.href = url
  download.download = `${file}.csv`
  download.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function AdminHeading({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return <header className="admin-heading page-heading">
    <div><h1>{title}</h1><p>{description}</p></div>
    {actions && <div className="admin-actions">{actions}</div>}
  </header>
}

export function AdminDialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useApp()

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return <dialog ref={ref} className="admin-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="admin-dialog-body">
      <header className="admin-section-head"><h2 id={titleId}>{title}</h2><button type="button" className="btn btn-ghost admin-icon-button" aria-label={t('Close', 'Cerrar')} onClick={close}><X size={19} /></button></header>
      {children}
    </div>
  </dialog>
}

export function AdminEmpty({ title, body }: { title: string; body?: string }) {
  return <div className="admin-empty"><Inbox size={25} aria-hidden="true" /><strong>{title}</strong>{body && <p>{body}</p>}</div>
}

export function AdminPager({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  const { t } = useApp()
  if (pages <= 1) return null
  return <div className="admin-pager">
    <span>{t('Page', 'Página')} {page} {t('of', 'de')} {pages}</span>
    <button type="button" className="btn btn-secondary admin-icon-button" aria-label={t('Previous page', 'Página anterior')} disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={17} /></button>
    <button type="button" className="btn btn-secondary admin-icon-button" aria-label={t('Next page', 'Página siguiente')} disabled={page >= pages} onClick={() => onChange(page + 1)}><ChevronRight size={17} /></button>
  </div>
}

export function AdminSubmit({ cancel, busy, error, label }: { cancel: () => void; busy: boolean; error: string; label: string }) {
  const { t } = useApp()
  return <>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-form-footer">
      <button type="button" className="btn btn-secondary" onClick={cancel}>{t('Cancel', 'Cancelar')}</button>
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? t('Saving…', 'Guardando…') : label}</button>
    </div>
  </>
}

export function useSave(close: () => void) {
  const { t } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
      close()
    } catch {
      setError(t('The change could not be saved. Please try again.', 'No se pudo guardar el cambio. Inténtalo de nuevo.'))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, save }
}

export function useEvidencePhoto(photo?: string | Blob | null) {
  const [blobUrl, setBlobUrl] = useState<string>()
  useEffect(() => {
    if (!(photo instanceof Blob)) return
    const url = URL.createObjectURL(photo)
    setBlobUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  return typeof photo === 'string' ? photo : photo ? blobUrl : undefined
}
