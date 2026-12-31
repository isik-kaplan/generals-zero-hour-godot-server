/** A colour as the stylesheet has it, `--primary` or the like, in the one spelling a canvas library reads: it knows
 *  neither variables nor oklch. */
export function chartColor(element: HTMLElement, token: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = getComputedStyle(element).getPropertyValue(token)
  context.fillRect(0, 0, 1, 1)
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data
  return `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`
}

/** The same as #rrggbb, without how much shines through. */
export function hexColor(element: HTMLElement, token: string): string {
  const parts = chartColor(element, token).match(/\d+/g)!.slice(0, 3)
  return `#${parts.map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`
}
