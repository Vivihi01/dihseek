import { useState, type FormEvent } from 'react'
import type { SignInResult } from '../types'
import { Icon } from './Icon'
import { LogoMark } from './Logo'
import { TitleBar } from './TopBar'
import { GradientButton } from './ui'

const MIN_NAME = 2
const MAX_NAME = 14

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
}: {
  onSignIn: (name: string, guest: boolean, password?: string, code?: string) => SignInResult
  addingAccount?: boolean
  onCancel?: () => void
  reduceMotion?: boolean
}) {
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [showSecurity, setShowSecurity] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [needCode, setNeedCode] = useState(false)

  const trimmed = name.trim()
  const length = trimmed.length
  const tooShort = length > 0 && length < MIN_NAME
  const valid = length >= MIN_NAME && length <= MAX_NAME

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!valid) return
    setError('')
    const result = onSignIn(trimmed, false, password, code)
    if (!result.ok) {
      setError(result.error ?? 'Could not sign in.')
      if (result.needPassword || result.needCode) setShowSecurity(true)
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

            <h1>{addingAccount ? 'Add an account' : 'Welcome back'}</h1>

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

              <p
                id="login-hint"
                className={`login-hint ${tooShort ? 'is-error' : ''}`}
              >
                {tooShort
                  ? `Username must be at least ${MIN_NAME} characters.`
                  : `${MIN_NAME}–${MAX_NAME} characters. New usernames create local accounts.`}
              </p>

              <button
                type="button"
                className={`login-security-toggle ${showSecurity ? 'is-open' : ''}`}
                onClick={() => setShowSecurity((open) => !open)}
                aria-expanded={showSecurity}
              >
                <Icon name="lock" size={13} />
                <span>
                  {showSecurity ? 'Hide protected account fields' : 'Signing in to a protected account?'}
                </span>
              </button>

              {showSecurity && (
                <div className="login-security">
                  <label className="login-label" htmlFor="login-password">
                    PASSWORD
                  </label>
                  <div className="login-field">
                    <span className="login-at" aria-hidden="true">
                      <Icon name="lock" size={14} />
                    </span>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Account password"
                      autoComplete="current-password"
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

                  {(needCode || code) && (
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
                    </>
                  )}
                </div>
              )}

              {error && (
                <p className="login-error" role="alert">
                  {error}
                </p>
              )}

              <GradientButton
                type="submit"
                size="block"
                disabled={!valid}
                className="login-cta"
              >
                Continue
              </GradientButton>
            </form>

            <div className="login-divider">
              <span>or</span>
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
