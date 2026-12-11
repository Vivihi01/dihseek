import type { Server } from '../types'
import { Icon } from './Icon'
import { ServerIcon } from './ServerIcon'

export function ServerRail({
  servers,
  activeServerId,
  onSelectServer,
  onDiscover,
  onCreateOrJoin,
}: {
  servers: Server[]
  activeServerId: string
  onSelectServer: (serverId: string) => void
  onDiscover: () => void
  onCreateOrJoin: () => void
}) {
  return (
    <aside className="rail" aria-label="Servers">
      {servers.map((server) => {
        const active = server.id === activeServerId
        return (
          <button
            key={server.id}
            type="button"
            className={`rail-server ${active ? 'is-active' : ''} ${server.builtin ? 'is-brand' : ''}`}
            onClick={() => onSelectServer(server.id)}
            title={server.name}
            aria-label={`${server.name}${active ? ' — current server' : ''}`}
            aria-current={active ? 'true' : undefined}
          >
            <ServerIcon server={server} size={42} className="rail-server-icon" />
            <span className={`rail-pill ${active ? 'is-on' : ''}`} />
          </button>
        )
      })}

      <div className="rail-sep" />

      <button
        type="button"
        className="rail-server rail-action"
        onClick={onCreateOrJoin}
        title="Create or join a server"
        aria-label="Create or join a server"
      >
        <Icon name="plus" size={21} />
      </button>

      <div className="rail-spacer" />

      <button
        type="button"
        className="rail-server rail-action"
        onClick={onDiscover}
        title="Discover servers"
        aria-label="Discover servers"
      >
        <Icon name="compass" size={20} />
      </button>
    </aside>
  )
}
