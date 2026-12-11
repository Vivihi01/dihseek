import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { prepareMedia } from '../media'
import { useMediaSrc } from '../mediaStore'
import { useMotionClose } from '../motion'
import { createServer, normalizeTag, SERVER_TEMPLATES, type CreateServerInput, type ServerTemplateId } from '../servers'
import { Icon } from './Icon'

export type ServerHubTab = 'discover' | 'create' | 'join'

const ACCENTS = ['#8b5cf6', '#5ecfff', '#f43f5e', '#10b981', '#f59e0b', '#ec4899']

function linkForCode(code: string): string {
  return `https://dihseek.app/invite/${code}`
}

export function ServerHubModal({
  initialTab,
  canJoinLocalServers,
  onCreate,
  onJoin,
  onClose,
  onNotify,
}: {
  initialTab: ServerHubTab
  canJoinLocalServers: boolean
  onCreate: (input: CreateServerInput) => void
  onJoin: (code: string) => string | null
  onClose: () => void
  onNotify: (text: string) => void
}) {
  const [tab, setTab] = useState<ServerHubTab>(initialTab)
  const [name, setName] = useState('')
  const [tag, setTag] = useState('')
  const [tagTouched, setTagTouched] = useState(false)
  const [glyph, setGlyph] = useState('✦')
  const [accent, setAccent] = useState(ACCENTS[0])
  const [template, setTemplate] = useState<ServerTemplateId>('gaming')
  const [showBadge, setShowBadge] = useState(true)
  const [icon, setIcon] = useState('')
  const [uploading, setUploading] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joinError, setJoinError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const { closing, requestClose } = useMotionClose(onClose)
  const iconPreview = useMediaSrc(icon)

  const cleanTag = useMemo(() => normalizeTag(tag || name), [tag, name])
  const nameError = name.trim().length > 0 && name.trim().length < 2 ? 'Use at least 2 characters.' : ''

  const updateName = (value: string) => {
    setName(value.slice(0, 40))
    if (!tagTouched) setTag(normalizeTag(value).slice(0, 6))
  }

  const uploadIcon = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const ref = await prepareMedia(file, 'avatar')
      setIcon(ref)
      onNotify('Server icon uploaded')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that image.')
    } finally {
      setUploading(false)
    }
  }

  const submitCreate = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) {
      onNotify('Server names need at least 2 characters.')
      return
    }
    if (cleanTag.length < 2) {
      onNotify('Add a server tag with at least 2 letters or numbers.')
      return
    }
    onCreate({
      name: name.trim(),
      tag: cleanTag,
      glyph: glyph.trim() || '✦',
      accent,
      template,
      ownerUsername: '',
      icon: icon || undefined,
      showBadge,
    })
  }

  const submitJoin = (event: FormEvent) => {
    event.preventDefault()
    const error = onJoin(joinCode)
    if (error) {
      setJoinError(error)
      return
    }
    setJoinError('')
  }

  return (
    <div
      className={`modal-overlay server-hub-overlay ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Servers"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div className="server-hub">
        <button
          type="button"
          className="server-hub-close"
          onClick={requestClose}
          aria-label="Close server dialog"
        >
          <Icon name="close" size={16} />
        </button>

        <div className="server-hub-head">
          <span className="server-hub-mark">D</span>
          <div>
            <h2>Your server space</h2>
            <p>Create a private local server or join one with an invite code.</p>
          </div>
        </div>

        <div className="server-hub-tabs" role="tablist" aria-label="Server actions">
          {(
            [
              { id: 'discover', label: 'Discover', icon: 'compass' },
              { id: 'create', label: 'Create server', icon: 'plus' },
              { id: 'join', label: 'Join server', icon: 'link' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`server-hub-tab ${tab === item.id ? 'is-active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <Icon name={item.icon} size={16} />
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'discover' && (
          <div className="server-hub-panel server-discover">
            <span className="server-discover-icon">
              <Icon name="compass" size={30} />
            </span>
            <h3>No public server directory</h3>
            <p>
              DihSeek runs locally. Every server on this device is created by you or joined with a
              real invite code — there are no public listings, bots or fake communities.
            </p>
            <div className="server-discover-actions">
              <button type="button" className="pill-btn pill-primary" onClick={() => setTab('create')}>
                <Icon name="plus" size={16} /> Create a server
              </button>
              <button type="button" className="pill-btn" onClick={() => setTab('join')}>
                <Icon name="link" size={16} /> Join with a code
              </button>
            </div>
          </div>
        )}

        {tab === 'create' && (
          <form className="server-hub-panel server-create" onSubmit={submitCreate}>
            <div className="server-create-hero">
              <button
                type="button"
                className="server-create-icon"
                onClick={() => fileRef.current?.click()}
                title="Upload a server icon"
                aria-label="Upload a server icon"
                style={
                  iconPreview
                    ? { backgroundImage: `url(${iconPreview})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                    : { background: `linear-gradient(145deg, ${accent}, #0b1020)` }
                }
              >
                {!iconPreview && <span>{glyph || name.charAt(0) || '✦'}</span>}
                <span className="server-create-icon-overlay">
                  <Icon name={uploading ? 'refresh' : 'image'} size={17} />
                </span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="server-create-file"
                onChange={(event) => void uploadIcon(event)}
              />
              <div className="server-create-hero-copy">
                <strong>Give it an identity</strong>
                <span>Upload an image or use a glyph and accent color.</span>
                {icon && (
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => setIcon('')}
                  >
                    Remove image
                  </button>
                )}
              </div>
            </div>

            <div className="field-grid">
              <label className="field">
                <span className="field-label">
                  SERVER NAME
                  {nameError && <span className="field-error">{nameError}</span>}
                </span>
                <input
                  className="text-input"
                  value={name}
                  onChange={(event) => updateName(event.target.value)}
                  placeholder="Sunday Night Crew"
                  maxLength={40}
                  autoFocus
                />
              </label>
              <label className="field">
                <span className="field-label">
                  SERVER TAG <span className="char-count">{cleanTag.length}/8</span>
                </span>
                <input
                  className="text-input text-input-tag"
                  value={tag}
                  onChange={(event) => {
                    setTagTouched(true)
                    setTag(normalizeTag(event.target.value).slice(0, 8))
                  }}
                  placeholder="SNC"
                  maxLength={8}
                />
              </label>
            </div>

            <div className="field-grid server-create-small">
              <label className="field">
                <span className="field-label">GLYPH</span>
                <input
                  className="text-input"
                  value={glyph}
                  onChange={(event) => setGlyph(event.target.value.slice(0, 2))}
                  placeholder="✦"
                  maxLength={2}
                />
              </label>
              <div className="field">
                <span className="field-label">ACCENT</span>
                <div className="server-accent-row">
                  {ACCENTS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`server-accent-dot ${accent === color ? 'is-selected' : ''}`}
                      style={{ background: color }}
                      onClick={() => setAccent(color)}
                      aria-label={`Use accent ${color}`}
                    />
                  ))}
                  <label className="server-accent-custom" title="Custom accent color">
                    <input
                      type="color"
                      value={accent}
                      onChange={(event) => setAccent(event.target.value)}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="field">
              <span className="field-label">STARTING LAYOUT</span>
              <div className="server-template-grid">
                {SERVER_TEMPLATES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`server-template ${template === item.id ? 'is-selected' : ''}`}
                    onClick={() => setTemplate(item.id)}
                  >
                    <span className="server-template-emoji">{item.emoji}</span>
                    <span>
                      <strong>{item.label}</strong>
                      <span>{item.hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-row server-badge-row">
              <div className="settings-row-text">
                <strong>Show a server badge on profiles</strong>
                <span>
                  Members of this server wear the <b>{cleanTag || 'TAG'}</b> badge on their DihSeek
                  profile. You can edit it later in server settings.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showBadge}
                className={`switch ${showBadge ? 'is-on' : ''}`}
                onClick={() => setShowBadge((value) => !value)}
                aria-label="Show server badge on profiles"
              >
                <span className="switch-knob" />
              </button>
            </div>

            <div className="server-create-foot">
              <span>Private to this device · you become the owner</span>
              <button type="submit" className="pill-btn pill-primary" disabled={uploading}>
                <Icon name="plus" size={16} />
                Create server
              </button>
            </div>
          </form>
        )}

        {tab === 'join' && (
          <form className="server-hub-panel server-join" onSubmit={submitJoin}>
            <span className="server-join-icon">
              <Icon name="link" size={28} />
            </span>
            <h3>Join a server</h3>
            <p>
              Paste an invite code or link. Only servers created on this device can be joined —
              there is no network or public directory.
            </p>
            <label className="field">
              <span className="field-label">INVITE CODE OR LINK</span>
              <input
                className="text-input"
                value={joinCode}
                onChange={(event) => {
                  setJoinCode(event.target.value)
                  setJoinError('')
                }}
                placeholder="dihseek.app/invite/ABCD2345"
                autoFocus
              />
            </label>
            {joinError && (
              <div className="server-join-error">
                <Icon name="warning" size={14} /> {joinError}
              </div>
            )}
            <button
              type="submit"
              className="pill-btn pill-primary server-join-submit"
              disabled={!canJoinLocalServers || joinCode.trim().length === 0}
            >
              <Icon name="link" size={16} />
              Join server
            </button>
            {!canJoinLocalServers && (
              <div className="server-join-note">
                Sign in to a local account before joining a server.
              </div>
            )}
            <div className="server-join-note">
              Ask the owner for the code in <b>Server settings → Invites</b>. The invite link looks
              like {linkForCode('ABCD2345')}.
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
