import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { isWinter } from './winter/season.js'
import './styles.css'

// The start screen shows the same season as the island.
document.documentElement.classList.toggle('is-winter', isWinter())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
