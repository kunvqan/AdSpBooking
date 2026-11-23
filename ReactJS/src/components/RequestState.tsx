import { Component, type ReactNode } from 'react'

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
  return (
    <div className="request-state error-state" role="alert">
      <h2>Chưa thể tải dữ liệu</h2>
      <p>{message}</p>
      <button className="button button-secondary" type="button" onClick={retry}>
        Thử lại
      </button>
    </div>
  )
}
