import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import { App } from './App'
import { Support } from './Support'

createRoot(document.getElementById('root')!).render(
  <StrictMode>{location.pathname === '/support' ? <Support /> : <App />}</StrictMode>,
)
