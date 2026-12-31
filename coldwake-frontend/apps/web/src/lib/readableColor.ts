type Color = [number, number, number]

const parse = (hex: string): Color => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Color

function light(color: Color): number {
  const [red, green, blue] = color.map((part) => {
    const share = part / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** How far apart two colours are, from 1 to 21, as WCAG counts it. */
export function contrast(one: string, other: string): number {
  const [darker, lighter] = [light(parse(one)), light(parse(other))].sort((a, b) => a - b)
  return (lighter + 0.05) / (darker + 0.05)
}

// What WCAG asks of a line in a chart.
const LEAST = 3

/** A colour, made just as much lighter or darker as it takes to see a line of it on this background. */
export function readableColor(color: string, background: string): string {
  const towards = light(parse(background)) > 0.18 ? 0 : 255
  for (let share = 0; share < 1; share += 0.05) {
    const mixed = parse(color).map((part) => Math.round(part + (towards - part) * share))
    const hex = `#${mixed.map((part) => part.toString(16).padStart(2, '0')).join('')}`
    if (contrast(hex, background) >= LEAST) return hex
  }
  return towards ? '#ffffff' : '#000000'
}
