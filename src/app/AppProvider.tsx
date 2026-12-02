import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { MAIN_ORG_ID } from '../models'
import type { Role } from '../models'
import { AppContext } from './context'
import type { AppPreferences } from './context'
import { verifyOwnerPassword } from './verifyOwnerPassword'

const base = import.meta.env.BASE_URL
const preferencePrefix = base === '/' ? 'ltm.' : `ltm:${base}.`

const storage = {
  read(key: string) {
    try { return localStorage.getItem(preferencePrefix + key) } catch { return null }
  },
  write(key: string, value: string) {
    try { localStorage.setItem(preferencePrefix + key, value) } catch { /* Preferences remain in memory. */ }
  },
}

interface Profile { role: Role; orgId: string }

function initialProfile(): Profile {
  const role = storage.read('role')
  return {
    role: role === 'worker' ? 'worker' : 'investor',
    orgId: storage.read('org') || MAIN_ORG_ID,
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState(initialProfile)
  const [language, setLanguage] = useState<AppPreferences['language']>(() => storage.read('language') === 'es' ? 'es' : 'en')
  const [theme, setTheme] = useState<AppPreferences['theme']>(() => storage.read('theme') === 'dark' ? 'dark' : 'light')
  const [workerId, setWorker] = useState(() => storage.read('worker') || '')
  const [online, setOnline] = useState(navigator.onLine)
  const t = useCallback((english: string, spanish: string) => language === 'es' ? spanish : english, [language])
  const switchRole: AppPreferences['switchRole'] = useCallback((role, orgId) => {
    setProfile((current) => ({ role, orgId: orgId ?? current.orgId }))
  }, [])
  const unlockOwner: AppPreferences['unlockOwner'] = useCallback(async (password, signal) => {
    if (!(await verifyOwnerPassword(password)) || signal.aborted) return false
    setProfile((current) => ({ ...current, role: 'owner' }))
    return true
  }, [])
  const toggleTheme = useCallback(() => setTheme((current) => current === 'light' ? 'dark' : 'light'), [])

  useEffect(() => {
    document.documentElement.lang = language
    storage.write('language', language)
  }, [language])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    storage.write('theme', theme)
  }, [theme])
  useEffect(() => {
    if (profile.role === 'owner') return
    storage.write('role', profile.role)
    storage.write('org', profile.orgId)
  }, [profile])
  useEffect(() => { storage.write('worker', workerId) }, [workerId])
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  const value = useMemo<AppPreferences>(() => ({
    ...profile, language, setLanguage, theme, toggleTheme, t,
    workerId, setWorker, switchRole, unlockOwner, online,
  }), [profile, language, t, theme, toggleTheme, workerId, switchRole, unlockOwner, online])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
