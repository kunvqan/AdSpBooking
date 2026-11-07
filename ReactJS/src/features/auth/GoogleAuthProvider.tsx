import type { ReactNode } from 'react'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { googleClientId, isGoogleConfigured } from './google.config'

export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  // With no client ID, public pages work and the Google SDK is not loaded.
  if (!isGoogleConfigured) return <>{children}</>
  return (
    <GoogleOAuthProvider clientId={googleClientId} locale="vi">
      {children}
    </GoogleOAuthProvider>
  )
}
