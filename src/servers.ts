import { CHANNEL_CATEGORIES } from './data'
import type {
  Channel,
  ChannelKind,
  ChannelPermission,
  ChannelPermissionOverride,
  MemberServerRole,
  MemberServerTag,
  NameStyle,
  RoleMentionAccess,
  Server,
  ServerPermissionKey,
  ServerPermissions,
  ServerRole,
  ServerMember,
} from './types'

export const BUILTIN_SERVER_ID = 'ds'

export type ServerTemplateId = 'gaming' | 'community' | 'studio' | 'minimal'

type Template = {
  id: ServerTemplateId
  label: string
  hint: string
  emoji: string
  categories: {
    label: string
    channels: { label: string; emoji: string; kind?: ChannelKind }[]
  }[]
}

export const SERVER_TEMPLATES: Template[] = [
  {
    id: 'gaming',
    label: 'Gaming crew',
    hint: 'LFG, clips and general chat',
    emoji: '🎮',
    categories: [
      {
        label: 'START HERE',
        channels: [
          { label: 'welcome', emoji: '👋' },
          { label: 'rules', emoji: '📜' },
          { label: 'announcements', emoji: '📢' },
        ],
      },
      {
        label: 'PLAY',
        channels: [
          { label: 'general', emoji: '💬' },
          { label: 'looking-for-group', emoji: '🎯' },
          { label: 'clips', emoji: '🎬' },
          { label: 'loadouts', emoji: '🛠️' },
        ],
      },
      {
        label: 'LOUNGE',
        channels: [
          { label: 'off-topic', emoji: '☕' },
          { label: 'music', emoji: '🎧', kind: 'voice' },
        ],
      },
    ],
  },
  {
    id: 'community',
    label: 'Community',
    hint: 'Introductions and everyday chat',
    emoji: '🌐',
    categories: [
      {
        label: 'START HERE',
        channels: [
          { label: 'welcome', emoji: '👋' },
          { label: 'rules', emoji: '📜' },
          { label: 'announcements', emoji: '📢' },
        ],
      },
      {
        label: 'GENERAL',
        channels: [
          { label: 'general', emoji: '💬' },
          { label: 'introductions', emoji: '🫶' },
          { label: 'off-topic', emoji: '☕' },
        ],
      },
      {
        label: 'CREATIVE',
        channels: [
          { label: 'art', emoji: '🎨' },
          { label: 'music', emoji: '🎧', kind: 'voice' },
          { label: 'photos', emoji: '📷' },
        ],
      },
    ],
  },
  {
    id: 'studio',
    label: 'Studio',
    hint: 'A calm space to build things',
    emoji: '🛠️',
    categories: [
      {
        label: 'START HERE',
        channels: [
          { label: 'welcome', emoji: '👋' },
          { label: 'rules', emoji: '📜' },
        ],
      },
      {
        label: 'WORKSPACE',
        channels: [
          { label: 'general', emoji: '💬' },
          { label: 'tasks', emoji: '📋' },
          { label: 'resources', emoji: '📚' },
          { label: 'showcase', emoji: '🚀' },
        ],
      },
      {
        label: 'LOUNGE',
        channels: [
          { label: 'off-topic', emoji: '☕' },
          { label: 'wins', emoji: '🏆' },
          { label: 'voice-room', emoji: '🎧', kind: 'voice' },
        ],
      },
    ],
  },
  {
    id: 'minimal',
    label: 'Minimal',
    hint: 'One general channel and announcements',
    emoji: '◻️',
    categories: [
      {
        label: 'GENERAL',
        channels: [{ label: 'general', emoji: '💬' }],
      },
      {
        label: 'INFO',
        channels: [{ label: 'announcements', emoji: '📢' }],
      },
    ],
  },
]

export function nowLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function makeInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let index = 0; index < 8; index += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return code
}

export function normalizeTag(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8)
}

export function normalizeInvite(value: string): string {
  const afterLink = value.includes('/invite/') ? value.split('/invite/').pop() ?? '' : value
  return afterLink.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function makeRoleStyle(accent: string): NameStyle {
  return {
    from: '#f0abfc',
    via: accent,
    to: '#38bdf8',
    animate: true,
    effect: 'slide',
    font: 'default',
  }
}

export function makeServerCategories(
  template: ServerTemplateId,
  serverId: string,
): { id: string; label: string; channels: Channel[] }[] {
  const preset = SERVER_TEMPLATES.find((item) => item.id === template) ?? SERVER_TEMPLATES[0]
  return preset.categories.map((category, categoryIndex) => ({
    id: `${serverId}--${slug(category.label)}-${categoryIndex}`,
    label: category.label,
    channels: category.channels.map((channel, channelIndex) => ({
      id: `${serverId}--${slug(category.label)}--${slug(channel.label)}-${categoryIndex}${channelIndex}`,
      label: channel.label,
      emoji: channel.emoji,
      kind: channel.kind,
    })),
  }))
}

export function makeBuiltinServer(): Server {
  return {
    id: BUILTIN_SERVER_ID,
    name: 'DihSeek | 2026',
    tag: 'DIHSEEK',
    description:
      'The official DihSeek community. Announcements, changelogs, ideas and everyday chat live here.',
    glyph: 'D',
    accent: '#ff4d5e',
    ownerUsername: '',
    createdAt: 'December 8, 2026',
    inviteCode: 'DIHSEEK',
    builtin: true,
    profileTag: { enabled: true, label: 'DIHS', glyph: 'D', color: '#ef4444' },
    categories: CHANNEL_CATEGORIES.map((category) => ({
      ...category,
      channels: category.channels.map((channel) => ({ ...channel })),
    })),
    roles: [
      {
        id: 'role-founder',
        name: 'FOUNDER',
        color: '#ff5c6c',
        style: makeRoleStyle('#ff5c6c'),
        badge: { enabled: true, label: 'FOUNDER', icon: '♛' },
        hoist: true,
        mentionable: true,
        mentionAccess: 'everyone',
        manage: true,
        owner: true,
      },
      {
        id: 'role-admin',
        name: 'ADMIN',
        color: '#ff6b9d',
        style: null,
        hoist: true,
        mentionable: false,
        mentionAccess: 'nobody',
        manage: true,
      },
      {
        id: 'role-member',
        name: 'MEMBER',
        color: '#ffffff',
        style: null,
        hoist: false,
        mentionable: true,
        mentionAccess: 'everyone',
        default: true,
      },
    ],
    members: [],
  }
}

export const DEFAULT_SERVERS: Record<string, Server> = {
  [BUILTIN_SERVER_ID]: makeBuiltinServer(),
}

export type CreateServerInput = {
  name: string
  tag: string
  glyph: string
  accent: string
  template: ServerTemplateId
  ownerUsername: string
  icon?: string
  showBadge: boolean
}

export function createServer(input: CreateServerInput): Server {
  const id = `srv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const tag = normalizeTag(input.tag) || 'SERVER'
  const accent = input.accent || '#8b5cf6'
  const serverGlyph = (input.glyph.trim() || input.name.trim().charAt(0) || 'S').slice(0, 2)
  const ownerRole: ServerRole = {
    id: `${id}-owner`,
    name: 'OWNER',
    color: accent,
    style: makeRoleStyle(accent),
    badge: input.showBadge ? { enabled: true, label: tag, icon: '♛' } : null,
    hoist: true,
    mentionable: true,
    mentionAccess: 'everyone',
    manage: true,
    owner: true,
  }
  return {
    id,
    name: input.name.trim(),
    tag,
    description: '',
    glyph: serverGlyph,
    accent,
    icon: input.icon,
    ownerUsername: input.ownerUsername,
    createdAt: nowLabel(),
    inviteCode: makeInviteCode(),
    profileTag: { enabled: input.showBadge, label: tag, glyph: serverGlyph, color: accent },
    categories: makeServerCategories(input.template, id),
    roles: [ownerRole],
    members: [
      {
        username: input.ownerUsername,
        roleIds: [ownerRole.id],
        joinedAt: nowLabel(),
      },
    ],
    sounds: [],
    gifs: [],
  }
}

/**
 * Early builds added a generated ADMIN and MEMBER role to every new server and
 * assigned both the owner and admin roles to the creator. Those roles were not
 * chosen by anyone and made role chips look like preview data. Remove only the
 * exact generated roles, leaving any custom role the owner created untouched.
 */
export function removeLegacyGeneratedRoles(
  servers: Record<string, Server>,
): Record<string, Server> {
  let changed = false
  const next: Record<string, Server> = { ...servers }
  for (const [id, server] of Object.entries(servers)) {
    if (server.builtin) continue
    const ownerRole = server.roles.find((role) => role.owner && role.id === `${id}-owner`)
    if (!ownerRole) continue
    const generated = server.roles.filter(
      (role) =>
        (role.id === `${id}-admin` && role.name === 'ADMIN') ||
        (role.id === `${id}-member` && role.name === 'MEMBER'),
    )
    if (generated.length === 0) continue
    const removed = new Set(generated.map((role) => role.id))
    const roles = server.roles.filter((role) => !removed.has(role.id))
    const members = server.members.map((member) =>
      member.roleIds.some((roleId) => removed.has(roleId))
        ? { ...member, roleIds: member.roleIds.filter((roleId) => !removed.has(roleId)) }
        : member,
    )
    next[id] = { ...server, roles, members }
    changed = true
  }
  return changed ? next : servers
}

export function ownerRoleOf(server: Server): ServerRole | undefined {
  return server.roles.find((role) => role.owner)
}

export function defaultRoleOf(server: Server): ServerRole | undefined {
  return server.roles.find((role) => role.default)
}

export function serverChannelList(server: Server): Channel[] {
  return server.categories.flatMap((category) => category.channels)
}

export function firstChannel(server: Server): Channel | undefined {
  return serverChannelList(server)[0]
}

export function findChannel(server: Server, channelId: string): Channel | undefined {
  return serverChannelList(server).find((channel) => channel.id === channelId)
}

const CHANNEL_EMOJI: Record<ChannelKind, string> = {
  text: '💬',
  voice: '🔊',
  post: '📝',
}

function serverItemId(server: Server, prefix: string): string {
  return `${server.id}--${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function addServerCategory(server: Server, label: string): Server {
  const clean = label.trim().replace(/\s+/g, ' ').slice(0, 32)
  if (!clean) return server
  return {
    ...server,
    categories: [
      ...server.categories,
      {
        id: serverItemId(server, 'cat'),
        label: clean.toUpperCase(),
        channels: [],
      },
    ],
  }
}

export function renameServerCategory(server: Server, categoryId: string, label: string): Server {
  const clean = label.trim().replace(/\s+/g, ' ').slice(0, 32)
  if (!clean) return server
  return {
    ...server,
    categories: server.categories.map((category) =>
      category.id === categoryId ? { ...category, label: clean.toUpperCase() } : category,
    ),
  }
}

export function removeServerCategory(server: Server, categoryId: string): Server {
  if (server.categories.length <= 1) return server
  return {
    ...server,
    categories: server.categories.filter((category) => category.id !== categoryId),
  }
}

export function addServerChannel(
  server: Server,
  categoryId: string,
  label: string,
  kind: ChannelKind = 'text',
): Server {
  const clean = label.trim().replace(/\s+/g, ' ').slice(0, 32)
  if (!clean) return server
  const targetId = server.categories.some((category) => category.id === categoryId)
    ? categoryId
    : server.categories[0]?.id
  if (!targetId) return server
  const channel: Channel = {
    id: serverItemId(server, 'ch'),
    label: clean,
    emoji: CHANNEL_EMOJI[kind],
    kind,
  }
  return {
    ...server,
    categories: server.categories.map((category) =>
      category.id === targetId
        ? { ...category, channels: [...category.channels, channel] }
        : category,
    ),
  }
}

export function updateServerChannel(
  server: Server,
  channelId: string,
  patch: {
    label?: string
    kind?: ChannelKind
    categoryId?: string
    permissionOverrides?: ChannelPermissionOverride[]
  },
): Server {
  const source = server.categories.find((category) =>
    category.channels.some((channel) => channel.id === channelId),
  )
  if (!source) return server
  const channel = source.channels.find((item) => item.id === channelId)
  if (!channel) return server
  const label = patch.label !== undefined ? patch.label.trim().replace(/\s+/g, ' ').slice(0, 32) : channel.label
  if (!label) return server
  const previousKind = channel.kind ?? 'text'
  const kind = patch.kind ?? previousKind
  const nextChannel: Channel = {
    ...channel,
    label,
    kind,
    // A rename must not replace a channel's own emoji — only a type change
    // uses the generic icon for the new kind.
    emoji: kind === previousKind ? channel.emoji : CHANNEL_EMOJI[kind],
  }
  if (patch.permissionOverrides !== undefined) {
    // Resetting the last role override should remove the field entirely so
    // every permission falls back to the role's server-wide access.
    if (patch.permissionOverrides.length) {
      nextChannel.permissionOverrides = patch.permissionOverrides
    } else {
      delete nextChannel.permissionOverrides
    }
  }
  const targetId = patch.categoryId ?? source.id
  const target = server.categories.find((category) => category.id === targetId)
  if (!target || target.id === source.id) {
    // Editing in place must keep the channel where it is. Re-appending it made
    // a simple rename look like the channel had been re-added at the end.
    return {
      ...server,
      categories: server.categories.map((category) =>
        category.id === source.id
          ? {
              ...category,
              channels: category.channels.map((item) =>
                item.id === channelId ? nextChannel : item,
              ),
            }
          : category,
      ),
    }
  }
  return {
    ...server,
    categories: server.categories.map((category) => {
      if (category.id === source.id) {
        return {
          ...category,
          channels: category.channels.filter((item) => item.id !== channelId),
        }
      }
      if (category.id === targetId) {
        return { ...category, channels: [...category.channels, nextChannel] }
      }
      return category
    }),
  }
}

export function setChannelPermission(
  server: Server,
  channelId: string,
  roleId: string,
  permission: ChannelPermission,
  setting: 'inherit' | 'allow' | 'deny',
): Server {
  const channel = findChannel(server, channelId)
  if (!channel) return server
  const overrides = [...(channel.permissionOverrides ?? [])]
  const index = overrides.findIndex((override) => override.roleId === roleId)
  const current: ChannelPermissionOverride =
    index >= 0 ? { roleId, permissions: { ...overrides[index].permissions } } : { roleId, permissions: {} }
  if (setting === 'inherit') delete current.permissions[permission]
  else current.permissions[permission] = setting
  if (Object.keys(current.permissions).length === 0) {
    if (index >= 0) overrides.splice(index, 1)
  } else if (index >= 0) {
    overrides[index] = current
  } else {
    overrides.push(current)
  }
  return updateServerChannel(server, channelId, { permissionOverrides: overrides })
}

/*
 * Channel permissions fall back to the role's server-wide settings first and
 * then to a sensible default. Basic chat and voice actions stay open unless a
 * role has an explicit deny; moderation and management actions stay closed
 * unless the role earns them. Channel overrides never rewrite role settings.
 */
const CHANNEL_PERMISSION_DEFAULTS: Record<ChannelPermission, boolean> = {
  view: true,
  manageChannel: false,
  managePermissions: false,
  manageWebhooks: false,
  send: true,
  sendInThreads: true,
  createPublicThreads: true,
  createPrivateThreads: true,
  embedLinks: true,
  attach: true,
  addReactions: true,
  externalEmoji: true,
  mentionEveryone: false,
  manageMessages: false,
  pinMessages: true,
  readHistory: true,
  sendTts: true,
  sendVoiceMessages: true,
  bypassSlowmode: false,
  connect: true,
  speak: true,
  video: true,
  useActivities: true,
  useSoundboard: true,
  useExternalSounds: true,
  prioritySpeaker: false,
  muteMembers: false,
  deafenMembers: false,
  moveMembers: false,
  voiceStatus: false,
  createEvents: true,
  manageEvents: false,
}

const CHANNEL_PERMISSION_SERVER_FALLBACK: Partial<
  Record<ChannelPermission, ServerPermissionKey>
> = {
  manageChannel: 'manageChannels',
  managePermissions: 'manageRoles',
  manageWebhooks: 'webhook',
  mentionEveryone: 'mentionEveryone',
  manageMessages: 'delete',
  bypassSlowmode: 'bypassSlowmode',
  moveMembers: 'voiceMove',
}

export function channelPermission(
  server: Server,
  channel: Channel,
  username: string,
  permission: ChannelPermission,
): boolean {
  if (server.ownerUsername === username) return true
  const member = memberOf(server, username)
  if (!member) return false
  if (assignedRoles(server, member).some((role) => role.manage || role.permissions?.administrator)) return true
  const applicable = (channel.permissionOverrides ?? []).filter((override) =>
    member.roleIds.includes(override.roleId),
  )
  if (applicable.some((override) => override.permissions[permission] === 'deny')) return false
  if (applicable.some((override) => override.permissions[permission] === 'allow')) return true
  const serverPermission = CHANNEL_PERMISSION_SERVER_FALLBACK[permission]
  if (serverPermission && canPerformServerAction(server, username, serverPermission)) return true
  return CHANNEL_PERMISSION_DEFAULTS[permission]
}

export function removeServerChannel(server: Server, channelId: string): Server {
  return {
    ...server,
    categories: server.categories.map((category) => ({
      ...category,
      channels: category.channels.filter((channel) => channel.id !== channelId),
    })),
  }
}

export function moveServerCategory(server: Server, categoryId: string, direction: -1 | 1): Server {
  const index = server.categories.findIndex((category) => category.id === categoryId)
  const target = index + direction
  if (index < 0 || target < 0 || target >= server.categories.length) return server
  const categories = [...server.categories]
  const [category] = categories.splice(index, 1)
  categories.splice(target, 0, category)
  return { ...server, categories }
}

export function moveServerChannel(
  server: Server,
  categoryId: string,
  channelId: string,
  direction: -1 | 1,
): Server {
  const category = server.categories.find((item) => item.id === categoryId)
  if (!category) return server
  const index = category.channels.findIndex((channel) => channel.id === channelId)
  const target = index + direction
  if (index < 0 || target < 0 || target >= category.channels.length) return server
  const channels = [...category.channels]
  const [channel] = channels.splice(index, 1)
  channels.splice(target, 0, channel)
  return {
    ...server,
    categories: server.categories.map((item) =>
      item.id === categoryId ? { ...item, channels } : item,
    ),
  }
}

export function memberOf(server: Server, username: string): ServerMember | undefined {
  return server.members.find((member) => member.username === username)
}

export function roleOfId(server: Server, roleId: string): ServerRole | undefined {
  return server.roles.find((role) => role.id === roleId)
}

export function assignedRoles(server: Server, member: ServerMember): ServerRole[] {
  return server.roles.filter((role) => member.roleIds.includes(role.id))
}

export function highestRole(server: Server, member: ServerMember): ServerRole | undefined {
  return assignedRoles(server, member)[0] ?? defaultRoleOf(server)
}

export function canManageServer(server: Server, username: string): boolean {
  if (server.ownerUsername === username) return true
  const member = memberOf(server, username)
  if (!member) return false
  return assignedRoles(server, member).some(
    (role) => role.manage || role.permissions?.administrator,
  )
}

/**
 * The complete role permission list. `administrator` stays backed by the
 * legacy `role.manage` flag so older saved roles keep working.
 */
export const SERVER_PERMISSION_OPTIONS: {
  key: ServerPermissionKey
  label: string
  hint: string
}[] = [
  {
    key: 'serverSettings',
    label: 'Server settings',
    hint: 'Edit the server name, icon, categories and channels.',
  },
  {
    key: 'security',
    label: 'Security',
    hint: 'Review invites, moderation history and account safety.',
  },
  {
    key: 'manageChannels',
    label: 'Manage channels',
    hint: 'Create, rename, move and delete channels.',
  },
  {
    key: 'manageRoles',
    label: 'Manage roles',
    hint: 'Create and edit roles below this role.',
  },
  {
    key: 'assignRoles',
    label: 'Assign roles',
    hint: 'Give or remove roles from other members.',
  },
  {
    key: 'members',
    label: 'Members',
    hint: 'Invite people and review the member list.',
  },
  {
    key: 'kickMembers',
    label: 'Kick members',
    hint: 'Remove members from the server.',
  },
  {
    key: 'banMembers',
    label: 'Ban members',
    hint: 'Remove members and block them from rejoining.',
  },
  {
    key: 'timeoutMembers',
    label: 'Timeout members',
    hint: 'Temporarily mute a member across the server.',
  },
  {
    key: 'bypassSlowmode',
    label: 'Bypass slow mode',
    hint: 'Send messages without waiting for channel slow mode.',
  },
  {
    key: 'mentionEveryone',
    label: '@everyone',
    hint: 'Tag @everyone and @here in messages.',
  },
  {
    key: 'webhook',
    label: 'Webhook',
    hint: 'Create and manage webhooks for the server.',
  },
  {
    key: 'voiceMove',
    label: 'Voice move',
    hint: 'Move members between voice channels.',
  },
  {
    key: 'delete',
    label: 'Delete',
    hint: 'Delete messages and other content in the server.',
  },
]

export function rolePermissionEnabled(
  role: ServerRole,
  key: ServerPermissionKey,
): boolean {
  if (role.manage) return true
  return Boolean(role.permissions?.[key])
}

export function canPerformServerAction(
  server: Server,
  username: string,
  key: ServerPermissionKey,
): boolean {
  if (server.ownerUsername === username) return true
  const member = memberOf(server, username)
  if (!member) return false
  return assignedRoles(server, member).some((role) =>
    rolePermissionEnabled(role, key),
  )
}

export function roleMentionAccess(role: ServerRole): RoleMentionAccess {
  if (!role.mentionable) return 'nobody'
  return role.mentionAccess ?? 'everyone'
}

export function canMentionRole(role: ServerRole, isManager: boolean): boolean {
  const access = roleMentionAccess(role)
  if (access === 'everyone') return true
  if (access === 'managers') return isManager
  return false
}

/** Normalised form used to match `@role-name` in chat messages. */
export function roleMentionToken(name: string): string {
  return name.trim().replace(/\s+/g, '-').toLowerCase()
}

export function isServerManager(server: Server, username: string): boolean {
  if (server.ownerUsername === username) return true
  const member = memberOf(server, username)
  return Boolean(
    member &&
      assignedRoles(server, member).some(
        (role) => role.manage || role.permissions?.administrator,
      ),
  )
}

export function roleMemberCount(server: Server, roleId: string): number {
  return server.members.filter((member) => member.roleIds.includes(roleId)).length
}

export function canAccessServer(server: Server, username: string): boolean {
  return Boolean(memberOf(server, username))
}

export function visibleServers(servers: Record<string, Server>, username: string): Server[] {
  return Object.values(servers)
    .filter((server) => canAccessServer(server, username))
    .sort((a, b) => {
      if (a.builtin && !b.builtin) return -1
      if (b.builtin && !a.builtin) return 1
      return a.name.localeCompare(b.name)
    })
}

function withMember(server: Server, member: ServerMember): Server {
  const exists = server.members.some((item) => item.username === member.username)
  return {
    ...server,
    members: exists
      ? server.members.map((item) => (item.username === member.username ? member : item))
      : [...server.members, member],
  }
}

export function addMember(server: Server, username: string, roleId?: string): Server {
  if (memberOf(server, username)) return server
  const role = (roleId ? roleOfId(server, roleId) : defaultRoleOf(server)) ?? defaultRoleOf(server)
  return withMember(server, {
    username,
    roleIds: role ? [role.id] : [],
    joinedAt: nowLabel(),
  })
}

export function assignMemberRoles(server: Server, username: string, roleIds: string[]): Server {
  const member = memberOf(server, username)
  if (!member) return server
  const ownerRole = ownerRoleOf(server)
  const fallback = defaultRoleOf(server)
  let valid = [...new Set(roleIds)].filter((roleId) => Boolean(roleOfId(server, roleId)))
  if (ownerRole) {
    if (server.ownerUsername === username) {
      if (!valid.includes(ownerRole.id)) valid.unshift(ownerRole.id)
    } else {
      valid = valid.filter((roleId) => roleId !== ownerRole.id)
    }
  }
  if (valid.length === 0 && fallback) valid.push(fallback.id)
  return withMember(server, { ...member, roleIds: valid })
}

export function transferServerOwnership(server: Server, nextOwnerUsername: string): Server {
  if (server.ownerUsername === nextOwnerUsername) return server
  const nextOwner = memberOf(server, nextOwnerUsername)
  if (!nextOwner) return server
  const ownerRole = ownerRoleOf(server)
  if (!ownerRole) return server
  const fallback = defaultRoleOf(server)
  return {
    ...server,
    ownerUsername: nextOwnerUsername,
    members: server.members.map((member) => {
      const roleIds = member.roleIds.filter((roleId) => roleId !== ownerRole.id)
      if (member.username === nextOwnerUsername) roleIds.unshift(ownerRole.id)
      if (roleIds.length === 0 && fallback) roleIds.push(fallback.id)
      return { ...member, roleIds }
    }),
  }
}

export function ensureBuiltinMembership(
  servers: Record<string, Server>,
  username: string,
): Record<string, Server> {
  const server = servers[BUILTIN_SERVER_ID]
  if (!server) return servers
  const ownerRole = ownerRoleOf(server)
  const defaultRole = defaultRoleOf(server)
  const member = memberOf(server, username)

  if (!server.ownerUsername) {
    if (!ownerRole) return servers
    const nextMember: ServerMember = {
      username,
      roleIds: [ownerRole.id],
      joinedAt: member?.joinedAt ?? nowLabel(),
    }
    return {
      ...servers,
      [server.id]: withMember({ ...server, ownerUsername: username }, nextMember),
    }
  }

  if (server.ownerUsername === username && member) {
    if (ownerRole && !member.roleIds.includes(ownerRole.id)) {
      return { ...servers, [server.id]: assignMemberRoles(server, username, [ownerRole.id, ...member.roleIds]) }
    }
    return servers
  }

  if (member) {
    if (member.roleIds.length === 0 && defaultRole) {
      return { ...servers, [server.id]: assignMemberRoles(server, username, [defaultRole.id]) }
    }
    return servers
  }

  return { ...servers, [server.id]: addMember(server, username) }
}

export function joinServerByCode(
  servers: Record<string, Server>,
  code: string,
  username: string,
): { servers: Record<string, Server>; serverId?: string; already?: boolean; error?: string } {
  const invite = normalizeInvite(code)
  if (!invite) return { servers, error: 'Enter a server invite code.' }
  const server = Object.values(servers).find((item) => normalizeInvite(item.inviteCode) === invite)
  if (!server) {
    return {
      servers,
      error: 'No server on this device matches that invite code. Ask the owner for a fresh code.',
    }
  }
  if (memberOf(server, username)) {
    return { servers, serverId: server.id, already: true }
  }
  return {
    servers: { ...servers, [server.id]: addMember(server, username) },
    serverId: server.id,
  }
}

export function leaveServer(servers: Record<string, Server>, serverId: string, username: string) {
  const server = servers[serverId]
  if (!server || server.ownerUsername === username) return servers
  const next = { ...servers }
  const updated = { ...server, members: server.members.filter((member) => member.username !== username) }
  next[serverId] = updated
  return next
}

export function removeUserFromServers(
  servers: Record<string, Server>,
  username: string,
): { servers: Record<string, Server>; removedServerIds: string[] } {
  const next: Record<string, Server> = {}
  const removedServerIds: string[] = []
  for (const [id, server] of Object.entries(servers)) {
    if (!memberOf(server, username)) {
      next[id] = server
      continue
    }
    if (server.ownerUsername !== username) {
      next[id] = { ...server, members: server.members.filter((member) => member.username !== username) }
      continue
    }
    const heir = server.members.find((member) => member.username !== username)
    if (!heir) {
      if (server.builtin) {
        next[id] = { ...server, ownerUsername: '', members: [] }
      } else {
        removedServerIds.push(id)
      }
      continue
    }
    const ownerRole = ownerRoleOf(server)
    const roles = server.roles
    next[id] = {
      ...server,
      ownerUsername: heir.username,
      members: server.members
        .filter((member) => member.username !== username)
        .map((member) => {
          const roleIds = member.roleIds.filter((roleId) => roleId !== ownerRole?.id)
          if (member.username === heir.username && ownerRole) roleIds.unshift(ownerRole.id)
          const fallback = defaultRoleOf({ ...server, roles })
          if (roleIds.length === 0 && fallback) roleIds.push(fallback.id)
          return { ...member, roleIds }
        }),
    }
  }
  return { servers: next, removedServerIds }
}

export function removeServerMember(server: Server, username: string): Server {
  if (server.ownerUsername === username) return server
  return { ...server, members: server.members.filter((member) => member.username !== username) }
}

export function removeRole(server: Server, roleId: string): Server {
  const role = roleOfId(server, roleId)
  if (!role || role.owner || role.default) return server
  const fallback = defaultRoleOf(server)
  return {
    ...server,
    roles: server.roles.filter((item) => item.id !== roleId),
    members: server.members.map((member) => {
      if (!member.roleIds.includes(roleId)) return member
      const roleIds = member.roleIds.filter((item) => item !== roleId)
      if (roleIds.length === 0 && fallback) roleIds.push(fallback.id)
      return { ...member, roleIds }
    }),
  }
}

export function moveRole(server: Server, roleId: string, direction: -1 | 1): Server {
  const index = server.roles.findIndex((role) => role.id === roleId)
  if (index < 0) return server
  const role = server.roles[index]
  if (role.owner) return server
  const target = index + direction
  if (target < 0 || target >= server.roles.length) return server
  const other = server.roles[target]
  if (other.owner) return server
  if (other.default && direction === 1) return server
  if (role.default && direction === -1) return server
  const roles = [...server.roles]
  roles[index] = other
  roles[target] = role
  return { ...server, roles }
}

export function serverRolesFor(
  servers: Record<string, Server>,
  username: string,
): MemberServerRole[] {
  const result: MemberServerRole[] = []
  for (const server of Object.values(servers)) {
    const member = memberOf(server, username)
    if (!member) continue
    for (const role of assignedRoles(server, member)) {
      result.push({
        serverId: server.id,
        serverName: server.name,
        serverTag: server.tag,
        role,
      })
    }
  }
  return result
}

export function serverTagsFor(
  servers: Record<string, Server>,
  username: string,
): MemberServerTag[] {
  const result: MemberServerTag[] = []
  for (const server of Object.values(servers)) {
    const member = memberOf(server, username)
    if (!member) continue

    /* Server-wide badge — only exists while the server has one enabled. */
    if (server.profileTag?.enabled) {
      result.push({
        key: `${server.id}::server`,
        serverId: server.id,
        serverName: server.name,
        label: (server.profileTag.label || server.tag).slice(0, 4),
        glyph: server.profileTag.glyph || server.glyph,
        accent: server.profileTag.color || server.accent,
        icon: server.profileTag.icon || server.icon,
      })
    }

    /* Role badges — only roles that explicitly created one show a badge. */
    for (const role of assignedRoles(server, member)) {
      const badge = role.badge
      if (!badge?.enabled) continue
      const label = (badge.label || role.name || server.tag).slice(0, 8)
      if (result.some((tag) => tag.serverId === server.id && tag.label === label)) continue
      result.push({
        key: `${server.id}::role::${role.id}`,
        serverId: server.id,
        serverName: server.name,
        label,
        glyph: badge.label.charAt(0) || server.glyph,
        accent: role.color,
        icon: badge.icon || undefined,
        roleId: role.id,
        roleName: role.name,
      })
    }
  }
  return result
}

/**
 * Applies a member's chosen profile tag. Only one tag can be equipped, so an
 * empty or disabled selection shows no tag at all.
 */
export function visibleServerTags(
  tags: MemberServerTag[],
  selection?: string,
): MemberServerTag[] {
  if (!selection || selection === 'none') return []
  const selected = tags.find((tag) => tag.key === selection)
  return selected ? [selected] : []
}

export function ownerForNewServerTag(name: string): string {
  return (
    normalizeTag(name)
      .slice(0, 6) || 'SERVER'
  )
}
