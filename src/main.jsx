import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

// The trial of the 3D island, only at the address ending in #ada; the game itself never loads it.
const TrialIsland = lazy(() => import('./island/TrialIsland.jsx'))
const trial = window.location.hash === '#ada'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {trial ? (
      <Suspense fallback={null}>
        <TrialIsland />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
