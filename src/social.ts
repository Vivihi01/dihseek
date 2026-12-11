/* ---------------------------------------------------------------- social */

export type SocialEntry = {
  friends: string[]
  incoming: string[]
  outgoing: string[]
  blocked: string[]
  following: string[]
  followers: string[]
}

export type SocialStore = Record<string, SocialEntry>

export function emptySocialEntry(): SocialEntry {
  return { friends: [], incoming: [], outgoing: [], blocked: [], following: [], followers: [] }
}

export function socialEntry(store: SocialStore, username: string): SocialEntry {
  const entry = store[username]
  if (!entry) return emptySocialEntry()
  return {
    friends: entry.friends ?? [],
    incoming: entry.incoming ?? [],
    outgoing: entry.outgoing ?? [],
    blocked: entry.blocked ?? [],
    following: entry.following ?? [],
    followers: entry.followers ?? [],
  }
}

function unique(list: string[]): string[] {
  return [...new Set(list)]
}

export function sendFriendRequest(
  store: SocialStore,
  from: string,
  to: string,
): { store: SocialStore; error?: string } {
  if (from === to) return { store, error: 'That is you — try someone else.' }
  const mine = socialEntry(store, from)
  const theirs = socialEntry(store, to)
  if (mine.blocked.includes(to)) return { store, error: `Unblock @${to} first.` }
  if (theirs.blocked.includes(from)) return { store, error: `@${to} is not accepting requests.` }
  if (mine.friends.includes(to)) return { store, error: `@${to} is already your friend.` }
  if (mine.outgoing.includes(to)) return { store, error: `A request to @${to} is already pending.` }
  if (mine.incoming.includes(to)) return { store, error: `@${to} already sent you a request — accept it instead.` }

  return {
    store: {
      ...store,
      [from]: { ...mine, outgoing: unique([...mine.outgoing, to]) },
      [to]: { ...theirs, incoming: unique([...theirs.incoming, from]) },
    },
  }
}

export function acceptFriendRequest(
  store: SocialStore,
  me: string,
  other: string,
): SocialStore {
  const mine = socialEntry(store, me)
  const theirs = socialEntry(store, other)
  return {
    ...store,
    [me]: {
      ...mine,
      friends: unique([...mine.friends, other]),
      incoming: mine.incoming.filter((item) => item !== other),
      outgoing: mine.outgoing.filter((item) => item !== other),
    },
    [other]: {
      ...theirs,
      friends: unique([...theirs.friends, me]),
      incoming: theirs.incoming.filter((item) => item !== me),
      outgoing: theirs.outgoing.filter((item) => item !== me),
    },
  }
}

export function declineFriendRequest(
  store: SocialStore,
  me: string,
  other: string,
): SocialStore {
  const mine = socialEntry(store, me)
  const theirs = socialEntry(store, other)
  return {
    ...store,
    [me]: { ...mine, incoming: mine.incoming.filter((item) => item !== other) },
    [other]: { ...theirs, outgoing: theirs.outgoing.filter((item) => item !== me) },
  }
}

export function cancelFriendRequest(
  store: SocialStore,
  me: string,
  other: string,
): SocialStore {
  const mine = socialEntry(store, me)
  const theirs = socialEntry(store, other)
  return {
    ...store,
    [me]: { ...mine, outgoing: mine.outgoing.filter((item) => item !== other) },
    [other]: { ...theirs, incoming: theirs.incoming.filter((item) => item !== me) },
  }
}

export function removeFriend(store: SocialStore, me: string, other: string): SocialStore {
  const mine = socialEntry(store, me)
  const theirs = socialEntry(store, other)
  return {
    ...store,
    [me]: { ...mine, friends: mine.friends.filter((item) => item !== other) },
    [other]: { ...theirs, friends: theirs.friends.filter((item) => item !== me) },
  }
}

export function blockUser(store: SocialStore, me: string, other: string): SocialStore {
  const mine = socialEntry(store, me)
  const theirs = socialEntry(store, other)
  return {
    ...store,
    [me]: {
      ...mine,
      blocked: unique([...mine.blocked, other]),
      friends: mine.friends.filter((item) => item !== other),
      incoming: mine.incoming.filter((item) => item !== other),
      outgoing: mine.outgoing.filter((item) => item !== other),
      following: mine.following.filter((item) => item !== other),
      followers: mine.followers.filter((item) => item !== other),
    },
    [other]: {
      ...theirs,
      friends: theirs.friends.filter((item) => item !== me),
      incoming: theirs.incoming.filter((item) => item !== me),
      outgoing: theirs.outgoing.filter((item) => item !== me),
      following: theirs.following.filter((item) => item !== me),
      followers: theirs.followers.filter((item) => item !== me),
    },
  }
}

export function unblockUser(store: SocialStore, me: string, other: string): SocialStore {
  const mine = socialEntry(store, me)
  return {
    ...store,
    [me]: { ...mine, blocked: mine.blocked.filter((item) => item !== other) },
  }
}

export function followUser(
  store: SocialStore,
  me: string,
  other: string,
): { store: SocialStore; error?: string } {
  if (me === other) return { store, error: 'That is you — follow someone else.' }
  const mine = socialEntry(store, me)
  const theirs = socialEntry(store, other)
  if (mine.blocked.includes(other)) return { store, error: `Unblock @${other} first.` }
  if (theirs.blocked.includes(me)) return { store, error: `@${other} is not accepting follows.` }
  if (mine.following.includes(other)) return { store }
  return {
    store: {
      ...store,
      [me]: { ...mine, following: unique([...mine.following, other]) },
      [other]: { ...theirs, followers: unique([...theirs.followers, me]) },
    },
  }
}

export function unfollowUser(store: SocialStore, me: string, other: string): SocialStore {
  const mine = socialEntry(store, me)
  const theirs = socialEntry(store, other)
  return {
    ...store,
    [me]: { ...mine, following: mine.following.filter((item) => item !== other) },
    [other]: { ...theirs, followers: theirs.followers.filter((item) => item !== me) },
  }
}

export function isFollowing(store: SocialStore, me: string, other: string): boolean {
  return socialEntry(store, me).following.includes(other)
}

export function followCounts(
  store: SocialStore,
  username: string,
): { followers: number; following: number } {
  const entry = socialEntry(store, username)
  return { followers: entry.followers.length, following: entry.following.length }
}

export function purgeAccount(store: SocialStore, username: string): SocialStore {
  const next: SocialStore = {}
  for (const [key, entry] of Object.entries(store)) {
    if (key === username) continue
    next[key] = {
      friends: entry.friends.filter((item) => item !== username),
      incoming: entry.incoming.filter((item) => item !== username),
      outgoing: entry.outgoing.filter((item) => item !== username),
      blocked: entry.blocked.filter((item) => item !== username),
      following: entry.following.filter((item) => item !== username),
      followers: entry.followers.filter((item) => item !== username),
    }
  }
  return next
}
