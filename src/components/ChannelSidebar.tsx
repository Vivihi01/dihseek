import { useEffect, useState } from 'react'
import { isVideoSrc } from '../media'
import { useMediaSrc } from '../mediaStore'
import { channelPermission, highestRole } from '../servers'
import type { Channel, Profile, Server, ServerRole, VoiceParticipant } from '../types'
import { Icon } from './Icon'
import { Avatar, BannerVideo, NameText } from './ui'

const BANNER_FLAKES = Array.from({ length: 10 }, (_, index) => ({
  left: (index * 37 + 9) % 100,
  size: 1.6 + ((index * 5) % 7) * 0.28,
  delay: -((index * 0.83) % 6.5),
  duration: 5.4 + ((index * 1.13) % 3.4),
  drift: ((index * 17) % 26) - 13,
  opacity: 0.4 + ((index * 3) % 5) * 0.08,
}))

function formatVoiceTime(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = seconds % 60
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
    : `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

/* Scalloped rosette outline for the verified seal. */
const VERIFIED_SEAL_PATH = (() => {
  const lobes = 10
  const valleyRadius = 9.3
  const lobeRadius = 3.15
  const step = (Math.PI * 2) / lobes
  const point = (index: number) => {
    const angle = -Math.PI / 2 + index * step
    return `${(12 + valleyRadius * Math.cos(angle)).toFixed(2)} ${(
      12 +
      valleyRadius * Math.sin(angle)
    ).toFixed(2)}`
  }
  let path = `M${point(0)}`
  for (let index = 1; index <= lobes; index += 1) {
    path += `A${lobeRadius} ${lobeRadius} 0 0 1 ${point(index)}`
  }
  return `${path}Z`
})()

function VerifiedSeal() {
  return (
    <span className="server-banner-check" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        <path d={VERIFIED_SEAL_PATH} fill="#5865f2" />
        <path
          d="M7.4 12.1l2.8 2.9 6.3-6.4"
          fill="none"
          stroke="#14151f"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

export function ChannelSidebar({
  server,
  profile,
  selfRole,
  activeChannel,
  onSelectChannel,
  onOpenServers,
  muted = false,
  deafened = false,
  onToggleMute,
  onToggleDeafen,
  voiceChannel,
  voiceServerId,
  voiceParticipants = [],
  voiceStartedAt = null,
  voiceLevel = 0,
  onLeaveVoice,
  canManage = false,
  onOpenChannelSettings,
}: {
  server: Server
  profile: Profile
  selfRole?: ServerRole
  activeChannel: string
  onSelectChannel: (channel: Channel) => void
  onOpenServers: () => void
  muted?: boolean
  deafened?: boolean
  onToggleMute?: () => void
  onToggleDeafen?: () => void
  voiceChannel?: Channel
  voiceServerId?: string
  voiceParticipants?: VoiceParticipant[]
  voiceStartedAt?: number | null
  voiceLevel?: number
  onLeaveVoice?: () => void
  canManage?: boolean
  onOpenChannelSettings?: (channel: Channel) => void
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [voiceClock, setVoiceClock] = useState(0)
  const serverIcon = useMediaSrc(server.icon)
  const serverBanner = useMediaSrc(server.banner)
  const hasCustomBanner = Boolean(server.banner)
  const customImage = server.banner && !isVideoSrc(server.banner) ? serverBanner : undefined
  // The call panel is global, but only the matching server may highlight its
  // channel row. Channel ids are only unique inside one server.
  const voiceConnectedHere = Boolean(voiceChannel && voiceServerId === server.id)
  const voiceSpeaking =
    voiceConnectedHere &&
    (voiceParticipants.some((participant) => participant.speaking && !participant.muted) ||
      (!muted && voiceLevel >= 10))

  useEffect(() => {
    if (!voiceConnectedHere || !voiceStartedAt) {
      setVoiceClock(0)
      return
    }
    const tick = () =>
      setVoiceClock(Math.max(0, Math.floor((Date.now() - voiceStartedAt) / 1000)))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [voiceConnectedHere, voiceStartedAt])

  return (
    <aside className="channels" aria-label="Channels">
      <button
        type="button"
        className={`server-banner ${server.builtin ? 'is-official' : hasCustomBanner ? 'has-banner' : 'is-plain'}`}
        onClick={onOpenServers}
        title="Server menu"
      >
        {server.builtin ? (
          <>
            <span className="server-banner-snow" aria-hidden="true">
              {BANNER_FLAKES.map((flake, index) => (
                <span
                  key={index}
                  className="server-banner-snowflake"
                  style={{
                    left: `${flake.left}%`,
                    width: flake.size,
                    height: flake.size,
                    opacity: flake.opacity,
                    animationDelay: `${flake.delay}s`,
                    animationDuration: `${flake.duration}s`,
                    ['--drift' as string]: `${flake.drift}px`,
                  }}
                />
              ))}
            </span>
            <span className="server-banner-drift" aria-hidden="true" />
            <span className="server-banner-bottom is-official">
              <VerifiedSeal />
              <span className="server-banner-name">{server.name}</span>
              <Icon name="chevronDown" size={15} className="server-banner-chevron" />
            </span>
          </>
        ) : (
          <>
            {customImage && (
              <span
                className="server-banner-image"
                style={{ backgroundImage: `url(${customImage})` }}
                aria-hidden="true"
              />
            )}
            {isVideoSrc(server.banner) && <BannerVideo src={server.banner} />}
            {!hasCustomBanner &&
              (serverIcon ? (
                <img src={serverIcon} alt="" className="server-banner-art-img" draggable={false} />
              ) : (
                <span className="server-banner-art">{server.glyph || server.name.charAt(0)}</span>
              ))}
            <span className="server-banner-glow" />
            <span className="server-banner-sub">dihseek.app</span>
            <span className="server-banner-bottom">
              <span className="server-banner-name">{server.name}</span>
              <Icon name="chevronDown" size={15} className="server-banner-chevron" />
            </span>
            <span className="server-banner-badge">{server.tag.slice(0, 8)}</span>
          </>
        )}
      </button>

      <div className="channel-scroll">
        {server.categories.map((category) => {
          const isCollapsed = collapsed[category.id]
          return (
            <div key={category.id} className="category">
              <button
                type="button"
                className="category-head"
                onClick={() => setCollapsed((prev) => ({ ...prev, [category.id]: !prev[category.id] }))}
                aria-expanded={!isCollapsed}
              >
                <Icon
                  name="chevronDown"
                  size={12}
                  className={`category-chevron ${isCollapsed ? 'is-collapsed' : ''}`}
                />
                <span>{category.label}</span>
              </button>
              {!isCollapsed && (
                <div className="channel-list">
                  {category.channels.map((channel) => {
                    const kind = channel.kind ?? 'text'
                    const canView = channelPermission(
                      server,
                      channel,
                      profile.username,
                      'view',
                    )
                    const canEdit =
                      canManage ||
                      channelPermission(server, channel, profile.username, 'manageChannel') ||
                      channelPermission(server, channel, profile.username, 'managePermissions')
                    const connectedMembers =
                      voiceConnectedHere && voiceChannel?.id === channel.id
                        ? voiceParticipants
                        : []
                    return (
                      <div className="channel-entry" key={channel.id}>
                        <div
                          className={`channel-row ${
                            activeChannel === channel.id ? 'is-active' : ''
                          }`}
                        >
                          <button
                            type="button"
                            className={`channel ${activeChannel === channel.id ? 'is-active' : ''} ${
                              voiceConnectedHere && voiceChannel?.id === channel.id
                                ? 'is-voice-connected'
                                : ''
                            } ${canView ? '' : 'is-locked'}`}
                            onClick={() => onSelectChannel(channel)}
                            title={canView ? undefined : 'You do not have permission to view this channel'}
                          >
                            <span className="channel-emoji">{channel.emoji}</span>
                            <span className={`channel-kind-mark is-${kind}`} aria-hidden="true">
                              {kind === 'voice' ? (
                                <Icon name="volume" size={13} />
                              ) : kind === 'post' ? (
                                <Icon name="fileText" size={13} />
                              ) : (
                                '#'
                              )}
                            </span>
                            <span className="channel-label">{channel.label}</span>
                            {!canView ? (
                              <span className="channel-locked-mark" title="No access">
                                <Icon name="lock" size={11} />
                              </span>
                            ) : connectedMembers.length > 0 ? (
                              <span className="channel-voice-meta">
                                {voiceSpeaking ? (
                                  <span className="channel-voice-bars" aria-hidden="true">
                                    <span />
                                    <span />
                                    <span />
                                  </span>
                                ) : (
                                  <span className="channel-voice-time">
                                    {formatVoiceTime(voiceClock)}
                                  </span>
                                )}
                              </span>
                            ) : null}
                          </button>
                          {canEdit && onOpenChannelSettings && (
                            <button
                              type="button"
                              className="channel-settings-btn"
                              onClick={() => onOpenChannelSettings(channel)}
                              title={`Channel settings for #${channel.label}`}
                              aria-label={`Open settings for #${channel.label}`}
                            >
                              <Icon name="settings" size={12} />
                            </button>
                          )}
                        </div>
                        {kind === 'voice' && connectedMembers.length > 0 && (
                          <div
                            className="channel-voice-members"
                            role="list"
                            aria-label={`${channel.label} voice participants`}
                          >
                            {connectedMembers.map((participant) => {
                              const member = server.members.find(
                                (entry) => entry.username === participant.username,
                              )
                              const role = member ? highestRole(server, member) : undefined
                              return (
                                <div
                                  className={`channel-voice-member ${
                                    participant.isSelf ? 'is-self' : ''
                                  } ${participant.speaking ? 'is-speaking' : ''} ${
                                    participant.muted ? 'is-muted' : ''
                                  }`}
                                  key={participant.peerId}
                                  role="listitem"
                                >
                                  <span className="channel-voice-avatar">
                                    <Avatar
                                      name={participant.name}
                                      hue={participant.hue}
                                      src={participant.avatar}
                                      size={22}
                                      isSelf={participant.isSelf}
                                      frame={participant.avatarFrame}
                                    />
                                  </span>
                                  <span
                                    className="channel-voice-name"
                                    style={role ? { color: role.color } : undefined}
                                    title={participant.username}
                                  >
                                    {participant.name}
                                  </span>
                                  {role && (
                                    <span className="channel-voice-role" title={role.name}>
                                      {role.name}
                                    </span>
                                  )}
                                  {participant.sharing && (
                                    <span className="channel-voice-live">LIVE</span>
                                  )}
                                  <span className="channel-voice-icons">
                                    {participant.deafened && (
                                      <Icon name="headphonesOff" size={11} />
                                    )}
                                    {participant.muted && <Icon name="micOff" size={11} />}
                                  </span>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )

                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {voiceConnectedHere && voiceChannel && (
        <div className="voice-call-card" role="region" aria-label="Voice connected">
          <div className="voice-call-top">
            <span
              className={`voice-call-indicator ${!muted && voiceLevel > 6 ? 'is-live' : ''}`}
              aria-hidden="true"
            >
              <span />
              <span />
              <span />
            </span>
            <span className="voice-call-copy">
              <span className="voice-call-eyebrow">VOICE CONNECTED</span>
              <strong>{voiceChannel.label}</strong>
              <span>{server.name}</span>
            </span>
            <button
              type="button"
              className="voice-call-leave"
              onClick={onLeaveVoice}
              title="Disconnect voice"
              aria-label="Disconnect voice"
            >
              <Icon name="logout" size={15} />
            </button>
          </div>
          <div className="voice-call-level" aria-hidden="true">
            <span style={{ width: `${muted ? 0 : Math.max(3, voiceLevel)}%` }} />
          </div>
        </div>
      )}

      <div className="channel-user">
        <span className="channel-user-avatar">
          <Avatar
            name={profile.displayName}
            src={profile.avatar || undefined}
            size={32}
            status={profile.status}
            showStatus
            isSelf
            frame={profile.avatarFrame}
          />
        </span>
        <span className="channel-user-meta">
          {selfRole?.style ? (
            <NameText
              name={profile.displayName}
              style={selfRole.style}
              animate={Boolean(selfRole.style.animate)}
            />
          ) : (
            <span style={{ color: selfRole?.color ?? '#ffffff' }}>
              {profile.displayName}
            </span>
          )}
          <span className="channel-user-tag">@{profile.username}</span>
          {selfRole && (
            <span
              className="channel-user-role"
              title={`${server.name} · ${selfRole.name}`}
            >
              <span
                className="channel-user-role-dot"
                style={{ background: selfRole.style?.from ?? selfRole.color }}
              />
              {selfRole.style ? (
                <NameText
                  name={selfRole.name}
                  style={selfRole.style}
                  animate={selfRole.style.animate}
                />
              ) : (
                <span style={{ color: selfRole.color }}>{selfRole.name}</span>
              )}
            </span>
          )}
        </span>
        <span className="channel-user-icons">
          <button
            type="button"
            className={`channel-user-icon-btn ${
              voiceChannel && muted ? 'is-off' : ''
            } ${voiceChannel ? '' : 'is-idle'}`}
            onClick={onToggleMute}
            title={
              voiceChannel
                ? muted
                  ? 'Unmute microphone'
                  : 'Mute microphone'
                : 'Voice chat is only available in voice channels'
            }
            aria-label={
              voiceChannel
                ? muted
                  ? 'Unmute microphone'
                  : 'Mute microphone'
                : 'Voice chat is only available in voice channels'
            }
            aria-pressed={voiceChannel ? muted : undefined}
          >
            <Icon name={voiceChannel && muted ? 'micOff' : 'mic'} size={15} />
          </button>
          <button
            type="button"
            className={`channel-user-icon-btn ${
              voiceChannel && deafened ? 'is-off' : ''
            } ${voiceChannel ? '' : 'is-idle'}`}
            onClick={onToggleDeafen}
            title={
              voiceChannel
                ? deafened
                  ? 'Unmute headphones'
                  : 'Mute headphones'
                : 'Voice chat is only available in voice channels'
            }
            aria-label={
              voiceChannel
                ? deafened
                  ? 'Unmute headphones'
                  : 'Mute headphones'
                : 'Voice chat is only available in voice channels'
            }
            aria-pressed={voiceChannel ? deafened : undefined}
          >
            <Icon
              name={voiceChannel && deafened ? 'headphonesOff' : 'headphones'}
              size={15}
            />
          </button>
        </span>
      </div>
    </aside>
  )
}
