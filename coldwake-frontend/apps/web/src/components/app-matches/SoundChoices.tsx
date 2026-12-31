'use client'

import { Volume2Icon, VolumeXIcon } from 'lucide-react'

import { Button } from '@/components/base/button'

import { useClientTranslation } from '@/i18n/client'
import { choosePlayer, usePlayerChoices } from '@/lib/playerChoices'

/** How loud a match is: music and effects apart, each with a switch that keeps its volume. A player that can't mix them
 *  only gets the switch for the music. */
export function SoundChoices({ mixes }: { mixes: boolean }) {
  const { t } = useClientTranslation(['matches'])
  const { music, musicOn, effects, effectsOn } = usePlayerChoices()
  const kinds = [
    {
      label: t('matches:watchMusic'),
      volume: t('matches:watchMusicVolume'),
      value: music,
      on: musicOn,
      choose: (value: number, on: boolean) => choosePlayer({ music: value, musicOn: on }),
    },
    {
      label: t('matches:watchEffects'),
      volume: t('matches:watchEffectsVolume'),
      value: effects,
      on: effectsOn,
      choose: (value: number, on: boolean) => choosePlayer({ effects: value, effectsOn: on }),
    },
  ]
  return kinds.slice(0, mixes ? 2 : 1).map(({ label, volume, value, on, choose }) => {
    const heard = on && value > 0
    return (
      <span key={label} className="flex items-center gap-1">
        <Button
          size="sm"
          variant={heard ? 'secondary' : 'ghost'}
          aria-pressed={heard}
          // Switched on at nothing, it would stay silent.
          onClick={() => choose(value || 0.5, !heard)}
        >
          {heard ? <Volume2Icon aria-hidden /> : <VolumeXIcon aria-hidden />}
          {label}
        </Button>
        {mixes && (
          <input
            type="range"
            aria-label={volume}
            min={0}
            max={100}
            value={on ? Math.round(value * 100) : 0}
            onChange={(event) => choose(Number(event.target.value) / 100, true)}
            className="w-20 accent-primary"
          />
        )}
      </span>
    )
  })
}
