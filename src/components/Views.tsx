import { useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { GAME_CATALOG, PROFILE_LINK } from '../data'
import type { DmConversationSummary, Member, Profile, Server } from '../types'
import {
  acceptFriendRequest,
  blockUser,
  cancelFriendRequest,
  declineFriendRequest,
  removeFriend,
  sendFriendRequest,
  socialEntry,
  unblockUser,
  type SocialStore,
} from '../social'
import { usePersistentState } from '../storage'
import { Icon } from './Icon'
import { Avatar, NameText, StatusDot } from './ui'
import { ServerTagBadge } from './ServerTagBadge'
import { GameGallery } from './GameGallery'
import { FriendGlobe, type FriendGlobeEntry } from './FriendGlobe'

type FriendsTab = 'online' | 'all' | 'pending' | 'blocked'

type AccountMap = Record<string, Profile>

function accountName(username: string, accounts: AccountMap): string {
  return accounts[username]?.displayName || username
}

function accountPremium(profile?: Profile): boolean {
  return (
    Boolean(profile?.premium) ||
    profile?.username === 'founder' ||
    profile?.userId === '000000000000000001'
  )
}

function accountMember(username: string, accounts: AccountMap): Member {
  const profile = accounts[username]
  return {
    id: `account:${username}`,
    userId: profile?.userId,
    name: profile?.displayName || username,
    username,
    role: 'MEMBER',
    roleColor: '#ffffff',
    nameScope: 'global',
    badges: profile?.badges ?? [],
    customBadge: profile?.customBadge,
    premium: Boolean(profile?.premium) || username === 'founder',
    status: 'offline',
    about: profile?.about,
    hue: 210,
    avatar: profile?.avatar,
    avatarFrame: profile?.avatarFrame,
    banner: profile?.banner,
    bannerPreset: profile?.bannerPreset,
    profileBackdrop: profile?.profileBackdrop,
    nameStyle: profile?.nameStyle,
    memberSince: profile?.memberSince,
    games: profile?.games,
  }
}

function copyInvite(onNotify: (text: string) => void) {
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(PROFILE_LINK).then(
      () => onNotify('Invite link copied to clipboard'),
      () => onNotify(PROFILE_LINK),
    )
  } else {
    onNotify(PROFILE_LINK)
  }
}

export function FriendsView({
  members,
  accounts,
  social,
  setSocial,
  servers,
  dmConversations,
  voiceSeconds,
  reduceMotion = false,
  onOpenDm,
  onOpenAccount,
  onNotify,
}: {
  members: Member[]
  accounts: AccountMap
  social: SocialStore
  setSocial: Dispatch<SetStateAction<SocialStore>>
  servers: Server[]
  dmConversations: DmConversationSummary[]
  voiceSeconds: Record<string, number>
  reduceMotion?: boolean
  onOpenDm: (username: string) => void
  onOpenAccount: (username: string) => void
  onNotify: (text: string) => void
}) {
  const [tab, setTab] = useState<FriendsTab>('online')
  const [query, setQuery] = useState('')
  const [name, setName] = useState('')

  const self = members.find((member) => member.isSelf)
  const selfUsername = self?.username ?? ''
  const entry = socialEntry(social, selfUsername)
  const search = query.trim().toLowerCase()

  const matches = (username: string) => !search || username.toLowerCase().includes(search)
  const friends = entry.friends.filter(matches)
  const incoming = entry.incoming.filter(matches)
  const outgoing = entry.outgoing.filter(matches)
  const blocked = entry.blocked.filter(matches)

  const onlineFriends = friends.filter((username) => accounts[username]?.status === 'online')
  const visibleFriends = tab === 'online' ? onlineFriends : friends

  const globeFriends = useMemo<FriendGlobeEntry[]>(() => {
    const conversationByUsername = new Map(
      dmConversations.map((conversation) => [conversation.username, conversation]),
    )
    return entry.friends
      .map<FriendGlobeEntry>((username) => {
        const profile = accounts[username]
        const conversation = conversationByUsername.get(username)
        const mutualServers = servers.filter(
          (server) =>
            server.members.some((member) => member.username === selfUsername) &&
            server.members.some((member) => member.username === username),
        ).length
        return {
          username,
          displayName: accountName(username, accounts),
          avatar: profile?.avatar,
          avatarFrame: profile?.avatarFrame,
          status: profile?.status ?? 'offline',
          nameStyle: profile?.nameStyle,
          premium: accountPremium(profile),
          lastMessage: conversation?.preview ?? '',
          lastMessageTime: conversation?.time ?? '',
          messageCount: conversation?.count ?? 0,
          voiceSeconds: voiceSeconds[username] ?? 0,
          mutualServers,
          memberSince: profile?.memberSince,
          spotify: profile?.spotify,
        }
      })
      .sort((a, b) => {
        const aOnline = a.status === 'online' ? 0 : 1
        const bOnline = b.status === 'online' ? 0 : 1
        return aOnline - bOnline || a.displayName.localeCompare(b.displayName)
      })
  }, [accounts, dmConversations, entry.friends, selfUsername, servers, voiceSeconds])

  const addFriend = () => {
    const username = name.trim().replace(/^@/, '').toLowerCase()
    if (username.length < 2 || username.length > 14) {
      onNotify('Usernames are 2–14 characters.')
      return
    }
    if (username === selfUsername) {
      onNotify('That is you — try someone else.')
      return
    }
    if (!accounts[username]) {
      onNotify(`No DihSeek account named @${username} exists on this device yet.`)
      return
    }
    const result = sendFriendRequest(social, selfUsername, username)
    if (result.error) {
      onNotify(result.error)
      return
    }
    setSocial(result.store)
    setName('')
    setTab('pending')
    onNotify(`Friend request sent to @${username}`)
  }

  const removeFriendRow = (username: string) => {
    setSocial((prev) => removeFriend(prev, selfUsername, username))
    onNotify(`@${username} removed from your friends`)
  }

  const blockRow = (username: string) => {
    setSocial((prev) => blockUser(prev, selfUsername, username))
    onNotify(`@${username} blocked`)
  }

  const countFor = (id: FriendsTab) => {
    if (id === 'pending') return entry.incoming.length + entry.outgoing.length
    if (id === 'blocked') return entry.blocked.length
    if (id === 'online') return onlineFriends.length
    return entry.friends.length
  }

  const emptyCopy = {
    online: 'No friends are online right now.',
    all: 'No friends yet. Add someone to get started.',
    pending: 'No pending requests.',
    blocked: 'No blocked users.',
  }[tab]

  return (
    <section className="friends-view friends-view-wide" aria-label="Friends">
      <header className="friends-header">
        <div className="friends-title">
          <Icon name="users" size={22} />
          <h2>Friends</h2>
          <span className="friends-subtitle">Your people, in one place.</span>
        </div>
        <div className="friends-header-actions">
          <button
            type="button"
            className="pill-btn pill-primary"
            onClick={() => {
              setTab('all')
              setQuery('')
            }}
          >
            <Icon name="plus" size={15} /> Add friend
          </button>
        </div>
      </header>

      <div className="friends-layout">
        <aside className="friends-sidebar">
          <div className="friends-tabs">
            {(['online', 'all', 'pending', 'blocked'] as FriendsTab[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`friends-tab ${tab === id ? 'is-active' : ''}`}
                onClick={() => setTab(id)}
              >
                <span>{id[0].toUpperCase() + id.slice(1)}</span>
                <span className="friends-tab-count">{countFor(id)}</span>
              </button>
            ))}
          </div>

          <label className="friends-search">
            <Icon name="search" size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${
                tab === 'pending' ? 'requests' : tab === 'blocked' ? 'blocked users' : 'friends'
              }...`}
              aria-label="Search friends"
            />
          </label>

          <div className="friends-scroll">
            {tab === 'pending' ? (
              incoming.length + outgoing.length > 0 ? (
                <div className="friends-list">
                  {incoming.map((username) => (
                    <div className="pending-row" key={`in-${username}`}>
                      <Avatar
                        name={accountName(username, accounts)}
                        hue={210}
                        src={accounts[username]?.avatar}
                        size={36}
                        frame={accounts[username]?.avatarFrame}
                      />
                      <span className="pending-meta">
                        <strong>
                          {accounts[username]?.nameStyle ? (
                            <NameText
                              name={accountName(username, accounts)}
                              style={accounts[username].nameStyle}
                              animate={Boolean(accounts[username].nameStyle?.animate && accountPremium(accounts[username]))}
                            />
                          ) : (
                            accountName(username, accounts)
                          )}
                        </strong>
                        <span>@{username} · wants to be friends</span>
                      </span>
                      <span className="friend-row-actions">
                        <button
                          type="button"
                          className="text-btn text-btn-accent"
                          onClick={() => {
                            setSocial((prev) => acceptFriendRequest(prev, selfUsername, username))
                            onNotify(`You and @${username} are now friends`)
                          }}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => {
                            setSocial((prev) => declineFriendRequest(prev, selfUsername, username))
                            onNotify(`Request from @${username} declined`)
                          }}
                        >
                          Decline
                        </button>
                      </span>
                    </div>
                  ))}
                  {outgoing.map((username) => (
                    <div className="pending-row" key={`out-${username}`}>
                      <Avatar
                        name={accountName(username, accounts)}
                        hue={210}
                        src={accounts[username]?.avatar}
                        size={36}
                        frame={accounts[username]?.avatarFrame}
                      />
                      <span className="pending-meta">
                        <strong>{accountName(username, accounts)}</strong>
                        <span>@{username} · request sent</span>
                      </span>
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          setSocial((prev) => cancelFriendRequest(prev, selfUsername, username))
                          onNotify(`Request to @${username} cancelled`)
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="friends-empty">
                  <span>
                    <Icon name="bell" size={30} />
                  </span>
                  <p>{emptyCopy}</p>
                </div>
              )
            ) : tab === 'blocked' ? (
              blocked.length > 0 ? (
                <div className="friends-list">
                  {blocked.map((username) => (
                    <div className="pending-row" key={username}>
                      <span className="pending-avatar">{username.slice(0, 1).toUpperCase()}</span>
                      <span className="pending-meta">
                        <strong>@{username}</strong>
                        <span>Blocked</span>
                      </span>
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          setSocial((prev) => unblockUser(prev, selfUsername, username))
                          onNotify(`@${username} unblocked`)
                        }}
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="friends-empty">
                  <span>
                    <Icon name="shield" size={30} />
                  </span>
                  <p>{emptyCopy}</p>
                </div>
              )
            ) : visibleFriends.length > 0 ? (
              <div className="friends-list">
                {visibleFriends.map((username) => {
                  const profile = accounts[username]
                  return (
                    <div className="friend-row-wrap" key={username}>
                      <button
                        type="button"
                        className="friend-row"
                        onClick={() => onOpenAccount(username)}
                      >
                        <Avatar
                          name={accountName(username, accounts)}
                          hue={210}
                          src={profile?.avatar}
                          size={40}
                          status="offline"
                          showStatus
                          frame={profile?.avatarFrame}
                        />
                        <span className="friend-meta">
                          <span className="friend-name">
                            <NameText
                              name={accountName(username, accounts)}
                              style={profile?.nameStyle}
                              animate={Boolean(profile?.nameStyle?.animate && accountPremium(profile))}
                            />
                          </span>
                          <span className="friend-sub">
                            {profile?.about || `@${username}`}
                          </span>
                        </span>
                      </button>
                      <span className="friend-row-actions">
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => removeFriendRow(username)}
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          className="text-btn text-btn-danger"
                          onClick={() => blockRow(username)}
                        >
                          Block
                        </button>
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="friends-empty">
                <span>
                  <Icon name="users" size={30} />
                </span>
                <p>{emptyCopy}</p>
              </div>
            )}
          </div>

          <footer className="friends-footer">
            <span>
              <StatusDot status="online" /> {onlineFriends.length} online
            </span>
            <span className="friends-footer-hint">Stored on this device</span>
          </footer>
        </aside>

        <main className="friends-main">
          <FriendGlobe
            friends={globeFriends}
            reduceMotion={reduceMotion}
            onOpenDm={onOpenDm}
            onOpenAccount={onOpenAccount}
          />

          <div className="friends-conversations">
            <div className="friends-conversations-head">
              <div>
                <h3>Direct messages</h3>
                <p>Conversations stay here whether or not you are friends.</p>
              </div>
              <span className="friends-conversations-count">{dmConversations.length}</span>
            </div>
            {dmConversations.length > 0 ? (
              <div className="friends-conversation-list">
                {dmConversations.map((conversation) => {
                  const profile = accounts[conversation.username]
                  const isFriend = entry.friends.includes(conversation.username)
                  return (
                    <button
                      type="button"
                      className="friends-conversation"
                      key={conversation.threadId}
                      onClick={() => onOpenDm(conversation.username)}
                    >
                      <Avatar
                        name={conversation.displayName}
                        hue={210}
                        src={conversation.avatar}
                        size={42}
                        status={profile?.status ?? 'offline'}
                        showStatus
                        frame={conversation.avatarFrame}
                      />
                      <span className="friends-conversation-copy">
                        <span className="friends-conversation-top">
                          <strong>
                            <NameText
                              name={conversation.displayName}
                              style={profile?.nameStyle}
                              animate={Boolean(profile?.nameStyle?.animate && accountPremium(profile))}
                            />
                          </strong>
                          <span className="friends-conversation-time">{conversation.time}</span>
                        </span>
                        <span className="friends-conversation-bottom">
                          <span className="friends-conversation-preview">
                            {conversation.preview || 'No messages yet'}
                          </span>
                          {!isFriend && (
                            <span className="friends-conversation-status">Not a friend</span>
                          )}
                        </span>
                      </span>
                      <span className="friends-conversation-count" title={`${conversation.count} messages`}>
                        {conversation.count}
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="friends-conversations-empty">
                <Icon name="at" size={17} />
                <span>
                  Open anyone's profile and choose <strong>Message</strong> to start a private
                  thread. Non-friends show up here too.
                </span>
              </div>
            )}
          </div>

          <div className="add-friend-panel">
            <span className="add-friend-icon">
              <Icon name="users" size={26} />
            </span>
            <h3>Add friend</h3>
            <p>You can add friends with their DihSeek username.</p>
            <div className="add-friend-form">
              <input
                className="add-friend-input"
                value={name}
                maxLength={14}
                onChange={(event) => setName(event.target.value.replace(/\s+/g, ''))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') addFriend()
                }}
                placeholder="Enter a username"
                aria-label="Friend username"
              />
              <button type="button" className="pill-btn pill-primary" onClick={addFriend}>
                Add friend
              </button>
            </div>
            <span className="add-friend-hint">
              Only real accounts saved on this device exist. Create another account from
              Settings → Accounts, then send a request between them.
            </span>
          </div>

          <div className="friends-main-empty">
            <span>🫂</span>
            <h4>Your friends will show up here</h4>
            <p>Add someone by username or invite a friend to DihSeek.</p>
            <button type="button" className="pill-btn" onClick={() => copyInvite(onNotify)}>
              <Icon name="link" size={15} /> Copy invite link
            </button>
          </div>

          {self && (
            <div className="friends-self-card">
              <Avatar
                name={self.name}
                hue={self.hue}
                src={self.avatar}
                size={36}
                status={self.status}
                showStatus
                isSelf
                frame={self.avatarFrame}
              />
              <div>
                <NameText
                  name={self.name}
                  style={self.nameStyle}
                  animate={Boolean(self.nameStyle?.animate && self.premium)}
                />
                <span>@{self.username}</span>
              </div>
              {(self.serverTags ?? []).slice(0, 2).map((tag) => (
                <ServerTagBadge key={tag.key} tag={tag} />
              ))}
            </div>
          )}
        </main>
      </div>
    </section>
  )
}

export function TeammatesView({
  members,
  accounts,
  onOpenAccount,
  onNotify,
  reduceMotion,
}: {
  members: Member[]
  accounts: AccountMap
  onOpenAccount: (username: string) => void
  onNotify: (text: string) => void
  reduceMotion?: boolean
}) {
  const [selected, setSelected] = useState(
    GAME_CATALOG[Math.floor(GAME_CATALOG.length / 2)].id,
  )
  const [language, setLanguage] = useState('English')
  const [looking, setLooking] = useState(false)
  const [prefs, setPrefs] = usePersistentState('dihseek.teammates.v1', {
    age: '',
    language: 'English',
  })

  const self = members.find((member) => member.isSelf)
  const game = GAME_CATALOG.find((item) => item.id === selected) ?? GAME_CATALOG[0]
  const players = useMemo(
    () =>
      Object.entries(accounts)
        .filter(([username]) => username !== self?.username)
        .filter(([, profile]) => (profile.games ?? []).includes(selected)),
    [accounts, selected, self?.username],
  )

  const search = () => {
    const numericAge = Number(prefs.age)
    if (prefs.age && (!Number.isFinite(numericAge) || numericAge < 13 || numericAge > 99)) {
      onNotify('Enter an age between 13 and 99.')
      return
    }
    setPrefs((prev) => ({ ...prev, language }))
    setLooking(true)
    onNotify(
      players.length > 0
        ? `Found ${players.length} ${game.name} player${players.length === 1 ? '' : 's'}`
        : `No ${game.name} players on this device yet`,
    )
  }

  return (
    <section className="friends-view teammates-view" aria-label="Teammates">
      <header className="friends-header">
        <div className="friends-title">
          <Icon name="shield" size={22} />
          <h2>Teammates</h2>
          <span className="friends-subtitle">Squad up with people from DihSeek</span>
        </div>
        <div className="friends-header-actions">
          <button
            type="button"
            className="pill-btn pill-primary"
            onClick={() => copyInvite(onNotify)}
          >
            <Icon name="link" size={15} /> Invite to party
          </button>
        </div>
      </header>

      <div className="teammates-layout">
        <div className="teammates-games">
          <div className="games-head">
            <div className="games-label">Games</div>
            <span className="games-hint">Move across the deck or use ← →</span>
          </div>
          <GameGallery
            activeIndex={Math.max(
              0,
              GAME_CATALOG.findIndex((item) => item.id === selected),
            )}
            reduceMotion={reduceMotion}
            onSelect={(index) => {
              setSelected(GAME_CATALOG[index].id)
              setLooking(false)
            }}
          />

          {looking && (
            <div className="teammates-result">
              <span>{players.length > 0 ? '🎮' : '🛰️'}</span>
              <h4>
                {players.length > 0
                  ? `${players.length} ${game.name} player${players.length === 1 ? '' : 's'}`
                  : 'No teammates yet'}
              </h4>
              <p>
                {players.length > 0
                  ? 'Open a profile to invite them to your party.'
                  : `No other account on this device has ${game.name} on their profile. Add the game in Settings → Profile, or invite a friend to join DihSeek.`}
              </p>
              {players.length > 0 && (
                <div className="teammates-player-list">
                  {players.map(([username, profile]) => (
                    <button
                      type="button"
                      className="teammates-player"
                      key={username}
                      onClick={() => onOpenAccount(username)}
                    >
                      <Avatar
                        name={profile.displayName}
                        hue={210}
                        src={profile.avatar}
                        size={34}
                        frame={profile.avatarFrame}
                      />
                      <span>
                        <strong>{profile.displayName}</strong>
                        <span>@{username}</span>
                      </span>
                      <Icon name="chevronRight" size={15} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <aside className="teammates-search-panel">
          <div className="teammates-search-head">
            <Icon name="search" size={18} />
            <h3>Your search</h3>
          </div>

          <label className="field">
            <span className="field-label">GAME</span>
            <select
              className="text-input"
              value={selected}
              onChange={(event) => {
                setSelected(event.target.value)
                setLooking(false)
              }}
            >
              {GAME_CATALOG.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">YOUR AGE · OPTIONAL</span>
            <input
              className="text-input"
              value={prefs.age}
              inputMode="numeric"
              maxLength={2}
              onChange={(event) =>
                setPrefs((prev) => ({ ...prev, age: event.target.value.replace(/\D/g, '') }))
              }
              placeholder="13–99"
            />
          </label>

          <label className="field">
            <span className="field-label">LANGUAGE</span>
            <select
              className="text-input"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {['English', 'French', 'German', 'Spanish', 'Japanese'].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <button type="button" className="pill-btn pill-primary teammates-search-btn" onClick={search}>
            Search &amp; join <Icon name="chevronRight" size={15} />
          </button>

          <div className="teammates-search-note">
            <Icon name="shield" size={15} />
            <span>
              Only real DihSeek accounts on this device are shown. No bots, no fake players.
            </span>
          </div>
        </aside>
      </div>
    </section>
  )
}
