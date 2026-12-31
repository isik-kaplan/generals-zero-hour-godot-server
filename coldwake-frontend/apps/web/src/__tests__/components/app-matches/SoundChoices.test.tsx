import { SoundChoices } from '@/components/app-matches/SoundChoices'

import { choosePlayer } from '@/lib/playerChoices'

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

const slider = (name: string) => screen.getByRole<HTMLInputElement>('slider', { name })
const button = (name: string) => screen.getByRole('button', { name })
const heard = (name: string) => button(name).getAttribute('aria-pressed')

describe('SoundChoices', () => {
  beforeEach(() => choosePlayer({ music: 0.6, musicOn: false, effects: 1, effectsOn: true, hidden: [] }))

  it('sets how loud music and effects are, each by itself', () => {
    render(<SoundChoices mixes />)
    expect([slider('Music volume').value, slider('Effects volume').value]).toEqual(['0', '100'])
    fireEvent.change(slider('Effects volume'), { target: { value: '35' } })
    expect([slider('Music volume').value, slider('Effects volume').value]).toEqual(['0', '35'])
    // Turning it up switches it on.
    fireEvent.change(slider('Music volume'), { target: { value: '20' } })
    expect([heard('Music'), slider('Music volume').value]).toEqual(['true', '20'])
  })

  it('switches each off and on again at the volume it had', () => {
    render(<SoundChoices mixes />)
    fireEvent.change(slider('Effects volume'), { target: { value: '35' } })
    fireEvent.click(button('Effects'))
    expect([heard('Effects'), slider('Effects volume').value]).toEqual(['false', '0'])
    fireEvent.click(button('Effects'))
    expect([heard('Effects'), slider('Effects volume').value]).toEqual(['true', '35'])
  })

  it('is heard again after being turned down to nothing', () => {
    render(<SoundChoices mixes />)
    fireEvent.change(slider('Effects volume'), { target: { value: '0' } })
    expect(heard('Effects')).toBe('false')
    fireEvent.click(button('Effects'))
    expect([heard('Effects'), slider('Effects volume').value]).toEqual(['true', '50'])
  })
})
