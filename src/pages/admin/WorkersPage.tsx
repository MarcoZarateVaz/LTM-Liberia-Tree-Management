import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, ClipboardCheck, ClipboardList, History, MapPin, Pencil, Plus, Search, Trees, UserCheck, UserRound, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useApp } from '../../app/context'
import { newRecordId } from '../../data/metrics'
import { useOrganization } from '../../hooks/useData'
import type { OrganizationData, Worker, WorkerStatus } from '../../models'
import { repository } from '../../repository/db'
import { AdminDialog, AdminEmpty, AdminHeading, AdminPager, AdminSubmit, formatDate, formatNumber, taskLabels, useSave } from './shared'

const workerStatuses: WorkerStatus[] = ['active', 'inactive']
const workerStatusLabels: Record<WorkerStatus, [string, string]> = { active: ['Active', 'Activo'], inactive: ['Inactive', 'Inactivo'] }

function WorkerForm({ data, worker, close }: { data: OrganizationData; worker?: Worker; close: () => void }) {
  const { t, orgId } = useApp()
  const { busy, error, save } = useSave(close)
  const [name, setName] = useState(worker?.name ?? '')
  const [plantationId, setPlantationId] = useState(worker?.plantationId ?? data.plantations[0]?.id ?? '')
  const sectors = data.plantations.find(plantation => plantation.id === plantationId)?.sectors ?? []
  const [sector, setSector] = useState(worker?.sector ?? sectors[0] ?? '')
  const [status, setStatus] = useState<WorkerStatus>(worker?.status ?? 'active')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim() || !plantationId || !sector) return
    void save(() => repository.saveWorker({
      id: worker?.id ?? newRecordId('WRK'),
      orgId,
      plantationId,
      name: name.trim(),
      sector,
      status,
    }))
  }

  return <AdminDialog title={worker ? t('Edit field worker', 'Editar trabajador de campo') : t('Add field worker', 'Agregar trabajador de campo')} close={close}>
    <form className="admin-form" onSubmit={submit}>
      {worker && <label className="field-label">{t('Worker ID', 'ID del trabajador')}<input className="input" value={worker.id} readOnly /></label>}
      <label className="field-label">{t('Full name', 'Nombre completo')}<input className="input" autoFocus value={name} onChange={event => setName(event.target.value)} placeholder={t('Demo worker name', 'Nombre del trabajador de demostración')} maxLength={100} required /></label>
      <label className="field-label">{t('Plantation', 'Plantación')}<select className="input" value={plantationId} onChange={event => {
        const id = event.target.value
        setPlantationId(id)
        setSector(data.plantations.find(plantation => plantation.id === id)?.sectors[0] ?? '')
      }} required>{data.plantations.map(plantation => <option value={plantation.id} key={plantation.id}>{plantation.name}</option>)}</select></label>
      <div className="admin-form-grid">
        <label className="field-label">{t('Assigned sector', 'Sector asignado')}<select className="input" value={sector} onChange={event => setSector(event.target.value)} required>
          {sectors.length ? sectors.map(item => <option key={item}>{item}</option>) : <option value="">{t('No sectors', 'Sin sectores')}</option>}
        </select></label>
        <label className="field-label">{t('Status', 'Estado')}<select className="input" value={status} onChange={event => setStatus(event.target.value as WorkerStatus)}>
          {workerStatuses.map(item => <option key={item} value={item}>{t(...workerStatusLabels[item])}</option>)}
        </select></label>
      </div>
      <AdminSubmit cancel={close} busy={busy} error={error} label={t('Save worker', 'Guardar trabajador')} />
    </form>
  </AdminDialog>
}

interface WorkerActivity {
  id: string
  date: string
  kind: 'inspection' | 'task'
  label: string
  href: string
}

function useWorkerRecords(data: OrganizationData | undefined) {
  return useMemo(() => {
    const summaries = new Map<string, {
      treeIds: Set<string>
      inspections: number
      pending: number
      activity: WorkerActivity[]
      latest: string | null
    }>()
    if (!data) return summaries

    for (const worker of data.workers) {
      summaries.set(worker.id, { treeIds: new Set(), inspections: 0, pending: 0, activity: [], latest: null })
    }
    for (const inspection of data.inspections) {
      const summary = summaries.get(inspection.workerId)
      if (!summary) continue
      summary.treeIds.add(inspection.treeId)
      summary.inspections++
      summary.activity.push({
        id: inspection.id, date: inspection.date, kind: 'inspection', label: inspection.treeId,
        href: `/trees/${encodeURIComponent(inspection.treeId)}`,
      })
    }
    for (const task of data.tasks) {
      const summary = summaries.get(task.workerId)
      if (!summary) continue
      if (task.completedAt) summary.activity.push({
        id: task.id, date: task.completedAt, kind: 'task', label: task.id,
        href: `/tasks?task=${encodeURIComponent(task.id)}`,
      })
      else summary.pending++
    }
    for (const summary of summaries.values()) {
      summary.activity.sort((a, b) => b.date.localeCompare(a.date))
      summary.latest = summary.activity[0]?.date ?? null
    }
    return summaries
  }, [data])
}

function WorkerHistory({ worker, activity, tasks, close }: { worker: Worker; activity: WorkerActivity[]; tasks: OrganizationData['tasks']; close: () => void }) {
  const { t } = useApp()
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState<'all' | WorkerActivity['kind']>('all')
  const records = activity.filter(item => filter === 'all' || item.kind === filter)
  const pages = Math.max(1, Math.ceil(records.length / 8))
  const currentPage = Math.min(page, pages)
  const filters = [
    { key: 'all', label: t('All activity', 'Toda la actividad') },
    { key: 'inspection', label: t('Inspections', 'Inspecciones') },
    { key: 'task', label: t('Tasks', 'Tareas') },
  ] as const

  return <AdminDialog title={`${worker.name} · ${t('Activity history', 'Historial de actividad')}`} close={close}>
    <div className="admin-tabs admin-history-tabs" aria-label={t('Filter worker activity', 'Filtrar actividad del trabajador')}>
      {filters.map(item => <button key={item.key} type="button" aria-pressed={filter === item.key} onClick={() => { setPage(1); setFilter(item.key) }}>{item.label}</button>)}
    </div>
    {!records.length ? <AdminEmpty title={t('No activity for this filter', 'No hay actividad para este filtro')} /> : <div className="admin-rows">
      {records.slice((currentPage - 1) * 8, currentPage * 8).map(item => {
        const task = item.kind === 'task' ? tasks.find(candidate => candidate.id === item.id) : undefined
        const label = task ? task.title || t(...taskLabels[task.type]) : item.label
        const Icon = item.kind === 'inspection' ? ClipboardCheck : ClipboardList
        return <Link className="admin-row admin-row-tight admin-row-link" to={item.href} key={item.id} onClick={close}>
          <span className="admin-iconbox"><Icon size={16} /></span><div className="admin-grow">
            <strong>{label}</strong><span>{item.kind === 'inspection' ? t('Inspection recorded', 'Inspección registrada') : t('Task completed', 'Tarea completada')} · {formatDate(item.date, t, true)}</span>
          </div>
        </Link>
      })}
    </div>}
    <AdminPager page={currentPage} pages={pages} onChange={setPage} />
  </AdminDialog>
}

export function WorkersPage() {
  const { t, orgId } = useApp()
  const data = useOrganization(orgId)
  const [filter, setFilter] = useState<'all' | WorkerStatus>('all')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<Worker | 'new' | null>(null)
  const [history, setHistory] = useState<Worker | null>(null)
  const [page, setPage] = useState(1)
  const summaries = useWorkerRecords(data)
  if (!data) return <p role="status">{t('Loading workers…', 'Cargando trabajadores…')}</p>

  const plantationsById = new Map(data.plantations.map(plantation => [plantation.id, plantation]))
  const query = search.trim().toLocaleLowerCase()
  const visible = data.workers.filter(worker => {
    const plantation = plantationsById.get(worker.plantationId)
    return (filter === 'all' || worker.status === filter) &&
      `${worker.name} ${worker.id} ${worker.sector} ${plantation?.name ?? ''}`.toLocaleLowerCase().includes(query)
  }).sort((a, b) => a.name.localeCompare(b.name))
  const pages = Math.max(1, Math.ceil(visible.length / 12))
  const currentPage = Math.min(page, pages)
  const activeWorkers = data.workers.filter(worker => worker.status === 'active').length
  const metrics = [
    { icon: UsersRound, label: t('Team members', 'Integrantes del equipo'), value: data.workers.length, color: 'green' },
    { icon: UserCheck, label: t('Active workers', 'Trabajadores activos'), value: activeWorkers, color: 'green' },
    { icon: ClipboardCheck, label: t('Inspections completed', 'Inspecciones completadas'), value: data.inspections.length, color: 'slate' },
  ]

  return <div className="admin-page">
    <AdminHeading title={t('Field workers', 'Trabajadores de campo')} description={t('Manage plantation assignments and review completed field work.', 'Administra las asignaciones de plantación y consulta el trabajo realizado.')} actions={
      <button type="button" className="btn btn-primary" disabled={data.plantations.length === 0} onClick={() => setForm('new')}><Plus size={17} />{t('Add worker', 'Agregar trabajador')}</button>
    } />
    <div className="admin-metrics admin-metrics-three">
      {metrics.map(({ icon: Icon, label, value, color }) => <div className="panel admin-stat" key={label}><span className={`admin-iconbox admin-icon-${color}`}><Icon size={18} /></span><div><span>{label}</span><strong>{formatNumber(value, t)}</strong></div></div>)}
    </div>
    <section className="panel admin-panel admin-table-panel" aria-label={t('Worker list', 'Lista de trabajadores')}>
      <div className="admin-toolbar">
        <div className="admin-tabs" aria-label={t('Worker status filter', 'Filtro de estado de trabajador')}>
          <button type="button" aria-pressed={filter === 'all'} onClick={() => { setFilter('all'); setPage(1) }}>{t('All workers', 'Todos')}</button>
          {workerStatuses.map(status => <button key={status} type="button" aria-pressed={filter === status} onClick={() => { setFilter(status); setPage(1) }}>{t(...workerStatusLabels[status])}</button>)}
        </div>
        <label className="admin-search"><Search size={17} /><span className="admin-visually-hidden">{t('Search workers', 'Buscar trabajadores')}</span><input className="input" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder={t('Search workers…', 'Buscar trabajadores…')} /></label>
      </div>
      {!visible.length ? <AdminEmpty title={t('No workers found', 'No se encontraron trabajadores')} body={data.plantations.length === 0 ? t('A plantation is required to assign workers.', 'Se necesita una plantación para asignar trabajadores.') : undefined} /> : <>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th scope="col">{t('Worker', 'Trabajador')}</th><th scope="col">{t('Plantation & sector', 'Plantación y sector')}</th><th scope="col">{t('Status', 'Estado')}</th><th scope="col">{t('Field work', 'Trabajo de campo')}</th><th scope="col">{t('Last activity', 'Última actividad')}</th><th scope="col"><span className="admin-visually-hidden">{t('Actions', 'Acciones')}</span></th></tr></thead>
            <tbody>{visible.slice((currentPage - 1) * 12, currentPage * 12).map(worker => {
              const summary = summaries.get(worker.id)
              const initials = worker.name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('')
              return <tr key={worker.id}>
                <td><div className="admin-table-identity"><span className="admin-avatar" aria-hidden="true">{initials || <UserRound size={17} />}</span><div><strong>{worker.name}</strong><small className="admin-worker-id" title={worker.id}>{worker.id}</small></div></div></td>
                <td><strong>{plantationsById.get(worker.plantationId)?.name ?? '—'}</strong><small><MapPin size={13} />{worker.sector}</small></td>
                <td><span className={`admin-badge admin-badge-${worker.status}`}>{t(...workerStatusLabels[worker.status])}</span></td>
                <td><div className="admin-worker-totals">
                  <span><Trees size={14} /><strong>{formatNumber(summary?.treeIds.size ?? 0, t)}</strong>{t('trees', 'árboles')}</span>
                  <span><ClipboardCheck size={14} /><strong>{formatNumber(summary?.inspections ?? 0, t)}</strong>{t('inspections', 'inspecciones')}</span>
                  <span><ClipboardList size={14} /><strong>{formatNumber(summary?.pending ?? 0, t)}</strong>{t('pending tasks', 'tareas pendientes')}</span>
                </div></td>
                <td>{formatDate(summary?.latest, t)}</td>
                <td><div className="admin-actions admin-actions-end">
                  {worker.status === 'active' && <Link to={`/tasks?worker=${encodeURIComponent(worker.id)}`} className="btn btn-secondary admin-icon-button" aria-label={`${t('Assign task to', 'Asignar tarea a')} ${worker.name}`} title={t('Assign task', 'Asignar tarea')}><ClipboardList size={16} /></Link>}
                  <button type="button" className="btn btn-ghost admin-icon-button" aria-label={`${t('Activity history for', 'Historial de actividad de')} ${worker.name}`} title={t('Activity history', 'Historial de actividad')} onClick={() => setHistory(worker)}><History size={17} /></button>
                  <button type="button" className="btn btn-ghost admin-icon-button" aria-label={`${t('Edit', 'Editar')} ${worker.name}`} title={t('Edit worker', 'Editar trabajador')} onClick={() => setForm(worker)}><Pencil size={16} /></button>
                </div></td>
              </tr>
            })}</tbody>
          </table>
        </div>
        <AdminPager page={currentPage} pages={pages} onChange={setPage} />
      </>}
    </section>
    <aside className="admin-note"><Activity size={18} />{t('Activity includes completed tasks and recorded inspections.', 'La actividad incluye tareas completadas e inspecciones registradas.')}</aside>
    {form && <WorkerForm data={data} worker={form === 'new' ? undefined : form} close={() => setForm(null)} />}
    {history && <WorkerHistory worker={history} tasks={data.tasks} activity={summaries.get(history.id)?.activity ?? []} close={() => setHistory(null)} />}
  </div>
}
