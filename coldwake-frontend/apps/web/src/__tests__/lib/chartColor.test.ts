import { chartColor, hexColor } from '@/lib/chartColor'

import { expect, it, vi } from 'vitest'

it('spells a variable of the stylesheet as red, green, blue and how solid', () => {
  const context = { fillStyle: '', fillRect: vi.fn(), getImageData: () => ({ data: [10, 20, 30, 51] }) }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
  const element = document.createElement('div')
  element.style.setProperty('--line-1', 'oklch(52% 0.125 52)')
  expect(chartColor(element, '--line-1')).toBe('rgba(10, 20, 30, 0.2)')
  expect(context.fillStyle).toBe('oklch(52% 0.125 52)')
  expect(hexColor(element, '--line-1')).toBe('#0a141e')
})
