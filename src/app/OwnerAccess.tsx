import { LockKeyhole } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from './context'

function OwnerPasswordPrompt() {
  const { t, unlockOwner } = useApp()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<'incorrect' | 'unavailable'>()
  const [pending, setPending] = useState(false)
  const request = useRef<AbortController | null>(null)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => () => request.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!password || request.current) return

    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setError(undefined)
    try {
      if (await unlockOwner(password, controller.signal)) return
      if (!controller.signal.aborted) {
        setError('incorrect')
        field.current?.select()
      }
    } catch {
      if (!controller.signal.aborted) setError('unavailable')
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return (
    <section className="panel owner-access" aria-labelledby="owner-access-heading">
      <span className="owner-access-icon"><LockKeyhole size={22} aria-hidden="true" /></span>
      <h1 id="owner-access-heading">{t('Platform Owner', 'Propietario de la plataforma')}</h1>
      <p>{t('Enter the password to open the platform workspace.', 'Ingresa la contraseña para abrir el espacio del propietario.')}</p>
      <form onSubmit={submit} aria-busy={pending}>
        <label className="field-label" htmlFor="owner-password">{t('Owner password', 'Contraseña del propietario')}</label>
        <input
          ref={field}
          id="owner-password"
          className="input"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          maxLength={128}
          readOnly={pending}
          value={password}
          aria-invalid={error === 'incorrect'}
          aria-describedby={error ? 'owner-password-error' : undefined}
          onChange={event => { setPassword(event.target.value); setError(undefined) }}
        />
        {error && <p id="owner-password-error" className="owner-access-error" role="alert">
          {error === 'incorrect'
            ? t('Incorrect password. Try again.', 'Contraseña incorrecta. Inténtalo de nuevo.')
            : t('The password check is unavailable. Open LTM over HTTPS or from localhost.',
              'No se pudo comprobar la contraseña. Abre LTM por HTTPS o desde localhost.')}
        </p>}
        <div className="owner-access-actions">
          <button className="btn btn-primary" type="submit" disabled={pending || !password}>
            {pending ? t('Checking…', 'Comprobando…') : t('Unlock', 'Desbloquear')}
          </button>
          <Link className="btn btn-secondary" to="/">{t('Back to welcome', 'Volver a la bienvenida')}</Link>
        </div>
      </form>
    </section>
  )
}

export function OwnerAccess({ children }: { children: ReactNode }) {
  const { role } = useApp()
  return role === 'owner' ? children : <OwnerPasswordPrompt />
}
