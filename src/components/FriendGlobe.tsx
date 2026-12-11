import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { shouldReduceMotion } from '../motion'
import type { AvatarFrameId, NameStyle, StatusId } from '../types'
import { Icon } from './Icon'
import { Avatar, GradientButton, NameText, StatusDot } from './ui'

export type FriendGlobeEntry = {
  username: string
  displayName: string
  avatar?: string
  avatarFrame?: AvatarFrameId
  status: StatusId
  nameStyle?: NameStyle
  premium: boolean
  lastMessage: string
  lastMessageTime: string
  messageCount: number
  voiceSeconds: number
  mutualServers: number
  memberSince?: string
  spotify?: string
}

const STATUS_LABELS: Record<StatusId, string> = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do not disturb',
  offline: 'Offline',
}

const SPHERE_RADIUS = 0.345
const DRAG_SENSITIVITY = 0.0062
const AUTO_ROTATE_SPEED = 0.14
const INERTIA_DECAY = 3.1
const MAX_SPIN = 5

type SpherePoint = {
  theta: number
  phi: number
}

type DragState = {
  pointerId: number
  lastX: number
  lastY: number
  lastTime: number
  moved: boolean
}

function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function buildSpherePoints(friends: FriendGlobeEntry[]): SpherePoint[] {
  const count = friends.length
  if (count === 0) return []
  if (count === 1) return [{ theta: Math.PI / 2, phi: Math.PI / 2 }]

  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  return friends.map((friend, index) => {
    const y = Math.max(-0.88, Math.min(0.88, 1 - (2 * (index + 0.5)) / count))
    const jitter = ((hashString(friend.username) % 997) / 997 - 0.5) * 0.8
    return {
      theta: goldenAngle * index + jitter,
      phi: Math.acos(y),
    }
  })
}

function projectPoint(point: SpherePoint, rotationX: number, rotationY: number) {
  const sinPhi = Math.sin(point.phi)
  const x0 = sinPhi * Math.cos(point.theta)
  const y0 = Math.cos(point.phi)
  const z0 = sinPhi * Math.sin(point.theta)

  const cosY = Math.cos(rotationY)
  const sinY = Math.sin(rotationY)
  const x1 = x0 * cosY + z0 * sinY
  const z1 = -x0 * sinY + z0 * cosY

  const cosX = Math.cos(rotationX)
  const sinX = Math.sin(rotationX)
  const y2 = y0 * cosX - z1 * sinX
  const z2 = y0 * sinX + z1 * cosX

  return { x: x1, y: y2, z: z2 }
}

function formatVoiceTime(seconds: number): string {
  if (seconds <= 0) return 'None yet'
  if (seconds < 60) return `${Math.round(seconds)}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`
}

export function FriendGlobe({
  friends,
  reduceMotion = false,
  onOpenDm,
  onOpenAccount,
}: {
  friends: FriendGlobeEntry[]
  reduceMotion?: boolean
  onOpenDm: (username: string) => void
  onOpenAccount: (username: string) => void
}) {
  const [hovered, setHovered] = useState<string | null>(null)
  const [inView, setInView] = useState(true)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>())
  const rotationRef = useRef({ x: 0.18, y: -0.55 })
  const velocityRef = useRef({ x: 0, y: 0 })
  const hoveredRef = useRef<string | null>(null)
  const hoverAmounts = useRef(new Map<string, number>())
  const dragRef = useRef<DragState | null>(null)
  const suppressClickRef = useRef(false)
  const suppressClickTimerRef = useRef<number | null>(null)
  const dragCleanupRef = useRef<(() => void) | null>(null)
  const hoverIntentRef = useRef<{ username: string; timer: number } | null>(null)

  const points = useMemo(() => buildSpherePoints(friends), [friends])
  const hoveredFriend = friends.find((friend) => friend.username === hovered) ?? null
  const onlineCount = friends.filter((friend) => friend.status === 'online').length

  const cancelHoverIntent = (username?: string) => {
    const pending = hoverIntentRef.current
    if (!pending || (username && pending.username !== username)) return
    window.clearTimeout(pending.timer)
    hoverIntentRef.current = null
  }

  const setHoveredFriend = (username: string | null) => {
    cancelHoverIntent()
    if (username) {
      velocityRef.current.x = 0
      velocityRef.current.y = 0
    }
    hoveredRef.current = username
    setHovered((current) => (current === username ? current : username))
  }

  /*
   * Moving from an avatar to the side inspector can cross other avatars.
   * Wait briefly before switching so the details do not change on the way.
   */
  const scheduleHoverFriend = (username: string) => {
    if (dragRef.current) return
    cancelHoverIntent()
    hoverIntentRef.current = {
      username,
      timer: window.setTimeout(() => {
        hoverIntentRef.current = null
        setHoveredFriend(username)
      }, 160),
    }
  }

  useEffect(() => {
    if (friends.length === 0) {
      setInView(true)
      return
    }
    const stage = stageRef.current
    if (!stage || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => setInView(Boolean(entries[0]?.isIntersecting)),
      { threshold: 0.05 },
    )
    observer.observe(stage)
    return () => observer.disconnect()
  }, [friends.length])

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.()
      dragCleanupRef.current = null
      cancelHoverIntent()
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (hoveredRef.current && friends.some((friend) => friend.username === hoveredRef.current)) {
      return
    }
    if (!hoveredRef.current) return
    hoveredRef.current = null
    setHovered(null)
  }, [friends])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage || !inView || friends.length === 0) return

    const calm = reduceMotion || shouldReduceMotion()
    let frame = 0
    let last = performance.now()

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now

      const rotation = rotationRef.current
      const velocity = velocityRef.current
      const dragging = dragRef.current

      if (!dragging) {
        if (!calm && !hoveredRef.current) rotation.y += AUTO_ROTATE_SPEED * dt
        rotation.x += velocity.x * dt
        rotation.y += velocity.y * dt
        const decay = calm ? 0 : Math.exp(-INERTIA_DECAY * dt)
        velocity.x *= decay
        velocity.y *= decay
        if (Math.abs(velocity.x) < 0.002) velocity.x = 0
        if (Math.abs(velocity.y) < 0.002) velocity.y = 0
      }

      const width = stage.clientWidth
      const height = stage.clientHeight
      const radius = Math.min(width, height) * SPHERE_RADIUS
      const crowdScale = Math.min(1.04, Math.max(0.7, Math.min(width, height) / 390))

      for (let index = 0; index < friends.length; index += 1) {
        const friend = friends[index]
        const point = points[index]
        const node = nodeRefs.current.get(friend.username)
        if (!node || !point) continue

        const world = projectPoint(point, rotation.x, rotation.y)
        const depth = (world.z + 1) / 2
        const target = hoveredRef.current === friend.username ? 1 : 0
        const previous = hoverAmounts.current.get(friend.username) ?? 0
        const amount = calm ? target : previous + (target - previous) * Math.min(1, dt * 16)
        hoverAmounts.current.set(friend.username, amount)

        const scale = (0.6 + depth * 0.4) * crowdScale * (1 + amount * 0.18)
        node.style.transform = `translate(-50%, -50%) translate3d(${(world.x * radius).toFixed(
          2,
        )}px, ${(world.y * radius).toFixed(2)}px, 0) scale(${scale.toFixed(3)})`
        node.style.opacity = (0.32 + depth * 0.68).toFixed(3)
        node.style.zIndex = String(200 + Math.round(world.z * 100))
      }

      frame = window.requestAnimationFrame(renderFrame)
    }

    frame = window.requestAnimationFrame(renderFrame)
    return () => window.cancelAnimationFrame(frame)
  }, [friends, inView, points, reduceMotion])

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const stage = stageRef.current
    if (!stage) return

    suppressClickRef.current = false
    cancelHoverIntent()
    velocityRef.current.x = 0
    velocityRef.current.y = 0
    dragRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: performance.now(),
      moved: false,
    }
    stage.classList.add('is-dragging')

    const finish = () => {
      const drag = dragRef.current
      if (!drag) return
      if (drag.moved) {
        suppressClickRef.current = true
        if (suppressClickTimerRef.current !== null) {
          window.clearTimeout(suppressClickTimerRef.current)
        }
        // Reset after the click that follows pointerup, so a later real click
        // is never swallowed by an older drag.
        suppressClickTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false
          suppressClickTimerRef.current = null
        }, 0)
      }
      dragRef.current = null
      stage.classList.remove('is-dragging')
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      dragCleanupRef.current = null
    }

    const onMove = (nativeEvent: PointerEvent) => {
      const drag = dragRef.current
      if (!drag || nativeEvent.pointerId !== drag.pointerId) return
      const deltaX = nativeEvent.clientX - drag.lastX
      const deltaY = nativeEvent.clientY - drag.lastY
      if (!drag.moved) {
        if (Math.abs(deltaX) + Math.abs(deltaY) < 4) return
        drag.moved = true
        drag.lastX = nativeEvent.clientX
        drag.lastY = nativeEvent.clientY
        drag.lastTime = performance.now()
        return
      }

      const now = performance.now()
      const dt = Math.max(0.008, (now - drag.lastTime) / 1000)
      const yaw = deltaX * DRAG_SENSITIVITY
      const pitch = -deltaY * DRAG_SENSITIVITY
      rotationRef.current.y += yaw
      rotationRef.current.x += pitch
      velocityRef.current.y = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, yaw / dt))
      velocityRef.current.x = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, pitch / dt))
      drag.lastX = nativeEvent.clientX
      drag.lastY = nativeEvent.clientY
      drag.lastTime = now
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    dragCleanupRef.current = finish
  }

  const handlePanelLeave = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return
    const next = event.relatedTarget instanceof Node ? event.relatedTarget : null
    if (next && event.currentTarget.contains(next)) return
    const active = document.activeElement
    if (active && event.currentTarget.contains(active)) return
    setHoveredFriend(null)
  }

  const openConversation = (username: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    onOpenDm(username)
  }

  return (
    <section
      className="friend-globe"
      aria-label="Friend globe"
      onPointerLeave={handlePanelLeave}
    >
      <header className="friend-globe-head">
        <div className="friend-globe-heading">
          <span className="friend-globe-heading-icon">
            <Icon name="globe" size={18} />
          </span>
          <div>
            <h3>Friend Globe</h3>
            <p>Every friend you add appears in orbit. Hover one to see the details.</p>
          </div>
        </div>
        <span className="friend-globe-count">
          <span>{friends.length} {friends.length === 1 ? 'friend' : 'friends'}</span>
          {friends.length > 0 && (
            <>
              <span className="friend-globe-online-dot" />
              <span>{onlineCount} online</span>
            </>
          )}
        </span>
      </header>

      {friends.length === 0 ? (
        <div className="friend-globe-empty">
          <span className="friend-globe-empty-orbit" aria-hidden="true" />
          <span className="friend-globe-empty-icon">
            <Icon name="globe" size={26} />
          </span>
          <strong>Your globe is waiting</strong>
          <p>Add a friend below and they will appear in orbit here.</p>
        </div>
      ) : (
        <>
          <div className="friend-globe-body">
            <div className="friend-globe-stage-wrap">
              <div
                ref={stageRef}
                className="friend-globe-stage"
                onPointerDown={startDrag}
              >
                <span className="friend-globe-core" aria-hidden="true" />
                <span className="friend-globe-ring friend-globe-ring-a" aria-hidden="true" />
                <span className="friend-globe-ring friend-globe-ring-b" aria-hidden="true" />
                <span className="friend-globe-ring friend-globe-ring-c" aria-hidden="true" />

                {friends.map((friend) => (
                  <button
                    key={friend.username}
                    ref={(node) => {
                      if (node) nodeRefs.current.set(friend.username, node)
                      else nodeRefs.current.delete(friend.username)
                    }}
                    type="button"
                    className={`friend-globe-node ${
                      hovered === friend.username ? 'is-hovered' : ''
                    }`}
                    aria-label={`${friend.displayName} (@${friend.username}) — open conversation`}
                    onPointerEnter={() => scheduleHoverFriend(friend.username)}
                    onPointerLeave={() => cancelHoverIntent(friend.username)}
                    onFocus={() => setHoveredFriend(friend.username)}
                    onClick={() => openConversation(friend.username)}
                  >
                    <Avatar
                      name={friend.displayName}
                      hue={210}
                      src={friend.avatar}
                      size={60}
                      status={friend.status}
                      showStatus
                      frame={friend.avatarFrame}
                    />
                  </button>
                ))}

                <div className="friend-globe-spotlight" aria-hidden="true" />
              </div>
            </div>

            <aside
              className={`friend-globe-inspector ${hoveredFriend ? 'is-active' : ''}`}
              aria-live="polite"
            >
              {hoveredFriend ? (
                <div className="friend-globe-card" key={hoveredFriend.username}>
                  <div className="friend-globe-card-head">
                    <Avatar
                      name={hoveredFriend.displayName}
                      hue={210}
                      src={hoveredFriend.avatar}
                      size={46}
                      status={hoveredFriend.status}
                      showStatus
                      frame={hoveredFriend.avatarFrame}
                    />
                    <div className="friend-globe-card-identity">
                      <strong>
                        <NameText
                          name={hoveredFriend.displayName}
                          style={hoveredFriend.nameStyle}
                          animate={Boolean(
                            hoveredFriend.nameStyle?.animate && hoveredFriend.premium,
                          )}
                        />
                      </strong>
                      <span>@{hoveredFriend.username}</span>
                    </div>
                    <span className={`friend-globe-status is-${hoveredFriend.status}`}>
                      <StatusDot status={hoveredFriend.status} size={7} />
                      {STATUS_LABELS[hoveredFriend.status]}
                    </span>
                  </div>

                  <div className="friend-globe-last">
                    <div className="friend-globe-last-top">
                      <span>Last message</span>
                      <span>{hoveredFriend.lastMessageTime || 'No messages'}</span>
                    </div>
                    <p className={hoveredFriend.lastMessage ? '' : 'is-empty'}>
                      {hoveredFriend.lastMessage || 'No messages yet. Start the conversation.'}
                    </p>
                  </div>

                  <div className="friend-globe-stats">
                    <div className="friend-globe-stat">
                      <span>Messages</span>
                      <strong>{hoveredFriend.messageCount}</strong>
                    </div>
                    <div className="friend-globe-stat">
                      <span>VC time</span>
                      <strong>{formatVoiceTime(hoveredFriend.voiceSeconds)}</strong>
                    </div>
                    <div className="friend-globe-stat">
                      <span>Servers</span>
                      <strong>{hoveredFriend.mutualServers}</strong>
                    </div>
                  </div>

                  {(hoveredFriend.spotify || hoveredFriend.memberSince) && (
                    <div className="friend-globe-meta">
                      {hoveredFriend.spotify && (
                        <span>
                          <Icon name="volume" size={12} /> Spotify · {hoveredFriend.spotify}
                        </span>
                      )}
                      {hoveredFriend.memberSince && (
                        <span>
                          <Icon name="star" size={12} /> Since {hoveredFriend.memberSince}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="friend-globe-actions">
                    <GradientButton
                      size="sm"
                      variant="variant"
                      className="friend-globe-message-btn"
                      onClick={() => onOpenDm(hoveredFriend.username)}
                    >
                      <Icon name="at" size={14} /> Message
                    </GradientButton>
                    <button
                      type="button"
                      className="friend-globe-profile-btn"
                      onClick={() => onOpenAccount(hoveredFriend.username)}
                    >
                      <Icon name="user" size={14} /> Profile
                    </button>
                  </div>
                </div>
              ) : (
                <div className="friend-globe-idle">
                  <span className="friend-globe-idle-icon">
                    <Icon name="globe" size={26} />
                  </span>
                  <strong>Hover a friend</strong>
                  <p>Their latest message, voice time and shared servers appear here.</p>
                  <div className="friend-globe-idle-stats">
                    <span>
                      <strong>{friends.length}</strong> in orbit
                    </span>
                    <span>
                      <strong>{onlineCount}</strong> online
                    </span>
                  </div>
                </div>
              )}
            </aside>
          </div>

          <footer className="friend-globe-foot">
            <span>
              <Icon name="compass" size={12} /> Drag to spin the globe
            </span>
            <span>Click a friend to open your conversation</span>
          </footer>
        </>
      )}
    </section>
  )
}
