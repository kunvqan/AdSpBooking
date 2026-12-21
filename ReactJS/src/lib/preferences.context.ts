import { createContext, useContext, type KeyboardEvent } from 'react'
import { roleNames, type Role } from '../features/auth/types'
import {
  bookingStatusNames,
  cancellationStatusNames,
  durationText,
  slotStateNames,
  type BookingStatus,
  type CancellationStatus,
  type SlotState,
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

const noop = () => {}

const defaultPreferences: PreferencesValue = {
  theme: 'light',
  lang: 'vi',
  setTheme: noop,
  toggleTheme: noop,
  setLang: noop,
  toggleLang: noop,
  t: (vi) => vi,
  roleLabel: (role) => roleNames[role],
  bookingStatusLabel: (status) => bookingStatusNames[status],
  cancellationStatusLabel: (status) => cancellationStatusNames[status],
  slotStateLabel: (state) => slotStateNames[state],
  durationLabel: durationText,
}

export const PreferencesContext =
  createContext<PreferencesValue>(defaultPreferences)

export function usePreferences(): PreferencesValue {
  return useContext(PreferencesContext)
}

export function submitOnEnter(
  event: KeyboardEvent<HTMLTextAreaElement>,
  canSubmit = true,
) {
  if (
    event.key === 'Enter' &&
    !event.shiftKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey &&
    !event.nativeEvent.isComposing
  ) {
    event.preventDefault()
    if (canSubmit) event.currentTarget.form?.requestSubmit()
  }
}
