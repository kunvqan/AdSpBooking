import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Role } from '../features/auth/types'
import {
  bookingStatusNames,
  cancellationStatusNames,
  slotStateNames,
  type BookingStatus,
  type CancellationStatus,
  type SlotState,
} from '../features/bookings/types'
import {
  PreferencesContext,
  type Language,
  type PreferencesValue,
  type ThemeMode,
} from './preferences.context'

const THEME_KEY = 'adspbooking:theme'
const LANG_KEY = 'adspbooking:lang'

const roleLabelsEn: Record<Role, string> = {
  CUSTOMER: 'Customer',
  STAFF: 'Venue Staff',
  OWNER: 'Venue Owner',
  ADMIN: 'Administrator',
}

const roleLabelsVi: Record<Role, string> = {
  CUSTOMER: 'Khách hàng',
  STAFF: 'Nhân viên sân',
  OWNER: 'Chủ sân',
  ADMIN: 'Quản trị viên',
}

const bookingStatusEn: Record<BookingStatus, string> = {
  PENDING_PAYMENT: 'Pending payment',
  CONFIRMED: 'Confirmed',
  EXPIRED: 'Hold expired',
  RELEASED: 'Hold released',
  CANCELLED: 'Cancelled',
}

const cancellationStatusEn: Record<CancellationStatus, string> = {
  PENDING: 'Cancellation pending',
  APPROVED: 'Cancellation approved',
  REJECTED: 'Cancellation rejected',
}

const slotStateEn: Record<SlotState, string> = {
  AVAILABLE: 'Available',
  HELD: 'On hold',
  BOOKED: 'Booked',
  UNAVAILABLE: 'Unavailable',
  PAST: 'Past',
  NO_PRICE: 'No price',
}

function readStoredTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    /* Storage may be unavailable. */
  }
  return 'light'
}

function readStoredLang(): Language {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'en' || saved === 'vi') return saved
  } catch {
    /* Storage may be unavailable. */
  }
  return 'vi'
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readStoredTheme)
  const [lang, setLangState] = useState<Language>(readStoredLang)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* Storage may be unavailable. */
    }
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem(LANG_KEY, lang)
    } catch {
      /* Storage may be unavailable. */
    }
  }, [lang])

  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), [])
  const toggleTheme = useCallback(
    () => setThemeState((current) => (current === 'dark' ? 'light' : 'dark')),
    [],
  )
  const setLang = useCallback((next: Language) => setLangState(next), [])
  const toggleLang = useCallback(
    () => setLangState((current) => (current === 'vi' ? 'en' : 'vi')),
    [],
  )
  const t = useCallback(
    (vi: string, en: string) => (lang === 'en' ? en : vi),
    [lang],
  )
  const roleLabel = useCallback(
    (role: Role) => (lang === 'en' ? roleLabelsEn[role] : roleLabelsVi[role]),
    [lang],
  )
  const bookingStatusLabel = useCallback(
    (status: BookingStatus) =>
      lang === 'en' ? bookingStatusEn[status] : bookingStatusNames[status],
    [lang],
  )
  const cancellationStatusLabel = useCallback(
    (status: CancellationStatus) =>
      lang === 'en'
        ? cancellationStatusEn[status]
        : cancellationStatusNames[status],
    [lang],
  )
  const slotStateLabel = useCallback(
    (state: SlotState) =>
      lang === 'en' ? slotStateEn[state] : slotStateNames[state],
    [lang],
  )
  const durationLabel = useCallback(
    (minutes: number) =>
      minutes < 60
        ? lang === 'en'
          ? `${minutes} min`
          : `${minutes} phút`
        : `${Math.floor(minutes / 60)}h${minutes % 60 ? String(minutes % 60).padStart(2, '0') : ''}`,
    [lang],
  )

  const value = useMemo<PreferencesValue>(
    () => ({
      theme,
      lang,
      setTheme,
      toggleTheme,
      setLang,
      toggleLang,
      t,
      roleLabel,
      bookingStatusLabel,
      cancellationStatusLabel,
      slotStateLabel,
      durationLabel,
    }),
    [
      theme,
      lang,
      setTheme,
      toggleTheme,
      setLang,
      toggleLang,
      t,
      roleLabel,
      bookingStatusLabel,
      cancellationStatusLabel,
      slotStateLabel,
      durationLabel,
    ],
  )

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  )
}
