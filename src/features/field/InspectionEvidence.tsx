import { Camera, FlaskConical, LocateFixed, MapPin, Upload, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useApp } from '../../app/context'
import type { Inspection, Tree } from '../../models'
import { getDemoCoordinates, preparePhoto, requestCoordinates } from './evidence'

export type Evidence = Pick<Inspection, 'coords' | 'locationSource' | 'photo' | 'photoSource'>

export const emptyEvidence: Evidence = {
  coords: null,
  locationSource: 'none',
  photo: null,
  photoSource: 'none',
}

export function usePhotoUrl(photo: Evidence['photo']) {
  const [blobUrl, setBlobUrl] = useState('')
  useEffect(() => {
    if (!(photo instanceof Blob)) {
      setBlobUrl('')
      return
    }
    const url = URL.createObjectURL(photo)
    setBlobUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  return typeof photo === 'string' ? photo : blobUrl
}

export function EvidenceStep({ tree, evidence, change, setBusy }: {
  tree: Tree
  evidence: Evidence
  change: (update: Partial<Evidence>) => void
  setBusy: (busy: boolean) => void
}) {
  const { t } = useApp()
  const [locating, setLocating] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const captureId = useId()
  const uploadId = useId()
  const progress = useRef({ gps: 0, photo: 0 })
  const photoUrl = usePhotoUrl(evidence.photo)
  const demoPhoto = tree.photos[0] || `${import.meta.env.BASE_URL}images/tree-1.webp`

  useEffect(() => {
    setBusy(locating || preparing)
    return () => setBusy(false)
  }, [locating, preparing, setBusy])

  useEffect(() => () => {
    progress.current.gps += 1
    progress.current.photo += 1
  }, [])

  async function locate() {
    const request = ++progress.current.gps
    setLocationError('')
    setLocating(true)
    try {
      const coords = await requestCoordinates()
      if (request === progress.current.gps) change({ coords, locationSource: 'gps' })
    } catch {
      if (request === progress.current.gps) {
        setLocationError(t('GPS access is unavailable. You can use demo coordinates or continue without a location.', 'El GPS no está disponible. Puedes usar coordenadas de demostración o continuar sin ubicación.'))
      }
    } finally {
      if (request === progress.current.gps) setLocating(false)
    }
  }

  async function addPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    const request = ++progress.current.photo
    setPhotoError('')
    setPreparing(true)
    try {
      const photo = await preparePhoto(file)
      if (request === progress.current.photo) change({ photo, photoSource: 'capture' })
    } catch {
      if (request === progress.current.photo) {
        setPhotoError(t('This image could not be opened. Try a JPEG or PNG file.', 'No se pudo abrir esta imagen. Prueba con un archivo JPEG o PNG.'))
      }
    } finally {
      if (request === progress.current.photo) setPreparing(false)
    }
  }

  function useDemo() {
    progress.current.gps += 1
    progress.current.photo += 1
    setLocating(false)
    setPreparing(false)
    setLocationError('')
    setPhotoError('')
    change({
      coords: getDemoCoordinates(tree.coords),
      locationSource: 'demo',
      photo: demoPhoto,
      photoSource: 'demo',
    })
  }

  return (
    <div className="field-evidence">
      <button className="field-demo-button" type="button" onClick={useDemo}>
        <span className="field-record-icon"><FlaskConical size={22} /></span>
        <span><strong>{t('Use demo evidence', 'Usar evidencia de demostración')}</strong><small>{t('Fills in simulated GPS and an illustrative photo.', 'Rellena el GPS simulado y una foto ilustrativa.')}</small></span>
      </button>

      <section className="field-evidence-card">
        <div className="field-evidence-title"><MapPin size={20} /><h3>{t('Location', 'Ubicación')}</h3></div>
        {evidence.coords ? (
          <div className="field-evidence-result">
            <span><strong>{evidence.coords.lat.toFixed(6)}, {evidence.coords.lng.toFixed(6)}</strong><small>{evidence.locationSource === 'demo' ? t('Simulated coordinates', 'Coordenadas simuladas') : t('Captured from this device', 'Capturada en este dispositivo')}</small></span>
            <button type="button" className="btn btn-ghost" aria-label={t('Remove location', 'Quitar la ubicación')} onClick={() => {
              progress.current.gps += 1
              setLocating(false)
              setLocationError('')
              change({ coords: null, locationSource: 'none' })
            }}><X size={18} /></button>
          </div>
        ) : <p>{t('Capture the location of this inspection if GPS is available.', 'Captura la ubicación de esta inspección si el GPS está disponible.')}</p>}
        <button className="btn btn-secondary" type="button" onClick={() => void locate()} disabled={locating}>
          <LocateFixed size={18} /> {locating ? t('Locating…', 'Buscando ubicación…') : t('Capture GPS', 'Capturar GPS')}
        </button>
        {locationError && <p className="field-feedback" role="status">{locationError}</p>}
      </section>

      <section className="field-evidence-card">
        <div className="field-evidence-title"><Camera size={20} /><h3>{t('Photograph', 'Fotografía')}</h3></div>
        {photoUrl ? (
          <figure className="field-evidence-photo">
            <img src={photoUrl} alt={t('Inspection evidence', 'Evidencia de la inspección')} />
            <figcaption>{evidence.photoSource === 'demo' ? t('Illustrative demo photo', 'Foto ilustrativa de demostración') : t('Photo from this device', 'Foto de este dispositivo')}</figcaption>
            <button type="button" className="btn btn-secondary" aria-label={t('Remove photo', 'Quitar la foto')} onClick={() => {
              progress.current.photo += 1
              setPreparing(false)
              setPhotoError('')
              change({ photo: null, photoSource: 'none' })
            }}><X size={18} /></button>
          </figure>
        ) : <p>{t('Take a photo or choose an image from your device.', 'Toma una foto o elige una imagen de tu dispositivo.')}</p>}
        <div className="field-inline-actions">
          <input id={captureId} className="field-file-input" type="file" accept="image/*" capture="environment" onChange={event => void addPhoto(event)} disabled={preparing} />
          <label className="btn btn-secondary field-file-label" htmlFor={captureId}><Camera size={18} />{t('Take photo', 'Tomar foto')}</label>
          <input id={uploadId} className="field-file-input" type="file" accept="image/*" onChange={event => void addPhoto(event)} disabled={preparing} />
          <label className="btn btn-secondary field-file-label" htmlFor={uploadId}><Upload size={18} />{t('Choose file', 'Elegir archivo')}</label>
        </div>
        {preparing && <p className="field-empty" role="status">{t('Preparing image…', 'Preparando imagen…')}</p>}
        {photoError && <p className="field-feedback" role="status">{photoError}</p>}
      </section>
    </div>
  )
}
