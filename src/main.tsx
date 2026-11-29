import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/lora'
import '@fontsource-variable/lora/wght-italic.css'
import '@fontsource-variable/source-sans-3'
import './index.css'
import './studio.css'
import './editorial.css'
import App from './App.tsx'

window.addEventListener(
  'vite:preloadError',
  () => {
    const url = new URL(window.location.href)
    const now = Date.now()
    if (now - Number(url.searchParams.get('_refresh')) < 60_000) return
    url.searchParams.set('_refresh', String(now))
    window.location.replace(url)
  },
  { once: true },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
