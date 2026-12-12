import { canMentionRole, roleMentionToken } from './servers'
import type { ChatMessage, ServerRole } from './types'

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function mentionsUsername(content: string, username: string): boolean {
  if (!username) return false
  return new RegExp(
    `(^|[^a-zA-Z0-9_.-])@${escapeRegExp(username)}(?![a-zA-Z0-9_.-])`,
    'i',
  ).test(content)
}

export function mentionsRole(content: string, role: ServerRole): boolean {
  const token = escapeRegExp(roleMentionToken(role.name))
  return new RegExp(
    `(^|[^a-zA-Z0-9_.-])@${token}(?![a-zA-Z0-9_.-])`,
    'i',
  ).test(content)
}

/**
 * True when a received message should notify the viewer: someone wrote their
 * username or a role they hold, and that role is mentionable for the author.
 */
export function messageMentionsViewer({
  message,
  username,
  roles,
  viewerRoleIds,
  authorIsManager,
}: {
  message: ChatMessage
  username: string
  roles: ServerRole[]
  viewerRoleIds: string[]
  authorIsManager: boolean
}): boolean {
  if (message.deleted || !username) return false
  if (mentionsUsername(message.content, username)) return true
  const viewerRoles = new Set(viewerRoleIds)
  return roles.some(
    (role) =>
      viewerRoles.has(role.id) &&
      canMentionRole(role, authorIsManager) &&
      mentionsRole(message.content, role),
  )
}

/**
 * True when a reaction was picked by anyone other than the viewer. Messages
 * written by older builds only have `mine`, which is still the best signal.
 */
export function reactionHasOtherUsers(
  reaction: { users?: string[]; mine?: boolean; count: number },
  viewer: string,
): boolean {
  if (Array.isArray(reaction.users)) {
    return reaction.users.some((username) => username !== viewer)
  }
  return !reaction.mine && reaction.count > 0
}
