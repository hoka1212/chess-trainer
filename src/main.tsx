import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import '@fontsource-variable/montserrat'
import './studio.css'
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
