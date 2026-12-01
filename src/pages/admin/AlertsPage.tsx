import { useState } from 'react'
import { Bell, BellDot, CalendarClock, Check, CheckCheck, ClipboardList, Clock4, Image, Leaf, MapPin, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/context'
import { useOrganization } from '../../hooks/useData'
import { ALERT_TYPES } from '../../models'
import type { Alert, AlertType } from '../../models'
import { repository } from '../../repository/db'
import { AdminEmpty, AdminHeading, AdminPager, alertLabels, formatDate, formatNumber, taskLabels } from './shared'

const alertStyles = {
  sickTree: { icon: Leaf, tone: 'red' },
  inspectionOverdue: { icon: CalendarClock, tone: 'amber' },
  verificationPending: { icon: ShieldAlert, tone: 'amber' },
  coordinatesInconsistent: { icon: MapPin, tone: 'red' },
  taskOverdue: { icon: Clock4, tone: 'amber' },
  photoReview: { icon: Image, tone: 'slate' },
} as const

function getRelatedPath(alert: Alert) {
  if (alert.taskId) return `/tasks?task=${encodeURIComponent(alert.taskId)}`
  if (!alert.treeId) return null
  const treeId = encodeURIComponent(alert.treeId)
  if (alert.type === 'verificationPending' || alert.type === 'coordinatesInconsistent' || alert.type === 'photoReview') return `/verification?tree=${treeId}`
  return `/trees/${treeId}`
}

export function AlertsPage() {
  const { t, orgId } = useApp()
  const data = useOrganization(orgId)
  const [params, setParams] = useSearchParams()
  const selectedTree = params.get('tree')
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [typeFilter, setTypeFilter] = useState<AlertType | 'all'>('all')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!data) return <p role="status">{t('Loading alerts…', 'Cargando alertas…')}</p>

  const alerts = data.alerts
  const unread = alerts.filter(item => !item.read)
  const visible = alerts.filter(item => {
    const matchesStatus = readFilter === 'all' || (readFilter === 'read' ? item.read : !item.read)
    return matchesStatus && (typeFilter === 'all' || typeFilter === item.type) && (!selectedTree || selectedTree === item.treeId)
  }).sort((a, b) => b.date.localeCompare(a.date))
  const tasks = new Map(data.tasks.map(task => [task.id, task]))
  const trees = new Map(data.trees.map(tree => [tree.id, tree]))
  const pages = Math.max(1, Math.ceil(visible.length / 10))
  const currentPage = Math.min(page, pages)
  const filters = [
    { key: 'all', label: t('All alerts', 'Todas las alertas'), count: alerts.length },
    { key: 'unread', label: t('Unread', 'Sin leer'), count: unread.length },
    { key: 'read', label: t('Read', 'Leídas'), count: alerts.length - unread.length },
  ] as const

  async function markRead(items: Alert[]) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await Promise.all(items.filter(item => !item.read).map(item => repository.markAlertRead(item.id)))
    } catch {
      setError(t('The alert status could not be updated. Please try again.', 'No se pudo actualizar el estado de la alerta. Inténtalo de nuevo.'))
    } finally {
      setBusy(false)
    }
  }

  return <div className="admin-page">
    <AdminHeading title={t('Alerts', 'Alertas')} description={t('Follow up on plantation health, verification and overdue field work.', 'Da seguimiento a la salud de la plantación, la verificación y el trabajo de campo vencido.')} actions={
      <button type="button" className="btn btn-secondary" disabled={busy || !unread.length} onClick={() => void markRead(unread)}><CheckCheck size={18} />{t('Mark all as read', 'Marcar todas como leídas')}</button>
    } />
    <div className="admin-metrics admin-metrics-three">
      {[
        { icon: BellDot, label: t('Unread alerts', 'Alertas sin leer'), value: unread.length, tone: 'amber' },
        { icon: ShieldCheck, label: t('Read alerts', 'Alertas leídas'), value: alerts.length - unread.length, tone: 'green' },
        { icon: Bell, label: t('Total alerts', 'Total de alertas'), value: alerts.length, tone: 'slate' },
      ].map(({ icon: Icon, label, value, tone }) => <div className="panel admin-stat" key={label}><span className={`admin-iconbox admin-icon-${tone}`}><Icon size={18} /></span><div><span>{label}</span><strong>{formatNumber(value, t)}</strong></div></div>)}
    </div>
    <section className="panel admin-panel admin-table-panel" aria-label={t('Alert list', 'Lista de alertas')}>
      <div className="admin-toolbar">
        <div className="admin-tabs" aria-label={t('Filter by read status', 'Filtrar por estado de lectura')}>
          {filters.map(filter => <button type="button" key={filter.key} aria-pressed={readFilter === filter.key} onClick={() => { setPage(1); setReadFilter(filter.key) }}>{filter.label}<span>{filter.count}</span></button>)}
        </div>
        <label className="admin-alert-type">
          <span className="admin-visually-hidden">{t('Filter by alert type', 'Filtrar por tipo de alerta')}</span>
          <select className="input" value={typeFilter} onChange={event => { setPage(1); setTypeFilter(event.target.value as AlertType | 'all') }}>
            <option value="all">{t('All alert types', 'Todos los tipos de alerta')}</option>
            {ALERT_TYPES.map(key => <option value={key} key={key}>{t(...alertLabels[key])}</option>)}
          </select>
        </label>
      </div>
      {selectedTree && <div className="admin-focus-strip"><strong>{t('Alerts for', 'Alertas de')} {selectedTree}</strong><button type="button" className="btn btn-ghost" onClick={() => { setPage(1); setParams({}) }}>{t('Clear tree filter', 'Quitar filtro de árbol')}</button></div>}
      {error && <p className="admin-error admin-inset" role="alert">{error}</p>}
      {!visible.length ? <AdminEmpty title={t('No alerts for this filter', 'No hay alertas para este filtro')} /> : <>
        <div className="admin-rows admin-alert-rows">
          {visible.slice((currentPage - 1) * 10, currentPage * 10).map(alert => {
            const { icon: Icon, tone } = alertStyles[alert.type]
            const task = alert.taskId ? tasks.get(alert.taskId) : undefined
            const tree = alert.treeId ? trees.get(alert.treeId) : undefined
            const path = getRelatedPath(alert)
            const title = t(...alertLabels[alert.type])
            const related = task ? task.title || t(...taskLabels[task.type]) : tree ? `${tree.id} · ${tree.sector}` : alert.treeId || alert.taskId
            return <article className={`admin-row admin-alert-row${alert.read ? '' : ' admin-alert-unread'}`} key={alert.id}>
              <span className={`admin-iconbox admin-icon-${tone}`}><Icon size={19} /></span>
              <div className="admin-grow"><strong>{title}</strong><span>{related && `${related} · `}{formatDate(alert.date, t, true)}</span></div>
              <div className="admin-actions">
                {!alert.read && <span className="admin-unread-dot" title={t('Unread', 'Sin leer')}><span className="admin-visually-hidden">{t('Unread', 'Sin leer')}</span></span>}
                {path && <Link className="btn btn-secondary" to={path}>{t('Open', 'Abrir')}</Link>}
                {!alert.read && <button type="button" className="btn btn-ghost admin-icon-button" disabled={busy} title={t('Mark as read', 'Marcar como leída')} aria-label={`${t('Mark as read', 'Marcar como leída')}: ${title}`} onClick={() => void markRead([alert])}><Check size={17} /></button>}
                {alert.read && <span className="admin-read-icon" title={t('Read', 'Leída')} aria-label={t('Read', 'Leída')}><Check size={17} /></span>}
              </div>
            </article>
          })}
        </div>
        <AdminPager page={currentPage} pages={pages} onChange={setPage} />
      </>}
    </section>
    {alerts.length === 0 && <aside className="admin-note"><ClipboardList size={18} />{t('Alerts created by field activity appear here.', 'Las alertas generadas por la actividad de campo aparecen aquí.')}</aside>}
  </div>
}
