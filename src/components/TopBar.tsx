import type { Member, Profile, Server, ViewId } from '../types'
import { Icon, type IconName } from './Icon'
import { LogoMark } from './Logo'
import { Avatar, HoverButton, MemberName, NameText } from './ui'

function TopAction({
  icon,
  label,
  onClick,
  dot = false,
  className = '',
}: {
  icon: IconName
  label: string
  onClick?: () => void
  dot?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      className={`top-action ${className}`.trim()}
      onClick={onClick}
      title={label}
      aria-label={label}
    >
      <span className="top-action-icon">
        <Icon name={icon} size={18} />
      </span>
      <span className="top-action-label">{label}</span>
      {dot && <span className="icon-btn-dot" />}
    </button>
  )
}

export function TitleBar() {
  return (
    <div className="titlebar">
      <div className="titlebar-center">
        <LogoMark size={17} className="titlebar-mark" />
        <span>DihSeek | 2026</span>
      </div>
      <div className="window-controls" aria-hidden="true">
        <span className="wc wc-min" />
        <span className="wc wc-max" />
        <span className="wc wc-close" />
      </div>
    </div>
  )
}

type TopBarProps = {
  view: ViewId
  onView: (view: ViewId) => void
  profile: Profile
  selfMember: Member
  server: Server
  notificationCount: number
  onOpenSettings: () => void
  onOpenServerMenu: () => void
  onOpenSelf: () => void
  onOpenRewards: () => void
  onOpenShop: () => void
  onNotify: (text: string) => void
}

const TABS: { id: ViewId; label: string; icon: 'globe' | 'users' | 'shield' }[] = [
  { id: 'community', label: 'Community', icon: 'globe' },
  { id: 'friends', label: 'Friends', icon: 'users' },
  { id: 'teammates', label: 'Teammates', icon: 'shield' },
]

export function TopBar({
  view,
  onView,
  profile,
  selfMember,
  server,
  notificationCount,
  onOpenSettings,
  onOpenServerMenu,
  onOpenSelf,
  onOpenRewards,
  onOpenShop,
  onNotify,
}: TopBarProps) {
  const copyInvite = () => {
    const link = `https://dihseek.app/invite/${server.inviteCode}`
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(link).then(
        () => onNotify('Invite link copied to clipboard'),
        () => onNotify(link),
      )
    } else {
      onNotify(link)
    }
  }

  return (
    <header className="topbar">
      <button
        type="button"
        className="topbar-wordmark"
        onClick={onOpenServerMenu}
        title={`${server.name} — your servers`}
        aria-label={`${server.name} — your servers`}
      >
        <LogoMark size={26} className="topbar-wordmark-mark" />
        <span className="topbar-wordmark-text">
          <span className="topbar-wordmark-dih">Dih</span>
          <span className="topbar-wordmark-seek">Seek</span>
        </span>
      </button>

      <div className="topbar-divider" />

      <nav className="tabs" aria-label="Views">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab ${view === tab.id ? 'is-active' : ''}`}
            onClick={() => onView(tab.id)}
          >
            <span className="tab-icon">
              <Icon name={tab.icon} size={16} />
            </span>
            <span>{tab.label}</span>
            {tab.id === 'community' && notificationCount > 0 && (
              <span
                className="tab-count"
                title={`${notificationCount} notification${notificationCount === 1 ? '' : 's'} in ${server.name}`}
              >
                {notificationCount > 99 ? '99+' : notificationCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="topbar-spacer" />

      <HoverButton type="button" className="invite-btn" onClick={copyInvite} hoverTextColor="#ffffff">
        Invite
      </HoverButton>

      <div className="topbar-actions">
        <TopAction
          icon="refresh"
          label="Refresh"
          className="top-action-refresh"
          onClick={() => onNotify('Everything is up to date')}
        />
        <TopAction
          icon="crown"
          label="Boosts"
          onClick={() => onNotify(`${server.name} — 0 boosts, level 0`)}
        />
        <TopAction icon="cart" label="Shop" onClick={onOpenShop} />
        <TopAction icon="gift" label="Rewards" onClick={onOpenRewards} dot />
        <TopAction
          icon="bell"
          label="Notifications"
          onClick={() =>
            onNotify(
              notificationCount > 0
                ? `${notificationCount} notification${notificationCount === 1 ? '' : 's'} — mentions, replies and reactions only`
                : 'You are all caught up',
            )
          }
        />
        <TopAction
          icon="settings"
          label="Settings"
          onClick={onOpenSettings}
          className="top-action-settings"
        />
      </div>

      <button type="button" className="user-chip" onClick={onOpenSelf} title="Your profile">
        <Avatar
          name={profile.displayName}
          hue={selfMember.hue}
          src={profile.avatar || undefined}
          size={32}
          status={profile.status}
          showStatus
          isSelf
          frame={profile.avatarFrame}
        />
        <span className="user-chip-meta">
          {view === 'community' ? (
            <MemberName member={selfMember} className="user-chip-name" />
          ) : (
            <NameText
              name={profile.displayName}
              style={profile.nameStyle}
              animate={profile.nameStyle.animate && Boolean(profile.premium)}
              className="user-chip-name"
            />
          )}
        </span>
      </button>

    </header>
  )
}
