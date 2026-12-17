import { useState } from 'react'
import type { InputHTMLAttributes } from 'react'
import { usePreferences } from '../../lib/preferences.context'

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'value'
> & {
  label: string
  value: string
  change: (value: string) => void
  error?: string
  phone?: boolean
}
export function AuthField({
  label,
  value,
  change,
  error,
  phone,
  type = 'text',
  id,
  ...rest
}: Props) {
  const [show, setShow] = useState(false)
  const { t } = usePreferences()
  const password = type === 'password'
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className={`auth-input-wrap ${error ? 'has-error' : ''}`}>
        {phone && (
          <span className="phone-prefix">
            <svg className="phone-flag" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="12" fill="#da001f" />
              <path
                d="m12 5 1.6 4.9h5.2l-4.2 3.1 1.6 4.9L12 14.8l-4.2 3.1 1.6-4.9-4.2-3.1h5.2Z"
                fill="#ffdf00"
              />
            </svg>{' '}
            +84 <span aria-hidden="true">▾</span>
          </span>
        )}
        <input
          {...rest}
          id={id}
          value={value}
          type={password && show ? 'text' : type}
          onChange={(event) => change(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : rest['aria-describedby']}
        />
        {password ? (
          <button
            type="button"
            tabIndex={-1}
            className="field-action"
            aria-label={`${show ? t('Ẩn', 'Hide') : t('Hiện', 'Show')} ${label.toLowerCase()}`}
            aria-pressed={show}
            onClick={() => setShow(!show)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {!show && <path d="m3 3 18 18" />}
            </svg>
          </button>
        ) : (
          value &&
          !phone && (
            <button
              type="button"
              tabIndex={-1}
              className="field-action clear-field"
              aria-label={`${t('Xóa', 'Clear')} ${label.toLowerCase()}`}
              onClick={() => change('')}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}
