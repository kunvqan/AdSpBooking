import { useCallback, useEffect, useState } from 'react'

type Resource<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error }

// Callers memoize load. Hide old data immediately when the request key changes.
export function useApiResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{
    key: string
    attempt: number
    resource: Resource<T>
  }>({
    key,
    attempt: 0,
    resource: { status: 'loading' },
  })

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted)
          setState({ key, attempt, resource: { status: 'success', data } })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            key,
            attempt,
            resource: {
              status: 'error',
              error:
                error instanceof Error
                  ? error
                  : new Error('Không thể tải dữ liệu.'),
            },
          })
        }
      },
    )
    return () => controller.abort()
  }, [key, load, attempt])

  const retry = useCallback(() => {
    setAttempt((value) => value + 1)
  }, [])

  const resource: Resource<T> =
    state.key === key && state.attempt === attempt
      ? state.resource
      : { status: 'loading' }
  return { resource, retry }
}
