import { Activity, Check, CircleCheck, ClipboardList, ClipboardPlus, Clock3, QrCode, Search, Wifi, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/context'
import { localDateKey } from '../../data/metrics'
import { useOrganization } from '../../hooks/useData'
import { getLabel } from '../../i18n'
import type { Inspection, Task } from '../../models'
import { repository } from '../../repository/db'
import { getFieldWorker } from './shared'

function dateLabel(date: string, language: string) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(date)
  return new Intl.DateTimeFormat(language, {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: dateOnly ? 'UTC' : undefined,
  }).format(new Date(date))
}

function TaskRows({ tasks, compact = false }: { tasks: Task[]; compact?: boolean }) {
  const { t, language } = useApp()
  const [saving, setSaving] = useState<string | null>(null)
  const [error, setError] = useState('')
  const sorted = [...tasks].sort((a, b) => a.dueAt.localeCompare(b.dueAt))

  async function complete(id: string) {
    setSaving(id)
    setError('')
    try {
      await repository.completeTask(id)
    } catch {
      setError(t('The task could not be saved. Try again.', 'No se pudo guardar la tarea. Inténtalo de nuevo.'))
    } finally {
      setSaving(null)
    }
  }

  if (!tasks.length) return <p className="field-empty">{t('You’re all caught up.', 'Has completado todas tus tareas.')}</p>

  return (
    <div className="field-list">
      {(compact ? sorted.slice(0, 3) : sorted).map(task => {
        const id = task.treeIds[0]
        const overdue = task.dueAt.slice(0, 10) < localDateKey()
        return (
          <div className="field-record field-task" key={task.id}>
            <span className="field-record-icon"><ClipboardList size={19} /></span>
            <div className="field-task-info">
              <strong>{task.title || getLabel(task.type, t)}</strong>
              <small>{dateLabel(task.dueAt, language)} {id ? `· ${id}` : ''}</small>
              {overdue && <span className="field-overdue">{t('Overdue', 'Vencida')}</span>}
            </div>
            <div className="field-task-actions">
              {!compact && ['inspection', 'verification', 'photography', 'measurement'].includes(task.type) && (
                <Link className="btn btn-secondary field-small-button" to={id ? `/inspection?tree=${encodeURIComponent(id)}` : '/inspection'}>{t('Start', 'Iniciar')}</Link>
              )}
              <button className="btn btn-ghost field-small-button" type="button" disabled={!!saving} onClick={() => void complete(task.id)} aria-label={t('Complete task', 'Completar tarea')}>
                <Check size={18} aria-hidden="true" />{!compact && <span>{t('Done', 'Completar')}</span>}
              </button>
            </div>
          </div>
        )
      })}
      {error && <p className="field-feedback" role="alert">{error}</p>}
    </div>
  )
}

function ActivityRows({ inspections, compact = false }: { inspections: Inspection[]; compact?: boolean }) {
  const { t, language } = useApp()
  const sorted = [...inspections].sort((a, b) => b.date.localeCompare(a.date))

  if (!sorted.length) return <p className="field-empty">{t('Your saved inspections will appear here.', 'Tus inspecciones guardadas aparecerán aquí.')}</p>

  return (
    <div className="field-list">
      {(compact ? sorted.slice(0, 3) : sorted).map(inspection => (
        <Link className="field-record field-activity-link" key={inspection.id} to={`/trees/${encodeURIComponent(inspection.treeId)}`}>
          <span className="field-record-icon"><CircleCheck size={19} /></span>
          <span><strong>{t('Inspection saved', 'Inspección guardada')} · {inspection.treeId}</strong><small>{dateLabel(inspection.date, language)}</small></span>
          <span className="field-record-status">{getLabel(inspection.health, t)}</span>
        </Link>
      ))}
    </div>
  )
}

export function FieldPage() {
  const { t, orgId, workerId, online, setWorker } = useApp()
  const data = useOrganization(orgId)
  const [params] = useSearchParams()
  const currentView = params.get('view')
  const worker = getFieldWorker(data?.workers ?? [], workerId)
  const activeWorkers = data?.workers.filter(item => item.status === 'active') ?? []
  const outstanding = data?.tasks.filter(task => task.workerId === worker?.id && !task.completedAt) ?? []
  const inspections = data?.inspections.filter(inspection => inspection.workerId === worker?.id) ?? []

  if (currentView === 'tasks' || currentView === 'activity') {
    const isTasks = currentView === 'tasks'
    return (
      <div className="field-container field-utility">
        <div className="field-page-intro">
          <Link className="field-backlink" to="/field">{t('Field home', 'Inicio de campo')}</Link>
          <h1>{isTasks ? t('My tasks', 'Mis tareas') : t('My activity', 'Mi actividad')}</h1>
          <p>{isTasks ? t('Keep track of your assigned field work.', 'Consulta tu trabajo de campo asignado.') : t('Review the inspections saved on this device.', 'Consulta las inspecciones guardadas en este dispositivo.')}</p>
        </div>
        <section className="panel field-module">
          <div className="field-section-title">
            <span className="field-record-icon">{isTasks ? <ClipboardList size={19} /> : <Activity size={19} />}</span>
            <h2>{isTasks ? t('Open tasks', 'Tareas pendientes') : t('Inspections', 'Inspecciones')}</h2>
          </div>
          {!data ? <p className="field-empty">{t('Loading…', 'Cargando…')}</p> : isTasks ? <TaskRows tasks={outstanding} /> : <ActivityRows inspections={inspections} />}
        </section>
      </div>
    )
  }

  return (
    <div className="field-container field-home">
      <div className="field-page-intro field-home-intro">
        <div className="field-home-meta">
          <div className="eyebrow">{data?.organization?.name ?? t('Plantation', 'Plantación')}</div>
          <div className={`field-connection ${online ? 'is-online' : ''}`}>
            {online ? <Wifi size={15} /> : <WifiOff size={15} />}
            {online ? t('Online', 'En línea') : t('Offline', 'Sin conexión')}
          </div>
        </div>
        <h1>{worker ? t(`Hello, ${worker.name.split(' ')[0]}`, `Hola, ${worker.name.split(' ')[0]}`) : t('Field workspace', 'Espacio de campo')}</h1>
        <p>{t('Record your fieldwork and find assigned tasks.', 'Registra tu trabajo de campo y consulta tus tareas.')}</p>
      </div>

      <Link className="field-hero" to="/scan">
        <span className="field-hero-art" aria-hidden="true"><i /><i /><i /><QrCode size={64} strokeWidth={1.2} /></span>
        <div>
          <span className="field-hero-icon"><QrCode size={22} /></span>
          <h2>{t('Scan a tree', 'Escanear un árbol')}</h2>
          <p>{t('Open a tree record with its QR label.', 'Abre un expediente con la etiqueta QR.')}</p>
        </div>
      </Link>

      <div className="field-home-actions">
        <Link className="panel field-home-action" to="/inspection">
          <span className="field-record-icon"><ClipboardPlus size={22} /></span>
          <strong>{t('New inspection', 'Nueva inspección')}</strong>
        </Link>
        <Link className="panel field-home-action" to="/scan?view=search">
          <span className="field-record-icon"><Search size={22} /></span>
          <strong>{t('Find a tree', 'Buscar un árbol')}</strong>
        </Link>
      </div>

      <section className="panel field-module">
        <div className="field-section-title">
          <span className="field-record-icon"><ClipboardList size={19} /></span>
          <h2>{t('My tasks', 'Mis tareas')}</h2>
          <Link to="/field?view=tasks">{t('View all', 'Ver todas')}</Link>
        </div>
        {!data ? <p className="field-empty">{t('Loading…', 'Cargando…')}</p> : <TaskRows tasks={outstanding} compact />}
      </section>

      <section className="panel field-module">
        <div className="field-section-title">
          <span className="field-record-icon"><Clock3 size={19} /></span>
          <h2>{t('Recent activity', 'Actividad reciente')}</h2>
          <Link to="/field?view=activity">{t('View all', 'Ver toda')}</Link>
        </div>
        {!data ? <p className="field-empty">{t('Loading…', 'Cargando…')}</p> : <ActivityRows inspections={inspections} compact />}
      </section>

      {activeWorkers.length > 1 && <label className="field-label field-worker-select">{t('Demo field worker', 'Trabajador de campo de demostración')}
        <select className="input" value={worker?.id ?? ''} onChange={event => setWorker(event.target.value)}>
          {activeWorkers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
    </div>
  )
}
