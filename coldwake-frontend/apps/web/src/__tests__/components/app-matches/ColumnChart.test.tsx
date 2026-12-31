import { ColumnChart } from '@/components/app-matches/ColumnChart'

import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

const heights = () => screen.getAllByRole('listitem').map((each) => (each.lastElementChild as HTMLElement).style.height)

it('draws each as high as it is beside the most', () => {
  const { rerender } = render(
    <ColumnChart
      label="Lengths"
      columns={[
        { name: '0', count: 2 },
        { name: '5', count: 8 },
      ]}
    />
  )
  expect(heights()).toEqual([expect.stringContaining('0.25'), expect.stringMatching(/\* 1\)|100%/)])
  rerender(<ColumnChart label="Lengths" columns={[{ name: '0', count: 0 }]} />)
  expect(heights()[0]).toMatch(/\* 0\)|0%|0px/)
})
