import { ChevronDown, QrCode, Search, Trees } from 'lucide-react'
import { useEffect, useState, type ReactNode, type SelectHTMLAttributes } from 'react'
import { useApp } from '../../app/context'
import type { Health, Tree, Verification } from '../../models'
import { generateTreeQr } from './qr'

export type Translate = (english: string, spanish: string) => string

const healthStates: Record<Health, [string, string, string]> = {
  healthy: ['Healthy', 'Saludable', 'green'],
  observation: ['Under observation', 'En observación', 'yellow'],
  sick: ['Sick', 'Enfermo', 'orange'],
  dead: ['Dead', 'Muerto', 'red'],
}

const verificationStates: Record<Verification, [string, string, string]> = {
  pending: ['Pending', 'Pendiente', 'neutral'],
  evidence: ['Evidence received', 'Evidencia recibida', 'blue'],
  review: ['In review', 'En revisión', 'yellow'],
  verified: ['Verified', 'Verificado', 'green'],
  reinspect: ['Reinspection needed', 'Requiere nueva inspección', 'orange'],
  inconsistent: ['Inconsistent evidence', 'Evidencia inconsistente', 'red'],
}

const speciesTranslations: Record<string, string> = {
  'African mahogany': 'Caoba africana',
  'Framiré': 'Framiré',
  'African teak': 'Teca africana',
  'Oil palm': 'Palma aceitera',
  'Rubber': 'Árbol del caucho',
  'Rubber tree': 'Árbol del caucho',
  'Terminalia': 'Terminalia',
  'Teak': 'Teca',
  'Gmelina': 'Gmelina',
  'Iroko': 'Iroko',
}

export function speciesLabel(value: string, t: Translate) {
  const translation = Object.entries(speciesTranslations).find(([name]) => name.toLowerCase() === value.toLowerCase())?.[1]
  return t(value, translation ?? value)
}

const sectorTranslations: Record<string, string> = {
  'North Ridge': 'Loma norte',
  'East Grove': 'Arboleda este',
  'South Slope': 'Ladera sur',
  'West Valley': 'Valle oeste',
  'Central Block': 'Bloque central',
  'River Bend': 'Curva del río',
  'Main Block': 'Bloque principal',
}

export function sectorLabel(value: string, t: Translate) {
  return t(value, sectorTranslations[value] ?? value)
}

export function healthLabel(value: Health, t: Translate) {
  return t(healthStates[value][0], healthStates[value][1])
}

export function verificationLabel(value: Verification, t: Translate) {
  return t(verificationStates[value][0], verificationStates[value][1])
}

export function HealthPill({ value }: { value: Health }) {
  const { t } = useApp()
  return <span className="tree-pill" data-tone={healthStates[value][2]}><i aria-hidden="true" />{healthLabel(value, t)}</span>
}

export function VerificationPill({ value }: { value: Verification }) {
  const { t } = useApp()
  return <span className="tree-pill" data-tone={verificationStates[value][2]}><i aria-hidden="true" />{verificationLabel(value, t)}</span>
}

export function dateLabel(iso: string | null, language: 'en' | 'es', short = false) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (!Number.isFinite(date.valueOf())) return '—'
  return new Intl.DateTimeFormat(language === 'es' ? 'es' : 'en-US', {
    month: 'short', day: 'numeric', ...(short ? {} : { year: 'numeric' }),
    ...(iso.length === 10 ? { timeZone: 'UTC' } : {}),
  }).format(date)
}

export function numberLabel(number: number, language: 'en' | 'es', digits = 1) {
  return new Intl.NumberFormat(language === 'es' ? 'es' : 'en-US', { maximumFractionDigits: digits }).format(number)
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <label className="tree-search">
      <Search size={16} aria-hidden="true" />
      <input className="tree-input" type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

export function Select({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <span className="tree-select-wrap"><select className="tree-input tree-select" {...props}>{children}</select><ChevronDown size={14} aria-hidden="true" /></span>
}

export function Empty({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="tree-empty"><Trees size={23} aria-hidden="true" /><strong>{title}</strong>{description && <p className="tree-muted tree-small">{description}</p>}{children}</div>
}

export function useQrImages(treeIds: string[]) {
  const key = treeIds.join('|')
  const [result, setResult] = useState<{ key: string; images: Map<string, string>; failed: boolean }>()
  useEffect(() => {
    let current = true
    if (!key) return
    const ids = key.split('|')
    void Promise.all(ids.map(async (id) => [id, await generateTreeQr(id)] as const)).then((images) => {
      if (current) setResult({ key, images: new Map(images), failed: false })
    }).catch(() => {
      if (current) setResult({ key, images: new Map(), failed: true })
    })
    return () => { current = false }
  }, [key])
  return result?.key === key ? result : undefined
}

export function QrImage({ title, dataUrl, failed }: { title: string; dataUrl?: string; failed?: boolean }) {
  const { t } = useApp()
  return dataUrl
    ? <img className="tree-qr" src={dataUrl} width={360} height={360} alt={`${t('QR code for', 'Código QR de')} ${title}`} />
    : <div className="tree-qr tree-qr-placeholder" role="img" aria-label={failed ? t('QR unavailable', 'QR no disponible') : t('Generating QR', 'Generando QR')}><QrCode size={34} aria-hidden="true" /></div>
}

function csvValue(value: string | number) {
  const safeValue = typeof value === 'string' && /^\s*[=+@\-\t\r]/.test(value) ? `'${value}` : String(value)
  return `"${safeValue.replaceAll('"', '""')}"`
}

export function exportInventory(trees: Tree[], t: Translate) {
  const rows = [
    [t('Tree ID', 'ID del árbol'), t('Species', 'Especie'), 'Sector', t('Health', 'Salud'), t('Verification', 'Verificación'), t('Planted', 'Plantación'), t('Last inspection', 'Última inspección'), t('Next inspection', 'Próxima inspección'), t('Height (m)', 'Altura (m)'), t('Diameter (cm)', 'Diámetro (cm)'), t('Circumference (cm)', 'Circunferencia (cm)'), t('Latitude', 'Latitud'), t('Longitude', 'Longitud'), t('Notes', 'Observaciones')],
    ...trees.map((tree) => [tree.id, speciesLabel(tree.species, t), sectorLabel(tree.sector, t), healthLabel(tree.health, t), verificationLabel(tree.verification, t), tree.plantedAt, tree.lastInspection ?? '', tree.nextInspection, tree.height, tree.diameter, tree.circumference, tree.coords.lat, tree.coords.lng, tree.notes]),
  ]
  const csv = rows.map((row) => row.map(csvValue).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'LTM-tree-inventory.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 500)
}
