import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CameraOff, CheckCircle2, ClipboardCheck, LocateFixed, MapPin, QrCode, RotateCcw, Search, ShieldAlert, Shuffle } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/context'
import { distanceInMeters, EVIDENCE_DISTANCE_LIMIT_M } from '../../data/metrics'
import { generateTreeQr } from '../../features/trees/qr'
import { useOrganization } from '../../hooks/useData'
import { VERIFICATION_STATES } from '../../models'
import type { Coordinates, Inspection, OrganizationData, Tree, Verification } from '../../models'
import { repository } from '../../repository/db'
import {
  AdminDialog, AdminEmpty, AdminHeading, AdminPager, AdminSubmit, formatDate, formatNumber,
  useEvidencePhoto, useSave, verificationLabels,
} from './shared'
import '../../styles/reports.css'

const PAGE_SIZE = 8
const REVIEW_ORDER: Verification[] = ['inconsistent', 'evidence', 'review', 'reinspect', 'pending', 'verified']

function coordinateText(coordinates: Coordinates | null | undefined) {
  return coordinates ? `${coordinates.lat.toFixed(5)}, ${coordinates.lng.toFixed(5)}` : '—'
}

function ReviewStatus({ status }: { status: Verification }) {
  const { t } = useApp()
  return <span className={`review-badge review-badge-${status}`}><i aria-hidden="true" />{t(...verificationLabels[status])}</span>
}

function EvidenceDetails({ tree, evidence, workerName, canReview, photoReview, pin }: {
  tree: Tree
  evidence?: Inspection
  workerName?: string
  canReview: boolean
  photoReview: boolean
  pin: () => void
}) {
  const { t, language } = useApp()
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ error: boolean; content: string }>()
  const photoUrl = useEvidencePhoto(evidence?.photo)

  useEffect(() => {
    let current = true
    void generateTreeQr(tree.id).then(image => { if (current) setQr(image) }).catch(() => {})
    return () => { current = false }
  }, [tree.id])

  async function saveStatus(status: Verification) {
    if (busy) return
    pin()
    setBusy(true)
    setFeedback(undefined)
    try {
      await repository.setVerification(tree.id, status)
      setFeedback({
        error: false,
        content: status === 'reinspect'
          ? t('New inspection requested and saved on this device.', 'Se solicitó una nueva inspección y se guardó en este dispositivo.')
          : t('Review status saved on this device.', 'Estado de revisión guardado en este dispositivo.'),
      })
    } catch {
      setFeedback({ error: true, content: t('The review could not be saved.', 'No se pudo guardar la revisión.') })
    } finally {
      setBusy(false)
    }
  }

  const distance = evidence?.coords ? distanceInMeters(tree.coords, evidence.coords) : null
  const gps = evidence?.locationSource === 'gps'
  const warning = distance !== null && distance > EVIDENCE_DISTANCE_LIMIT_M
  return <section className="panel admin-panel evidence-panel">
    <header className="admin-section-head">
      <div><h2>{tree.id}</h2><p>{tree.species} · {tree.sector}</p></div>
      <ReviewStatus status={tree.verification} />
    </header>
    <div className="evidence-visuals">
      <figure className="evidence-photo">
        {photoUrl
          ? <img src={photoUrl} alt={t('Photo attached to inspection', 'Fotografía adjunta a la inspección')} />
          : <div className="evidence-no-photo"><CameraOff size={25} aria-hidden="true" /><span>{t('No inspection photo', 'Sin fotografía de inspección')}</span></div>}
        {photoUrl && <figcaption>{evidence?.photoSource === 'demo' ? t('Illustrative photograph', 'Fotografía ilustrativa') : t('Local inspection photo', 'Fotografía local de inspección')}</figcaption>}
      </figure>
      <div className="evidence-qr">
        {qr ? <img src={qr} alt={`${t('Tree QR code', 'Código QR del árbol')} ${tree.id}`} /> : <QrCode size={32} aria-hidden="true" />}
        <span>{t('Tree QR', 'QR del árbol')}</span><strong>{tree.id}</strong>
      </div>
    </div>
    <dl className="evidence-data">
      <div>
        <dt><MapPin size={15} aria-hidden="true" />{t('Registered coordinates', 'Coordenadas registradas')}</dt>
        <dd>{coordinateText(tree.coords)} <span>{t('Simulated', 'Simuladas')}</span></dd>
      </div>
      <div>
        <dt><LocateFixed size={15} aria-hidden="true" />{t('Inspection coordinates', 'Coordenadas de inspección')}</dt>
        <dd>{coordinateText(evidence?.coords)} {evidence?.coords && <span>{gps ? t('Device GPS', 'GPS del dispositivo') : t('Simulated', 'Simuladas')}</span>}</dd>
      </div>
      <div><dt>{t('Inspection date and time', 'Fecha y hora de inspección')}</dt><dd>{formatDate(evidence?.date, t, true)}</dd></div>
      <div><dt>{t('Field worker', 'Trabajador de campo')}</dt><dd>{workerName || evidence?.workerId || '—'}</dd></div>
    </dl>
    {distance !== null && <div className={`review-distance${warning ? ' review-distance-warning' : ''}`}>
      {warning ? <ShieldAlert size={18} aria-hidden="true" /> : <LocateFixed size={18} aria-hidden="true" />}
      <div><strong>{new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(distance)} m {t('between locations', 'entre ubicaciones')}</strong>
        <small>{warning
          ? t('Above the demo distance threshold. Review the source of each coordinate.', 'Supera el umbral de distancia de la demo. Revisa el origen de cada coordenada.')
          : t('Calculated against the simulated registration point.', 'Distancia calculada respecto al punto de registro simulado.')}</small>
      </div>
    </div>}
    {canReview && <div className="evidence-actions">
      {tree.verification !== 'reinspect' && <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void saveStatus('reinspect')}><RotateCcw size={16} />{t('Request reinspection', 'Solicitar nueva inspección')}</button>}
      {evidence && tree.verification !== 'review' && tree.verification !== 'verified' && <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void saveStatus('review')}><ClipboardCheck size={16} />{t('Mark in review', 'Marcar en revisión')}</button>}
      {evidence && (tree.verification !== 'verified' || photoReview) && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void saveStatus('verified')}><CheckCircle2 size={16} />{tree.verification === 'verified' ? t('Mark photo reviewed', 'Marcar foto como revisada') : t('Approve evidence', 'Aprobar evidencia')}</button>}
    </div>}
    {feedback && <p className={feedback.error ? 'admin-error' : 'review-feedback'} role={feedback.error ? 'alert' : 'status'}>{feedback.content}</p>}
    <Link className="review-record-link" to={`/trees/${encodeURIComponent(tree.id)}`}>{t('Open tree record', 'Abrir expediente del árbol')}</Link>
  </section>
}

function AuditDialog({ orgId, eligible, close, done }: { orgId: string; eligible: number; close: () => void; done: (count: number) => void }) {
  const { t } = useApp()
  const [count, setCount] = useState(String(Math.min(5, eligible)))
  const { error, busy, save } = useSave(close)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const requested = Number(count)
    if (!Number.isInteger(requested) || requested < 1 || requested > eligible) return
    void save(async () => done((await repository.auditTrees(orgId, requested)).length))
  }
  return <AdminDialog title={t('Request a random audit', 'Solicitar una auditoría aleatoria')} close={close}>
    <form className="admin-form" onSubmit={submit}>
      <p>{t('A random sample of trees will be marked for reinspection. If a field worker is available, a verification task will appear in their queue.', 'Una muestra aleatoria de árboles quedará marcada para reinspección. Si hay un trabajador disponible, verá una tarea de verificación en su lista.')}</p>
      <label className="field-label">{t('Number of trees', 'Cantidad de árboles')}
        <input className="input" type="number" min={1} max={eligible} step={1} value={count} onChange={event => setCount(event.target.value)} autoFocus required />
      </label>
      <AdminSubmit cancel={close} busy={busy} error={error} label={t('Request evidence', 'Solicitar evidencia')} />
    </form>
  </AdminDialog>
}

function latestInspections(data: OrganizationData) {
  const latest = new Map<string, Inspection>()
  for (const inspection of data.inspections) {
    const previous = latest.get(inspection.treeId)
    if (!previous || previous.date < inspection.date) latest.set(inspection.treeId, inspection)
  }
  return latest
}

function VerificationWorkspace({ data }: { data: OrganizationData }) {
  const { t, orgId, role } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const detailsRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Verification | 'all'>('all')
  const [page, setPage] = useState(1)
  const [auditOpen, setAuditOpen] = useState(false)
  const [audited, setAudited] = useState<number>()
  const sorted = useMemo(() => [...data.trees].sort((left, right) =>
    REVIEW_ORDER.indexOf(left.verification) - REVIEW_ORDER.indexOf(right.verification) || left.id.localeCompare(right.id)
  ), [data.trees])
  const evidence = useMemo(() => latestInspections(data), [data])
  const filtered = sorted.filter(tree => (filter === 'all' || tree.verification === filter) && tree.id.toLowerCase().includes(query.trim().toLowerCase()))
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const displayPage = Math.min(page, pages)
  const visible = filtered.slice((displayPage - 1) * PAGE_SIZE, displayPage * PAGE_SIZE)
  const selectedId = searchParams.get('tree')
  const selected = selectedId ? data.trees.find(tree => tree.id === selectedId) : visible[0]
  const photoAlert = selected && data.alerts.find(alert => alert.treeId === selected.id && alert.type === 'photoReview' && !alert.resolvedAt)
  const pendingPhoto = photoAlert?.inspectionId && data.inspections.find(item => item.id === photoAlert.inspectionId)
  const selectedEvidence = pendingPhoto || (selected ? evidence.get(selected.id) : undefined)
  const worker = selectedEvidence && data.workers.find(person => person.id === selectedEvidence.workerId)
  const photoReview = Boolean(photoAlert && selectedEvidence?.photo)
  const eligible = data.trees.filter(tree => tree.verification !== 'reinspect').length
  const canReview = role !== 'worker'

  useEffect(() => {
    if (selectedId && window.matchMedia('(max-width: 880px)').matches) {
      detailsRef.current?.scrollIntoView({ block: 'start' })
    }
  }, [selectedId])

  function pinTree(id: string) {
    if (id !== selectedId) setSearchParams({ tree: id }, { replace: true })
  }

  function applyFilter(value: typeof filter) {
    setFilter(value)
    setPage(1)
    setSearchParams({}, { replace: true })
  }

  return <div className="admin-page review-page">
    <AdminHeading title={t('Physical verification', 'Verificación física')} description={t('Review field evidence and request follow-up inspections.', 'Revisa evidencias de campo y solicita inspecciones de seguimiento.')} actions={canReview && <button type="button" className="btn btn-primary" disabled={!eligible} onClick={() => setAuditOpen(true)}><Shuffle size={17} />{t('Random audit', 'Auditoría aleatoria')}</button>} />
    <div className="review-counts" aria-label={t('Review status totals', 'Totales por estado de revisión')}>
      {VERIFICATION_STATES.map(state => <button type="button" className="panel review-count" aria-pressed={filter === state} onClick={() => applyFilter(filter === state ? 'all' : state)} key={state}>
        <ReviewStatus status={state} /><strong>{formatNumber(data.trees.filter(tree => tree.verification === state).length, t)}</strong>
      </button>)}
    </div>
    {audited !== undefined && <p className="review-success" role="status"><CheckCircle2 size={18} />{t('New evidence requested for', 'Se solicitó nueva evidencia para')} {formatNumber(audited, t)} {audited === 1 ? t('tree.', 'árbol.') : t('trees.', 'árboles.')}</p>}
    <div className="review-grid">
      <section className="panel admin-panel review-queue">
        <header className="admin-section-head"><div><h2>{t('Review queue', 'Lista de revisión')}</h2><p>{formatNumber(filtered.length, t)} {t('matching trees', 'árboles coincidentes')}</p></div></header>
        <div className="review-toolbar">
          <label className="review-search"><Search size={16} aria-hidden="true" /><input className="input" type="search" aria-label={t('Search tree ID', 'Buscar identificador del árbol')} placeholder={t('Search tree ID', 'Buscar identificador')} value={query} onChange={event => { setQuery(event.target.value); setPage(1); setSearchParams({}, { replace: true }) }} /></label>
          <select className="input" aria-label={t('Filter status', 'Filtrar por estado')} value={filter} onChange={event => applyFilter(event.target.value as Verification | 'all')}>
            <option value="all">{t('All statuses', 'Todos los estados')}</option>
            {VERIFICATION_STATES.map(state => <option key={state} value={state}>{t(...verificationLabels[state])}</option>)}
          </select>
        </div>
        {visible.length ? <ul className="review-tree-list">{visible.map(tree => <li key={tree.id}>
          <button type="button" onClick={() => pinTree(tree.id)} aria-current={tree.id === selected?.id ? 'true' : undefined}>
            <span><strong>{tree.id}</strong><small>{tree.species} · {tree.sector}</small></span><ReviewStatus status={tree.verification} />
          </button>
        </li>)}</ul> : <AdminEmpty title={t('No trees found', 'No se encontraron árboles')} body={t('Adjust the search or status filter.', 'Ajusta la búsqueda o el filtro de estado.')} />}
        <AdminPager page={displayPage} pages={pages} onChange={next => { setPage(next); setSearchParams({}, { replace: true }) }} />
      </section>
      <div ref={detailsRef} className="review-details">{selected ? <EvidenceDetails key={selected.id} tree={selected} evidence={selectedEvidence} workerName={worker?.name} canReview={canReview} photoReview={photoReview} pin={() => pinTree(selected.id)} /> :
        <section className="panel admin-panel"><AdminEmpty title={selectedId ? t('Tree unavailable in this organization', 'Árbol no disponible en esta organización') : t('Select a tree to review', 'Selecciona un árbol para revisar')} /></section>}</div>
    </div>
    <aside className="admin-note"><ShieldAlert size={18} aria-hidden="true" />{t('Verification states reflect the administrator’s review of the available evidence. All registered locations in this demo are simulated.', 'Los estados de verificación reflejan la revisión de la evidencia disponible por el administrador. Todas las ubicaciones de registro de esta demo son simuladas.')}</aside>
    {auditOpen && <AuditDialog orgId={orgId} eligible={eligible} close={() => setAuditOpen(false)} done={count => { setAudited(count); applyFilter('reinspect') }} />}
  </div>
}

export function VerificationPage() {
  const { t, orgId } = useApp()
  const data = useOrganization(orgId)
  if (!data) return <p role="status">{t('Loading verification…', 'Cargando verificación…')}</p>
  return <VerificationWorkspace data={data} key={orgId} />
}
