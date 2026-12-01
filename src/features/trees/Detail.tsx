import { Activity, CalendarDays, ChevronLeft, ClipboardPlus, ImageIcon, MapPin, Pencil, Ruler, ShieldCheck, TreePine, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useApp } from '../../app/context'
import { useOrganization } from '../../hooks/useData'
import { getLabel } from '../../i18n'
import type { Inspection, Measurements, OrganizationData, Tree } from '../../models'
import { TreeLabelPanel } from './Labels'
import { TreeForm } from './TreeForm'
import { dateLabel, Empty, HealthPill, numberLabel, sectorLabel, Select, speciesLabel, VerificationPill, type Translate } from './support'

const measureKeys = ['height', 'diameter', 'circumference'] as const
type Measure = keyof Measurements
const measureUnits = { height: 'm', diameter: 'cm', circumference: 'cm' }
const measureLabel = (key: Measure, t: Translate) => ({
  height: t('Height', 'Altura'),
  diameter: t('Trunk diameter', 'Diámetro del tronco'),
  circumference: t('Circumference', 'Circunferencia'),
})[key]

function CardHeading({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  return <header className="tree-card-hd"><div><h2>{title}</h2>{description && <p className="tree-muted tree-small">{description}</p>}</div>{icon && <span className="tree-muted">{icon}</span>}</header>
}

function MeasurementsSummary({ tree }: { tree: Tree }) {
  const { t, language } = useApp()
  return <div className="tree-metrics" aria-label={t('Current measurements', 'Mediciones actuales')}>
    {measureKeys.map((key) => <section className="tree-card tree-metric" key={key}><div className="tree-meta tree-muted tree-small"><Ruler size={16} /><span>{measureLabel(key, t)}</span></div><strong>{numberLabel(tree[key], language)} <small>{measureUnits[key]}</small></strong></section>)}
  </div>
}

function GrowthPanel({ inspections }: { inspections: Inspection[] }) {
  const { t, language } = useApp()
  const [metric, setMetric] = useState<Measure>('height')
  const chartData = useMemo(() => inspections.slice().reverse().map((item) => ({
    id: item.id,
    day: dateLabel(item.date, language, true),
    date: dateLabel(item.date, language),
    value: item[metric],
  })), [inspections, language, metric])
  return <section className="tree-card">
    <CardHeading title={t('Growth over time', 'Crecimiento histórico')} description={t('Measurements from recorded inspections', 'Mediciones de las inspecciones registradas')} icon={<Activity size={19} />} />
    {chartData.length > 0 ? <>
      <div className="tree-chart-controls" aria-label={t('Chart measurement', 'Medición en la gráfica')}>
        {measureKeys.map((key) => <button type="button" className="tree-btn" key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>{measureLabel(key, t)}</button>)}
      </div>
      <div className="tree-chart" role="img" aria-label={`${measureLabel(metric, t)} (${measureUnits[metric]}) · ${t('Growth over time', 'Crecimiento histórico')}`}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={1}>
          <AreaChart data={chartData} margin={{ top: 13, right: 16, left: 0, bottom: 7 }}>
            <defs><linearGradient id="tree-growth-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5eaf79" stopOpacity={.36} /><stop offset="100%" stopColor="#5eaf79" stopOpacity={.03} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--border, #e4ebe5)" strokeDasharray="4 4" />
            <XAxis dataKey="day" minTickGap={20} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted, #617369)', fontSize: 11 }} tickMargin={8} />
            <YAxis width={48} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted, #617369)', fontSize: 11 }} tickFormatter={(value: number) => `${numberLabel(value, language)}`} domain={[0, 'auto']} unit={measureUnits[metric]} />
            <Tooltip content={({ active, payload }) => active && payload?.[0] ? <div className="tree-chart-tooltip"><strong>{String(payload[0].payload.date)}</strong><br />{measureLabel(metric, t)} · {numberLabel(Number(payload[0].value), language)} {measureUnits[metric]}</div> : null} />
            <Area type="monotone" dataKey="value" stroke="#43865f" strokeWidth={2.5} fill="url(#tree-growth-fill)" dot={{ r: 3, fill: '#43865f', stroke: 'var(--surface, #fff)' }} activeDot={{ r: 5 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </> : <Empty title={t('No measurements yet', 'Aún no hay mediciones')} description={t('Growth measurements appear after the first inspection.', 'Las mediciones de crecimiento aparecen después de la primera inspección.')} />}
  </section>
}

function ComparisonPanel({ inspections }: { inspections: Inspection[] }) {
  const { t, language } = useApp()
  const [beforeId, setBeforeId] = useState('')
  const [afterId, setAfterId] = useState('')
  const before = inspections.find((item) => item.id === beforeId) ?? inspections[1]
  const after = inspections.find((item) => item.id === afterId) ?? inspections[0]
  if (!before || !after) return null

  function signedDifference(value: number) {
    const rounded = Math.round(value * 10) / 10
    return `${rounded > 0 ? '+' : ''}${numberLabel(rounded, language)}`
  }

  function inspectionOptions() {
    return inspections.map((item) => <option value={item.id} key={item.id}>{dateLabel(item.date, language)} · {new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(new Date(item.date))}</option>)
  }

  return <section className="tree-card">
    <CardHeading title={t('Compare measurements', 'Comparar mediciones')} description={t('Select two inspections to see the difference.', 'Selecciona dos inspecciones para ver la diferencia.')} />
    <div className="tree-compare">
      <label>{t('Baseline', 'Medición inicial')}<Select value={before.id} onChange={(event) => setBeforeId(event.target.value)}>{inspectionOptions()}</Select></label>
      <label>{t('Comparison', 'Medición de comparación')}<Select value={after.id} onChange={(event) => setAfterId(event.target.value)}>{inspectionOptions()}</Select></label>
    </div>
    <div className="tree-table-wrap"><table>
      <thead><tr><th scope="col">{t('Measurement', 'Medición')}</th><th scope="col">{t('Baseline', 'Inicial')}</th><th scope="col">{t('Comparison', 'Comparación')}</th><th scope="col">{t('Change', 'Cambio')}</th></tr></thead>
      <tbody>{measureKeys.map((key) => <tr key={key}><td>{measureLabel(key, t)}</td><td>{numberLabel(before[key], language)} {measureUnits[key]}</td><td>{numberLabel(after[key], language)} {measureUnits[key]}</td><td><strong className="tree-code">{signedDifference(after[key] - before[key])} {measureUnits[key]}</strong></td></tr>)}</tbody>
    </table></div>
  </section>
}

interface Photo {
  url: string
  label: string
}

function PhotoDialog({ photo, close }: { photo: Photo; close: () => void }) {
  const { t } = useApp()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return <dialog className="tree-modal tree-photo-modal" ref={dialog} aria-label={photo.label} onCancel={(event) => { event.preventDefault(); close() }}>
    <CardHeading title={photo.label} icon={<button type="button" className="tree-btn is-text" aria-label={t('Close', 'Cerrar')} onClick={close}><X size={17} /></button>} />
    <img src={photo.url} alt={photo.label} />
  </dialog>
}

function PhotoGallery({ tree, inspections }: { tree: Tree; inspections: Inspection[] }) {
  const { t, language } = useApp()
  const [urls, setUrls] = useState<Map<string, string>>(() => new Map())
  const [open, setOpen] = useState<Photo>()
  useEffect(() => {
    const next = new Map<string, string>()
    for (const item of inspections) {
      if (item.photo instanceof Blob) next.set(item.id, URL.createObjectURL(item.photo))
    }
    setUrls(next)
    return () => { for (const url of next.values()) URL.revokeObjectURL(url) }
  }, [inspections])

  const illustrative = [...new Set([...tree.photos, ...inspections.flatMap((item) => item.photoSource === 'demo' && typeof item.photo === 'string' ? [item.photo] : [])])].map((url) => ({ url, label: t('Illustrative reference photo', 'Foto ilustrativa de referencia') }))
  const captures = inspections.flatMap((item) => {
    if (!item.photo || (item.photoSource === 'demo' && typeof item.photo === 'string')) return []
    const url = typeof item.photo === 'string' ? item.photo : urls.get(item.id)
    if (!url) return []
    return [{ url, label: `${item.photoSource === 'demo' ? t('Demo photo', 'Foto demo') : t('Local inspection photo', 'Foto local de inspección')} · ${dateLabel(item.date, language)}` }]
  })
  const photos = [...captures, ...illustrative]
  return <section className="tree-card">
    <CardHeading title={t('Photo gallery', 'Galería fotográfica')} icon={<ImageIcon size={19} />} />
    {photos.length ? <div className="tree-gallery">{photos.map((photo, index) => <figure key={`${photo.url}-${index}`}><button type="button" className="tree-capture" onClick={() => setOpen(photo)} aria-label={`${t('View photo', 'Ver foto')} · ${photo.label} ${index + 1}`}><img src={photo.url} alt={photo.label} loading="lazy" /></button><figcaption className="tree-small tree-muted">{photo.label}</figcaption></figure>)}</div> : <Empty title={t('No photos yet', 'Aún no hay fotos')} />}
    {open && <PhotoDialog photo={open} close={() => setOpen(undefined)} />}
  </section>
}

function TreeFacts({ tree, data }: { tree: Tree; data: OrganizationData }) {
  const { t, language } = useApp()
  const plantation = data.plantations.find((item) => item.id === tree.plantationId)
  return <section className="tree-card">
    <CardHeading title={t('Tree information', 'Información del árbol')} icon={<TreePine size={19} />} />
    <dl className="tree-facts">
      <div><dt>{t('Species', 'Especie')}</dt><dd>{speciesLabel(tree.species, t)}</dd></div>
      <div><dt>{t('Plantation', 'Plantación')}</dt><dd>{plantation?.name ?? '—'}</dd></div>
      <div><dt>Sector</dt><dd>{sectorLabel(tree.sector, t)}</dd></div>
      <div><dt>{t('Planting date', 'Fecha de plantación')}</dt><dd>{dateLabel(tree.plantedAt, language)}</dd></div>
      <div><dt>{t('Last inspection', 'Última inspección')}</dt><dd>{dateLabel(tree.lastInspection, language)}</dd></div>
      <div><dt>{t('Next inspection', 'Próxima inspección')}</dt><dd>{dateLabel(tree.nextInspection, language)}</dd></div>
      <div><dt>{t('Simulated coordinates', 'Coordenadas simuladas')}</dt><dd className="tree-code">{tree.coords.lat.toFixed(5)}, {tree.coords.lng.toFixed(5)}</dd></div>
    </dl>
    <div className="tree-notes"><Link className="tree-btn" to={`/map?tree=${encodeURIComponent(tree.id)}`}><MapPin size={15} />{t('View on map', 'Ver en el mapa')}</Link></div>
  </section>
}

function InspectionHistory({ tree, inspections, workers }: { tree: Tree; inspections: Inspection[]; workers: OrganizationData['workers'] }) {
  const { t, language } = useApp()
  const [selectedId, setSelectedId] = useState('')
  const selected = inspections.find((item) => item.id === selectedId)
  function leafCondition(value: string) {
    const labels: Record<string, string> = {
      good: t('Good', 'Buena'), fair: t('Fair', 'Regular'), poor: t('Poor', 'Mala'),
      dry: t('Dry', 'Secas'), normal: t('Normal', 'Normal'), yellowing: t('Yellowing', 'Amarillentas'),
      wilting: t('Wilting', 'Marchitas'), damaged: t('Damaged', 'Dañadas'), sparse: t('Sparse', 'Escasas'),
    }
    return labels[value] ?? value
  }

  return <section className="tree-card">
    <CardHeading title={t('Inspection history', 'Historial de inspecciones')} description={t('Open a record to see the observations from that visit.', 'Abre un registro para ver las observaciones de esa visita.')} icon={<CalendarDays size={19} />} />
    <ol className="tree-timeline">
      {inspections.map((item) => <li key={item.id}>
        <span className="tree-timeline-dot" aria-hidden="true" />
        <button type="button" className="tree-history-button" aria-expanded={selectedId === item.id} onClick={() => setSelectedId(selectedId === item.id ? '' : item.id)}>
          <strong>{dateLabel(item.date, language)}</strong><HealthPill value={item.health} />
        </button>
        <span className="tree-small tree-muted">{workers.find((worker) => worker.id === item.workerId)?.name ?? item.workerId} · {numberLabel(item.height, language)} m</span>
        {selected?.id === item.id && <dl className="tree-facts tree-inspection-facts">
          <div><dt>{t('Inspection ID', 'ID de inspección')}</dt><dd className="tree-code">{item.id}</dd></div>
          <div><dt>{t('Leaf condition', 'Condición de las hojas')}</dt><dd>{leafCondition(item.leaves)}</dd></div>
          <div><dt>{t('Pests', 'Plagas')}</dt><dd>{item.pests ? t('Present', 'Presentes') : t('None recorded', 'Sin registro')}</dd></div>
          <div><dt>{t('Physical damage', 'Daños físicos')}</dt><dd>{item.damage ? t('Present', 'Presente') : t('None recorded', 'Sin registro')}</dd></div>
          <div><dt>{t('Location source', 'Origen de la ubicación')}</dt><dd>{item.locationSource === 'gps' ? 'GPS' : item.locationSource === 'demo' ? t('Simulated', 'Simulada') : '—'}</dd></div>
          {item.notes && <div><dt>{t('Observations', 'Observaciones')}</dt><dd>{item.notes}</dd></div>}
        </dl>}
      </li>)}
      <li><span className="tree-timeline-dot" aria-hidden="true" /><strong>{t('Tree planted', 'Árbol plantado')}</strong><span className="tree-small tree-muted">{dateLabel(tree.plantedAt, language)}</span></li>
    </ol>
  </section>
}

function RecordAlerts({ tree, alerts }: { tree: Tree; alerts: OrganizationData['alerts'] }) {
  const { t, language, role } = useApp()
  return <section className="tree-card">
    <CardHeading title={t('Related alerts', 'Alertas relacionadas')} icon={<TriangleAlert size={19} />} />
    {alerts.length ? <ul className="tree-alerts">{alerts.map((item) => <li key={item.id}><div><strong>{getLabel(item.type, t)}</strong><span className="tree-small tree-muted">{dateLabel(item.date, language)}</span></div>{role !== 'worker' && <Link className="tree-btn" to={`/alerts?tree=${encodeURIComponent(tree.id)}`}>{t('Review', 'Revisar')}</Link>}</li>)}</ul> : <p className="tree-notes tree-small tree-muted">{t('No alerts linked to this tree.', 'No hay alertas vinculadas a este árbol.')}</p>}
  </section>
}

export function TreePage() {
  const { t, orgId, role } = useApp()
  const { id } = useParams<{ id: string }>()
  const data = useOrganization(orgId)
  const tree = data?.trees.find((item) => item.id === id?.toUpperCase())
  const [editing, setEditing] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const inspections = useMemo(() => (data?.inspections ?? []).filter((item) => item.treeId === tree?.id).sort((left, right) => right.date.localeCompare(left.date)), [data?.inspections, tree?.id])

  if (!data || !tree) return <div className="tree-page"><section className="tree-card"><Empty title={data ? t('Tree record not found', 'No se encontró el expediente') : t('Loading tree record…', 'Cargando expediente…')} description={data ? t('Search the inventory of the selected organization.', 'Busca en el inventario de la organización seleccionada.') : undefined}><Link className="tree-btn" to="/trees">{t('Tree inventory', 'Inventario de árboles')}</Link></Empty></section></div>

  return <div className="tree-page">
    <Link className="tree-subtle-link" to="/trees"><ChevronLeft size={15} />{t('Back to inventory', 'Volver al inventario')}</Link>
    <header className="page-heading">
      <div><div className="tree-health-title"><h1>{tree.id}</h1><HealthPill value={tree.health} /><VerificationPill value={tree.verification} /></div><p>{speciesLabel(tree.species, t)} · {sectorLabel(tree.sector, t)}</p></div>
      <div className="tree-actions">
        {role !== 'worker' && <button type="button" className="tree-btn" onClick={() => { setEditing(true); setIsSaved(false) }}><Pencil size={16} />{t('Edit tree', 'Editar árbol')}</button>}
        <Link className="tree-btn is-primary" to={`/inspection?tree=${encodeURIComponent(tree.id)}`}><ClipboardPlus size={17} />{t('New inspection', 'Nueva inspección')}</Link>
      </div>
    </header>

    {isSaved && <p className="tree-feedback" role="status">{t('Tree updated on this device.', 'Árbol actualizado en este dispositivo.')}</p>}
    <MeasurementsSummary tree={tree} />
    <div className="tree-main-grid">
      <div className="tree-stack">
        <GrowthPanel inspections={inspections} />
        <ComparisonPanel inspections={inspections} />
        <PhotoGallery tree={tree} inspections={inspections} />
        <InspectionHistory tree={tree} inspections={inspections} workers={data.workers} />
      </div>
      <aside className="tree-stack">
        <TreeFacts tree={tree} data={data} />
        <TreeLabelPanel tree={tree} />
        <section className="tree-card"><CardHeading title={t('Observations', 'Observaciones')} /><p className="tree-notes tree-small tree-muted">{tree.notes || inspections.find((item) => item.notes)?.notes || t('No observations recorded.', 'No hay observaciones registradas.')}</p></section>
        {role !== 'worker' && <Link className="tree-btn" to={`/verification?tree=${encodeURIComponent(tree.id)}`}><ShieldCheck size={16} />{t('Open verification record', 'Abrir expediente de verificación')}</Link>}
        <RecordAlerts tree={tree} alerts={data.alerts.filter((item) => item.treeId === tree.id).sort((left, right) => right.date.localeCompare(left.date))} />
      </aside>
    </div>
    {editing && <TreeForm data={data} tree={tree} onClose={() => setEditing(false)} onSaved={() => setIsSaved(true)} />}
  </div>
}
