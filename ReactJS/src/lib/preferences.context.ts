import { createContext, useContext } from 'react'
import type { Role } from '../features/auth/types'
import type {
  BookingStatus,
  CancellationStatus,
  SlotState,
} from '../features/bookings/types'

export type ThemeMode = 'light' | 'dark'
export type Language = 'vi' | 'en'

export type PreferencesValue = {
  theme: ThemeMode
  lang: Language
  setTheme: (next: ThemeMode) => void
  toggleTheme: () => void
  setLang: (next: Language) => void
  toggleLang: () => void
  t: (vi: string, en: string) => string
  roleLabel: (role: Role) => string
  bookingStatusLabel: (status: BookingStatus) => string
  cancellationStatusLabel: (status: CancellationStatus) => string
  slotStateLabel: (state: SlotState) => string
  durationLabel: (minutes: number) => string
}

export const PreferencesContext = createContext<PreferencesValue | null>(null)

export function usePreferences(): PreferencesValue {
  const ctx = useContext(PreferencesContext)
  if (!ctx)
    throw new Error('usePreferences must be used inside PreferencesProvider.')
  return ctx
}
