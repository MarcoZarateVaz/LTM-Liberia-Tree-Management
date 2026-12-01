import { Camera, CameraOff, QrCode, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { IScannerControls } from '@zxing/browser'
import { useApp } from '../../app/context'
import { useOrganization } from '../../hooks/useData'
import type { Tree } from '../../models'
import { findScannedTree } from './evidence'
import { TreeLookup } from './TreeLookup'

type CameraState = 'idle' | 'loading' | 'active'

export function ScanPage() {
  const { t, orgId, role } = useApp()
  const data = useOrganization(orgId)
  const [params] = useSearchParams()
  const manualOnly = params.get('view') === 'search'
  const inspectionIntent = params.get('intent') === 'inspect'
  const navigate = useNavigate()
  const [camera, setCamera] = useState<CameraState>('idle')
  const [error, setError] = useState('')
  const [matched, setMatched] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const activeScanner = useRef<IScannerControls | null>(null)
  const session = useRef(0)

  useEffect(() => () => {
    session.current += 1
    activeScanner.current?.stop()
    activeScanner.current = null
  }, [])

  useEffect(() => {
    if (!manualOnly) return
    session.current += 1
    activeScanner.current?.stop()
    activeScanner.current = null
    setCamera('idle')
    setError('')
  }, [manualOnly])

  function stopCamera() {
    session.current += 1
    activeScanner.current?.stop()
    activeScanner.current = null
    setCamera('idle')
  }

  function chooseTree(tree: Tree) {
    stopCamera()
    setMatched(true)
    const id = encodeURIComponent(tree.id)
    navigate(inspectionIntent ? `/inspection?tree=${id}` : `/trees/${id}`)
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia || !video.current) {
      setError(t('The camera needs a compatible browser and a secure connection. Search by tree ID below.', 'La cámara requiere un navegador compatible y una conexión segura. Busca el identificador abajo.'))
      return
    }
    const request = ++session.current
    const preview = video.current
    setError('')
    setCamera('loading')
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser')
      if (request !== session.current) return
      const reader = new BrowserQRCodeReader()
      const controls = await reader.decodeFromConstraints(
        { audio: false, video: { facingMode: { ideal: 'environment' } } },
        preview,
        (result, _error, scanner) => {
          if (!result || request !== session.current) return
          const tree = findScannedTree(result.getText(), data?.trees ?? [])
          if (!tree) {
            setError(t('This code does not match a tree in this demonstration. Try another label or search below.', 'Este código no coincide con un árbol de esta demostración. Prueba otra etiqueta o busca abajo.'))
            return
          }
          scanner.stop()
          activeScanner.current = null
          chooseTree(tree)
        },
      )
      if (request !== session.current) {
        controls.stop()
        return
      }
      activeScanner.current = controls
      setCamera('active')
    } catch {
      if (request !== session.current) return
      setCamera('idle')
      setError(t('The camera is unavailable or access was declined. You can search by tree ID below.', 'La cámara no está disponible o se denegó el acceso. Puedes buscar el identificador abajo.'))
    }
  }

  return (
    <div className="field-container field-utility">
      <div className="field-page-intro">
        <Link className="field-backlink" to={inspectionIntent ? '/inspection' : role === 'worker' ? '/field' : '/trees'}>{t('Back', 'Volver')}</Link>
        <div className="eyebrow">{t('Tree identification', 'Identificación del árbol')}</div>
        <h1>{manualOnly ? t('Find a tree', 'Buscar un árbol') : t('Scan a tree', 'Escanear un árbol')}</h1>
        <p>{manualOnly ? t('Enter the ID printed on the tree’s label.', 'Introduce el identificador impreso en la etiqueta del árbol.') : t('Line up the QR label inside the frame or enter its tree ID.', 'Alinea la etiqueta QR dentro del marco o introduce el identificador.')}</p>
      </div>

      {!manualOnly && <section className="field-scan-panel" aria-label={t('QR camera', 'Cámara QR')}>
        <div className={`field-camera-preview ${camera === 'active' ? 'is-active' : ''}`}>
          <video ref={video} muted playsInline aria-hidden="true" />
          <div className="field-camera-frame" aria-hidden="true">
            <i /><i /><i /><i />
            {camera !== 'active' && <QrCode size={46} strokeWidth={1.4} />}
          </div>
        </div>
        <div className="field-camera-actions">
          {camera === 'idle' ? (
            <button className="btn btn-primary" type="button" onClick={startCamera} disabled={!data || matched}>
              <Camera size={19} /> {t('Start camera', 'Activar cámara')}
            </button>
          ) : (
            <button className="btn btn-secondary" type="button" onClick={stopCamera}>
              <CameraOff size={19} /> {camera === 'loading' ? t('Cancel camera request', 'Cancelar solicitud de cámara') : t('Stop camera', 'Detener cámara')}
            </button>
          )}
        </div>
      </section>}
      {error && <p className="field-feedback" role="status">{error}</p>}

      <section className="panel field-module">
        <div className="field-section-title">
          <span className="field-record-icon"><Search size={19} /></span>
          <h2>{t('Manual search', 'Búsqueda manual')}</h2>
        </div>
        {data ? <TreeLookup trees={data.trees} choose={chooseTree} /> : <p className="field-empty">{t('Loading trees…', 'Cargando árboles…')}</p>}
        {manualOnly && <Link className="btn btn-secondary field-fit-button field-inspect-scan" to={inspectionIntent ? '/scan?intent=inspect' : '/scan'}><QrCode size={19} />{t('Scan a QR code instead', 'Escanear un código QR')}</Link>}
      </section>
    </div>
  )
}
