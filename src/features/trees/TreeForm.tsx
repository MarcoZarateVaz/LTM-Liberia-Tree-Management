import { X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useApp } from '../../app/context'
import { DEMO_CENTER, SECTOR_CENTERS } from '../../data/demo'
import { HEALTH_STATES, VERIFICATION_STATES, type Health, type OrganizationData, type Tree, type Verification } from '../../models'
import { repository } from '../../repository/db'
import { healthLabel, sectorLabel, Select, speciesLabel, verificationLabel } from './support'

const today = () => new Date().toISOString().slice(0, 10)

function defaultNextInspection() {
  const date = new Date()
  date.setDate(date.getDate() + 30)
  return date.toISOString().slice(0, 10)
}

export function TreeForm({ data, tree, onClose, onSaved }: {
  data: OrganizationData
  tree?: Tree
  onClose: () => void
  onSaved: (tree: Tree) => void
}) {
  const { t, orgId } = useApp()
  const dialog = useRef<HTMLDialogElement>(null)
  const [plantationId, setPlantationId] = useState(tree?.plantationId ?? data.plantations[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const plantation = data.plantations.find((item) => item.id === plantationId)
  const sectors = plantation?.sectors ?? []
  const coordinates = tree?.coords ?? SECTOR_CENTERS[sectors[0]] ?? DEMO_CENTER
  const species = Array.from(new Set(data.trees.map((item) => item.species))).sort()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !plantationId) return
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    const record: Omit<Tree, 'id'> = {
      orgId: tree?.orgId ?? orgId,
      plantationId,
      species: value('species'),
      sector: value('sector'),
      health: value('health') as Health,
      verification: value('verification') as Verification,
      plantedAt: value('plantedAt'),
      lastInspection: tree?.lastInspection ?? null,
      nextInspection: value('nextInspection'),
      coords: { lat: Number(value('latitude')), lng: Number(value('longitude')) },
      height: Number(value('height')),
      diameter: Number(value('diameter')),
      circumference: Number(value('circumference')),
      photos: tree?.photos ?? [],
      notes: value('notes'),
    }
    if (!record.species || !record.sector) {
      setError(t('Enter a species and select a sector.', 'Ingresa una especie y selecciona un sector.'))
      return
    }
    if (record.nextInspection < record.plantedAt) {
      setError(t('The next inspection must be on or after the planting date.', 'La próxima inspección debe ser igual o posterior a la fecha de plantación.'))
      return
    }

    setError('')
    setBusy(true)
    try {
      if (tree) {
        const updated = { ...record, id: tree.id }
        await repository.saveTree(updated)
        onSaved(updated)
      } else {
        onSaved(await repository.createTree(record))
      }
      onClose()
    } catch {
      setError(t('The tree could not be saved. Please try again.', 'No se pudo guardar el árbol. Inténtalo de nuevo.'))
      setBusy(false)
    }
  }

  return (
    <dialog className="tree-modal" ref={dialog} aria-labelledby="tree-dialog-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
      <div className="tree-card-hd">
        <div><h2 id="tree-dialog-title">{tree ? `${t('Edit tree', 'Editar árbol')} ${tree.id}` : t('Add a tree', 'Agregar un árbol')}</h2><p className="tree-muted tree-small">{t('Location and records in this inventory are simulated.', 'La ubicación y los registros de este inventario son simulados.')}</p></div>
        <button className="tree-btn is-text" type="button" aria-label={t('Close', 'Cerrar')} disabled={busy} onClick={onClose}><X size={17} /></button>
      </div>
      <form className="tree-modal-form" onSubmit={(event) => void submit(event)}>
        {error && <p role="alert" className="tree-feedback is-error">{error}</p>}
        {!data.plantations.length && <p className="tree-feedback is-error">{t('This organization has no plantations to assign a tree to.', 'Esta organización no tiene plantaciones para asignar el árbol.')}</p>}
        <div className="tree-form-grid">
          <label>{t('Plantation', 'Plantación')}<Select name="plantation" required value={plantationId} onChange={(event) => setPlantationId(event.target.value)}>{data.plantations.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</Select></label>
          <label>Sector<Select key={plantationId} name="sector" required defaultValue={sectors.includes(tree?.sector ?? '') ? tree?.sector : sectors[0]}>{sectors.map((item) => <option value={item} key={item}>{sectorLabel(item, t)}</option>)}</Select></label>
          <label className="is-wide">{t('Species', 'Especie')}<input className="tree-input" name="species" list="inventory-species" defaultValue={tree?.species} maxLength={80} required placeholder={t('Enter a species', 'Ingresa una especie')} /><datalist id="inventory-species">{species.map((item) => <option key={item} value={item}>{speciesLabel(item, t)}</option>)}</datalist></label>
          <label>{t('Health', 'Salud')}<Select name="health" defaultValue={tree?.health ?? 'healthy'}>{HEALTH_STATES.map((item) => <option key={item} value={item}>{healthLabel(item, t)}</option>)}</Select></label>
          <label>{t('Verification', 'Verificación')}<Select name="verification" defaultValue={tree?.verification ?? 'pending'}>{VERIFICATION_STATES.map((item) => <option key={item} value={item}>{verificationLabel(item, t)}</option>)}</Select></label>
          <label>{t('Planting date', 'Fecha de plantación')}<input className="tree-input" name="plantedAt" type="date" required defaultValue={tree?.plantedAt.slice(0, 10) ?? today()} max={today()} /></label>
          <label>{t('Next inspection', 'Próxima inspección')}<input className="tree-input" name="nextInspection" type="date" required defaultValue={tree?.nextInspection.slice(0, 10) ?? defaultNextInspection()} /></label>
          <label>{t('Latitude', 'Latitud')}<input className="tree-input" name="latitude" type="number" step="any" min="-90" max="90" defaultValue={coordinates.lat} required /></label>
          <label>{t('Longitude', 'Longitud')}<input className="tree-input" name="longitude" type="number" step="any" min="-180" max="180" defaultValue={coordinates.lng} required /></label>
          <label>{t('Height (m)', 'Altura (m)')}<input className="tree-input" name="height" type="number" step="any" min="0" defaultValue={tree?.height ?? 0} required /></label>
          <label>{t('Diameter (cm)', 'Diámetro (cm)')}<input className="tree-input" name="diameter" type="number" step="any" min="0" defaultValue={tree?.diameter ?? 0} required /></label>
          <label>{t('Circumference (cm)', 'Circunferencia (cm)')}<input className="tree-input" name="circumference" type="number" step="any" min="0" defaultValue={tree?.circumference ?? 0} required /></label>
          <label className="is-wide">{t('Observations', 'Observaciones')}<textarea className="tree-input" name="notes" rows={3} defaultValue={tree?.notes} maxLength={3000} /></label>
        </div>
        <div className="tree-actions tree-form-actions">
          <button className="tree-btn" type="button" onClick={onClose} disabled={busy}>{t('Cancel', 'Cancelar')}</button>
          <button className="tree-btn is-primary" type="submit" disabled={busy || !plantationId}>{busy ? t('Saving…', 'Guardando…') : t('Save tree', 'Guardar árbol')}</button>
        </div>
      </form>
    </dialog>
  )
}
