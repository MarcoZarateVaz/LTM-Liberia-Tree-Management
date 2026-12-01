import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { FileChartColumn, Bell, CalendarDays, ChevronRight, ClipboardCheck, Leaf, Map as MapIcon, MapPin, ShieldCheck, Trees, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { useApp } from '../app/context'
import { summarizePlantation } from '../data/dashboard'
import { useOrganization } from '../hooks/useData'
import { getLabel } from '../i18n'
import type { Inspection, OrganizationData } from '../models'
import { PlantMapPreview } from './MapPage'
import '../styles/dashboard.css'

const healthColors = ['#408866', '#d9ae57', '#dc894d', '#ba655b']
const speciesColors = ['#35815b', '#629b72', '#8ab385', '#a7c698', '#d7e6ca']

function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <header className="dash-section-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>
}

function ChartEmpty({ children }: { children: ReactNode }) {
  return <div className="dash-chart-empty">{children}</div>
}

function InspectionPhoto({ inspection }: { inspection: Inspection }) {
  const { t } = useApp()
  const [objectUrl, setObjectUrl] = useState('')
  const photo = inspection.photo
  useEffect(() => {
    if (!(photo instanceof Blob)) return
    const url = URL.createObjectURL(photo)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  const url = typeof photo === 'string' ? photo : objectUrl
  return <Link className="dash-photo" to={`/trees/${encodeURIComponent(inspection.treeId)}`}>
    {url && <img src={url} alt={t('Inspection photograph', 'Fotografía de inspección') + ' ' + inspection.treeId} loading="lazy" />}
    <span><strong>{inspection.treeId}</strong><small>{inspection.photoSource === 'demo' ? t('Illustrative', 'Ilustrativa') : t('Device photo', 'Foto del dispositivo')}</small></span>
  </Link>
}

function Overview({ data }: { data: OrganizationData }) {
  const { language, t } = useApp()
  const locale = language === 'es' ? 'es' : 'en-US'
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const date = useMemo(() => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }), [locale])
  const stats = useMemo(() => summarizePlantation(data, locale), [data, locale])
  const [growth, setGrowth] = useState<'height' | 'diameter'>('height')
  const recent = useMemo(() => [...data.inspections].sort((a, b) => b.date.localeCompare(a.date)), [data.inspections])
  const photos = useMemo(() => {
    const seen = new Set<string>()
    return recent.filter((item) => {
      if (!item.photo) return false
      if (typeof item.photo !== 'string') return true
      if (seen.has(item.photo)) return false
      seen.add(item.photo)
      return true
    }).slice(0, 3)
  }, [recent])
  const alerts = useMemo(() => [...data.alerts].sort((a, b) => Number(a.read) - Number(b.read) || b.date.localeCompare(a.date)), [data.alerts])
  const workers = useMemo(() => new Map(data.workers.map(worker => [worker.id, worker.name])), [data.workers])
  const totalText = number.format(stats.total)
  const healthData = stats.health.map((item, index) => ({ ...item, name: getLabel(item.key, t), color: healthColors[index] }))
  const healthy = stats.health.find(item => item.key === 'healthy')?.count ?? 0
  const cards = [
    { Icon: Trees, name: t('Registered trees', 'Árboles registrados'), value: stats.total, detail: t('Across the inventory', 'En todo el inventario'), tone: 'forest' },
    { Icon: ShieldCheck, name: t('Verified trees', 'Árboles verificados'), value: stats.verified, detail: `${stats.verificationPercent}% ${t('of inventory verified', 'del inventario verificado')}`, tone: 'green' },
    { Icon: Leaf, name: t('Healthy trees', 'Árboles saludables'), value: healthy, detail: `${stats.total ? Math.round(100 * healthy / stats.total) : 0}% ${t('of registered trees', 'de los árboles registrados')}`, tone: 'lime' },
    { Icon: ClipboardCheck, name: t('Completed inspections', 'Inspecciones completadas'), value: stats.completed, detail: `${stats.coverage}% ${t('inspection coverage', 'de cobertura de inspección')}`, tone: 'blue' },
  ]
  const growthLabel = growth === 'height' ? t('Height (m)', 'Altura (m)') : t('Diameter (cm)', 'Diámetro (cm)')
  const noRecords = t('No records yet.', 'Todavía no hay registros.')

  return (
    <div className="dashboard">
      <div className="page-heading dash-heading">
        <div><h1>{t('Plantation overview', 'Resumen de la plantación')}</h1><p>{t('Monitor tree health, verification, and field activity.', 'Monitorea la salud de los árboles, la verificación y la actividad de campo.')}</p></div>
        <Link className="btn btn-secondary dash-report-button" to="/reports"><FileChartColumn size={16} />{t('View reports', 'Ver reportes')}</Link>
      </div>

      <section className="dash-hero">
        <div className="dash-hero-content">
          <div className="dash-hero-location"><MapPin size={15} />{data.organization?.location || t('Liberia', 'Liberia')}</div>
          <h2>{data.organization?.name || t('Plantation workspace', 'Espacio de plantación')}</h2>
          <p>{number.format(new Set(data.trees.map(tree => tree.sector)).size)} {t('sectors', 'sectores')}<span />{totalText} {t('registered trees', 'árboles registrados')}</p>
          <Link className="btn dash-hero-button" to="/map"><MapIcon size={16} />{t('Explore plantation', 'Explorar plantación')}</Link>
        </div>
        <span className="dash-hero-caption">{t('Illustrative imagery', 'Imagen ilustrativa')}</span>
      </section>

      <section className="dash-kpis" aria-label={t('Plantation metrics', 'Indicadores de la plantación')}>
        {cards.map(({ Icon, name, value, detail, tone }) => (
          <article className="panel dash-kpi" key={name}>
            <div className="dash-kpi-head"><span className={`dash-kpi-icon ${tone}`}><Icon size={18} /></span><h2>{name}</h2></div>
            <strong>{number.format(value)}</strong>
            <p>{detail}</p>
          </article>
        ))}
      </section>

      <section className="dash-primary-grid">
        <article className="panel dash-panel">
          <SectionHeader title={t('Growth over time', 'Evolución del crecimiento')} subtitle={t('Monthly averages from recorded measurements', 'Promedios mensuales de las mediciones registradas')} action={
            <select className="input dash-select" aria-label={t('Growth measure', 'Medida de crecimiento')} value={growth} onChange={(event) => setGrowth(event.target.value === 'diameter' ? 'diameter' : 'height')}>
              <option value="height">{t('Height', 'Altura')}</option><option value="diameter">{t('Diameter', 'Diámetro')}</option>
            </select>
          } />
          {stats.completed ? <div className="dash-area" role="img" aria-label={growthLabel}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.months} margin={{ top: 6, right: 12, bottom: 6, left: -24 }}>
                <defs><linearGradient id="growthFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#72ad84" stopOpacity={0.29} /><stop offset="100%" stopColor="#72ad84" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={11} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <Tooltip formatter={(value) => [value, growthLabel]} contentStyle={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 9 }} />
                <Area type="monotone" dataKey={growth} stroke="#438863" strokeWidth={2.6} fill="url(#growthFill)" activeDot={{ r: 5, fill: '#438863', strokeWidth: 2, stroke: 'var(--surface)' }} connectNulls isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div> : <ChartEmpty>{noRecords}</ChartEmpty>}
        </article>
        <article className="panel dash-panel">
          <SectionHeader title={t('Tree health', 'Salud de los árboles')} subtitle={t('Current status across the plantation', 'Estado actual en toda la plantación')} />
          <div className="dash-health">
            {stats.total ? <div className="dash-donut" role="img" aria-label={t('Tree health distribution', 'Distribución por salud')}>
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={healthData} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius="65%" outerRadius="94%" paddingAngle={healthData.filter(item => item.count > 0).length > 1 ? 3 : 0} cornerRadius={3} stroke="none" isAnimationActive={false}>{healthData.map(item => <Cell key={item.key} fill={item.color} />)}</Pie><Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 9 }} /></PieChart></ResponsiveContainer>
              <div className="dash-donut-label"><strong>{totalText}</strong><small>{t('Total trees', 'Árboles totales')}</small></div>
            </div> : null}
            <ul className="dash-legend">{healthData.map(item => <li key={item.key}><span style={{ backgroundColor: item.color }} /><span>{item.name}</span><strong>{number.format(item.count)}</strong></li>)}</ul>
          </div>
        </article>
      </section>

      <section className="dash-primary-grid">
        <article className="panel dash-panel">
          <SectionHeader title={t('Plantation map', 'Mapa de la plantación')} subtitle={t('Simulated plots and tree locations', 'Sectores y ubicaciones simuladas')} action={<Link className="dash-link" to="/map">{t('Open map', 'Abrir mapa')}<ChevronRight size={15} /></Link>} />
          <PlantMapPreview trees={data.trees} />
        </article>
        <article className="panel dash-panel">
          <SectionHeader title={t('Physical verification', 'Verificación física')} subtitle={t('Progress across registered trees', 'Progreso en los árboles registrados')} action={<Link className="dash-link" to="/verification">{t('Review', 'Revisar')}<ChevronRight size={15} /></Link>} />
          <div className="dash-progress" role="progressbar" aria-label={t('Tree verification', 'Verificación de árboles')} aria-valuenow={stats.verificationPercent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${stats.verificationPercent}%` }} /></div>
          <div className="dash-verification-metrics"><div><strong>{number.format(stats.verified)}</strong><span>{t('Verified', 'Verificados')}</span></div><div><strong>{number.format(stats.total - stats.verified)}</strong><span>{t('Awaiting verification', 'Pendientes de verificar')}</span></div></div>
          <div className="dash-mini-list"><div><CalendarDays size={17} /><span>{t('Pending inspections', 'Inspecciones pendientes')}</span><strong>{number.format(stats.pending)}</strong></div><div><Users size={17} /><span>{t('Active workers', 'Trabajadores activos')}</span><strong>{number.format(stats.activeWorkers)}</strong></div></div>
        </article>
      </section>

      <section className="dash-secondary-grid">
        <article className="panel dash-panel">
          <SectionHeader title={t('Species distribution', 'Distribución por especie')} />
          {stats.species.length ? <ul className="dash-bar-list">{stats.species.map((item, index) => <li key={item.name}><div><span>{item.name}</span><strong>{number.format(item.count)}</strong></div><div className="dash-progress"><span style={{ width: `${100 * item.count / stats.total}%`, background: speciesColors[index % speciesColors.length] }} /></div></li>)}</ul> : <ChartEmpty>{noRecords}</ChartEmpty>}
        </article>
        <article className="panel dash-panel">
          <SectionHeader title={t('Inspections by month', 'Inspecciones por mes')} />
          {stats.completed ? <div className="dash-bars"><ResponsiveContainer width="100%" height="100%"><BarChart data={stats.months} margin={{ top: 12, right: 4, left: -23, bottom: 4 }}><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" /><XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} /><YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} /><Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 9 }} /><Bar dataKey="count" name={t('Inspections', 'Inspecciones')} fill="#629b72" radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div> : <ChartEmpty>{noRecords}</ChartEmpty>}
        </article>
        <article className="panel dash-panel">
          <SectionHeader title={t('Worker activity', 'Actividad de trabajadores')} subtitle={t('Inspections by worker', 'Inspecciones por trabajador')} />
          {stats.workerActivity.length ? <ul className="dash-bar-list">{stats.workerActivity.slice(0, 5).map((item) => <li key={item.name}><div><span>{item.name}</span><strong>{number.format(item.count)}</strong></div><div className="dash-progress"><span style={{ width: `${100 * item.count / (stats.workerActivity[0]?.count || 1)}%` }} /></div></li>)}</ul> : <ChartEmpty>{noRecords}</ChartEmpty>}
        </article>
      </section>

      <section className="dash-primary-grid">
        <article className="panel dash-panel">
          <SectionHeader title={t('Recent photographs', 'Fotografías recientes')} />
          {photos.length ? <div className="dash-photos">{photos.map(inspection => <InspectionPhoto key={inspection.id} inspection={inspection} />)}</div> : <ChartEmpty>{noRecords}</ChartEmpty>}
        </article>
        <article className="panel dash-panel">
          <SectionHeader title={t('Recent alerts', 'Alertas recientes')} action={<Link to="/alerts" className="dash-link">{t('All alerts', 'Todas las alertas')}<ChevronRight size={15} /></Link>} />
          {alerts.length ? <div className="dash-activity">{alerts.slice(0, 4).map(alert => <Link to={alert.taskId ? `/tasks?task=${encodeURIComponent(alert.taskId)}` : alert.treeId ? `/trees/${encodeURIComponent(alert.treeId)}` : '/alerts'} key={alert.id}><span className="dash-activity-icon alert"><Bell size={15} /></span><span><strong>{getLabel(alert.type, t)}</strong><small>{alert.treeId ?? alert.taskId}</small></span><time dateTime={alert.date}>{date.format(new Date(alert.date))}</time></Link>)}</div> : <ChartEmpty>{noRecords}</ChartEmpty>}
        </article>
      </section>

      <article className="panel dash-panel">
        <SectionHeader title={t('Recent field activity', 'Actividad reciente en campo')} />
        {recent.length ? <div className="dash-activity">{recent.slice(0, 4).map(inspection => <Link to={`/trees/${encodeURIComponent(inspection.treeId)}`} key={inspection.id}><span className="dash-activity-icon"><ClipboardCheck size={15} /></span><span><strong>{t('Inspection recorded', 'Inspección registrada')} · {inspection.treeId}</strong><small>{workers.get(inspection.workerId) || inspection.workerId}</small></span><time dateTime={inspection.date}>{date.format(new Date(inspection.date))}</time></Link>)}</div> : <ChartEmpty>{noRecords}</ChartEmpty>}
      </article>
    </div>
  )
}

export function Dashboard() {
  const { orgId, t } = useApp()
  const data = useOrganization(orgId)
  return data ? <Overview data={data} /> : <p className="route-loading" role="status">{t('Loading plantation…', 'Cargando plantación…')}</p>
}
