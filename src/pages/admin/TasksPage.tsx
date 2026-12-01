import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, CalendarDays, Check, CircleCheck, ClipboardList, Pencil, Plus, Search, Trees, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/context'
import { localDateKey, newRecordId } from '../../data/metrics'
import { useOrganization } from '../../hooks/useData'
import { PRIORITIES, TASK_TYPES } from '../../models'
import type { OrganizationData, Priority, Task, TaskType } from '../../models'
import { repository } from '../../repository/db'
import { AdminDialog, AdminEmpty, AdminHeading, AdminPager, AdminSubmit, formatDate, formatNumber, priorityLabels, taskLabels, useSave } from './shared'

const statuses = ['all', 'upcoming', 'overdue', 'completed'] as const
type TaskFilter = typeof statuses[number]

function taskStatus(task: Task, today: string): Exclude<TaskFilter, 'all'> {
  if (task.completedAt) return 'completed'
  return task.dueAt.slice(0, 10) < today ? 'overdue' : 'upcoming'
}

const statusLabels = {
  all: ['All tasks', 'Todas'],
  upcoming: ['Upcoming', 'Próximas'],
  overdue: ['Overdue', 'Vencidas'],
  completed: ['Completed', 'Completadas'],
} as const

function TaskForm({ data, task, initialWorkerId, close }: { data: OrganizationData; task?: Task; initialWorkerId?: string; close: () => void }) {
  const { t, orgId } = useApp()
  const { busy, error, save } = useSave(close)
  const [title, setTitle] = useState(task?.title ?? '')
  const [type, setType] = useState<TaskType>(task?.type ?? 'inspection')
  const [dueAt, setDueAt] = useState(task?.dueAt.slice(0, 10) ?? localDateKey())
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'normal')
  const workers = data.workers.filter(worker => worker.status === 'active' || worker.id === task?.workerId)
  const [workerId, setWorkerId] = useState(task?.workerId ?? workers.find(worker => worker.id === initialWorkerId)?.id ?? workers[0]?.id ?? '')
  const [treeIds, setTreeIds] = useState(task?.treeIds ?? [])
  const [treeQuery, setTreeQuery] = useState('')
  const worker = workers.find(candidate => candidate.id === workerId)
  const assignedTrees = data.trees.filter(tree => tree.plantationId === worker?.plantationId)
  const query = treeQuery.trim().toLocaleLowerCase()
  const matchingTrees = assignedTrees.filter(tree => {
    const matches = `${tree.id} ${tree.species} ${tree.sector}`.toLocaleLowerCase().includes(query)
    return matches && !treeIds.includes(tree.id)
  })
  const choices = matchingTrees.slice(0, 8)

  function changeWorker(id: string) {
    const nextWorker = workers.find(candidate => candidate.id === id)
    if (nextWorker?.plantationId !== worker?.plantationId) setTreeIds([])
    setWorkerId(id)
  }

  function addTree(id: string) {
    setTreeIds(current => [...current, id])
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!workerId) return
    void save(() => repository.saveTask({
      id: task?.id ?? newRecordId('TASK'),
      orgId,
      workerId,
      title: title.trim(),
      type,
      dueAt,
      priority,
      treeIds,
      completedAt: task?.completedAt ?? null,
    }))
  }

  return <AdminDialog title={task ? t('Edit task', 'Editar tarea') : t('Assign a new task', 'Asignar una nueva tarea')} close={close}>
    <form className="admin-form" onSubmit={submit}>
      <label className="field-label">{t('Task title', 'Título de la tarea')} <span className="admin-muted">({t('optional', 'opcional')})</span><input className="input" maxLength={100} value={title} onChange={event => setTitle(event.target.value)} placeholder={t('e.g. Check the northern block', 'p. ej., Revisar el bloque norte')} autoFocus /></label>
      <div className="admin-form-grid">
        <label className="field-label">{t('Task type', 'Tipo de tarea')}<select className="input" value={type} onChange={event => setType(event.target.value as TaskType)}>{TASK_TYPES.map(item => <option key={item} value={item}>{t(...taskLabels[item])}</option>)}</select></label>
        <label className="field-label">{t('Assigned worker', 'Trabajador asignado')}<select className="input" value={workerId} onChange={event => changeWorker(event.target.value)} required>
          {!workers.length && <option value="">{t('No active workers', 'No hay trabajadores activos')}</option>}
          {workers.map(item => <option key={item.id} value={item.id}>{item.name} · {item.sector}</option>)}
        </select></label>
        <label className="field-label">{t('Due date', 'Fecha límite')}<input className="input" type="date" value={dueAt} onChange={event => setDueAt(event.target.value)} required /></label>
        <label className="field-label">{t('Priority', 'Prioridad')}<select className="input" value={priority} onChange={event => setPriority(event.target.value as Priority)}>{PRIORITIES.map(item => <option key={item} value={item}>{t(...priorityLabels[item])}</option>)}</select></label>
      </div>
      <fieldset className="admin-tree-picker">
        <legend>{t('Selected trees', 'Árboles seleccionados')} · {treeIds.length} <span className="admin-muted">({t('optional', 'opcional')})</span></legend>
        {treeIds.length > 0 && <div className="admin-chips">{treeIds.map(id => <button key={id} type="button" className="admin-chip" aria-label={`${t('Remove', 'Quitar')} ${id}`} onClick={() => setTreeIds(current => current.filter(value => value !== id))}>{id}<X size={14} /></button>)}</div>}
        <label className="field-label">
          <span className="admin-visually-hidden">{t('Search available trees', 'Buscar árboles disponibles')}</span>
          <span className="admin-search"><Search size={17} /><input className="input" value={treeQuery} onChange={event => setTreeQuery(event.target.value)} placeholder={t('Tree ID, species, or sector', 'ID, especie o sector')} /></span>
        </label>
        <div className="admin-picker-options">
          {choices.map(tree => <button key={tree.id} type="button" onClick={() => addTree(tree.id)}><span><strong>{tree.id}</strong><small>{tree.species} · {tree.sector}</small></span><Plus size={16} /></button>)}
          {!choices.length && <p>{t('No matching trees available for this worker.', 'No hay árboles disponibles que coincidan para este trabajador.')}</p>}
        </div>
        {matchingTrees.length > choices.length && <small className="admin-muted">{t('Search to narrow the list.', 'Usa la búsqueda para acotar la lista.')}</small>}
      </fieldset>
      <AdminSubmit cancel={close} busy={busy || !workers.length} error={error} label={t('Save task', 'Guardar tarea')} />
    </form>
  </AdminDialog>
}

export function TasksPage() {
  const { t, orgId } = useApp()
  const data = useOrganization(orgId)
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [form, setForm] = useState<Task | 'new' | null>(null)
  const [completingId, setCompletingId] = useState('')
  const [error, setError] = useState('')
  const selectedId = params.get('task')
  const workerId = params.get('worker') ?? undefined
  const today = localDateKey()
  const workersById = useMemo(() => new Map(data?.workers.map(worker => [worker.id, worker])), [data?.workers])
  if (!data) return <p role="status">{t('Loading tasks…', 'Cargando tareas…')}</p>

  const ordered = [...data.tasks].sort((a, b) => Number(Boolean(a.completedAt)) - Number(Boolean(b.completedAt)) || a.dueAt.localeCompare(b.dueAt))
  const count = (state: TaskFilter) => ordered.filter(task => state === 'all' || taskStatus(task, today) === state).length
  const query = search.trim().toLocaleLowerCase()
  const titleOf = (task: Task) => task.title || t(...taskLabels[task.type])
  const matches = ordered.filter(task => {
    if (selectedId) return selectedId === task.id
    if (filter !== 'all' && taskStatus(task, today) !== filter) return false
    return `${titleOf(task)} ${workersById.get(task.workerId)?.name ?? ''} ${task.treeIds.join(' ')}`.toLocaleLowerCase().includes(query)
  })
  const canCreate = data.workers.some(worker => worker.status === 'active')
  const pages = Math.max(1, Math.ceil(matches.length / 12))
  const currentPage = Math.min(page, pages)
  const highlights = [
    { key: 'upcoming', icon: CalendarDays, color: 'green' },
    { key: 'overdue', icon: AlertCircle, color: 'amber' },
    { key: 'completed', icon: CircleCheck, color: 'slate' },
  ] as const

  async function complete(task: Task) {
    if (completingId) return
    setCompletingId(task.id)
    setError('')
    try {
      await repository.completeTask(task.id)
    } catch {
      setError(t('The task could not be completed. Please try again.', 'No se pudo completar la tarea. Inténtalo de nuevo.'))
    } finally {
      setCompletingId('')
    }
  }

  return <div className="admin-page">
    <AdminHeading title={t('Tasks & maintenance', 'Tareas y mantenimiento')} description={t('Assign plantation work and follow up on deadlines.', 'Asigna labores de campo y haz seguimiento de los plazos.')} actions={canCreate
      ? <button type="button" className="btn btn-primary" onClick={() => setForm('new')}><Plus size={17} />{t('New task', 'Nueva tarea')}</button>
      : <Link className="btn btn-secondary" to="/workers">{t('Manage workers', 'Administrar trabajadores')}</Link>} />
    <div className="admin-metrics admin-metrics-three">
      {highlights.map(({ key, icon: Icon, color }) => <div className="panel admin-stat" key={key}><span className={`admin-iconbox admin-icon-${color}`}><Icon size={18} /></span><div><span>{t(statusLabels[key][0], statusLabels[key][1])}</span><strong>{formatNumber(count(key), t)}</strong></div></div>)}
    </div>
    {workerId && workersById.get(workerId)?.status === 'active' && <div className="admin-note"><ClipboardList size={18} /><span>{t('Assigning work to', 'Asignando trabajo a')} <strong>{workersById.get(workerId)?.name}</strong></span><button className="btn btn-secondary" type="button" onClick={() => setForm('new')}>{t('Assign task', 'Asignar tarea')}</button></div>}
    <section className="panel admin-panel admin-table-panel" aria-label={t('Task list', 'Lista de tareas')}>
      <div className="admin-toolbar">
        <div className="admin-tabs" aria-label={t('Task status filter', 'Filtro de estado de tarea')}>
          {statuses.map(state => <button key={state} type="button" aria-pressed={!selectedId && filter === state} onClick={() => { setFilter(state); setPage(1); if (selectedId) setParams({}) }}>{t(statusLabels[state][0], statusLabels[state][1])}</button>)}
        </div>
        <label className="admin-search"><Search size={17} /><span className="admin-visually-hidden">{t('Search tasks', 'Buscar tareas')}</span><input className="input" value={search} onChange={event => { setSearch(event.target.value); setPage(1); if (selectedId) setParams({}) }} placeholder={t('Search tasks…', 'Buscar tareas…')} /></label>
      </div>
      {selectedId && <div className="admin-focus-strip"><strong>{t('Selected task', 'Tarea seleccionada')} · {selectedId}</strong><button type="button" className="btn btn-ghost" onClick={() => setParams({})}>{t('Clear selection', 'Quitar selección')}</button></div>}
      {error && <p className="admin-error admin-inset" role="alert">{error}</p>}
      {!matches.length ? <AdminEmpty title={t('No tasks found', 'No se encontraron tareas')} body={!canCreate ? t('Add an active worker to assign field tasks.', 'Agrega un trabajador activo para asignar tareas de campo.') : undefined} /> : <>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th scope="col">{t('Task', 'Tarea')}</th><th scope="col">{t('Assigned to', 'Asignada a')}</th><th scope="col">{t('Due date', 'Fecha límite')}</th><th scope="col">{t('Priority', 'Prioridad')}</th><th scope="col">{t('Status', 'Estado')}</th><th scope="col"><span className="admin-visually-hidden">{t('Actions', 'Acciones')}</span></th></tr></thead>
            <tbody>{matches.slice((currentPage - 1) * 12, currentPage * 12).map(task => {
              const status = taskStatus(task, today)
              const worker = workersById.get(task.workerId)
              return <tr key={task.id}>
                <td><div className="admin-table-identity"><span className="admin-iconbox"><ClipboardList size={17} /></span><div><strong>{titleOf(task)}</strong><span className="admin-tree-links">{task.treeIds.slice(0, 3).map(id => <Link key={id} to={`/trees/${encodeURIComponent(id)}`}>{id}</Link>)}{task.treeIds.length > 3 && <span>+{task.treeIds.length - 3}</span>}</span></div></div></td>
                <td><strong>{worker?.name ?? '—'}</strong><small>{worker?.sector}</small></td>
                <td>{formatDate(task.dueAt, t)}</td>
                <td><span className={`admin-badge admin-badge-${task.priority}`}>{t(...priorityLabels[task.priority])}</span></td>
                <td><span className={`admin-badge admin-badge-${status}`}>{t(statusLabels[status][0], statusLabels[status][1])}</span></td>
                <td><div className="admin-actions admin-actions-end">
                  {!task.completedAt && <button type="button" className="btn btn-secondary admin-icon-button" disabled={Boolean(completingId)} aria-label={`${t('Complete', 'Completar')} ${titleOf(task)}`} title={t('Complete task', 'Completar tarea')} onClick={() => void complete(task)}><Check size={17} /></button>}
                  {!task.completedAt && <button type="button" className="btn btn-ghost admin-icon-button" aria-label={`${t('Edit', 'Editar')} ${titleOf(task)}`} title={t('Edit task', 'Editar tarea')} onClick={() => setForm(task)}><Pencil size={16} /></button>}
                  {task.completedAt && <span className="admin-muted" title={t('Completed on this date', 'Completada en esta fecha')}>{formatDate(task.completedAt, t)}</span>}
                </div></td>
              </tr>
            })}</tbody>
          </table>
        </div>
        <AdminPager page={currentPage} pages={pages} onChange={setPage} />
      </>}
    </section>
    {form && <TaskForm data={data} task={form === 'new' ? undefined : form} initialWorkerId={workerId} close={() => setForm(null)} />}
    {matches.length === 0 && data.tasks.length === 0 && <aside className="admin-note"><Trees size={18} />{t('Tasks and their completion history are saved on this device.', 'Las tareas y su historial se guardan en este dispositivo.')}</aside>}
  </div>
}
