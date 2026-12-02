import { Building2, Globe2, ShieldCheck, Sprout, Trees } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getLabel } from '../i18n'
import { MAIN_ORG_ID } from '../models'
import type { Role } from '../models'
import { Brand } from './Brand'
import { useApp } from './context'

const profiles = [
  { role: 'investor', Icon: Trees, path: '/dashboard', color: 'green' },
  { role: 'worker', Icon: Sprout, path: '/field', color: 'moss' },
  { role: 'owner', Icon: Building2, path: '/owner', color: 'sand' },
] as const

export function Welcome() {
  const { language, setLanguage, t, role: currentRole, switchRole } = useApp()
  const navigate = useNavigate()

  useEffect(() => {
    if (currentRole === 'owner') switchRole('investor')
  }, [currentRole, switchRole])

  const descriptions: Record<Role, string> = {
    investor: t('Oversee the plantation, track growth, and review tree evidence.', 'Supervisa la plantación, el crecimiento y la evidencia de cada árbol.'),
    worker: t('Scan tree tags, complete tasks, and log field inspections.', 'Escanea etiquetas, completa tareas y registra inspecciones.'),
    owner: t('Manage organizations and explore their plantation workspaces.', 'Administra organizaciones y explora sus espacios de trabajo.'),
  }

  return (
    <div className="welcome">
      <section className="welcome-image" aria-label={t('Illustrative plantation photograph', 'Fotografía ilustrativa de una plantación')}>
        <Brand expanded />
        <div className="welcome-story">
          <span className="welcome-overline"><span />{t('Liberia · West Africa', 'Liberia · África Occidental')}</span>
          <h1>{t('A clearer view of your plantation.', 'Una visión más clara de tu plantación.')}</h1>
          <p>{t('Follow the trees, people, and evidence behind your forestry investment.', 'Sigue los árboles, las personas y las evidencias de tu inversión forestal.')}</p>
        </div>
        <span className="welcome-caption">{t('Illustrative plantation imagery', 'Imagen ilustrativa de una plantación')}</span>
      </section>
      <section className="welcome-content">
        <div className="welcome-top">
          <span className="welcome-demo"><span />{t('Interactive demo', 'Demo interactiva')}</span>
          <button className="btn btn-ghost welcome-language" onClick={() => setLanguage(language === 'en' ? 'es' : 'en')}><Globe2 size={17} />{language === 'en' ? 'Español' : 'English'}</button>
        </div>
        <div className="welcome-roles">
          <h2>{t('Welcome to LTM', 'Te damos la bienvenida a LTM')}</h2>
          <p>{t('Choose a profile to explore the platform.', 'Elige un perfil para explorar la plataforma.')}</p>
          <div className="role-options">
            {profiles.map(({ role, Icon, path, color }) => (
              <button className="role-option" key={role} onClick={() => {
                if (role !== 'owner') switchRole(role, MAIN_ORG_ID)
                navigate(path)
              }}>
                <span className={`role-icon ${color}`}><Icon size={23} /></span>
                <span className="role-option-copy"><strong>{getLabel(role, t)}</strong><small>{descriptions[role]}</small></span>
              </button>
            ))}
          </div>
          <p className="welcome-foot"><ShieldCheck size={17} />{t('Simulated data. Your changes are saved on this device.', 'Datos simulados. Tus cambios se guardan en este dispositivo.')}</p>
        </div>
      </section>
    </div>
  )
}
