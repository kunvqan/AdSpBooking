import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { GoogleAuthProvider } from './features/auth/GoogleAuthProvider'
import { AuthProvider } from './features/auth/AuthProvider'
import { PreferencesProvider } from './lib/preferences'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreferencesProvider>
      <GoogleAuthProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </GoogleAuthProvider>
    </PreferencesProvider>
  </StrictMode>,
)
