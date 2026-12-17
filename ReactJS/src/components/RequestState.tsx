import { Component, type ReactNode } from 'react'
import { usePreferences } from '../lib/preferences.context'

export class PageErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function LoadingState({ message }: { message: string }) {
  return (
    <div className="request-state loading-state" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>{message}</p>
    </div>
  )
}

export function ErrorState({
  message,
  retry,
}: {
  message: string
  retry: () => void
}) {
  const { t } = usePreferences()
  return (
    <div className="request-state error-state" role="alert">
      <h2>{t('Chưa thể tải dữ liệu', 'Unable to load data')}</h2>
      <p>{message}</p>
      <button className="button button-secondary" type="button" onClick={retry}>
        {t('Thử lại', 'Try again')}
      </button>
    </div>
  )
}
