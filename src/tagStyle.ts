/** Picks a readable glyph color for a solid tag color (gradients stay white). */
export function tagGlyphColor(color: string): string {
  const match = /^#([a-f\d]{6})$/i.exec(color.trim())
  if (!match) return '#ffffff'
  const hex = match[1]
  const red = parseInt(hex.slice(0, 2), 16)
  const green = parseInt(hex.slice(2, 4), 16)
  const blue = parseInt(hex.slice(4, 6), 16)
  const luminance = (red * 299 + green * 587 + blue * 114) / 1000
  return luminance > 150 ? '#0b1220' : '#ffffff'
}
