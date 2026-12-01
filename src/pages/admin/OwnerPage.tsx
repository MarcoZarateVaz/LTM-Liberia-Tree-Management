import { useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, Building2, ClipboardCheck, Database, Globe2, MapPinned, Pencil, Plus, ShieldCheck, Trees, UsersRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../app/context'
import { newRecordId } from '../../data/metrics'
import { useDatabase } from '../../hooks/useData'
import type { Organization, OrganizationStatus } from '../../models'
import { repository } from '../../repository/db'
import { AdminDialog, AdminEmpty, AdminHeading, AdminSubmit, formatDate, formatNumber, organizationLabels, useSave } from './shared'

const statuses: OrganizationStatus[] = ['active', 'prospect', 'paused']

function OrganizationForm({ organization, close }: { organization?: Organization; close: () => void }) {
  const { t } = useApp()
  const { busy, error, save } = useSave(close)
  const [name, setName] = useState(organization?.name ?? '')
  const [location, setLocation] = useState(organization?.location ?? '')
  const [contact, setContact] = useState(organization?.contact ?? '')
  const [status, setStatus] = useState<OrganizationStatus>(organization?.status ?? 'prospect')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim() || !location.trim() || !contact.trim()) return
    void save(() => repository.saveOrganization({
      id: organization?.id ?? newRecordId('ORG'), name: name.trim(), location: location.trim(), contact: contact.trim(),
      status, createdAt: organization?.createdAt ?? new Date().toISOString(),
    }))
  }

  return <AdminDialog title={organization ? t('Edit organization', 'Editar organización') : t('New organization', 'Nueva organización')} close={close}>
    <form className="admin-form" onSubmit={submit}>
      <label className="field-label">{t('Organization name', 'Nombre de la organización')}<input className="input" value={name} onChange={event => setName(event.target.value)} maxLength={100} required autoFocus /></label>
      <label className="field-label">{t('Location', 'Ubicación')}<input className="input" value={location} onChange={event => setLocation(event.target.value)} maxLength={100} required /></label>
      <label className="field-label">{t('Demo contact', 'Contacto de demostración')}<input className="input" value={contact} onChange={event => setContact(event.target.value)} maxLength={100} required /></label>
      <label className="field-label">{t('Status', 'Estado')}<select className="input" value={status} onChange={event => setStatus(event.target.value as OrganizationStatus)}>
        {statuses.map(item => <option key={item} value={item}>{t(...organizationLabels[item])}</option>)}
      </select></label>
      <AdminSubmit cancel={close} busy={busy} error={error} label={t('Save organization', 'Guardar organización')} />
    </form>
  </AdminDialog>
}

export function OwnerPage() {
  const { t, switchRole } = useApp()
  const database = useDatabase()
  const navigate = useNavigate()
  const [form, setForm] = useState<Organization | 'new' | null>(null)
  if (!database) return <p role="status">{t('Loading platform…', 'Cargando plataforma…')}</p>

  const { organizations, properties, plantations, trees, workers, inspections, tasks } = database
  const metrics = [
    { icon: Building2, title: t('Organizations', 'Organizaciones'), value: organizations.length },
    { icon: MapPinned, title: t('Properties', 'Propiedades'), value: properties.length },
    { icon: Globe2, title: t('Plantations', 'Plantaciones'), value: plantations.length },
    { icon: Trees, title: t('Registered trees', 'Árboles registrados'), value: trees.length },
    { icon: UsersRound, title: t('Field workers', 'Trabajadores de campo'), value: workers.length },
    { icon: ClipboardCheck, title: t('Inspections logged', 'Inspecciones registradas'), value: inspections.length },
  ]
  const recent = [
    ...inspections.map(entry => ({ id: entry.id, date: entry.date, orgId: entry.orgId, icon: ClipboardCheck, description: `${t('Inspection logged', 'Inspección registrada')} · ${entry.treeId}` })),
    ...tasks.flatMap(task => task.completedAt ? [{ id: task.id, date: task.completedAt, orgId: task.orgId, icon: Activity, description: t('Task completed', 'Tarea completada') }] : []),
    ...organizations.map(org => ({ id: org.id, date: org.createdAt, orgId: org.id, icon: Building2, description: t('Organization added', 'Organización agregada') })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
  const storageMB = (trees.length * 1.6 + inspections.length * 180) / 1024

  function openOrganization(id: string) {
    switchRole('investor', id)
    navigate('/dashboard')
  }

  return <div className="admin-page">
    <AdminHeading title={t('Platform overview', 'Vista general de la plataforma')} description={t('Monitor your portfolio of organizations, properties and field teams.', 'Supervisa tus organizaciones, propiedades y equipos de campo.')} actions={<button className="btn btn-primary" onClick={() => setForm('new')}><Plus size={17} />{t('New organization', 'Nueva organización')}</button>} />
    <div className="admin-metrics owner-metrics">
      {metrics.map(({ icon: Icon, title, value }) => <div key={title} className="panel admin-metric"><span className="admin-iconbox"><Icon size={18} /></span><span>{title}</span><strong>{formatNumber(value, t)}</strong></div>)}
      <div className="panel admin-metric"><span className="admin-iconbox"><Database size={18} /></span><span>{t('Storage · simulated', 'Almacenamiento · simulado')}</span><strong>{storageMB.toLocaleString(t('en-US', 'es'), { maximumFractionDigits: 1 })} MB</strong></div>
    </div>
    <div className="admin-owner-grid">
      <section className="panel admin-panel">
        <header className="admin-section-head"><div><h2>{t('Client directory', 'Directorio de clientes')}</h2><p>{t('Open an organization to view its plantation workspace.', 'Abre una organización para ver su espacio de plantación.')}</p></div></header>
        {!organizations.length ? <AdminEmpty title={t('No organizations yet', 'Aún no hay organizaciones')} /> :
          <div className="admin-rows">{organizations.map(org => <div className="admin-row" key={org.id}>
            <span className="admin-iconbox"><Building2 size={18} /></span><div className="admin-grow"><strong>{org.name}</strong><span>{org.location} · {org.contact}</span></div>
            <span className={`admin-badge admin-badge-${org.status}`}>{t(...organizationLabels[org.status])}</span>
            <div className="admin-actions"><button className="btn btn-secondary" onClick={() => openOrganization(org.id)}>{t('Open', 'Abrir')}</button><button className="btn btn-ghost admin-icon-button" aria-label={`${t('Edit', 'Editar')} ${org.name}`} onClick={() => setForm(org)}><Pencil size={16} /></button></div>
          </div>)}</div>}
      </section>
      <section className="panel admin-panel">
        <header className="admin-section-head"><div><h2>{t('Recent activity', 'Actividad reciente')}</h2><p>{t('Across all organizations', 'En todas las organizaciones')}</p></div><Activity size={19} className="admin-muted" /></header>
        <div className="admin-rows">{recent.map(({ id, date, orgId, icon: Icon, description }) => <div className="admin-row admin-row-tight" key={`${id}-${date}`}>
          <span className="admin-iconbox"><Icon size={15} /></span><div className="admin-grow"><strong>{description}</strong><span>{organizations.find(org => org.id === orgId)?.name} · {formatDate(date, t)}</span></div>
        </div>)}</div>
      </section>
    </div>
    <aside className="admin-note"><ShieldCheck size={18} />{t('This demo separates records by organization in the interface and local database. A production system needs server-side access controls.', 'Esta demo separa los registros por organización en la interfaz y la base de datos local. La versión de producción requiere controles de acceso en el servidor.')}</aside>
    {form && <OrganizationForm organization={form === 'new' ? undefined : form} close={() => setForm(null)} />}
  </div>
}
