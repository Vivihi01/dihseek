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
import { Icon, type IconName } from './Icon'

type PermissionRow = {
  id: ChannelPermission
  label: string
  hint: string
}

type PermissionGroup = {
  id: string
  title: string
  hint: string
  icon: IconName
  kinds: ChannelKind[]
  rows: PermissionRow[]
}

const CHANNEL_ROWS: PermissionRow[] = [
  { id: 'view', label: 'Show channel', hint: 'See this channel in the sidebar and open it.' },
  {
    id: 'manageChannel',
    label: 'Manage channel',
    hint: 'Rename, move and change this channel.',
  },
  {
    id: 'managePermissions',
    label: 'Manage permissions',
    hint: 'Edit role overrides for this channel.',
  },
  {
    id: 'manageWebhooks',
    label: 'Manage webhooks',
    hint: 'Create and manage webhooks here.',
  },
]

const TEXT_ROWS: PermissionRow[] = [
  { id: 'send', label: 'Send messages', hint: 'Post text, emoji, GIFs and links.' },
  { id: 'sendInThreads', label: 'Send in threads', hint: 'Reply inside threads here.' },
  {
    id: 'createPublicThreads',
    label: 'Create public threads',
    hint: 'Start threads anyone can read.',
  },
  {
    id: 'createPrivateThreads',
    label: 'Create private threads',
    hint: 'Start threads only invited members can read.',
  },
  { id: 'embedLinks', label: 'Embedded links', hint: 'Show link previews and embedded media.' },
  { id: 'attach', label: 'Attach files', hint: 'Upload images and files.' },
  { id: 'addReactions', label: 'Add reactions', hint: 'React to messages with emoji.' },
  {
    id: 'externalEmoji',
    label: 'Use external emojis/stickers',
    hint: 'Use emoji and stickers from other servers.',
  },
  {
    id: 'manageMessages',
    label: 'Manage messages',
    hint: "Delete other people's messages here.",
  },
  { id: 'readHistory', label: 'Read message history', hint: 'Read messages sent before joining.' },
  { id: 'sendTts', label: 'Send text-to-speech messages', hint: 'Send messages read aloud.' },
  { id: 'sendVoiceMessages', label: 'Send voice messages', hint: 'Record and send voice notes.' },
  {
    id: 'mentionEveryone',
    label: 'Mention @everyone, @here, and all roles',
    hint: 'Ping everyone or whole roles in this channel.',
  },
  { id: 'pinMessages', label: 'Pin messages', hint: 'Pin and unpin messages here.' },
  {
    id: 'bypassSlowmode',
    label: 'Bypass slow mode',
    hint: 'Send without waiting for this channel slow mode.',
  },
]

const VOICE_ROWS: PermissionRow[] = [
  { id: 'connect', label: 'Connect', hint: 'Join the room and hear other members.' },
  { id: 'speak', label: 'Speak', hint: 'Talk while connected to this room.' },
  { id: 'video', label: 'Video', hint: 'Turn on your camera in this room.' },
  { id: 'useActivities', label: 'Use activities', hint: 'Start and join activities here.' },
  {
    id: 'useSoundboard',
    label: 'Use soundboard',
    hint: 'Play soundboard clips in this room.',
  },
  {
    id: 'useExternalSounds',
    label: 'Use external sounds',
    hint: 'Play sounds from other servers here.',
  },
  {
    id: 'prioritySpeaker',
    label: 'Priority speaker',
    hint: 'Lower other voices while you speak.',
  },
  { id: 'muteMembers', label: 'Mute members', hint: 'Mute other members in this room.' },
  {
    id: 'deafenMembers',
    label: 'Deafen members',
    hint: 'Deafen other members in this room.',
  },
  {
    id: 'moveMembers',
    label: 'Move members',
    hint: 'Move members between voice rooms.',
  },
  {
    id: 'voiceStatus',
    label: 'Set voice channel status',
    hint: 'Change the status shown on this room.',
  },
]

const ADVANCED_ROWS: PermissionRow[] = [
  { id: 'createEvents', label: 'Create events', hint: 'Create events for this channel.' },
  { id: 'manageEvents', label: 'Manage events', hint: 'Edit and cancel channel events.' },
]

const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'channel',
    title: 'Channel permissions',
    hint: 'Access and management for this channel.',
    icon: 'lock',
    kinds: ['text', 'voice', 'post'],
    rows: CHANNEL_ROWS,
  },
  {
    id: 'text',
    title: 'Text channel permissions',
    hint: 'What members can post and do in this channel.',
    icon: 'hash',
    kinds: ['text', 'post'],
    rows: TEXT_ROWS,
  },
  {
    id: 'voice',
    title: 'Voice channel permissions',
    hint: 'Controls for this voice room and its microphone.',
    icon: 'volume',
    kinds: ['voice'],
    rows: VOICE_ROWS,
  },
  {
    id: 'voice-chat',
    title: 'Text chat in voice',
    hint: 'The text feed shown below this voice room.',
    icon: 'reply',
    kinds: ['voice'],
    rows: TEXT_ROWS,
  },
  {
    id: 'advanced',
    title: 'Advanced permissions',
    hint: 'Events and other channel tools.',
    icon: 'shield',
    kinds: ['text', 'voice', 'post'],
    rows: ADVANCED_ROWS,
  },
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
  canManageOverview,
  canManagePermissions,
  onUpdate,
  onClose,
  onNotify,
}: {
  server: Server
  channel: Channel
  canManageOverview: boolean
  canManagePermissions: boolean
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
  const [roleId, setRoleId] = useState(() => {
    const assignable =
      server.roles.find((role) => role.default) ??
      server.roles.find((role) => !role.owner && !role.manage)
    return (assignable ?? server.roles[0])?.id ?? ''
  })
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
  const roleHasFullAccess = Boolean(
    selectedRole &&
      (selectedRole.owner ||
        selectedRole.manage ||
        selectedRole.permissions?.administrator),
  )
  const groups = useMemo(
    () => PERMISSION_GROUPS.filter((group) => group.kinds.includes(kind)),
    [kind],
  )
  const overrideCount = channel.permissionOverrides?.reduce(
    (total, entry) => total + Object.keys(entry.permissions).length,
    0,
  ) ?? 0

  const saveOverview = () => {
    if (!canManageOverview) return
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
    if (!canManagePermissions || !roleId || roleHasFullAccess) return
    onUpdate(setChannelPermission(server, channel.id, roleId, permission, setting))
  }

  const resetRole = () => {
    if (!canManagePermissions || !roleId) return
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

        {(!canManageOverview || !canManagePermissions) && (
          <div className="channel-settings-note">
            <Icon name="lock" size={13} />
            {!canManageOverview && !canManagePermissions
              ? 'You need Manage Channel or Manage Permissions to edit this channel.'
              : !canManageOverview
                ? 'You can edit permissions here, but Manage Channel is required for the overview.'
                : 'You can edit the overview, but Manage Permissions is required to change role overrides.'}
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
                  disabled={!canManageOverview}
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
                  disabled={!canManageOverview}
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
                  disabled={!canManageOverview}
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
                disabled={!canManageOverview}
              >
                Reset
              </button>
              <button
                type="button"
                className="pill-btn pill-primary"
                onClick={saveOverview}
                disabled={!canManageOverview}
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
                    disabled={!canManagePermissions}
                  >
                    Reset role
                  </button>
                </div>
                {roleHasFullAccess && (
                  <p className="channel-permission-lock">
                    <Icon name="lock" size={12} />
                    {selectedRole?.owner ? 'The server owner' : 'This manager role'} always has
                    full access to every channel, so overrides here are ignored.
                  </p>
                )}
                {groups.map((group) => (
                  <section className="channel-permission-group" key={group.id}>
                    <header className="channel-permission-group-head">
                      <span className="channel-permission-group-icon">
                        <Icon name={group.icon} size={13} />
                      </span>
                      <div>
                        <strong>{group.title}</strong>
                        <span>{group.hint}</span>
                      </div>
                    </header>
                    {group.rows.map((row) => {
                      const setting = roleSetting(channel, selectedRole.id, row.id)
                      return (
                        <div className="channel-permission-row" key={row.id}>
                          <div className="channel-permission-copy">
                            <strong>{row.label}</strong>
                            <span>{row.hint}</span>
                          </div>
                          <div
                            className="channel-permission-states"
                            role="group"
                            aria-label={row.label}
                          >
                            {(['inherit', 'allow', 'deny'] as const).map((value) => (
                              <button
                                key={value}
                                type="button"
                                className={`channel-permission-state is-${value} ${
                                  setting === value ? 'is-selected' : ''
                                }`}
                                onClick={() => updatePermission(row.id, value)}
                                disabled={!canManagePermissions || roleHasFullAccess}
                                aria-pressed={setting === value}
                              >
                                {value === 'inherit'
                                  ? 'Inherit'
                                  : value === 'allow'
                                    ? 'Allow'
                                    : 'Deny'}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </section>
                ))}
                <span className="channel-permission-foot">
                  Inherit follows the role's server-wide access. Allow and Deny only apply to this
                  channel and never change the role's settings.
                </span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
