import { useMediaSrc } from '../mediaStore'
import { tagGlyphColor } from '../tagStyle'
import type { MemberServerTag } from '../types'

export function ServerTagBadge({ tag }: { tag: MemberServerTag }) {
  const icon = useMediaSrc(tag.icon)
  return (
    <span
      className="server-tag-badge"
      title={
        tag.roleName
          ? `${tag.serverName} · ${tag.roleName} role badge`
          : `${tag.serverName} · server badge`
      }
    >
      {icon ? (
        <img src={icon} alt="" className="server-tag-icon" draggable={false} />
      ) : (
        <span
          className="server-tag-glyph"
          style={{ background: tag.accent, color: tagGlyphColor(tag.accent) }}
        >
          {tag.glyph || tag.label.charAt(0)}
        </span>
      )}
      <span className="server-tag-label">{tag.label}</span>
    </span>
  )
}
