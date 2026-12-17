import type { ReactNode } from 'react'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { usePreferences } from '../../lib/preferences.context'
import { googleClientId, isGoogleConfigured } from './google.config'

export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  const { lang } = usePreferences()
  // With no client ID, public pages work and the Google SDK is not loaded.
  if (!isGoogleConfigured) return <>{children}</>
  return (
    <GoogleOAuthProvider clientId={googleClientId} locale={lang}>
      {children}
    </GoogleOAuthProvider>
  )
}
