import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Activity, ClipboardCheck, Download, FileText, HeartPulse, Printer, ShieldCheck, Trees, UsersRound } from 'lucide-react'
import { Brand } from '../../app/Brand'
import { useApp } from '../../app/context'
import { distanceInMeters, localDateKey } from '../../data/metrics'
import { useOrganization } from '../../hooks/useData'
import { getLabel } from '../../i18n'
import type { Translate } from '../../i18n'
import { HEALTH_STATES, VERIFICATION_STATES } from '../../models'
import type { Inspection, OrganizationData } from '../../models'
import { AdminDialog, AdminEmpty, AdminHeading, exportCsv, formatDate, formatNumber } from './shared'
import '../../styles/reports.css'

const LEAF_LABELS: Record<string, [string, string]> = {
  good: ['Good', 'Buenas'],
  fair: ['Fair', 'Regulares'],
  poor: ['Poor', 'Deficientes'],
  normal: ['Normal', 'Normales'],
  yellowing: ['Yellowing', 'Amarillentas'],
  wilting: ['Wilting', 'Marchitas'],
  damaged: ['Damaged', 'Dañadas'],
  sparse: ['Sparse or absent', 'Escasas o ausentes'],
}

const REPORTS = [
  { key: 'inventory', icon: Trees, label: ['General inventory', 'Inventario general'], description: ['Tree records, locations and current measurements', 'Registros de árboles, ubicaciones y mediciones actuales'] },
  { key: 'health', icon: HeartPulse, label: ['Tree health', 'Estado de salud'], description: ['Counts and share of inventory by health status', 'Totales y proporción del inventario por estado de salud'] },
  { key: 'verification', icon: ShieldCheck, label: ['Physical verification', 'Verificación física'], description: ['Review status and latest evidence for each tree', 'Estado de revisión y última evidencia de cada árbol'] },
  { key: 'inspections', icon: ClipboardCheck, label: ['Inspections', 'Inspecciones'], description: ['Inspection history, field findings and evidence sources', 'Historial de inspecciones, hallazgos y fuentes de evidencia'] },
  { key: 'growth', icon: Activity, label: ['Growth', 'Crecimiento'], description: ['Measurements and changes between inspections', 'Mediciones y cambios entre inspecciones'] },
  { key: 'workers', icon: UsersRound, label: ['Worker activity', 'Actividad de trabajadores'], description: ['Inspection coverage and task totals by worker', 'Cobertura de inspección y tareas por trabajador'] },
] as const

type ReportKey = typeof REPORTS[number]['key']
type Cell = string | number | null
type ReportData = { columns: string[]; rows: Cell[][] }

function orderedInspections(inspections: Inspection[]) {
  return [...inspections].sort((a, b) => b.date.localeCompare(a.date))
}

function percent(count: number, total: number) {
  return total ? Math.round(count * 1000 / total) / 10 : 0
}

function generateReport(key: ReportKey, data: OrganizationData, t: Translate): ReportData {
  const { trees, workers, inspections, tasks, plantations } = data
  const labels = (state: string) => getLabel(state, t)
  const treeColumn = t('Tree ID', 'Identificador del árbol')
  const dateColumn = t('Inspection date', 'Fecha de inspección')
  const workerColumn = t('Worker', 'Trabajador')
  const healthColumn = t('Health', 'Salud')
  const verificationColumn = t('Verification', 'Verificación')
  const heightColumn = t('Height (m)', 'Altura (m)')
  const diameterColumn = t('Diameter (cm)', 'Diámetro (cm)')
  const circumferenceColumn = t('Circumference (cm)', 'Circunferencia (cm)')
  const workersById = new Map(workers.map(worker => [worker.id, worker.name]))
  switch (key) {
    case 'inventory': {
      const plantationsById = new Map(plantations.map(plantation => [plantation.id, plantation.name]))
      return {
        columns: [treeColumn, t('Species', 'Especie'), t('Plantation', 'Plantación'), t('Sector', 'Sector'), healthColumn, verificationColumn, heightColumn, diameterColumn, circumferenceColumn, t('Planted on', 'Fecha de plantación'), t('Next inspection', 'Próxima inspección'), t('Simulated latitude', 'Latitud simulada'), t('Simulated longitude', 'Longitud simulada')],
        rows: trees.map(tree => [tree.id, tree.species, plantationsById.get(tree.plantationId) ?? tree.plantationId, tree.sector, labels(tree.health), labels(tree.verification), tree.height, tree.diameter, tree.circumference, tree.plantedAt, tree.nextInspection, tree.coords.lat, tree.coords.lng]),
      }
    }
    case 'health':
      return {
        columns: [healthColumn, t('Trees', 'Árboles'), t('Share of inventory (%)', 'Proporción del inventario (%)')],
        rows: HEALTH_STATES.map(health => {
          const count = trees.filter(tree => tree.health === health).length
          return [labels(health), count, percent(count, trees.length)]
        }),
      }
    case 'verification': {
      const latest = new Map<string, Inspection>()
      for (const entry of orderedInspections(inspections)) {
        if (!latest.has(entry.treeId)) latest.set(entry.treeId, entry)
      }
      return {
        columns: [treeColumn, verificationColumn, dateColumn, workerColumn, t('Location source', 'Origen de la ubicación'), t('Photograph source', 'Origen de la fotografía'), t('Distance from simulated point (m)', 'Distancia desde el punto simulado (m)')],
        rows: trees.map(tree => {
          const evidence = latest.get(tree.id)
          return [tree.id, labels(tree.verification), evidence?.date ?? null, evidence ? workersById.get(evidence.workerId) ?? evidence.workerId : null, locationSource(evidence?.locationSource, t), photoSource(evidence?.photoSource, t), evidence?.coords ? Number(distanceInMeters(tree.coords, evidence.coords).toFixed(1)) : null]
        }),
      }
    }
    case 'inspections':
      return {
        columns: [treeColumn, dateColumn, workerColumn, healthColumn, heightColumn, diameterColumn, circumferenceColumn, t('Leaf condition', 'Condición de hojas'), t('Pests', 'Plagas'), t('Physical damage', 'Daños físicos'), t('Location source', 'Origen de la ubicación'), t('Photograph source', 'Origen de la fotografía'), t('Notes', 'Observaciones')],
        rows: orderedInspections(inspections).map(inspection => [
          inspection.treeId, inspection.date, workersById.get(inspection.workerId) ?? inspection.workerId, labels(inspection.health),
          inspection.height, inspection.diameter, inspection.circumference, t(...(LEAF_LABELS[inspection.leaves] ?? [inspection.leaves, inspection.leaves])),
          inspection.pests ? t('Yes', 'Sí') : t('No', 'No'), inspection.damage ? t('Yes', 'Sí') : t('No', 'No'),
          locationSource(inspection.locationSource, t), photoSource(inspection.photoSource, t), inspection.notes,
        ]),
      }
    case 'growth': {
      const previousByTree = new Map<string, Inspection>()
      const rows: Cell[][] = orderedInspections(inspections).reverse().map(inspection => {
        const previous = previousByTree.get(inspection.treeId)
        previousByTree.set(inspection.treeId, inspection)
        return [inspection.treeId, inspection.date, inspection.height, inspection.diameter, inspection.circumference, previous?.date ?? null,
          previous ? Number((inspection.height - previous.height).toFixed(2)) : null,
          previous ? Number((inspection.diameter - previous.diameter).toFixed(2)) : null,
          previous ? Number((inspection.circumference - previous.circumference).toFixed(2)) : null]
      })
      return {
        columns: [treeColumn, dateColumn, heightColumn, diameterColumn, circumferenceColumn, t('Previous inspection date', 'Fecha de inspección anterior'), t('Height change (m)', 'Variación de altura (m)'), t('Diameter change (cm)', 'Variación de diámetro (cm)'), t('Circumference change (cm)', 'Variación de circunferencia (cm)')],
        rows: rows.reverse(),
      }
    }
    case 'workers':
      return {
        columns: [t('Worker ID', 'Identificador del trabajador'), workerColumn, t('Sector', 'Sector'), t('Status', 'Estado'), t('Distinct trees inspected', 'Árboles distintos inspeccionados'), t('Inspections logged', 'Inspecciones registradas'), t('Open tasks', 'Tareas abiertas'), t('Completed tasks', 'Tareas completadas'), t('Latest activity', 'Última actividad')],
        rows: workers.map(worker => {
          const entries = inspections.filter(inspection => inspection.workerId === worker.id)
          const assigned = tasks.filter(task => task.workerId === worker.id)
          const completed = assigned.flatMap(task => task.completedAt ? [task.completedAt] : [])
          const latest = [...entries.map(entry => entry.date), ...completed].sort().at(-1) ?? null
          return [worker.id, worker.name, worker.sector, labels(worker.status), new Set(entries.map(entry => entry.treeId)).size, entries.length, assigned.length - completed.length, completed.length, latest]
        }),
      }
  }
}

function locationSource(source: Inspection['locationSource'] | undefined, t: Translate) {
  if (source === 'gps') return t('Device GPS', 'GPS del dispositivo')
  if (source === 'demo') return t('Simulated', 'Simulada')
  return null
}

function photoSource(source: Inspection['photoSource'] | undefined, t: Translate) {
  if (source === 'capture') return t('Local inspection photo', 'Fotografía local de inspección')
  if (source === 'demo') return t('Illustrative photograph', 'Fotografía ilustrativa')
  return null
}

function ExecutiveSummary({ data }: { data: OrganizationData }) {
  const { t } = useApp()
  const { organization, trees, inspections, tasks, alerts, workers } = data
  const reportDate = new Date().toISOString()
  const treesInspected = new Set(inspections.map(entry => entry.treeId)).size
  const healthy = trees.filter(tree => tree.health === 'healthy').length
  const verified = trees.filter(tree => tree.verification === 'verified').length
  const openTasks = tasks.filter(task => !task.completedAt).length
  const openAlerts = alerts.filter(alert => !alert.read).length
  const activeWorkers = workers.filter(worker => worker.status === 'active').length
  const summary = [
    [t('Registered trees', 'Árboles registrados'), formatNumber(trees.length, t)],
    [t('Healthy trees', 'Árboles saludables'), formatNumber(healthy, t)],
    [t('Verified trees', 'Árboles verificados'), formatNumber(verified, t)],
    [t('Inspection coverage', 'Cobertura de inspección'), `${formatNumber(percent(treesInspected, trees.length), t)}%`],
  ]
  const statusTables = [
    [t('Tree health', 'Estado de salud'), HEALTH_STATES.map(status => [getLabel(status, t), trees.filter(tree => tree.health === status).length])] as const,
    [t('Physical verification', 'Verificación física'), VERIFICATION_STATES.map(status => [getLabel(status, t), trees.filter(tree => tree.verification === status).length])] as const,
    [t('Field operations', 'Operaciones de campo'), [
      [t('Inspections logged', 'Inspecciones registradas'), inspections.length],
      [t('Active workers', 'Trabajadores activos'), activeWorkers],
      [t('Open tasks', 'Tareas abiertas'), openTasks],
      [t('Unread alerts', 'Alertas sin leer'), openAlerts],
    ]] as const,
  ]
  return <article className="report-summary">
    <header className="report-summary-heading">
      <Brand expanded />
      <span>{t('Demonstration data', 'Datos de demostración')}</span>
    </header>
    <div className="report-summary-title">
      <h2>{t('Executive summary', 'Resumen ejecutivo')}</h2>
      <p>{organization?.name ?? t('Plantation', 'Plantación')}{organization?.location && ` · ${organization.location}`}</p>
      <time dateTime={reportDate}>{formatDate(reportDate, t)}</time>
    </div>
    <dl className="report-summary-metrics">{summary.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="report-summary-tables">{statusTables.map(([title, rows]) => <section key={title}>
      <h3>{title}</h3>
      <dl>{rows.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{formatNumber(Number(count), t)}</dd></div>)}</dl>
    </section>)}</div>
    <p className="report-summary-footnote">{t('This report reflects the demonstration records saved on this device. Inspection coverage is the share of registered trees with at least one logged inspection.', 'Este informe refleja los registros de demostración guardados en este dispositivo. La cobertura es la proporción de árboles registrados con al menos una inspección.')}</p>
  </article>
}

function ReportsWorkspace({ data }: { data: OrganizationData }) {
  const { t } = useApp()
  const [selected, setSelected] = useState<ReportKey>('inventory')
  const [summaryOpen, setSummaryOpen] = useState(false)
  const report = REPORTS.find(item => item.key === selected)!
  const preview = useMemo(() => generateReport(selected, data, t), [selected, data, t])

  function download() {
    exportCsv(`ltm-${selected}-${localDateKey()}`, [preview.columns, ...preview.rows])
  }

  return <div className="admin-page reports-page">
    <AdminHeading title={t('Reports', 'Reportes')} description={t('Export plantation records or share an executive snapshot.', 'Exporta registros de la plantación o comparte un resumen ejecutivo.')} actions={
      <button type="button" className="btn btn-primary" onClick={() => setSummaryOpen(true)}><FileText size={17} />{t('Executive summary', 'Resumen ejecutivo')}</button>
    } />
    <div className="report-picker" aria-label={t('Report types', 'Tipos de reporte')}>
      {REPORTS.map(({ key, icon: Icon, label, description }) => <button type="button" className="panel report-picker-card" key={key} aria-pressed={selected === key} onClick={() => setSelected(key)}>
        <span className="report-picker-icon"><Icon size={19} aria-hidden="true" /></span>
        <span><strong>{t(label[0], label[1])}</strong><small>{t(description[0], description[1])}</small></span>
      </button>)}
    </div>
    <section className="panel admin-panel report-preview">
      <header className="admin-section-head">
        <div><h2>{t(report.label[0], report.label[1])}</h2><p>{formatNumber(preview.rows.length, t)} {preview.rows.length === 1 ? t('record', 'registro') : t('records', 'registros')}</p></div>
        <button type="button" className="btn btn-secondary" onClick={download}><Download size={16} />{t('Export CSV', 'Exportar CSV')}</button>
      </header>
      {preview.rows.length ? <div className="report-table-wrap" tabIndex={0} aria-label={t('Report preview', 'Vista previa del reporte')}>
        <table className="report-table">
          <thead><tr>{preview.columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
          <tbody>{preview.rows.slice(0, 8).map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column}>{cell ?? '—'}</td>)}</tr>)}</tbody>
        </table>
      </div> : <AdminEmpty title={t('No records for this report yet', 'Aún no hay registros para este reporte')} />}
      {preview.rows.length > 8 && <p className="report-preview-note">{t('Showing the first 8 records. The CSV includes every record in this report.', 'Se muestran los primeros 8 registros. El CSV incluye todos los registros de este reporte.')}</p>}
    </section>
    {summaryOpen && <AdminDialog title={t('Print preview', 'Vista previa de impresión')} close={() => setSummaryOpen(false)}>
      <ExecutiveSummary data={data} />
      <div className="report-print-actions">
        <button type="button" className="btn btn-secondary" onClick={() => setSummaryOpen(false)}>{t('Close', 'Cerrar')}</button>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={17} />{t('Print / Save as PDF', 'Imprimir / Guardar como PDF')}</button>
      </div>
    </AdminDialog>}
    {createPortal(<div className="report-print-sheet"><ExecutiveSummary data={data} /></div>, document.body)}
  </div>
}

export function ReportsPage() {
  const { t, orgId } = useApp()
  const data = useOrganization(orgId)
  if (!data) return <p role="status">{t('Loading reports…', 'Cargando reportes…')}</p>
  return <ReportsWorkspace data={data} key={orgId} />
}
