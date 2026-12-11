import { useState } from 'react'
import { useMotionClose, useAnimatedFlag } from '../motion'
import {
  GAME_CATALOG,
  PROFILE_LINK,
  formatUserId,
  profileBackdropCss,
  profileBadgeById,
} from '../data'
import { isVideoSrc } from '../media'
import { useMediaSrc } from '../mediaStore'
import { copyText as writeClipboard } from '../clipboard'
import type { Member, ServerRole } from '../types'
import { BadgeMark } from './BadgeMark'
import { Icon } from './Icon'
import { ProfileBadgesModal, type BadgeWindowItem } from './ProfileBadgesModal'
import { ServerTagBadge } from './ServerTagBadge'
import { Avatar, BannerVideo, MemberName, NameText } from './ui'

export type ProfileRoleEditor = {
  serverName: string
  roles: ServerRole[]
  activeRoleIds: string[]
  targetUsername: string
  ownerUsername: string
  onToggleRole: (roleId: string) => void
}

export function ProfileCard({
  member,
  onClose,
  onEdit,
  onNotify,
  onMessage,
  onFriendRequest,
  onRemoveFriend,
  onAcceptFriend,
  onCancelFriend,
  onUnblock,
  friendState = 'none',
  followState = false,
  followerCount = 0,
  followingCount = 0,
  onToggleFollow,
  devMode = false,
  roleEditor,
}: {
  member: Member
  onClose: () => void
  onEdit: () => void
  onNotify: (text: string) => void
  onMessage?: (username: string) => void
  onFriendRequest?: (username: string) => void
  onRemoveFriend?: (username: string) => void
  onAcceptFriend?: (username: string) => void
  onCancelFriend?: (username: string) => void
  onUnblock?: (username: string) => void
  friendState?: 'none' | 'friend' | 'outgoing' | 'incoming' | 'blocked'
  followState?: boolean
  followerCount?: number
  followingCount?: number
  onToggleFollow?: (username: string) => void
  devMode?: boolean
  roleEditor?: ProfileRoleEditor
}) {
  const rolePicker = useAnimatedFlag()
  const { closing, requestClose } = useMotionClose(onClose)
  const bannerSrc = useMediaSrc(member.banner)
  const backdropCss = profileBackdropCss(member.profileBackdrop, member.bannerPreset)
  const bannerStyle = member.banner
    ? isVideoSrc(member.banner)
      ? { background: '#080b12' }
      : {
          backgroundImage: `url(${bannerSrc ?? ''})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
    : { background: backdropCss }
  const cardStyle = {
    background: `linear-gradient(180deg, rgba(7, 12, 22, 0.16) 0%, rgba(7, 12, 22, 0.5) 46%, rgba(7, 12, 22, 0.88) 100%), ${backdropCss}`,
  }
  const profileBadges = (member.badges ?? [])
    .map((id) => profileBadgeById(id))
    .filter(
      (badge): badge is NonNullable<typeof badge> =>
        Boolean(badge) && (!badge?.premiumOnly || Boolean(member.premium)),
    )
  const customBadge =
    member.premium && member.customBadge?.enabled && member.customBadge.label.trim()
      ? member.customBadge
      : undefined
  const [badgeWindow, setBadgeWindow] = useState<string | null>(null)

  const badgeViews: BadgeWindowItem[] = [
    ...profileBadges.map((badge) => ({
      id: badge.id,
      label: badge.label,
      description: badge.hint,
      color: badge.color,
      glyph: badge.glyph,
      logo: badge.logo,
    })),
    ...(customBadge
      ? [
          {
            id: 'custom',
            label: customBadge.label,
            description:
              customBadge.description?.trim() ||
              'A custom badge designed by this DihSeek+ member.',
            color: customBadge.color,
            glyph: customBadge.glyph,
            logo: customBadge.logo,
            custom: true,
          },
        ]
      : []),
  ]

  const games = (member.games ?? [])
    .map((id) => GAME_CATALOG.find((game) => game.id === id))
    .filter((game): game is (typeof GAME_CATALOG)[number] => Boolean(game))

  const serverRoles = member.serverRoles ?? []
  const serverTags = member.serverTags ?? []
  const assignedRoles = roleEditor
    ? roleEditor.roles.filter((role) => roleEditor.activeRoleIds.includes(role.id))
    : []
  const availableRoles = roleEditor
    ? roleEditor.roles.filter((role) => !roleEditor.activeRoleIds.includes(role.id))
    : []

  const copyLink = () => {
    const link = `${PROFILE_LINK}@${member.username}`
    void writeClipboard(link).then((copied) =>
      onNotify(copied ? 'Profile link copied' : link),
    )
  }

  const copyUserId = () => {
    const id = member.userId ?? ''
    if (!id) {
      onNotify('This account does not have an ID yet.')
      return
    }
    void writeClipboard(id).then((copied) =>
      onNotify(copied ? `User ID copied · ${formatUserId(id)}` : id),
    )
  }

  return (
    <>
      <aside
        className={`profile-popout ${closing ? 'is-closing' : ''}`}
        style={cardStyle}
        aria-label={`${member.name} profile`}
      >
      <div className="profile-banner" style={bannerStyle}>
        <BannerVideo src={member.banner} />
        <span className="profile-banner-scrim" />
        <button
          type="button"
          className="profile-close"
          onClick={requestClose}
          aria-label="Close profile"
        >
          <Icon name="close" size={16} />
        </button>
        <button
          type="button"
          className="profile-more"
          onClick={copyLink}
          title="Copy profile link"
          aria-label="Copy profile link"
        >
          <Icon name="link" size={17} />
        </button>
      </div>

      <div className="profile-identity">
        <div className="profile-avatar-wrap">
          <Avatar
            name={member.name}
            hue={member.hue}
            src={member.avatar}
            size={92}
            status={member.status}
            showStatus
            ring
            isSelf={member.isSelf}
            frame={member.avatarFrame}
          />
          <span className="profile-tag-pill">
            {member.isSelf ? 'dihseek.app' : `@${member.username}`}
          </span>
        </div>

        <div className="profile-body">
          <h3 className="profile-name">
            <MemberName member={member} />
          </h3>
          <div className="profile-handle">
            <span>@{member.username}</span>
            {serverTags.map((tag) => (
              <ServerTagBadge key={tag.key} tag={tag} />
            ))}
            {member.premium && (
              <span className="profile-premium-chip" title="DihSeek+">
                <Icon name="crown" size={11} /> DIHSEEK+
              </span>
            )}
          </div>

          {badgeViews.length > 0 && (
            <div className="profile-badges" aria-label="Profile badges">
              {badgeViews.map((badge) => (
                <button
                  type="button"
                  className={`profile-badge ${badge.custom ? 'profile-badge-custom' : ''}`}
                  key={badge.id}
                  title={`${badge.label} — ${badge.description}`}
                  aria-label={`Open ${badge.label} badge`}
                  onClick={() => setBadgeWindow(badge.id)}
                >
                  <BadgeMark badge={badge} size="sm" />
                </button>
              ))}
            </div>
          )}

          <div className="profile-follow-stats">
            <span>
              <strong>{followerCount}</strong> follower{followerCount === 1 ? '' : 's'}
            </span>
            <span className="profile-follow-dot" aria-hidden="true" />
            <span>
              <strong>{followingCount}</strong> following
            </span>
          </div>

          {member.isSelf && (
            <div className="profile-accent-mark" aria-hidden="true">
              <Icon name="spark" size={14} />
            </div>
          )}

          <div className="profile-section">
            <span className="profile-label">ABOUT ME</span>
            <p className="profile-about">{member.about || 'Nothing here yet.'}</p>
          </div>

          <div className="profile-section">
            <span className="profile-label">SERVER ROLES</span>
            <div className="profile-roles">
              {serverRoles.length > 0 ? (
                serverRoles.map(({ role, serverId, serverName, serverTag }) => (
                  <span
                    className="role-chip"
                    key={`${serverId}-${role.id}`}
                    title={`${serverName} · ${serverTag}`}
                    style={{
                      borderColor: `${role.color}55`,
                      background: `${role.color}14`,
                    }}
                  >
                    {role.style ? (
                      <NameText
                        name={role.name}
                        style={role.style}
                        animate={role.style.animate}
                        className="role-chip-name"
                      />
                    ) : (
                      <span className="role-chip-name" style={{ color: role.color }}>
                        {role.name}
                      </span>
                    )}
                    <span className="role-chip-source">{serverTag}</span>
                  </span>
                ))
              ) : (
                <span
                  className="role-chip role-chip-fallback"
                  style={{
                    color: member.roleColor,
                    borderColor: `${member.roleColor}55`,
                    background: `${member.roleColor}14`,
                  }}
                >
                  <span className="role-dot" style={{ background: member.roleColor }} />
                  {member.role}
                </span>
              )}
            </div>
          </div>

          {roleEditor && (
            <div className="profile-section profile-role-editor-section">
              <div className="profile-role-editor-head">
                <span className="profile-label">ROLES</span>
                <span className="profile-role-editor-server">{roleEditor.serverName}</span>
              </div>
              <div className="profile-role-current">
                {assignedRoles.length > 0 ? (
                  assignedRoles.map((role) => (
                    <span
                      key={role.id}
                      className="profile-role-chip"
                      style={{
                        borderColor: `${role.color}66`,
                        background: `${role.color}18`,
                      }}
                    >
                      <span
                        className="profile-role-toggle-icon"
                        style={{ background: role.style?.from ?? role.color }}
                      />
                      {role.style ? (
                        <NameText
                          name={role.name}
                          style={role.style}
                          animate={false}
                          className="profile-role-toggle-name"
                        />
                      ) : (
                        <span className="profile-role-toggle-name" style={{ color: role.color }}>
                          {role.name}
                        </span>
                      )}
                      {role.owner ? (
                        <span className="profile-role-lock" title="Owner role is locked">
                          <Icon name="lock" size={11} />
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="profile-role-remove"
                          title={`Remove ${role.name}`}
                          aria-label={`Remove ${role.name}`}
                          onClick={() => roleEditor.onToggleRole(role.id)}
                        >
                          <Icon name="close" size={11} />
                        </button>
                      )}
                    </span>
                  ))
                ) : (
                  <span className="profile-role-empty">No roles assigned yet</span>
                )}
                <button
                  type="button"
                  className={`profile-role-add ${rolePicker.open ? 'is-open' : ''}`}
                  title="Add a role"
                  aria-label="Add a role"
                  aria-expanded={rolePicker.open}
                  onClick={rolePicker.toggle}
                >
                  <Icon name={rolePicker.open && !rolePicker.closing ? 'close' : 'plus'} size={14} />
                </button>
              </div>

              {rolePicker.open && (
                <div
                  className={`profile-role-picker ${rolePicker.closing ? 'is-closing' : ''}`}
                >
                  <div className="profile-role-picker-head">
                    <span>Choose a role</span>
                    <span>{availableRoles.length} available</span>
                  </div>
                  <div className="profile-role-picker-scroll">
                    {roleEditor.roles.map((role) => {
                      const active = roleEditor.activeRoleIds.includes(role.id)
                      const locked = Boolean(role.owner)
                      return (
                        <button
                          key={role.id}
                          type="button"
                          className={`profile-role-option ${active ? 'is-on' : ''}`}
                          disabled={locked}
                          title={
                            locked
                              ? 'The server owner role is locked'
                              : active
                                ? `Remove ${role.name}`
                                : `Add ${role.name}`
                          }
                          onClick={() => roleEditor.onToggleRole(role.id)}
                        >
                          <span
                            className="profile-role-toggle-icon"
                            style={{ background: role.style?.from ?? role.color }}
                          />
                          {role.style ? (
                            <NameText
                              name={role.name}
                              style={role.style}
                              animate={false}
                              className="profile-role-option-name"
                            />
                          ) : (
                            <span
                              className="profile-role-option-name"
                              style={{ color: role.color }}
                            >
                              {role.name}
                            </span>
                          )}
                          <span className="profile-role-option-mark">
                            {locked ? <Icon name="lock" size={12} /> : active ? <Icon name="check" size={13} /> : <Icon name="plus" size={13} />}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="profile-role-picker-foot">
                    <button
                      type="button"
                      className="text-btn"
                      onClick={rolePicker.hide}
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
              <p className="profile-role-hint">
                {roleEditor.targetUsername === roleEditor.ownerUsername
                  ? 'The owner role is locked. Use + to add or remove other roles.'
                  : 'Use + to pick a role. Changes save instantly.'}
              </p>
            </div>
          )}

          <div className="profile-section">
            <span className="profile-label">MEMBER SINCE</span>
            <p className="profile-about">{member.memberSince ?? 'December 8, 2026'}</p>
          </div>

          {devMode && (
            <div className="profile-section profile-dev-id">
              <span className="profile-label">USER ID · DEV</span>
              <button
                type="button"
                className="profile-id-copy"
                onClick={copyUserId}
                title="Copy permanent user ID"
              >
                <span className="mono">{formatUserId(member.userId ?? '')}</span>
                <Icon name="copy" size={13} />
              </button>
              <p className="profile-role-hint">
                Permanent local identity. It never changes when the username changes.
              </p>
            </div>
          )}

          {games.length > 0 && (
            <div className="profile-section">
              <span className="profile-label">GAMES</span>
              <div className="profile-games">
                {games.map((game) => (
                  <span
                    className="profile-game"
                    key={game.id}
                    style={{ background: game.gradient }}
                    title={game.name}
                  >
                    <span className="profile-game-emoji">{game.emoji}</span>
                    <img
                      className="profile-game-art"
                      src={game.image}
                      alt=""
                      loading="lazy"
                      draggable={false}
                    />
                    <span className="profile-game-name">{game.short}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="profile-actions">
            {member.isSelf ? (
              <button type="button" className="profile-btn profile-btn-primary" onClick={onEdit}>
                <Icon name="edit" size={16} />
                Edit profile
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="profile-btn profile-btn-primary"
                  onClick={() => onMessage?.(member.username)}
                >
                  <Icon name="at" size={16} />
                  Message
                </button>
                <button
                  type="button"
                  className={`profile-btn profile-btn-follow ${followState ? 'is-following' : ''}`}
                  onClick={() => onToggleFollow?.(member.username)}
                  aria-pressed={followState}
                >
                  <Icon name={followState ? 'check' : 'plus'} size={16} />
                  {followState ? 'Following' : 'Follow'}
                </button>
                {friendState === 'friend' && (
                  <button
                    type="button"
                    className="profile-btn profile-btn-danger"
                    onClick={() => onRemoveFriend?.(member.username)}
                  >
                    <Icon name="close" size={16} />
                    Remove friend
                  </button>
                )}
                {friendState === 'outgoing' && (
                  <button
                    type="button"
                    className="profile-btn profile-btn-primary"
                    onClick={() => onCancelFriend?.(member.username)}
                  >
                    <Icon name="close" size={16} />
                    Cancel request
                  </button>
                )}
                {friendState === 'incoming' && (
                  <button
                    type="button"
                    className="profile-btn profile-btn-primary"
                    onClick={() => onAcceptFriend?.(member.username)}
                  >
                    <Icon name="check" size={16} />
                    Accept request
                  </button>
                )}
                {friendState === 'blocked' && (
                  <button
                    type="button"
                    className="profile-btn"
                    onClick={() => onUnblock?.(member.username)}
                  >
                    <Icon name="check" size={16} />
                    Unblock
                  </button>
                )}
                {friendState === 'none' && (
                  <button
                    type="button"
                    className="profile-btn"
                    onClick={() => onFriendRequest?.(member.username)}
                  >
                    <Icon name="plus" size={16} />
                    Friend request
                  </button>
                )}
                <button type="button" className="profile-btn" onClick={copyLink}>
                  <Icon name="link" size={16} />
                  Copy link
                </button>
              </>
            )}
          </div>

          <div className="profile-activities">
            <div className="profile-activities-head">
              <span>ACTIVITIES</span>
              <Icon name="dots" size={16} />
            </div>
            <div className="profile-activities-empty">
              <span className="activities-icon">
                <Icon name="gamepad" size={22} />
              </span>
              <strong>{member.activity ? member.activity : 'No activities'}</strong>
              <p>{member.activity ? 'Playing right now' : 'Games, music, and apps will appear here.'}</p>
            </div>
          </div>
        </div>
        </div>
      </aside>
      {badgeWindow && (
        <ProfileBadgesModal
          badges={badgeViews}
          username={member.username}
          initialBadgeId={badgeWindow}
          onClose={() => setBadgeWindow(null)}
        />
      )}
    </>
  )
}
