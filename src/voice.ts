import type { AvatarFrameId, VoiceParticipant } from './types'

type VoiceWire = {
  name: string
  username: string
  avatar?: string
  avatarFrame?: AvatarFrameId
  hue: number
  muted: boolean
  deafened: boolean
  speaking: boolean
  sharing: boolean
}

type VoiceSignal =
  | {
      type: 'hello'
      room: string
      from: string
      reply: boolean
      to?: string
      peer: VoiceWire
    }
  | { type: 'state'; room: string; from: string; peer: VoiceWire }
  | {
      type: 'offer'
      room: string
      from: string
      to: string
      peer: VoiceWire
      sdp: RTCSessionDescriptionInit
    }
  | {
      type: 'answer'
      room: string
      from: string
      to: string
      peer: VoiceWire
      sdp: RTCSessionDescriptionInit
    }
  | {
      type: 'ice'
      room: string
      from: string
      to: string
      peer: VoiceWire
      candidate: RTCIceCandidateInit
    }
  | { type: 'leave'; room: string; from: string }
  | { type: 'ping'; room: string; from: string }

type Peer = {
  id: string
  wire: VoiceWire
  pc: RTCPeerConnection | null
  audio: HTMLAudioElement | null
  screenStream: MediaStream | null
  pendingIce: RTCIceCandidateInit[]
  lastSeen: number
  offering: boolean
  offered: boolean
  remoteReady: boolean
}

export type VoiceIdentity = {
  username: string
  name: string
  avatar?: string
  avatarFrame?: AvatarFrameId
  hue: number
}

export type VoiceSessionOptions = {
  roomKey: string
  identity: VoiceIdentity
  micStream: MediaStream | null
  muted: boolean
  deafened: boolean
  screenStream?: MediaStream | null
  onParticipants: (participants: VoiceParticipant[]) => void
  onError?: (message: string) => void
}

const CHANNEL_NAME = 'dihseek.voice.v1'
const HEARTBEAT_MS = 2000
const PEER_TIMEOUT_MS = 7000

function newPeerId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `peer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  }
}

/**
 * A local-first voice room. Tabs/accounts on the same device discover each
 * other over BroadcastChannel and exchange WebRTC offers directly, so audio
 * and screen shares never leave the machine and no signalling server is
 * required.
 */
export class VoiceSession {
  private roomKey: string
  private selfId = newPeerId()
  private identity: VoiceIdentity
  private micStream: MediaStream | null
  private screenStream: MediaStream | null
  private muted: boolean
  private deafened: boolean
  private speaking = false
  private peers = new Map<string, Peer>()
  private channel: BroadcastChannel | null = null
  private heartbeat: number | null = null
  private closed = false
  private onParticipants: (participants: VoiceParticipant[]) => void
  private onError?: (message: string) => void

  constructor(options: VoiceSessionOptions) {
    this.roomKey = options.roomKey
    this.identity = options.identity
    this.micStream = options.micStream
    this.screenStream = options.screenStream ?? null
    this.muted = options.muted
    this.deafened = options.deafened
    this.onParticipants = options.onParticipants
    this.onError = options.onError
  }

  start() {
    if (this.closed) return
    try {
      this.channel = new BroadcastChannel(CHANNEL_NAME)
      this.channel.addEventListener('message', this.handleSignal)
    } catch {
      this.channel = null
      this.onError?.('This browser cannot connect voice tabs. Voice stays local to this window.')
    }
    window.addEventListener('pagehide', this.handlePageHide)
    this.post({ type: 'hello', room: this.roomKey, from: this.selfId, reply: false, peer: this.wire() })
    this.heartbeat = window.setInterval(() => this.tick(), HEARTBEAT_MS)
    this.emit()
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (muted && this.speaking) this.speaking = false
    this.micStream?.getAudioTracks().forEach((track) => {
      track.enabled = !muted
    })
    this.broadcastState()
  }

  setDeafened(deafened: boolean) {
    this.deafened = deafened
    for (const peer of this.peers.values()) {
      if (peer.audio) peer.audio.volume = deafened ? 0 : 1
    }
    this.broadcastState()
  }

  setSpeaking(speaking: boolean) {
    const next = this.muted ? false : speaking
    if (this.speaking === next) return
    this.speaking = next
    this.broadcastState()
    this.emit()
  }

  setScreenStream(stream: MediaStream | null) {
    this.screenStream = stream
    const track = stream?.getVideoTracks()[0] ?? null
    for (const peer of this.peers.values()) {
      this.videoSender(peer)?.replaceTrack(track).catch(() => undefined)
    }
    this.broadcastState()
    this.emit()
  }

  stop() {
    if (this.closed) return
    this.closed = true
    this.post({ type: 'leave', room: this.roomKey, from: this.selfId })
    if (this.heartbeat !== null) {
      window.clearInterval(this.heartbeat)
      this.heartbeat = null
    }
    window.removeEventListener('pagehide', this.handlePageHide)
    if (this.channel) {
      this.channel.removeEventListener('message', this.handleSignal)
      this.channel.close()
      this.channel = null
    }
    for (const id of [...this.peers.keys()]) this.removePeer(id)
    this.onParticipants([])
  }

  private handlePageHide = () => {
    this.post({ type: 'leave', room: this.roomKey, from: this.selfId })
  }

  private wire(): VoiceWire {
    return {
      name: this.identity.name,
      username: this.identity.username,
      avatar: this.identity.avatar,
      avatarFrame: this.identity.avatarFrame,
      hue: this.identity.hue,
      muted: this.muted,
      deafened: this.deafened,
      speaking: this.speaking,
      sharing: Boolean(this.screenStream?.getVideoTracks().length),
    }
  }

  private post(message: VoiceSignal) {
    if (this.closed || !this.channel) return
    try {
      this.channel.postMessage(message)
    } catch {
      /* A closed channel during teardown is harmless. */
    }
  }

  private broadcastState() {
    this.post({
      type: 'state',
      room: this.roomKey,
      from: this.selfId,
      peer: this.wire(),
    })
    this.emit()
  }

  private tick() {
    const now = Date.now()
    for (const [id, peer] of this.peers) {
      if (now - peer.lastSeen > PEER_TIMEOUT_MS) {
        this.removePeer(id)
      }
    }
    this.post({ type: 'ping', room: this.roomKey, from: this.selfId })
  }

  private handleSignal = (event: MessageEvent<VoiceSignal>) => {
    const message = event.data
    if (
      this.closed ||
      !message ||
      typeof message !== 'object' ||
      message.room !== this.roomKey ||
      message.from === this.selfId
    ) {
      return
    }
    if ('to' in message && message.to && message.to !== this.selfId) return
    const peer = this.ensurePeer(message.from, 'peer' in message ? message.peer : undefined)
    if (peer) peer.lastSeen = Date.now()

    switch (message.type) {
      case 'hello':
        if (message.reply) break
        this.post({
          type: 'hello',
          room: this.roomKey,
          from: this.selfId,
          reply: true,
          to: message.from,
          peer: this.wire(),
        })
        break
      case 'state':
        this.emit()
        break
      case 'offer':
        void this.handleOffer(message.from, message.sdp)
        break
      case 'answer':
        void this.handleAnswer(message.from, message.sdp)
        break
      case 'ice':
        void this.handleIce(message.from, message.candidate)
        break
      case 'leave':
        this.removePeer(message.from)
        break
      case 'ping':
        break
    }

    if (message.type === 'hello' && this.selfId < message.from) {
      void this.startOffer(message.from)
    }
  }

  private ensurePeer(id: string, wire?: VoiceWire): Peer | null {
    if (!wire) return this.peers.get(id) ?? null
    const existing = this.peers.get(id)
    if (existing) {
      existing.wire = { ...existing.wire, ...wire }
      return existing
    }
    const peer: Peer = {
      id,
      wire,
      pc: null,
      audio: null,
      screenStream: null,
      pendingIce: [],
      lastSeen: Date.now(),
      offering: false,
      offered: false,
      remoteReady: false,
    }
    this.peers.set(id, peer)
    this.emit()
    return peer
  }

  private createConnection(id: string): Peer | null {
    const peer = this.peers.get(id)
    if (!peer || peer.pc) return peer ?? null
    const pc = new RTCPeerConnection({ iceServers: [] })
    peer.pc = pc

    const audio = pc.addTransceiver('audio', { direction: 'sendrecv' })
    const video = pc.addTransceiver('video', { direction: 'sendrecv' })
    void audio.sender
      .replaceTrack(this.micStream?.getAudioTracks()[0] ?? null)
      .catch(() => undefined)
    void video.sender
      .replaceTrack(this.screenStream?.getVideoTracks()[0] ?? null)
      .catch(() => undefined)

    pc.onicecandidate = (event) => {
      if (!event.candidate) return
      this.post({
        type: 'ice',
        room: this.roomKey,
        from: this.selfId,
        to: id,
        peer: this.wire(),
        candidate: event.candidate.toJSON(),
      })
    }

    pc.ontrack = (event) => {
      const [stream] = event.streams
      if (event.track.kind === 'audio') {
        this.attachRemoteAudio(peer, event.track)
        return
      }
      const screen = stream ?? new MediaStream([event.track])
      peer.screenStream = screen
      event.track.onended = () => {
        if (peer.screenStream === screen) peer.screenStream = null
        this.emit()
      }
      this.emit()
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(id)
      }
    }

    return peer
  }

  private videoSender(peer: Peer): RTCRtpSender | undefined {
    return peer.pc
      ?.getTransceivers()
      .find((transceiver) => transceiver.receiver.track.kind === 'video')?.sender
  }

  private async startOffer(id: string) {
    const peer = this.createConnection(id)
    if (!peer?.pc || peer.offering || peer.offered) return
    peer.offering = true
    peer.offered = true
    try {
      const offer = await peer.pc.createOffer()
      await peer.pc.setLocalDescription(offer)
      this.post({
        type: 'offer',
        room: this.roomKey,
        from: this.selfId,
        to: id,
        peer: this.wire(),
        sdp: offer,
      })
    } catch {
      this.removePeer(id)
    } finally {
      peer.offering = false
    }
  }

  private async handleOffer(from: string, sdp: RTCSessionDescriptionInit) {
    const peer = this.createConnection(from)
    if (!peer?.pc) return
    try {
      await peer.pc.setRemoteDescription(sdp)
      peer.remoteReady = true
      await this.flushIce(peer)
      const answer = await peer.pc.createAnswer()
      await peer.pc.setLocalDescription(answer)
      this.post({
        type: 'answer',
        room: this.roomKey,
        from: this.selfId,
        to: from,
        peer: this.wire(),
        sdp: answer,
      })
    } catch {
      this.removePeer(from)
    }
  }

  private async handleAnswer(from: string, sdp: RTCSessionDescriptionInit) {
    const peer = this.peers.get(from)
    if (!peer?.pc || peer.pc.signalingState === 'stable') return
    try {
      await peer.pc.setRemoteDescription(sdp)
      peer.remoteReady = true
      await this.flushIce(peer)
    } catch {
      this.removePeer(from)
    }
  }

  private async handleIce(from: string, candidate: RTCIceCandidateInit) {
    const peer = this.createConnection(from)
    if (!peer?.pc) return
    if (!peer.remoteReady) {
      peer.pendingIce.push(candidate)
      return
    }
    try {
      await peer.pc.addIceCandidate(candidate)
    } catch {
      /* A candidate that arrives after teardown can be ignored. */
    }
  }

  private async flushIce(peer: Peer) {
    if (!peer.pc) return
    const pending = peer.pendingIce.splice(0)
    for (const candidate of pending) {
      try {
        await peer.pc.addIceCandidate(candidate)
      } catch {
        /* Ignore stale candidates. */
      }
    }
  }

  private attachRemoteAudio(peer: Peer, track: MediaStreamTrack) {
    if (peer.audio) {
      peer.audio.pause()
      peer.audio.srcObject = null
      peer.audio.remove()
    }
    const audio = new Audio()
    audio.autoplay = true
    audio.srcObject = new MediaStream([track])
    audio.volume = this.deafened ? 0 : 1
    audio.style.display = 'none'
    document.body.appendChild(audio)
    peer.audio = audio
    void audio.play().catch(() => undefined)
    track.onended = () => {
      audio.pause()
      audio.srcObject = null
      audio.remove()
      if (peer.audio === audio) peer.audio = null
    }
  }

  private removePeer(id: string) {
    const peer = this.peers.get(id)
    if (!peer) return
    this.peers.delete(id)
    peer.pc?.close()
    if (peer.audio) {
      peer.audio.pause()
      peer.audio.srcObject = null
      peer.audio.remove()
    }
    this.emit()
  }

  private emit() {
    const self: VoiceParticipant = {
      peerId: this.selfId,
      username: this.identity.username,
      name: this.identity.name,
      avatar: this.identity.avatar,
      avatarFrame: this.identity.avatarFrame,
      hue: this.identity.hue,
      muted: this.muted,
      deafened: this.deafened,
      speaking: this.speaking,
      sharing: Boolean(this.screenStream?.getVideoTracks().length),
      isSelf: true,
      screenStream: this.screenStream,
    }
    const peers: VoiceParticipant[] = [...this.peers.values()]
      .map((peer) => ({
        peerId: peer.id,
        username: peer.wire.username,
        name: peer.wire.name,
        avatar: peer.wire.avatar,
        avatarFrame: peer.wire.avatarFrame,
        hue: peer.wire.hue,
        muted: peer.wire.muted,
        deafened: peer.wire.deafened,
        speaking: peer.wire.speaking,
        sharing: peer.wire.sharing,
        screenStream: peer.screenStream,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
    this.onParticipants([self, ...peers])
  }
}
