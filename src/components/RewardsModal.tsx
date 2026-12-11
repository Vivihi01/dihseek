import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  APP_VERSION,
  AVATAR_FRAME_CATEGORIES,
  AVATAR_FRAMES,
  NAME_PRESETS,
  STATUS_LABEL,
  type AvatarFrame,
  type AvatarFrameCategory,
} from '../data'
import { useMotionClose } from '../motion'
import type { RewardsState } from '../rewards'
import type { ActivityStats, AppSettings, AvatarFrameId, Member, Profile } from '../types'
import { Icon, type IconName } from './Icon'
import { LogoMark } from './Logo'
import { Avatar, NameText } from './ui'

export type RewardsTab =
  | 'Advent Calendar'
  | 'Daily missions'
  | 'Leaderboard'
  | 'Frame shop'
  | 'Shop'

const TABS: RewardsTab[] = [
  'Advent Calendar',
  'Daily missions',
  'Leaderboard',
  'Frame shop',
  'Shop',
]

const SPECIAL_DAYS = [11, 14, 17, 18, 22, 24]

function rarityClass(frame: AvatarFrame): string {
  return frame.rarity ? `rarity-${frame.rarity.toLowerCase()}` : 'rarity-none'
}

type Mission = {
  id: string
  title: string
  hint: string
  target: number
  progress: number
  reward: number
  icon: IconName
}

function todayKey(): string {
  const date = new Date()
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

function currentAdventDay(): number {
  const now = new Date()
  if (now.getMonth() !== 11) return 0
  return Math.min(24, now.getDate())
}

type ShopItem = {
  id: string
  title: string
  hint: string
  price: number
  icon: IconName
  apply: () => void
}

export function RewardsModal({
  initialTab = 'Advent Calendar',
  activity,
  profile,
  setProfile,
  settings,
  setSettings,
  rewards,
  setRewards,
  gems,
  setGems,
  isPremium,
  accounts,
  gemTransferUsed,
  gemTransferLimit,
  onTransferGems,
  selfMember,
  onClose,
  onNotify,
}: {
  initialTab?: RewardsTab
  activity: ActivityStats
  profile: Profile
  setProfile: React.Dispatch<React.SetStateAction<Profile>>
  settings: AppSettings
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>
  rewards: RewardsState
  setRewards: React.Dispatch<React.SetStateAction<RewardsState>>
  gems: number
  setGems: (value: number | ((current: number) => number)) => void
  isPremium: boolean
  accounts: Record<string, Profile>
  gemTransferUsed: number
  gemTransferLimit: number
  onTransferGems: (
    username: string,
    amount: number,
  ) => { ok: boolean; error?: string }
  selfMember: Member
  onClose: () => void
  onNotify: (text: string) => void
}) {
  const [tab, setTab] = useState<RewardsTab>(initialTab)
  const [frameSearch, setFrameSearch] = useState('')
  const [frameCategory, setFrameCategory] = useState<'All' | AvatarFrameCategory>('All')
  const [frameOwnedOnly, setFrameOwnedOnly] = useState(false)
  const [previewFrameId, setPreviewFrameId] = useState<AvatarFrameId>(
    profile.avatarFrame ?? 'none',
  )
  const [framePreviewOpen, setFramePreviewOpen] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferQuery, setTransferQuery] = useState('')
  const [transferTarget, setTransferTarget] = useState('')
  const [transferAmount, setTransferAmount] = useState('')
  const [transferError, setTransferError] = useState('')
  const modalRef = useRef<HTMLDivElement>(null)
  const { closing, requestClose } = useMotionClose(onClose)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      /* The app also listens for Escape to dismiss the rewards modal. Capture
         the key first so Escape only closes the frame preview while it is up. */
      event.stopImmediatePropagation()
      if (framePreviewOpen) {
        setFramePreviewOpen(false)
        return
      }
      requestClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [framePreviewOpen, requestClose])

  useEffect(() => {
    setPreviewFrameId(profile.avatarFrame ?? 'none')
  }, [profile.avatarFrame])

  useEffect(() => {
    if (tab !== 'Frame shop') setFramePreviewOpen(false)
    modalRef.current?.scrollTo({ top: 0 })
  }, [tab])

  const adventDay = useMemo(currentAdventDay, [])

  useEffect(() => {
    if (rewards.missionsDate !== todayKey()) {
      setRewards((prev) => ({ ...prev, missionsDate: todayKey(), missions: [] }))
    }
  }, [rewards.missionsDate, setRewards])

  const personalizeScore = useMemo(() => {
    const styled =
      Boolean(profile.avatar) ||
      Boolean(profile.banner) ||
      Boolean(profile.customFontData) ||
      profile.games.length > 0 ||
      profile.about !== 'Founder of DihSeek.' ||
      profile.nameStyle.from !== '#7dd3fc' ||
      profile.nameStyle.via !== '#c084fc' ||
      profile.nameStyle.to !== '#f472b6' ||
      profile.nameStyle.font !== 'default'
    return styled ? 1 : 0
  }, [profile])

  const missions: Mission[] = [
    {
      id: 'messages',
      title: 'Say hello',
      hint: 'Send 3 messages in any channel today.',
      target: 3,
      progress: Math.min(3, activity.messages),
      reward: 60,
      icon: 'send',
    },
    {
      id: 'channels',
      title: 'Look around',
      hint: 'Visit 3 different channels today.',
      target: 3,
      progress: Math.min(3, activity.channels.length),
      reward: 45,
      icon: 'hash',
    },
    {
      id: 'minutes',
      title: 'Hang out',
      hint: 'Spend 10 minutes in DihSeek today.',
      target: 10,
      progress: Math.min(10, activity.minutes),
      reward: 40,
      icon: 'compass',
    },
    {
      id: 'personalize',
      title: 'Make it yours',
      hint: 'Change your avatar, banner, font, games or name style.',
      target: 1,
      progress: personalizeScore,
      reward: 35,
      icon: 'palette',
    },
  ]

  const scorers = [selfMember]
  const score = activity.messages * 10 + activity.minutes + activity.channels.length * 5

  const claimMission = (mission: Mission) => {
    if (mission.progress < mission.target) {
      onNotify(`Keep going — ${mission.target - mission.progress} more to go.`)
      return
    }
    if (rewards.missions.includes(mission.id)) {
      onNotify('That mission is already claimed today.')
      return
    }
    setGems((prev) => prev + mission.reward)
    setRewards((prev) => ({
      ...prev,
      missions: [...prev.missions, mission.id],
    }))
    onNotify(`Mission complete — +${mission.reward} gems`)
  }

  const claimAdvent = (day: number) => {
    if (day > adventDay) {
      onNotify(`Door ${day} unlocks on December ${day}.`)
      return
    }
    if (rewards.advent.includes(day)) {
      onNotify(`Door ${day} is already open.`)
      return
    }
    const amount = SPECIAL_DAYS.includes(day) ? 120 : 60
    setGems((prev) => prev + amount)
    setRewards((prev) => ({
      ...prev,
      advent: [...prev.advent, day],
    }))
    onNotify(`🎁 Advent door ${day} claimed — +${amount} gems`)
  }

  /* ------------------------------------------------------------ frame shop */

  const ownedFrameIds = useMemo(
    () => new Set<AvatarFrameId>(['none', ...rewards.frames, profile.avatarFrame ?? 'none']),
    [profile.avatarFrame, rewards.frames],
  )
  const equippedFrameId = profile.avatarFrame ?? 'none'
  const activeFrame = AVATAR_FRAMES.find((frame) => frame.id === previewFrameId) ?? AVATAR_FRAMES[0]
  const ownedFrameCount = AVATAR_FRAMES.filter(
    (frame) => frame.id !== 'none' && ownedFrameIds.has(frame.id),
  ).length

  const visibleFrames = useMemo(() => {
    const query = frameSearch.trim().toLowerCase()
    return AVATAR_FRAMES.filter((frame) => {
      if (frameCategory !== 'All' && frame.category !== frameCategory) return false
      if (frameOwnedOnly && !ownedFrameIds.has(frame.id)) return false
      if (!query) return true
      return `${frame.label} ${frame.hint} ${frame.category ?? ''} ${frame.rarity ?? ''}`
        .toLowerCase()
        .includes(query)
    })
  }, [frameCategory, frameOwnedOnly, frameSearch, ownedFrameIds])

  const selectFrame = (id: AvatarFrameId, openPreview = false) => {
    setPreviewFrameId(id)
    if (openPreview) setFramePreviewOpen(true)
  }

  const equipFrame = (id: AvatarFrameId) => {
    if (id !== 'none' && !ownedFrameIds.has(id)) {
      onNotify('Unlock that frame in the shop before equipping it.')
      return
    }
    setProfile((prev) => ({ ...prev, avatarFrame: id }))
    setPreviewFrameId(id)
    const label = AVATAR_FRAMES.find((frame) => frame.id === id)?.label ?? 'Frame'
    onNotify(id === 'none' ? 'Avatar frame removed' : `${label} equipped everywhere`)
  }

  const unequipFrame = () => equipFrame('none')

  const buyFrame = (frame: AvatarFrame) => {
    if (frame.id === 'none') return
    if (ownedFrameIds.has(frame.id)) {
      onNotify('You already own that frame.')
      return
    }
    if (gems < frame.price) {
      onNotify(`You need ${frame.price - gems} more gems for ${frame.label}.`)
      return
    }
    setGems((prev) => prev - frame.price)
    setRewards((prev) =>
      prev.frames.includes(frame.id)
        ? prev
        : { ...prev, frames: [...prev.frames, frame.id] },
    )
    setPreviewFrameId(frame.id)
    onNotify(`${frame.label} unlocked — equip it whenever you like`)
  }

  const frameAction = (frame: AvatarFrame, compact = false) => {
    const owned = ownedFrameIds.has(frame.id)
    const equipped = equippedFrameId === frame.id
    const className = compact ? 'frame-card-action' : 'frame-primary'

    if (!owned) {
      const short = gems < frame.price
      return (
        <button
          type="button"
          className={`pill-btn pill-primary ${className} ${short ? 'is-short' : ''}`}
          disabled={short}
          onClick={() => buyFrame(frame)}
        >
          {short ? (
            compact ? 'Short' : `Need ${frame.price - gems} more gems`
          ) : (
            <>
              Unlock
              {!compact && (
                <>
                  {' '}
                  · <span className="gem-mini" /> {frame.price.toLocaleString('en-US')}
                </>
              )}
            </>
          )}
        </button>
      )
    }

    if (frame.id === 'none' && equipped) {
      return (
        <button type="button" className={`pill-btn ${className}`} disabled>
          Active
        </button>
      )
    }

    if (equipped) {
      return (
        <button type="button" className={`pill-btn ${className}`} onClick={unequipFrame}>
          {compact ? 'Unequip' : 'Unequip frame'}
        </button>
      )
    }

    return (
      <button
        type="button"
        className={`pill-btn pill-primary ${className}`}
        onClick={() => equipFrame(frame.id)}
      >
        {frame.id === 'none'
          ? compact
            ? 'Remove'
            : 'Remove frame'
          : compact
            ? 'Equip'
            : 'Equip frame'}
      </button>
    )
  }

  const shopItems: ShopItem[] = [
    {
      id: 'name-aurora',
      title: 'Aurora name',
      hint: 'Applies the Aurora gradient to your display name.',
      price: 120,
      icon: 'palette',
      apply: () => {
        const preset = NAME_PRESETS.find((item) => item.id === 'aurora')!
        setProfile((prev) => ({
          ...prev,
          nameStyle: {
            ...prev.nameStyle,
            from: preset.colors[0],
            via: preset.colors[1],
            to: preset.colors[2],
          },
        }))
      },
    },
    {
      id: 'banner-ocean',
      title: 'Ocean banner',
      hint: 'Sets your profile card banner to Ocean.',
      price: 150,
      icon: 'image',
      apply: () => setProfile((prev) => ({ ...prev, banner: '', bannerPreset: 'ocean' })),
    },
    {
      id: 'wallpaper-neon',
      title: 'Neon Grid wallpaper',
      hint: 'Applies the Neon Grid wallpaper to this device.',
      price: 200,
      icon: 'monitor',
      apply: () =>
        setSettings((prev) => ({
          ...prev,
          wallpaper: { ...prev.wallpaper, preset: 'neon' },
        })),
    },
    {
      id: 'accent-candy',
      title: 'Candy accent',
      hint: 'Sets the app accent color to candy pink.',
      price: 90,
      icon: 'spark',
      apply: () => {
        setSettings((prev) => ({
          ...prev,
          accent: '#f472b6',
          accentHistory: [...new Set(['#f472b6', ...prev.accentHistory])].slice(0, 8),
        }))
        setProfile((prev) => ({ ...prev, accent: '#f472b6' }))
      },
    },
  ]

  const buy = (item: ShopItem) => {
    if (rewards.owned.includes(item.id)) {
      onNotify('You already own that item.')
      return
    }
    if (gems < item.price) {
      onNotify(`You need ${item.price - gems} more gems for that.`)
      return
    }
    item.apply()
    setGems((prev) => prev - item.price)
    setRewards((prev) => ({
      ...prev,
      owned: [...prev.owned, item.id],
    }))
    onNotify(`${item.title} unlocked — applied to your profile`)
  }

  const claimedMissions = rewards.missions.length
  const completedMissions = missions.filter(
    (mission) => mission.progress >= mission.target || rewards.missions.includes(mission.id),
  ).length

  /* --------------------------------------------------------- gem transfers */

  const transferRemaining = Math.max(0, gemTransferLimit - gemTransferUsed)
  const transferMax = Math.min(gems, transferRemaining)
  const selectedTransferAccount = transferTarget ? accounts[transferTarget] : undefined
  const transferCandidates = useMemo(() => {
    const query = transferQuery.trim().replace(/^@/, '').toLowerCase()
    return Object.values(accounts)
      .filter((account) => account.username !== profile.username)
      .filter(
        (account) =>
          !query ||
          account.username.toLowerCase().includes(query) ||
          (account.displayName ?? '').toLowerCase().includes(query),
      )
      .sort((a, b) => a.username.localeCompare(b.username))
  }, [accounts, profile.username, transferQuery])

  const toggleGemTransfer = () => {
    if (!isPremium) {
      onNotify('DihSeek+ is required to send gems. Ask a developer to grant it.')
      return
    }
    setTransferOpen((prev) => !prev)
    setTransferError('')
  }

  const pickTransferTarget = (username: string) => {
    setTransferTarget(username)
    setTransferQuery('')
    setTransferError('')
  }

  const sendGemTransfer = () => {
    if (!transferTarget) {
      setTransferError('Choose a local account to send gems to.')
      return
    }
    const amount = Math.floor(Number(transferAmount))
    if (!Number.isFinite(amount) || amount <= 0) {
      setTransferError('Enter a whole number of gems greater than zero.')
      return
    }
    if (amount > transferMax) {
      setTransferError(
        transferMax <= 0
          ? 'You have no gems left to send today.'
          : `You can send at most ${transferMax.toLocaleString('en-US')} gems right now.`,
      )
      return
    }
    const result = onTransferGems(transferTarget, amount)
    if (!result.ok) {
      setTransferError(result.error ?? 'Could not send gems.')
      return
    }
    setTransferAmount('')
    setTransferError('')
  }

  return (
    <div
      className={`modal-overlay rewards-overlay ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="DihSeek Rewards"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div className="rewards-modal" ref={modalRef}>
        <div className="rewards-arcs" aria-hidden="true">
          <span className="rewards-arc arc-1" />
          <span className="rewards-arc arc-2" />
          <span className="rewards-glow" />
        </div>

        <button
          type="button"
          className="rewards-close"
          onClick={requestClose}
          aria-label="Close rewards"
        >
          <Icon name="close" size={18} />
        </button>

        <div className="rewards-head">
          <div className="rewards-eyebrow">
            <LogoMark size={16} className="rewards-eyebrow-mark" /> DIHSEEK REWARDS
          </div>
          <h2>Your next highlight.</h2>
          <p>Experience more together. Unlock your style.</p>
        </div>

        <div className="rewards-tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={tab === item}
              className={`rewards-tab ${tab === item ? 'is-active' : ''} ${
                item === 'Frame shop' ? 'frame-shop-tab' : ''
              }`}
              onClick={() => setTab(item)}
            >
              {item}
              {item === 'Daily missions' && completedMissions > claimedMissions && (
                <span className="rewards-tab-dot" />
              )}
            </button>
          ))}
        </div>

        <div className="rewards-content">
          <div className="gems-card">
            <div className="gems-left">
              <span className="gem-icon">
                <span className="gem-core" />
              </span>
              <div>
                <div className="gems-label">YOUR GEMS</div>
                <div className="gems-value">{gems.toLocaleString('en-US')}</div>
              </div>
            </div>
            <div className="gems-side">
              <div className="gems-note">
                {tab === 'Frame shop' ? (
                  <>
                    {ownedFrameCount} / {AVATAR_FRAMES.length - 1} frames owned
                    <br />
                    {AVATAR_FRAMES.find((frame) => frame.id === equippedFrameId)?.label ??
                      'No frame'}{' '}
                    equipped
                  </>
                ) : (
                  <>
                    {rewards.advent.length} / 24 advent doors
                    <br />
                    {claimedMissions} / {missions.length} missions claimed today
                  </>
                )}
              </div>
              <button
                type="button"
                className={`gems-send ${isPremium ? '' : 'is-locked'} ${
                  transferOpen ? 'is-open' : ''
                }`}
                onClick={toggleGemTransfer}
                aria-expanded={transferOpen}
                title={
                  isPremium
                    ? `Send up to ${gemTransferLimit.toLocaleString('en-US')} gems per day`
                    : 'DihSeek+ is required to send gems'
                }
              >
                <Icon name={isPremium ? 'send' : 'lock'} size={12} />
                {isPremium ? 'Send gems' : 'DihSeek+ to send'}
              </button>
            </div>
          </div>

          {transferOpen && isPremium && (
            <div className="gem-transfer-card">
              <div className="gem-transfer-head">
                <div>
                  <span className="gem-transfer-eyebrow">GEM TRANSFER</span>
                  <h3>Send gems to another account</h3>
                  <p>
                    DihSeek+ members can send up to{' '}
                    {gemTransferLimit.toLocaleString('en-US')} gems per day. Transfers are
                    instant and stay on this device.
                  </p>
                </div>
                <span className="gem-transfer-allowance">
                  <strong>{transferRemaining.toLocaleString('en-US')}</strong>
                  <span>left today</span>
                </span>
              </div>
              <div className="gem-transfer-body">
                <div className="gem-transfer-pane">
                  <span className="field-label">RECIPIENT</span>
                  <label className="frame-search gem-transfer-search">
                    <Icon name="search" size={14} />
                    <input
                      value={transferQuery}
                      onChange={(event) => setTransferQuery(event.target.value)}
                      placeholder="Search local accounts…"
                      aria-label="Search gem recipients"
                    />
                    {transferQuery && (
                      <button
                        type="button"
                        className="frame-search-clear"
                        onClick={() => setTransferQuery('')}
                        aria-label="Clear recipient search"
                      >
                        <Icon name="close" size={11} />
                      </button>
                    )}
                  </label>
                  <div
                    className="gem-transfer-accounts"
                    role="listbox"
                    aria-label="Gem recipients"
                  >
                    {transferCandidates.length === 0 ? (
                      <p className="gem-transfer-empty">No other local accounts match.</p>
                    ) : (
                      transferCandidates.map((account) => (
                        <button
                          key={account.username}
                          type="button"
                          role="option"
                          aria-selected={transferTarget === account.username}
                          className={`gem-transfer-account ${
                            transferTarget === account.username ? 'is-selected' : ''
                          }`}
                          onClick={() => pickTransferTarget(account.username)}
                        >
                          <Avatar
                            name={account.displayName}
                            src={account.avatar || undefined}
                            size={28}
                            isSelf
                            frame={account.avatarFrame}
                          />
                          <span className="gem-transfer-account-copy">
                            <strong>{account.displayName}</strong>
                            <span>@{account.username}</span>
                          </span>
                          {transferTarget === account.username && (
                            <Icon name="check" size={13} />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
                <div className="gem-transfer-pane gem-transfer-compose">
                  <span className="field-label">AMOUNT</span>
                  {selectedTransferAccount ? (
                    <div className="gem-transfer-target">
                      <Avatar
                        name={selectedTransferAccount.displayName}
                        src={selectedTransferAccount.avatar || undefined}
                        size={30}
                        isSelf
                        frame={selectedTransferAccount.avatarFrame}
                      />
                      <span>
                        Sending to <strong>@{selectedTransferAccount.username}</strong>
                      </span>
                    </div>
                  ) : (
                    <p className="gem-transfer-hint">
                      Pick an account on the left to start a transfer.
                    </p>
                  )}
                  <label className="gem-transfer-amount">
                    <span className="gem-mini" />
                    <input
                      value={transferAmount}
                      onChange={(event) => {
                        setTransferAmount(event.target.value.replace(/[^\d]/g, ''))
                        setTransferError('')
                      }}
                      inputMode="numeric"
                      placeholder="0"
                      aria-label="Gem amount"
                    />
                  </label>
                  <div className="gem-transfer-quick">
                    {[100, 250, 500, 1000].map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        disabled={amount > transferMax}
                        onClick={() => {
                          setTransferAmount(String(amount))
                          setTransferError('')
                        }}
                      >
                        {amount.toLocaleString('en-US')}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={transferMax <= 0}
                      onClick={() => {
                        setTransferAmount(String(transferMax))
                        setTransferError('')
                      }}
                    >
                      Max
                    </button>
                  </div>
                  <div className="gem-transfer-meta">
                    <span>
                      Balance <strong>{gems.toLocaleString('en-US')}</strong>
                    </span>
                    <span>
                      Sent today{' '}
                      <strong>
                        {gemTransferUsed.toLocaleString('en-US')} /{' '}
                        {gemTransferLimit.toLocaleString('en-US')}
                      </strong>
                    </span>
                  </div>
                  {transferError && (
                    <p className="gem-transfer-error" role="alert">
                      {transferError}
                    </p>
                  )}
                  <button
                    type="button"
                    className="pill-btn pill-primary gem-transfer-submit"
                    onClick={sendGemTransfer}
                    disabled={!transferTarget || transferMax <= 0}
                  >
                    <Icon name="send" size={14} /> Send gems
                  </button>
                  <span className="save-hint">
                    The sender must have DihSeek+. Recipients keep the gems on their own
                    account.
                  </span>
                </div>
              </div>
            </div>
          )}

          {tab === 'Advent Calendar' ? (
            <div className="advent-card">
              <div className="advent-head">
                <div>
                  <h3>Advent Calendar 2026</h3>
                  <p>
                    A new door opens every day. Previous gifts remain available to claim until
                    Christmas Eve.
                  </p>
                </div>
                <div className="advent-head-right">
                  <span className="advent-gift">
                    <Icon name="gift" size={22} />
                  </span>
                  <span className="advent-progress">{rewards.advent.length} / 24 opened</span>
                </div>
              </div>

              <div className="advent-grid">
                {Array.from({ length: 24 }, (_, index) => index + 1).map((day) => {
                  const isClaimed = rewards.advent.includes(day)
                  const isClaimable = day <= adventDay && !isClaimed
                  const isSpecial = SPECIAL_DAYS.includes(day)
                  return (
                    <button
                      key={day}
                      type="button"
                      className={`advent-door ${isClaimed ? 'is-opened' : ''} ${
                        isClaimable ? 'is-claimable' : ''
                      } ${isSpecial ? 'is-special' : ''} ${day > adventDay ? 'is-locked' : ''}`}
                      onClick={() => claimAdvent(day)}
                      title={
                        isClaimed
                          ? `Door ${day} claimed`
                          : day > adventDay
                            ? `Unlocks December ${day}`
                            : `Claim door ${day}`
                      }
                    >
                      <span className="advent-spark advent-spark-a">✦</span>
                      <span className="advent-spark advent-spark-b">✧</span>
                      <span className="advent-number">{day}</span>
                      {isClaimed && <span className="advent-claimed">✓</span>}
                      {isSpecial && <span className="advent-special">★</span>}
                    </button>
                  )
                })}
              </div>

              {adventDay === 0 && (
                <p className="advent-note">The calendar opens on December 1.</p>
              )}
            </div>
          ) : tab === 'Daily missions' ? (
            <div className="missions-card">
              <div className="missions-head">
                <div>
                  <h3>Daily missions</h3>
                  <p>Progress resets every day. Complete missions with your real activity.</p>
                </div>
                <span className="missions-count">
                  {claimedMissions} / {missions.length} claimed
                </span>
              </div>
              <div className="mission-list">
                {missions.map((mission) => {
                  const done = mission.progress >= mission.target
                  const claimed = rewards.missions.includes(mission.id)
                  return (
                    <div className={`mission-row ${done ? 'is-done' : ''}`} key={mission.id}>
                      <span className="mission-icon">
                        <Icon name={mission.icon} size={18} />
                      </span>
                      <div className="mission-body">
                        <div className="mission-title-row">
                          <strong>{mission.title}</strong>
                          <span className="mission-reward">
                            <span className="gem-mini" /> +{mission.reward}
                          </span>
                        </div>
                        <span className="mission-hint">{mission.hint}</span>
                        <div className="mission-progress">
                          <span
                            className="mission-progress-fill"
                            style={{ width: `${(mission.progress / mission.target) * 100}%` }}
                          />
                        </div>
                        <span className="mission-progress-label">
                          {mission.progress} / {mission.target}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`pill-btn ${done && !claimed ? 'pill-primary' : ''}`}
                        disabled={claimed}
                        onClick={() => claimMission(mission)}
                      >
                        {claimed ? 'Claimed' : done ? 'Claim' : 'In progress'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : tab === 'Leaderboard' ? (
            <div className="leaderboard-card">
              <div className="leaderboard-head">
                <div>
                  <h3>Leaderboard</h3>
                  <p>Only real DihSeek accounts appear. You are the first member.</p>
                </div>
                <span className="leaderboard-season">Season · Founder</span>
              </div>
              <div className="leaderboard-list">
                {scorers.map((member, index) => (
                  <div className="leaderboard-row" key={member.id}>
                    <span className={`leaderboard-rank rank-${index + 1}`}>
                      {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                    </span>
                    <Avatar
                      name={member.name}
                      hue={member.hue}
                      src={member.avatar}
                      size={38}
                      status={member.status}
                      showStatus
                      isSelf
                      frame={member.avatarFrame}
                    />
                    <span className="leaderboard-user">
                      <span className="leaderboard-name">
                        <NameText
                          name={member.name}
                          style={member.nameStyle}
                          animate={Boolean(member.nameStyle?.animate && member.premium)}
                        />
                      </span>
                      <span>@{member.username} · {STATUS_LABEL[member.status]}</span>
                    </span>
                    <span className="leaderboard-score">
                      <strong>{score.toLocaleString('en-US')}</strong>
                      <span>points</span>
                    </span>
                  </div>
                ))}
              </div>
              <div className="leaderboard-empty">
                <span>🏆</span>
                <div>
                  <strong>Invite a friend to compare</strong>
                  <p>Leaderboard scores use today&apos;s messages, minutes and channels.</p>
                </div>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => {
                    const link = 'https://dihseek.app/'
                    if (navigator.clipboard?.writeText) {
                      void navigator.clipboard.writeText(link).then(
                        () => onNotify('Invite link copied to clipboard'),
                        () => onNotify(link),
                      )
                    } else {
                      onNotify(link)
                    }
                  }}
                >
                  <Icon name="link" size={15} /> Copy invite
                </button>
              </div>
            </div>
          ) : tab === 'Frame shop' ? (
            <div className="frame-shop">
              <section className={`frame-hero ${rarityClass(activeFrame)}`}>
                <div className="frame-hero-stage">
                  <span className="frame-hero-halo" aria-hidden="true" />
                  <span className="frame-hero-orb" aria-hidden="true" />
                  <Avatar
                    name={profile.displayName}
                    hue={268}
                    src={profile.avatar || undefined}
                    size={156}
                    isSelf
                    frame={activeFrame.id}
                  />
                  <span className="frame-hero-caption">LIVE PREVIEW</span>
                </div>
                <div className="frame-hero-info">
                  <div className="frame-hero-eyebrow">
                    <span className={`frame-rarity ${rarityClass(activeFrame)}`}>
                      {activeFrame.rarity ?? 'Essential'}
                    </span>
                    <span className="frame-category">
                      {activeFrame.category ?? 'Baseline'}
                    </span>
                    {equippedFrameId === activeFrame.id && (
                      <span className="frame-equipped-pill">
                        <Icon name="check" size={10} /> Equipped
                      </span>
                    )}
                  </div>
                  <h3>{activeFrame.label}</h3>
                  <p>{activeFrame.hint}</p>
                  <div className="frame-hero-meta">
                    <span className="frame-hero-price">
                      {activeFrame.price === 0 ? (
                        'Always included'
                      ) : (
                        <>
                          <span className="gem-mini" />{' '}
                          {activeFrame.price.toLocaleString('en-US')}
                        </>
                      )}
                    </span>
                    <span
                      className={`frame-owned-state ${
                        ownedFrameIds.has(activeFrame.id) ? 'is-owned' : ''
                      }`}
                    >
                      <Icon
                        name={ownedFrameIds.has(activeFrame.id) ? 'checkCircle' : 'lock'}
                        size={12}
                      />
                      {ownedFrameIds.has(activeFrame.id) ? 'Owned' : 'Locked'}
                    </span>
                  </div>
                  <div className="frame-hero-actions">
                    {frameAction(activeFrame)}
                    <button
                      type="button"
                      className="pill-btn frame-secondary"
                      onClick={() => setFramePreviewOpen(true)}
                    >
                      <Icon name="spark" size={13} /> Full preview
                    </button>
                  </div>
                  <span className="frame-hero-note">
                    Previewed with your real profile picture. Equipped frames appear everywhere
                    your avatar does.
                  </span>
                </div>
              </section>

              <div className="frame-toolbar">
                <label className="frame-search">
                  <Icon name="search" size={14} />
                  <input
                    value={frameSearch}
                    onChange={(event) => setFrameSearch(event.target.value)}
                    placeholder="Search frames, styles, rarities…"
                    aria-label="Search avatar frames"
                  />
                  {frameSearch && (
                    <button
                      type="button"
                      className="frame-search-clear"
                      onClick={() => setFrameSearch('')}
                      aria-label="Clear frame search"
                    >
                      <Icon name="close" size={11} />
                    </button>
                  )}
                </label>
                <div className="frame-filter-chips" role="group" aria-label="Frame categories">
                  <button
                    type="button"
                    className={`frame-filter ${frameCategory === 'All' ? 'is-active' : ''}`}
                    aria-pressed={frameCategory === 'All'}
                    onClick={() => setFrameCategory('All')}
                  >
                    All
                  </button>
                  {AVATAR_FRAME_CATEGORIES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      className={`frame-filter ${
                        frameCategory === category ? 'is-active' : ''
                      }`}
                      aria-pressed={frameCategory === category}
                      onClick={() => setFrameCategory(category)}
                    >
                      {category}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`frame-filter frame-owned-filter ${
                      frameOwnedOnly ? 'is-active' : ''
                    }`}
                    aria-pressed={frameOwnedOnly}
                    onClick={() => setFrameOwnedOnly((prev) => !prev)}
                  >
                    <Icon name="check" size={10} /> Owned
                  </button>
                </div>
                <span className="frame-results-count">
                  {visibleFrames.length} frame{visibleFrames.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="frame-shop-grid">
                {visibleFrames.map((frame) => {
                  const owned = ownedFrameIds.has(frame.id)
                  const equipped = equippedFrameId === frame.id
                  const short = !owned && gems < frame.price
                  return (
                    <article
                      className={`frame-card ${rarityClass(frame)} ${
                        owned ? 'is-owned' : ''
                      } ${equipped ? 'is-equipped' : ''} ${short ? 'is-short' : ''}`}
                      key={frame.id}
                    >
                      <button
                        type="button"
                        className="frame-card-hit"
                        onClick={() => selectFrame(frame.id)}
                        aria-label={`Preview ${frame.label}`}
                      >
                        <span className="frame-card-stage">
                          <span className="frame-card-aura" aria-hidden="true" />
                          <Avatar
                            name={profile.displayName}
                            hue={268}
                            src={profile.avatar || undefined}
                            size={92}
                            isSelf
                            frame={frame.id}
                          />
                          {equipped && <span className="frame-card-flag">Equipped</span>}
                          {!owned && (
                            <span className="frame-card-lock" aria-hidden="true">
                              <Icon name="lock" size={11} />
                            </span>
                          )}
                        </span>
                        <span className="frame-card-copy">
                          <span className="frame-card-title">
                            <strong>{frame.label}</strong>
                            <span className={`frame-rarity ${rarityClass(frame)}`}>
                              {frame.rarity ?? 'Essential'}
                            </span>
                          </span>
                          <span className="frame-card-hint">{frame.hint}</span>
                        </span>
                      </button>
                      <div className="frame-card-foot">
                        <span className={`frame-card-price ${owned ? 'is-owned' : ''}`}>
                          {frame.price === 0 ? (
                            'Free'
                          ) : owned ? (
                            'Owned'
                          ) : (
                            <>
                              <span className="gem-mini" /> {frame.price}
                            </>
                          )}
                        </span>
                        <div className="frame-card-actions">
                          <button
                            type="button"
                            className="frame-ghost-btn"
                            onClick={() => selectFrame(frame.id, true)}
                          >
                            Preview
                          </button>
                          {frameAction(frame, true)}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>

              {visibleFrames.length === 0 && (
                <div className="frame-empty">
                  <span className="frame-empty-mark">
                    <Icon name="search" size={22} />
                  </span>
                  <strong>No frames match that search.</strong>
                  <p>Try another name or clear the filters to browse the full collection.</p>
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={() => {
                      setFrameSearch('')
                      setFrameCategory('All')
                      setFrameOwnedOnly(false)
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="shop-card">
              <div className="shop-head">
                <div>
                  <h3>Gem shop</h3>
                  <p>Spend the gems you earn on real profile and appearance unlocks.</p>
                </div>
                <span className="shop-balance">
                  <span className="gem-mini" /> {gems.toLocaleString('en-US')}
                </span>
              </div>
              <div className="shop-grid">
                {shopItems.map((item) => {
                  const owned = rewards.owned.includes(item.id)
                  return (
                    <div className={`shop-item ${owned ? 'is-owned' : ''}`} key={item.id}>
                      <span className="shop-item-icon">
                        <Icon name={item.icon} size={22} />
                      </span>
                      <strong>{item.title}</strong>
                      <p>{item.hint}</p>
                      <div className="shop-item-foot">
                        <span className="shop-price">
                          <span className="gem-mini" /> {item.price}
                        </span>
                        <button
                          type="button"
                          className={`pill-btn ${owned ? '' : 'pill-primary'}`}
                          disabled={owned}
                          onClick={() => buy(item)}
                        >
                          {owned ? 'Owned' : 'Unlock'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <div className="rewards-foot">
          <span>Rewards are stored on this device · DihSeek {APP_VERSION}</span>
          <span>No real-money purchases, no bots, no fake leaderboard entries.</span>
        </div>

        {framePreviewOpen &&
          createPortal(
            <div
              className="frame-preview-overlay"
              role="dialog"
              aria-modal="true"
              aria-label={`${activeFrame.label} frame preview`}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setFramePreviewOpen(false)
              }}
            >
              <div className={`frame-preview-card ${rarityClass(activeFrame)}`}>
                <button
                  type="button"
                  className="frame-preview-close"
                  onClick={() => setFramePreviewOpen(false)}
                  aria-label="Close frame preview"
                >
                  <Icon name="close" size={16} />
                </button>
                <div className="frame-preview-stage">
                  <span className="frame-preview-halo" aria-hidden="true" />
                  <span className="frame-preview-orbit" aria-hidden="true" />
                  <Avatar
                    name={profile.displayName}
                    hue={268}
                    src={profile.avatar || undefined}
                    size={224}
                    isSelf
                    frame={activeFrame.id}
                  />
                  <span className="frame-preview-stage-label">ON YOUR AVATAR</span>
                </div>
                <div className="frame-preview-info">
                  <span className="frame-preview-eyebrow">FRAME PREVIEW</span>
                  <div className="frame-preview-title-row">
                    <h3>{activeFrame.label}</h3>
                    <span className={`frame-rarity ${rarityClass(activeFrame)}`}>
                      {activeFrame.rarity ?? 'Essential'}
                    </span>
                  </div>
                  <span className="frame-preview-category">
                    {activeFrame.category ?? 'Baseline'}
                  </span>
                  <p>{activeFrame.hint}</p>
                  <div className="frame-preview-buy">
                    <span className="frame-preview-price">
                      {activeFrame.price === 0 ? (
                        'Always included'
                      ) : (
                        <>
                          <span className="gem-mini" />{' '}
                          {activeFrame.price.toLocaleString('en-US')}
                        </>
                      )}
                    </span>
                    <span className="frame-preview-balance">
                      {gems.toLocaleString('en-US')} gems available
                    </span>
                  </div>
                  <div className="frame-preview-actions">
                    {frameAction(activeFrame)}
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => setFramePreviewOpen(false)}
                    >
                      Keep browsing
                    </button>
                  </div>
                  <span className="frame-preview-note">
                    {ownedFrameIds.has(activeFrame.id)
                      ? 'This frame is yours. Equip or remove it whenever you want.'
                      : 'Unlock once, keep forever on this device, and equip it from any avatar surface.'}
                  </span>
                </div>
              </div>
            </div>,
            document.body,
          )}
      </div>
    </div>
  )
}
