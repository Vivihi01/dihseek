import { useState, type FormEvent } from 'react'
import type { SignInResult } from '../types'
import { Icon } from './Icon'
import { LogoMark } from './Logo'
import { TitleBar } from './TopBar'

const MIN_NAME = 2
const MAX_NAME = 14
const MIN_PASSWORD = 6

type AuthMode = 'signin' | 'create'

function EyeIcon({ off = false }: { off?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="m3 3 18 18" />}
    </svg>
  )
}

export function LoginScreen({
  onSignIn,
  addingAccount = false,
  onCancel,
  reduceMotion = false,
  hasAccounts = true,
}: {
  onSignIn: (
    name: string,
    guest: boolean,
    password?: string,
    code?: string,
    create?: boolean,
  ) => SignInResult
  addingAccount?: boolean
  onCancel?: () => void
  reduceMotion?: boolean
  hasAccounts?: boolean
}) {
  const [mode, setMode] = useState<AuthMode>(
    addingAccount || !hasAccounts ? 'create' : 'signin',
  )
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [needCode, setNeedCode] = useState(false)

  const trimmed = name.trim()
  const length = trimmed.length
  const tooShort = length > 0 && length < MIN_NAME
  const valid = length >= MIN_NAME && length <= MAX_NAME

  const switchMode = (next: AuthMode) => {
    if (next === mode) return
    setMode(next)
    setError('')
    setNeedCode(false)
    setCode('')
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!valid) {
      setError(`Usernames are ${MIN_NAME}–${MAX_NAME} characters.`)
      return
    }
    if (mode === 'create' && password && password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters for the password.`)
      return
    }
    setError('')
    const result = onSignIn(trimmed, false, password, code, mode === 'create')
    if (!result.ok) {
      setError(result.error ?? (mode === 'create' ? 'Could not create the account.' : 'Could not sign in.'))
      if (result.needCode) setNeedCode(true)
    }
  }

  return (
    <div className={`login-screen ${reduceMotion ? 'reduce-motion' : ''}`}>
      <TitleBar />

      <main className="login-main">
        <div className="login-shell">
          <section className="login-card">
            {addingAccount && (
              <div className="login-add-note">
                <span>ADDING ANOTHER ACCOUNT</span>
                {onCancel && (
                  <button type="button" className="text-btn" onClick={onCancel}>
                    Cancel
                  </button>
                )}
              </div>
            )}

            <div className="login-brand">
              <LogoMark size={40} className="login-logo" />
              <span className="login-brand-name">DihSeek</span>
            </div>

            <h1>
              {addingAccount ? 'Add an account' : mode === 'signin' ? 'Welcome back' : 'Create account'}
            </h1>

            <div className="login-tabs" role="tablist" aria-label="Account access">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={`login-tab ${mode === 'signin' ? 'is-active' : ''}`}
                onClick={() => switchMode('signin')}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'create'}
                className={`login-tab ${mode === 'create' ? 'is-active' : ''}`}
                onClick={() => switchMode('create')}
              >
                Create Account
              </button>
            </div>

            <form className="login-form" onSubmit={submit} noValidate>
              <div className="login-label-row">
                <label className="login-label" htmlFor="login-username">
                  USERNAME
                </label>
                <span className="login-count" aria-hidden="true">
                  {length}/{MAX_NAME}
                </span>
              </div>

              <div className={`login-field ${tooShort ? 'is-invalid' : ''}`}>
                <span className="login-at" aria-hidden="true">
                  @
                </span>
                <input
                  id="login-username"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value.slice(0, MAX_NAME))
                    setError('')
                  }}
                  maxLength={MAX_NAME}
                  placeholder="Choose a username"
                  autoComplete="off"
                  autoFocus
                  spellCheck={false}
                  aria-describedby="login-hint"
                  aria-invalid={tooShort}
                />
              </div>

              <p id="login-hint" className={`login-hint ${tooShort ? 'is-error' : ''}`}>
                {tooShort
                  ? `Username must be at least ${MIN_NAME} characters.`
                  : `${MIN_NAME}–${MAX_NAME} characters.`}
              </p>

              <label className="login-label" htmlFor="login-password">
                PASSWORD (OPTIONAL)
              </label>

              <div className="login-field">
                <span className="login-at" aria-hidden="true">
                  <Icon name="lock" size={14} />
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    setError('')
                  }}
                  placeholder="Optional password"
                  autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="login-reveal"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <EyeIcon off={showPassword} />
                </button>
              </div>

              <p className="login-hint">
                Protected accounts ask for the password and 2FA code before they open.
              </p>

              {needCode && (
                <>
                  <label className="login-label" htmlFor="login-code">
                    2FA CODE
                  </label>
                  <div className="login-field">
                    <span className="login-at" aria-hidden="true">
                      #
                    </span>
                    <input
                      id="login-code"
                      value={code}
                      onChange={(event) =>
                        setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="6-digit security code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                    />
                  </div>
                  <p className="login-hint">The 6-digit code from My account.</p>
                </>
              )}

              {error && (
                <p className="login-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="login-submit" disabled={!valid}>
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <div className="login-divider">
              <span>OR</span>
            </div>

            <button
              type="button"
              className="login-guest"
              onClick={() => {
                const result = onSignIn('Guest', true)
                if (!result.ok) setError(result.error ?? 'Could not enter as guest.')
              }}
            >
              <Icon name="user" size={15} />
              <span>Continue as Guest</span>
            </button>
          </section>

          <div className="login-hero" aria-hidden="true" />
        </div>
      </main>
    </div>
  )
}
