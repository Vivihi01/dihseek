import { useMemo, useState } from 'react'
import type { Member, ServerRole } from '../types'
import { Icon } from './Icon'
import { Avatar, MemberName, NameText } from './ui'

type RoleGroup = {
  id: string
  label: string
  color: string
  style?: ServerRole['style']
  list: Member[]
}

export function MemberList({
  members,
  roles,
  onOpenMember,
}: {
  members: Member[]
  roles: ServerRole[]
  onOpenMember: (id: string) => void
}) {
  const [query, setQuery] = useState('')

  const groups = useMemo<RoleGroup[]>(() => {
    const q = query.trim().toLowerCase()
    const filtered = q
      ? members.filter(
          (member) =>
            member.name.toLowerCase().includes(q) ||
            member.username.toLowerCase().includes(q) ||
            member.role.toLowerCase().includes(q),
        )
      : members
    const hoisted = roles.filter((role) => role.hoist)
    const grouped: RoleGroup[] = []

    for (const role of hoisted) {
      const list = filtered
        .filter((member) => member.roleId === role.id)
        .sort((a, b) => a.name.localeCompare(b.name))
      if (list.length > 0) {
        grouped.push({
          id: role.id,
          label: role.name,
          color: role.color,
          style: role.style,
          list,
        })
      }
    }

    const rest = filtered
      .filter((member) => {
        const role = roles.find((item) => item.id === member.roleId)
        return !role || !role.hoist
      })
      .sort((a, b) => a.name.localeCompare(b.name))
    if (rest.length > 0) {
      grouped.push({
        id: 'members',
        label: 'MEMBERS',
        color: '#8794ad',
        list: rest,
      })
    }
    return grouped
  }, [members, query, roles])

  return (
    <aside className="members" aria-label="Members">
      <div className="members-search">
        <Icon name="search" size={15} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search members"
          aria-label="Search members"
        />
        {query && (
          <button
            type="button"
            className="members-search-clear"
            onClick={() => setQuery('')}
            aria-label="Clear search"
          >
            <Icon name="close" size={13} />
          </button>
        )}
      </div>

      <div className="members-head">
        <Icon name="users" size={16} />
        <span>MEMBERS</span>
        <span className="members-count">— {members.length.toLocaleString('en-US')}</span>
      </div>

      <div className="members-scroll">
        {groups.map((group) => (
          <div className="member-group" key={group.id}>
            <div className="member-group-label">
              <span
                className="member-group-dot"
                style={{ background: group.style?.from ?? group.color }}
              />
              {group.style ? (
                <NameText
                  name={group.label}
                  style={group.style}
                  animate={group.style.animate}
                  className="member-group-name"
                />
              ) : (
                <span className="member-group-name" style={{ color: group.color }}>
                  {group.label}
                </span>
              )}
            </div>
            {group.list.map((member) => (
              <button
                type="button"
                key={member.id}
                className={`member-row ${member.status === 'offline' ? 'is-offline' : ''}`}
                onClick={() => onOpenMember(member.id)}
                title={`${member.name} — ${member.role}`}
              >
                <Avatar
                  name={member.name}
                  hue={member.hue}
                  src={member.avatar}
                  size={32}
                  status={member.status}
                  showStatus
                  isSelf={member.isSelf}
                  frame={member.avatarFrame}
                />
                <span className="member-meta">
                  <span className="member-name-line">
                    <MemberName member={member} className="member-name" />
                  </span>
                  <span className="member-sub">
                    {member.activity ?? member.about ?? `@${member.username}`}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}

        {groups.length === 0 && (
          <div className="members-empty">Nobody matches “{query}”.</div>
        )}
      </div>
    </aside>
  )
}
