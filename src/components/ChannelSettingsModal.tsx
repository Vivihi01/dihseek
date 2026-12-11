import { useEffect, useMemo, useState } from 'react'
import { useMotionClose } from '../motion'
import { setChannelPermission, updateServerChannel } from '../servers'
import type {
  Channel,
  ChannelKind,
  ChannelPermission,
  ChannelPermissionSetting,
  Server,
  ServerRole,
} from '../types'
import { Icon } from './Icon'

const PERMISSION_ROWS: {
  id: ChannelPermission
  label: string
  hint: string
  voiceOnly?: boolean
}[] = [
  { id: 'view', label: 'View channel', hint: 'See this channel in the sidebar and open it.' },
  { id: 'send', label: 'Send messages', hint: 'Post text messages in this channel.' },
  { id: 'attach', label: 'Attach files', hint: 'Upload images, files and voice notes.' },
  {
    id: 'connect',
    label: 'Join voice',
    hint: 'Enter this room and open the microphone.',
    voiceOnly: true,
  },
  { id: 'speak', label: 'Speak', hint: 'Talk while connected to this voice room.', voiceOnly: true },
]

const KIND_LABEL: Record<ChannelKind, string> = {
  text: 'Text',
  voice: 'Voice',
  post: 'Posts',
}

function roleSetting(
  channel: Channel,
  roleId: string,
  permission: ChannelPermission,
): 'inherit' | ChannelPermissionSetting {
  const override = channel.permissionOverrides?.find((entry) => entry.roleId === roleId)
  return override?.permissions[permission] ?? 'inherit'
}

function RoleBadge({ role }: { role: ServerRole }) {
  return (
    <span className="channel-role-badge">
      <span
        className="channel-role-dot"
        style={{ background: role.style?.from ?? role.color }}
      />
      <span style={{ color: role.color }}>{role.name}</span>
      {role.owner && <em>Owner</em>}
      {!role.owner && (role.manage || role.permissions?.administrator) && <em>Manage</em>}
    </span>
  )
}

export function ChannelSettingsModal({
  server,
  channel,
  canManage,
  onUpdate,
  onClose,
  onNotify,
}: {
  server: Server
  channel: Channel
  canManage: boolean
  onUpdate: (server: Server) => void
  onClose: () => void
  onNotify: (text: string) => void
}) {
  const category = server.categories.find((entry) =>
    entry.channels.some((item) => item.id === channel.id),
  )
  const [label, setLabel] = useState(channel.label)
  const [kind, setKind] = useState<ChannelKind>(channel.kind ?? 'text')
  const [categoryId, setCategoryId] = useState(category?.id ?? server.categories[0]?.id ?? '')
  const [roleId, setRoleId] = useState(
    (server.roles.find((role) => role.owner) ?? server.roles[0])?.id ?? '',
  )
  const { closing, requestClose } = useMotionClose(onClose)

  useEffect(() => {
    const nextCategory = server.categories.find((entry) =>
      entry.channels.some((item) => item.id === channel.id),
    )
    setLabel(channel.label)
    setKind(channel.kind ?? 'text')
    setCategoryId(nextCategory?.id ?? server.categories[0]?.id ?? '')
  }, [channel.id, channel.label, channel.kind, server.categories])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [requestClose])

  const selectedRole = server.roles.find((role) => role.id === roleId)
  const rows = useMemo(
    () => PERMISSION_ROWS.filter((row) => !row.voiceOnly || kind === 'voice'),
    [kind],
  )
  const overrideCount = channel.permissionOverrides?.reduce(
    (total, entry) => total + Object.keys(entry.permissions).length,
    0,
  ) ?? 0

  const saveOverview = () => {
    if (!canManage) return
    if (!label.trim()) {
      onNotify('Give the channel a name.')
      return
    }
    onUpdate(updateServerChannel(server, channel.id, { label, kind, categoryId }))
    onNotify(`#${label.trim()} updated`)
  }

  const updatePermission = (
    permission: ChannelPermission,
    setting: 'inherit' | ChannelPermissionSetting,
  ) => {
    if (!canManage || !roleId) return
    onUpdate(setChannelPermission(server, channel.id, roleId, permission, setting))
  }

  const resetRole = () => {
    if (!canManage || !roleId) return
    const overrides = (channel.permissionOverrides ?? []).filter(
      (entry) => entry.roleId !== roleId,
    )
    onUpdate(updateServerChannel(server, channel.id, { permissionOverrides: overrides }))
    onNotify(`${selectedRole?.name ?? 'Role'} permissions reset`)
  }

  return (
    <div
      className={`modal-overlay channel-settings-overlay ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Channel settings for ${channel.label}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div className="channel-settings-modal">
        <header className="channel-settings-head">
          <span className={`channel-settings-icon is-${kind}`}>
            <Icon
              name={kind === 'voice' ? 'volume' : kind === 'post' ? 'fileText' : 'hash'}
              size={18}
            />
          </span>
          <div className="channel-settings-title">
            <strong>{channel.label}</strong>
            <span>
              {KIND_LABEL[kind]} channel · {category?.label ?? 'Uncategorised'}
            </span>
          </div>
          <button
            type="button"
            className="channel-settings-close"
            onClick={requestClose}
            aria-label="Close channel settings"
            title="Close"
          >
            <Icon name="close" size={15} />
          </button>
        </header>

        {!canManage && (
          <div className="channel-settings-note">
            <Icon name="lock" size={13} />
            You need the Manage Server permission to edit this channel.
          </div>
        )}

        <div className="channel-settings-scroll">
          <section className="channel-settings-section">
            <div className="channel-settings-section-head">
              <div>
                <strong>Overview</strong>
                <span>Rename, change the type, or move this channel to another category.</span>
              </div>
              <span className="channel-settings-meta">{KIND_LABEL[kind]}</span>
            </div>
            <div className="channel-settings-grid">
              <label className="channel-settings-field">
                <span>Channel name</span>
                <input
                  className="text-input"
                  value={label}
                  maxLength={32}
                  disabled={!canManage}
                  onChange={(event) => setLabel(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') saveOverview()
                  }}
                />
              </label>
              <label className="channel-settings-field">
                <span>Channel type</span>
                <select
                  className="server-select"
                  value={kind}
                  disabled={!canManage}
                  onChange={(event) => setKind(event.target.value as ChannelKind)}
                >
                  <option value="text">Text</option>
                  <option value="voice">Voice</option>
                  <option value="post">Posts</option>
                </select>
              </label>
              <label className="channel-settings-field">
                <span>Category</span>
                <select
                  className="server-select"
                  value={categoryId}
                  disabled={!canManage}
                  onChange={(event) => setCategoryId(event.target.value)}
                >
                  {server.categories.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="channel-settings-actions">
              <button
                type="button"
                className="pill-btn"
                onClick={() => {
                  setLabel(channel.label)
                  setKind(channel.kind ?? 'text')
                  setCategoryId(category?.id ?? '')
                }}
                disabled={!canManage}
              >
                Reset
              </button>
              <button
                type="button"
                className="pill-btn pill-primary"
                onClick={saveOverview}
                disabled={!canManage}
              >
                <Icon name="check" size={14} /> Save changes
              </button>
            </div>
          </section>

          <section className="channel-settings-section">
            <div className="channel-settings-section-head">
              <div>
                <strong>Permissions</strong>
                <span>
                  Pick a role, then choose what it can do here. Owner and manager roles always
                  keep full access.
                </span>
              </div>
              <span className="channel-settings-meta">
                {overrideCount} override{overrideCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="channel-role-picker" role="listbox" aria-label="Choose a role">
              {server.roles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  role="option"
                  aria-selected={role.id === roleId}
                  className={`channel-role-choice ${role.id === roleId ? 'is-active' : ''}`}
                  onClick={() => setRoleId(role.id)}
                >
                  <RoleBadge role={role} />
                  <span className="channel-role-count">
                    {server.members.filter((member) => member.roleIds.includes(role.id)).length}
                  </span>
                </button>
              ))}
            </div>

            {selectedRole && (
              <div className="channel-permission-panel">
                <div className="channel-permission-panel-head">
                  <span>
                    Permissions for <RoleBadge role={selectedRole} />
                  </span>
                  <button
                    type="button"
                    className="channel-permission-reset"
                    onClick={resetRole}
                    disabled={!canManage}
                  >
                    Reset role
                  </button>
                </div>
                {rows.map((row) => {
                  const setting = roleSetting(channel, selectedRole.id, row.id)
                  return (
                    <div className="channel-permission-row" key={row.id}>
                      <div className="channel-permission-copy">
                        <strong>{row.label}</strong>
                        <span>{row.hint}</span>
                      </div>
                      <div className="channel-permission-states" role="group" aria-label={row.label}>
                        {(['inherit', 'allow', 'deny'] as const).map((value) => (
                          <button
                            key={value}
                            type="button"
                            className={`channel-permission-state is-${value} ${
                              setting === value ? 'is-selected' : ''
                            }`}
                            onClick={() => updatePermission(row.id, value)}
                            disabled={!canManage}
                            aria-pressed={setting === value}
                          >
                            {value === 'inherit' ? 'Inherit' : value === 'allow' ? 'Allow' : 'Deny'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}
                <span className="channel-permission-foot">
                  Inherit follows the role's server-wide access. Channel overrides only apply to
                  this channel.
                </span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
