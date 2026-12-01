import { useEffect, useState } from 'react'
import { Download, Smartphone } from 'lucide-react'
import { useApp } from './context'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let availablePrompt: InstallEvent | null = null
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  availablePrompt = event as InstallEvent
  window.dispatchEvent(new Event('ltm-install-prompt'))
})

export function InstallOptions() {
  const { t } = useApp()
  const [prompt, setPrompt] = useState(availablePrompt)
  const [installed, setInstalled] = useState(() => matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone))

  useEffect(() => {
    const update = () => setPrompt(availablePrompt)
    const complete = () => { availablePrompt = null; setPrompt(null); setInstalled(true) }
    window.addEventListener('ltm-install-prompt', update)
    window.addEventListener('appinstalled', complete)
    return () => {
      window.removeEventListener('ltm-install-prompt', update)
      window.removeEventListener('appinstalled', complete)
    }
  }, [])

  async function install() {
    if (!prompt) return
    try {
      await prompt.prompt()
      const result = await prompt.userChoice
      if (result.outcome === 'accepted') setInstalled(true)
    } finally {
      availablePrompt = null
      setPrompt(null)
    }
  }

  return (
    <div className="settings-block">
      <div className="settings-row"><Smartphone size={20} /><div><strong>{t('Install LTM', 'Instalar LTM')}</strong><p>{installed
        ? t('LTM is installed on this device.', 'LTM está instalada en este dispositivo.')
        : t('Open the browser menu to install LTM. On iOS, use Safari → Share → Add to Home Screen.', 'Abre el menú del navegador para instalar LTM. En iOS, usa Safari → Compartir → Agregar a pantalla de inicio.')}</p></div></div>
      {prompt && !installed && <button className="btn btn-primary" onClick={() => void install()}><Download size={16} />{t('Install app', 'Instalar aplicación')}</button>}
    </div>
  )
}
