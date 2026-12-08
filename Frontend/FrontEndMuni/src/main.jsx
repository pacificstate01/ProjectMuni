import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { instalarValidacionEnEspanol } from './utils/validacionNativa'

instalarValidacionEnEspanol()

// After a new deploy, a page loaded before it asks for code files that no longer exist
// (their names change with each build). Reload once to get the new version instead of
// showing the error screen; a second failure within 10 s shows the error as usual.
window.addEventListener('vite:preloadError', (evento) => {
  let ultima = 0
  try { ultima = Number(sessionStorage.getItem('recarga_por_version')) || 0 } catch { /* no storage */ }
  if (Date.now() - ultima < 10000) return
  try { sessionStorage.setItem('recarga_por_version', String(Date.now())) } catch { /* no storage */ }
  evento.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
