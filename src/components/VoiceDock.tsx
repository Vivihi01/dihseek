import type { VoiceParticipant } from '../types'
import { Icon } from './Icon'
import { Avatar } from './ui'

export function VoiceDock({
  serverName,
  channelLabel,
  participants,
  muted,
  deafened,
  level,
  sharing,
  chatOpen,
  canShare,
  screenShareSupported,
  onToggleMute,
  onToggleDeafen,
  onToggleShare,
  onToggleChat,
  onLeave,
}: {
  serverName: string
  channelLabel: string
  participants: VoiceParticipant[]
  muted: boolean
  deafened: boolean
  level: number
  sharing: boolean
  chatOpen: boolean
  canShare: boolean
  screenShareSupported: boolean
  onToggleMute: () => void
  onToggleDeafen: () => void
  onToggleShare: () => void
  onToggleChat: () => void
  onLeave: () => void
}) {
  const visible = participants.slice(0, 4)
  return (
    <div className="voice-dock" role="region" aria-label="Voice connected">
      <button
        type="button"
        className="voice-dock-main"
        onClick={onToggleChat}
        title={chatOpen ? 'Hide channel chat' : 'Open channel chat'}
      >
        <span className={`voice-dock-signal ${!muted && level > 6 ? 'is-live' : ''}`} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span className="voice-dock-copy">
          <span className="voice-dock-eyebrow">VOICE CONNECTED</span>
          <strong>{channelLabel}</strong>
          <span>{serverName}</span>
        </span>
      </button>

      <div className="voice-dock-people" aria-label={`${participants.length} connected`}>
        {visible.map((participant) => (
          <span className="voice-dock-person" key={participant.peerId}>
            <Avatar
              name={participant.name}
              hue={participant.hue}
              src={participant.avatar}
              size={30}
              isSelf={participant.isSelf}
              frame={participant.avatarFrame}
            />
            <span className="voice-dock-badges">
              {participant.muted && <Icon name="micOff" size={10} />}
              {participant.deafened && <Icon name="headphonesOff" size={10} />}
            </span>
          </span>
        ))}
        {participants.length > visible.length && (
          <span className="voice-dock-more">+{participants.length - visible.length}</span>
        )}
      </div>

      <div className="voice-dock-actions">
        <button
          type="button"
          className={`voice-dock-btn ${chatOpen ? 'is-active' : ''}`}
          onClick={onToggleChat}
          title={chatOpen ? 'Hide channel chat' : 'Open channel chat'}
          aria-label={chatOpen ? 'Hide channel chat' : 'Open channel chat'}
        >
          <Icon name="hash" size={16} />
        </button>
        <button
          type="button"
          className={`voice-dock-btn ${sharing ? 'is-live' : ''}`}
          onClick={onToggleShare}
          disabled={!screenShareSupported || !canShare}
          title={
            !screenShareSupported
              ? 'Screen sharing is not supported in this browser'
              : !canShare
                ? 'Your role cannot share video here'
                : sharing
                  ? 'Stop screen share'
                  : 'Share your screen'
          }
          aria-label={sharing ? 'Stop screen share' : 'Share your screen'}
        >
          <Icon name={sharing ? 'close' : 'monitor'} size={16} />
        </button>
        <button
          type="button"
          className={`voice-dock-btn ${deafened ? 'is-warning' : ''}`}
          onClick={onToggleDeafen}
          title={deafened ? 'Undeafen' : 'Deafen'}
          aria-label={deafened ? 'Undeafen' : 'Deafen'}
        >
          <Icon name={deafened ? 'headphonesOff' : 'headphones'} size={16} />
        </button>
        <button
          type="button"
          className={`voice-dock-btn ${muted ? 'is-warning' : ''}`}
          onClick={onToggleMute}
          title={muted ? 'Unmute microphone' : 'Mute microphone'}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
        >
          <Icon name={muted ? 'micOff' : 'mic'} size={16} />
        </button>
        <button
          type="button"
          className="voice-dock-btn is-danger"
          onClick={onLeave}
          title="Disconnect voice"
          aria-label="Disconnect voice"
        >
          <Icon name="logout" size={16} />
        </button>
      </div>
    </div>
  )
}
