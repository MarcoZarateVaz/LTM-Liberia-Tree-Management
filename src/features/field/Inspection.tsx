import { ArrowLeft, Camera, Check, CircleCheck, ClipboardCheck, FlaskConical, Leaf, MapPin, QrCode, Ruler, Save, TreeDeciduous } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/context'
import { newRecordId } from '../../data/metrics'
import { useOrganization } from '../../hooks/useData'
import { getLabel } from '../../i18n'
import { HEALTH_STATES } from '../../models'
import type { Health, Inspection, Measurements, Tree, Worker } from '../../models'
import { repository } from '../../repository/db'
import { EvidenceStep, emptyEvidence, usePhotoUrl } from './InspectionEvidence'
import type { Evidence } from './InspectionEvidence'
import { getFieldWorker } from './shared'
import { TreeLookup } from './TreeLookup'

const steps = ['identity', 'evidence', 'measurements', 'condition', 'review'] as const
type Step = typeof steps[number]
type MeasurementKey = keyof Measurements
type MeasurementInput = Record<MeasurementKey, string>

const emptyMeasurements: MeasurementInput = { height: '', diameter: '', circumference: '' }
const leaves = [
  { id: 'normal', english: 'Normal', spanish: 'Normal' },
  { id: 'yellowing', english: 'Yellowing', spanish: 'Amarillentas' },
  { id: 'wilting', english: 'Wilting', spanish: 'Marchitas' },
  { id: 'damaged', english: 'Damaged', spanish: 'Dañadas' },
  { id: 'sparse', english: 'Sparse or absent', spanish: 'Escasas o ausentes' },
] as const

function displayMeasures(values: MeasurementInput): Measurements {
  return { height: Number(values.height), diameter: Number(values.diameter), circumference: Number(values.circumference) }
}

function identityName(tree: Tree) {
  return `${tree.species} · ${tree.sector}`
}

function TreeIdentity({ tree }: { tree: Tree }) {
  return (
    <div className="field-identity">
      <span className="field-record-icon"><TreeDeciduous size={25} /></span>
      <div><strong>{tree.id}</strong><small>{identityName(tree)}</small></div>
    </div>
  )
}

function InspectionReview({ tree, worker, evidence, values, leafId, pests, damage, health, notes }: {
  tree: Tree
  worker?: Worker
  evidence: Evidence
  values: MeasurementInput
  leafId: string
  pests: boolean
  damage: boolean
  health: Health | ''
  notes: string
}) {
  const { t, language } = useApp()
  const photoUrl = usePhotoUrl(evidence.photo)
  const leaf = leaves.find(option => option.id === leafId)
  const measurement = displayMeasures(values)
  const formatter = new Intl.NumberFormat(language, { maximumFractionDigits: 2 })
  return (
    <div className="field-review">
      <TreeIdentity tree={tree} />
      <dl className="field-review-details">
        <div><dt>{t('Worker', 'Trabajador')}</dt><dd>{worker?.name ?? '—'}</dd></div>
        <div><dt>{t('Health', 'Salud')}</dt><dd>{getLabel(health, t)}</dd></div>
        <div><dt>{t('Height', 'Altura')}</dt><dd>{formatter.format(measurement.height)} m</dd></div>
        <div><dt>{t('Diameter', 'Diámetro')}</dt><dd>{formatter.format(measurement.diameter)} cm</dd></div>
        <div><dt>{t('Circumference', 'Circunferencia')}</dt><dd>{formatter.format(measurement.circumference)} cm</dd></div>
        <div><dt>{t('Leaves', 'Hojas')}</dt><dd>{leaf ? t(leaf.english, leaf.spanish) : '—'}</dd></div>
        <div><dt>{t('Pests', 'Plagas')}</dt><dd>{pests ? t('Present', 'Presentes') : t('None observed', 'No observadas')}</dd></div>
        <div><dt>{t('Physical damage', 'Daños físicos')}</dt><dd>{damage ? t('Present', 'Presentes') : t('None observed', 'No observados')}</dd></div>
      </dl>
      <div className="field-review-evidence">
        <p><MapPin size={18} /><span>{evidence.coords ? <><strong>{evidence.coords.lat.toFixed(6)}, {evidence.coords.lng.toFixed(6)}</strong><small>{evidence.locationSource === 'demo' ? t('Simulated coordinates', 'Coordenadas simuladas') : t('Captured GPS', 'GPS capturado')}</small></> : t('No location attached', 'Sin ubicación adjunta')}</span></p>
        <p><Camera size={18} /><span>{evidence.photoSource === 'demo' ? t('Illustrative demo photo', 'Foto ilustrativa de demostración') : evidence.photoSource === 'capture' ? t('Photo from this device', 'Foto de este dispositivo') : t('No photograph attached', 'Sin fotografía adjunta')}</span></p>
        {photoUrl && <img src={photoUrl} alt={t('Photo to save with this inspection', 'Foto que se guardará con esta inspección')} />}
      </div>
      {notes && <div className="field-review-notes"><strong>{t('Observations', 'Observaciones')}</strong><p>{notes}</p></div>}
    </div>
  )
}

function InspectionWizard({ tree, workers }: { tree: Tree; workers: Worker[] }) {
  const { t, orgId, workerId, role } = useApp()
  const [stepIndex, setStepIndex] = useState(0)
  const [evidence, setEvidence] = useState<Evidence>(emptyEvidence)
  const [evidenceBusy, setEvidenceBusy] = useState(false)
  const [values, setValues] = useState<MeasurementInput>(emptyMeasurements)
  const [leafId, setLeafId] = useState('')
  const [pests, setPests] = useState(false)
  const [damage, setDamage] = useState(false)
  const [health, setHealth] = useState<Health | ''>('')
  const [notes, setNotes] = useState('')
  const [selectedWorker, setSelectedWorker] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const id = useRef<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const saveLock = useRef(false)
  const activeWorkers = workers.filter(worker => worker.status === 'active')
  const worker = getFieldWorker(workers, selectedWorker || workerId)
  const current = steps[stepIndex]
  const validMeasurements = Object.values(values).every(value => value.trim() && Number.isFinite(Number(value)) && Number(value) > 0)
  const ready = worker && validMeasurements && health && leafId

  const stepContent: Record<Step, { heading: string; description: string; icon: typeof Leaf }> = {
    identity: { heading: t('Confirm the tree', 'Confirma el árbol'), description: t('Check that the ID matches the label on the tree.', 'Comprueba que el identificador coincida con la etiqueta del árbol.'), icon: TreeDeciduous },
    evidence: { heading: t('Capture evidence', 'Captura evidencia'), description: t('Attach location and photographic evidence for this visit.', 'Adjunta la ubicación y una fotografía de esta visita.'), icon: Camera },
    measurements: { heading: t('Record measurements', 'Registra las mediciones'), description: t('Enter the measurements from this visit.', 'Introduce las mediciones de esta visita.'), icon: Ruler },
    condition: { heading: t('Assess tree condition', 'Evalúa la condición del árbol'), description: t('Record what you observed during the inspection.', 'Registra lo que observaste durante la inspección.'), icon: Leaf },
    review: { heading: t('Review the inspection', 'Revisa la inspección'), description: t('Check the information before saving it to this device.', 'Comprueba la información antes de guardarla en este dispositivo.'), icon: ClipboardCheck },
  }

  function goTo(next: number) {
    setStepIndex(next)
    setSaveError('')
    requestAnimationFrame(() => heading.current?.focus())
  }

  async function save() {
    if (saveLock.current || !ready || !worker || !health) return
    saveLock.current = true
    setSaving(true)
    setSaveError('')
    id.current ??= newRecordId('inspection')
    try {
      await repository.saveInspection({
        id: id.current,
        orgId,
        treeId: tree.id,
        workerId: worker.id,
        date: new Date().toISOString(),
        ...evidence,
        ...displayMeasures(values),
        health,
        leaves: leafId,
        pests,
        damage,
        notes: notes.trim(),
      })
      setSaved(true)
      requestAnimationFrame(() => heading.current?.focus())
    } catch {
      setSaveError(t('The inspection could not be saved. Your entries are still here. Try again.', 'No se pudo guardar la inspección. Tus datos siguen aquí. Inténtalo de nuevo.'))
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }

  if (saved) {
    return (
      <section className="panel field-module field-success" aria-live="polite">
        <span className="field-success-icon"><CircleCheck size={40} /></span>
        <h2 ref={heading} tabIndex={-1}>{t('Inspection saved', 'Inspección guardada')}</h2>
        <p>{t('The new inspection is saved on this device and added to the history of', 'La nueva inspección se guardó en este dispositivo y se añadió al historial de')} <strong>{tree.id}</strong>.</p>
        <div className="field-inline-actions">
          <Link className="btn btn-primary" to={role === 'worker' ? '/field' : '/dashboard'}>{t('Back to home', 'Volver al inicio')}</Link>
          <Link className="btn btn-secondary" to={`/trees/${encodeURIComponent(tree.id)}`}>{t('View tree', 'Ver árbol')}</Link>
        </div>
      </section>
    )
  }

  const { heading: title, description, icon: StepIcon } = stepContent[current]
  const canAdvance = current === 'identity' ? Boolean(worker) : current === 'evidence' ? !evidenceBusy : current === 'measurements' ? validMeasurements : current === 'condition' ? Boolean(health && leafId) : Boolean(ready)

  return (
    <section className="panel field-module field-wizard" aria-busy={saving}>
      <div className="field-step-progress" aria-label={t('Inspection progress', 'Progreso de la inspección')}>
        <div><span>{tree.id}</span><strong>{t(`Step ${stepIndex + 1} of ${steps.length}`, `Paso ${stepIndex + 1} de ${steps.length}`)}</strong></div>
        <ol aria-hidden="true">{steps.map((step, index) => <li key={step} className={index <= stepIndex ? 'is-filled' : ''} />)}</ol>
      </div>

      <div className="field-step-title">
        <span className="field-record-icon"><StepIcon size={23} /></span>
        <div><h2 ref={heading} tabIndex={-1}>{title}</h2><p>{description}</p></div>
      </div>

      {current === 'identity' && (
        <div className="field-form-stack">
          <TreeIdentity tree={tree} />
          {activeWorkers.length === 0 ? <p className="field-feedback" role="status">{t('This organization needs an active field worker before an inspection can be saved.', 'Esta organización necesita un trabajador de campo activo para poder guardar una inspección.')}</p> : role === 'worker' ? (
            <p className="field-identity-worker">{t('Inspecting as', 'Inspeccionando como')} <strong>{worker?.name}</strong></p>
          ) : (
            <label className="field-label">{t('Responsible worker', 'Trabajador responsable')}
              <select className="input" value={worker?.id ?? ''} onChange={event => setSelectedWorker(event.target.value)}>
                {activeWorkers.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
              </select>
            </label>
          )}
        </div>
      )}

      {current === 'evidence' && <EvidenceStep tree={tree} evidence={evidence} change={patch => setEvidence(currentEvidence => ({ ...currentEvidence, ...patch }))} setBusy={setEvidenceBusy} />}

      {current === 'measurements' && (
        <div className="field-form-stack">
          <div className="field-measurements">
            {([
              ['height', t('Height', 'Altura'), 'm'],
              ['diameter', t('Trunk diameter', 'Diámetro del tronco'), 'cm'],
              ['circumference', t('Circumference', 'Circunferencia'), 'cm'],
            ] as const).map(([key, label, unit]) => (
              <label className="field-label" key={key}>{label}
                <span className="field-unit-input">
                  <input className="input" type="number" inputMode="decimal" min="0.01" step="any" value={values[key]} onChange={event => setValues(previous => ({ ...previous, [key]: event.target.value }))} required />
                  <span>{unit}</span>
                </span>
              </label>
            ))}
          </div>
          <button className="btn btn-secondary field-fit-button" type="button" onClick={() => setValues({ height: String(tree.height || 1), diameter: String(tree.diameter || 1), circumference: String(tree.circumference || 3.14) })}>
            <FlaskConical size={18} />{t('Use demo measurements', 'Usar mediciones de demostración')}
          </button>
        </div>
      )}

      {current === 'condition' && (
        <div className="field-form-stack">
          <label className="field-label">{t('Leaf condition', 'Condición de las hojas')}
            <select className="input" value={leafId} onChange={event => setLeafId(event.target.value)} required>
              <option value="" disabled>{t('Select a condition', 'Selecciona una condición')}</option>
              {leaves.map(option => <option key={option.id} value={option.id}>{t(option.english, option.spanish)}</option>)}
            </select>
          </label>
          <div className="field-checks">
            <label><input type="checkbox" checked={pests} onChange={event => setPests(event.target.checked)} />{t('Pests observed', 'Plagas observadas')}</label>
            <label><input type="checkbox" checked={damage} onChange={event => setDamage(event.target.checked)} />{t('Physical damage observed', 'Daños físicos observados')}</label>
          </div>
          <fieldset className="field-health-select">
            <legend className="field-label">{t('Health status', 'Estado de salud')}</legend>
            <div>{HEALTH_STATES.map(status => (
              <label key={status} className={`field-health-option ${health === status ? 'is-selected' : ''}`}>
                <input type="radio" name="inspection-health" value={status} checked={health === status} onChange={() => setHealth(status)} />
                <span className={`field-health-dot ${status}`} />
                {getLabel(status, t)}
              </label>
            ))}</div>
          </fieldset>
          <label className="field-label">{t('Observations (optional)', 'Observaciones (opcional)')}
            <textarea className="input" value={notes} onChange={event => setNotes(event.target.value)} maxLength={2000} rows={4} placeholder={t('Anything the reviewer should know?', '¿Algo que deba saber el revisor?')} />
          </label>
        </div>
      )}

      {current === 'review' && <InspectionReview tree={tree} worker={worker} evidence={evidence} values={values} leafId={leafId} pests={pests} damage={damage} health={health} notes={notes.trim()} />}
      {saveError && <p className="field-feedback" role="alert">{saveError}</p>}

      <div className="field-wizard-actions">
        {stepIndex > 0 ? <button className="btn btn-secondary" type="button" disabled={saving} onClick={() => goTo(stepIndex - 1)}><ArrowLeft size={18} />{t('Back', 'Volver')}</button> : <Link className="btn btn-secondary" to="/inspection">{t('Change tree', 'Cambiar árbol')}</Link>}
        {current === 'review' ? (
          <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={!canAdvance || saving}><Save size={18} />{saving ? t('Saving…', 'Guardando…') : t('Save inspection', 'Guardar inspección')}</button>
        ) : (
          <button className="btn btn-primary" type="button" disabled={!canAdvance} onClick={() => goTo(stepIndex + 1)}>
            {current === 'identity' && <Check size={19} />}
            {current === 'identity' ? t('Confirm tree', 'Confirmar árbol') : t('Continue', 'Continuar')}
          </button>
        )}
      </div>
    </section>
  )
}

export function InspectionPage() {
  const { t, orgId, role } = useApp()
  const data = useOrganization(orgId)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const selected = params.get('tree')
  const tree = data?.trees.find(item => item.id.toLowerCase() === selected?.toLowerCase())

  return (
    <div className="field-container field-utility">
      <div className="field-page-intro">
        <Link className="field-backlink" to={role === 'worker' ? '/field' : tree ? `/trees/${encodeURIComponent(tree.id)}` : '/trees'}>{t('Back', 'Volver')}</Link>
        <div className="eyebrow">{t('Fieldwork', 'Trabajo de campo')}</div>
        <h1>{t('New inspection', 'Nueva inspección')}</h1>
        {!tree && <p>{t('Scan a QR label or select the tree you visited.', 'Escanea una etiqueta QR o elige el árbol que visitaste.')}</p>}
      </div>
      {!data ? <p className="field-empty" role="status">{t('Loading trees…', 'Cargando árboles…')}</p> : tree ? (
        <InspectionWizard key={tree.id} tree={tree} workers={data.workers} />
      ) : (
        <section className="panel field-module">
          <div className="field-section-title"><span className="field-record-icon"><TreeDeciduous size={20} /></span><h2>{t('Select a tree', 'Selecciona un árbol')}</h2></div>
          {selected && <p className="field-feedback" role="status">{t('This tree was not found in this organization.', 'Este árbol no se encontró en esta organización.')}</p>}
          <Link className="btn btn-secondary field-fit-button field-inspect-scan" to="/scan?intent=inspect"><QrCode size={19} />{t('Scan a QR code', 'Escanear un código QR')}</Link>
          <TreeLookup trees={data.trees} choose={item => navigate(`/inspection?tree=${encodeURIComponent(item.id)}`)} />
        </section>
      )}
    </div>
  )
}
