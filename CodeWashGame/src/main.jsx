import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ui/ErrorBoundary.jsx'
import { installGlobalHandlers, logger } from './services/logger'
// VT323 is bundled with the app instead of loaded from Google Fonts (DEBT-017)
import '@fontsource/vt323/400.css'
import './index.css'

// Record uncaught errors instead of losing them (DEBT-018)
installGlobalHandlers(window, logger)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
