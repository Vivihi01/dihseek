import { useMotionClose } from '../motion'
import type { Server } from '../types'
import { Icon } from './Icon'
import { ServerIcon } from './ServerIcon'

export function ServerMenu({
  servers,
  activeServerId,
  canManage,
  canLeave,
  onSelectServer,
  onOpenSettings,
  onLeave,
  onDiscover,
  onCreate,
  onJoin,
  onClose,
}: {
  servers: Server[]
  activeServerId: string
  canManage: boolean
  canLeave: boolean
  onSelectServer: (serverId: string) => void
  onOpenSettings: () => void
  onLeave: () => void
  onDiscover: () => void
  onCreate: () => void
  onJoin: () => void
  onClose: () => void
}) {
  const active = servers.find((server) => server.id === activeServerId)
  const { closing, requestClose } = useMotionClose(onClose)

  return (
    <>
      <div
        className={`menu-scrim ${closing ? 'is-closing' : ''}`}
        onClick={requestClose}
        aria-hidden="true"
      />
      <div
        className={`server-menu ${closing ? 'is-closing' : ''}`}
        role="dialog"
        aria-label="Your servers"
      >
        <div className="server-menu-head">
          <span>Your servers</span>
          <span className="server-menu-count">{servers.length}</span>
        </div>
        <div className="server-menu-label">YOUR SERVERS</div>
        <div className="server-menu-list">
          {servers.map((server) => {
            const isActive = server.id === activeServerId
            return (
              <button
                key={server.id}
                type="button"
                className={`server-menu-row ${isActive ? 'is-active' : ''}`}
                onClick={() => {
                  if (isActive) {
                    requestClose()
                    return
                  }
                  onSelectServer(server.id)
                  requestClose()
                }}
              >
                <ServerIcon server={server} size={34} className="server-menu-icon" />
                <span className="server-menu-copy">
                  <span className="server-menu-name">{server.name}</span>
                  <span className="server-menu-sub">
                    {server.members.length} member{server.members.length === 1 ? '' : 's'} ·{' '}
                    {server.tag}
                  </span>
                </span>
                {isActive && <span className="server-menu-check">✓</span>}
              </button>
            )
          })}
        </div>

        <div className="server-menu-actions">
          <button
            type="button"
            className="server-menu-action"
            onClick={() => {
              requestClose()
              onDiscover()
            }}
          >
            <Icon name="compass" size={18} />
            Discover
            <Icon name="chevronRight" size={15} className="server-action-chevron" />
          </button>
          <button
            type="button"
            className="server-menu-action"
            onClick={() => {
              requestClose()
              onCreate()
            }}
          >
            <Icon name="plus" size={18} />
            Create server
          </button>
          <button
            type="button"
            className="server-menu-action"
            onClick={() => {
              requestClose()
              onJoin()
            }}
          >
            <Icon name="link" size={18} />
            Join server
          </button>
          {canManage && active && (
            <button
              type="button"
              className="server-menu-action"
              onClick={() => {
                requestClose()
                onOpenSettings()
              }}
            >
              <Icon name="settings" size={18} />
              Server settings
              <span className="server-action-target">{active.name}</span>
            </button>
          )}
          {canLeave && active && (
            <button
              type="button"
              className="server-menu-action is-danger"
              onClick={() => {
                if (window.confirm(`Leave ${active.name}?`)) {
                  requestClose()
                  onLeave()
                }
              }}
            >
              <Icon name="logout" size={18} />
              Leave server
              <span className="server-action-target">{active.name}</span>
            </button>
          )}
        </div>
      </div>
    </>
  )
}
