import { createContext, useContext } from 'react'
import type { Role } from '../models'
import type { Translate } from '../i18n'

export interface AppPreferences {
  language: 'en' | 'es'
  setLanguage: (language: 'en' | 'es') => void
  t: Translate
  theme: 'light' | 'dark'
  toggleTheme: () => void
  role: Role
  orgId: string
  workerId: string
  setWorker: (id: string) => void
  switchRole: (role: Exclude<Role, 'owner'>, orgId?: string) => void
  unlockOwner: (password: string, signal: AbortSignal) => Promise<boolean>
  online: boolean
}

export const AppContext = createContext<AppPreferences | null>(null)

export function useApp() {
  const app = useContext(AppContext)
  if (!app) throw new Error('AppProvider is required')
  return app
}
