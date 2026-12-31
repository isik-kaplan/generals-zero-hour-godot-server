'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type React from 'react'

import { MaximizeIcon, MinimizeIcon, PauseIcon, PlayIcon, XIcon } from 'lucide-react'

import { Button } from '@/components/base/button'

import { useClientTranslation } from '@/i18n/client'
import { TURNS_A_SECOND, matchLength } from '@/lib/matches'
import { type Moment, huntsIn } from '@/lib/moments'
import { usePlayerChoices } from '@/lib/playerChoices'
import { readableColor } from '@/lib/readableColor'
import { onJump, tellTime } from '@/lib/replayJump'
import { useFullScreen } from '@/lib/useFullScreen'
import { type Mark, type Playing, useReplayPlayer } from '@/lib/useReplayPlayer'
import { useResting } from '@/lib/useResting'
import { cn } from '@/lib/utils'

import type { ApiType } from '@coldwake-server/api'

import { MomentLegend, MomentRows, type Seated } from './Moments'
import { playerName } from './PlayerName'
import { SoundChoices } from './SoundChoices'

const SPEEDS = [0.5, 1, 2, 4, 8]
const NOBODY = -1
const SKIP_SECONDS = 10
const LEAD_SECONDS = 5
// The dark ground of `.dusk`, on which the players' colours have to be seen.
const GROUND = '#141a22'
// As wide as the window, but never so high that the controls beneath it leave the screen, a row a player among them.
const WIDE = 'aspect-(--shape) w-full md:max-w-[calc((100svh-13rem-var(--rows)*1.25rem)*var(--shape))]'

type Player = ReturnType<typeof useReplayPlayer>

/** Watching a match's replay here, as wide as the window or the screen. The picture is the frame's, everything around it
 *  ours: this whole section fills the screen, so the frame needs no right to. `poster` lies behind it until it opens.
 *  `moments` and `colors` by seat are the match's course; without one the replay's own list is marked. */
export function ReplayPlayer({
  match,
  poster,
  moments,
  colors,
}: {
  match: ApiType<'Match'>
  poster?: React.ReactNode
  moments?: Moment[]
  colors?: Map<number, string>
}) {
  const { t } = useClientTranslation(['matches'])
  const stage = useRef<HTMLElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const { full, leave, toggle } = useFullScreen(stage)
  const [resting, wake] = useResting(full)
  const player = useReplayPlayer(match.id, frame, (input) => {
    wake()
    if (input.what === 'key') press(input.code)
    if (input.what === 'double') toggle()
  })
  const { playing } = player
  const choices = usePlayerChoices()
  const marked = playing ? (moments ?? momentsIn(player.marks, playing.rate)) : []
  const seats = match.players.map((each) => ({
    seat: each.seat,
    // The names are the server's, never the frame's.
    name: playerName(each, t),
    color: colors?.has(each.seat)
      ? readableColor(colors.get(each.seat)!, GROUND)
      : `var(--line-${(each.seat % 8) + 1})`,
  }))
  const rows = new Set(marked.filter(({ kind }) => !choices.hidden.includes(kind)).map(({ seat }) => seat)).size
  const shape = { '--shape': player.shape, '--rows': rows } as React.CSSProperties

  const close = () => {
    if (full) leave()
    player.close()
  }
  const pause = () => {
    if (playing && !playing.ended) player.ask({ type: 'pause', on: !playing.paused })
  }
  const skip = (seconds: number) => {
    if (!playing) return
    const to = (playing.jump || playing.frame) + seconds * playing.rate
    player.ask({ type: 'jump', step: Math.min(playing.frames, Math.max(1, to)) })
  }
  /** Whether the key means something here. */
  function press(code: string): boolean {
    const does = new Map([
      ['Space', pause],
      ['ArrowLeft', () => skip(-SKIP_SECONDS)],
      ['ArrowRight', () => skip(SKIP_SECONDS)],
      ['KeyF', toggle],
      // The browser's own full screen ends by itself; the filled window doesn't.
      ['Escape', () => full && leave()],
    ]).get(code)
    if (!player.page || !does) return false
    wake()
    does()
    return true
  }
  const go = ({ frames, rate }: Playing, seconds: number) =>
    player.ask({ type: 'jump', step: Math.min(frames, Math.max(1, Math.round(seconds * rate))) })
  // A moment asked for before the match runs, which it goes to as soon as it does.
  const awaited = useRef<number>(undefined)
  const jumped = useEffectEvent((seconds: number) => {
    stage.current!.scrollIntoView({ block: 'nearest' })
    if (playing) return go(playing, seconds)
    awaited.current = seconds
    if (!player.page) void player.open()
  })
  const ran = useEffectEvent(() => {
    tellTime(playing && playing.frame / playing.rate)
    if (!playing?.frames || awaited.current === undefined) return
    go(playing, awaited.current)
    awaited.current = undefined
  })
  useEffect(() => ran(), [playing])
  const music = choices.musicOn ? choices.music : 0
  const effects = choices.effectsOn ? choices.effects : 0
  const running = playing !== undefined
  const { mixes } = player
  // As every player is at its start.
  const playsMusic = useRef(false)
  // Without a mix, only whether there is music counts.
  const volumes = mixes ? `${music} ${effects}` : music > 0
  const mix = useEffectEvent(() => {
    if (mixes) player.ask({ type: 'sound', music, effects })
    else if (music > 0 !== playsMusic.current) player.ask({ type: 'music', on: music > 0 })
    playsMusic.current = music > 0
  })
  // At the start and at each change.
  useEffect(() => {
    if (running) mix()
    else playsMusic.current = false
  }, [running, volumes])
  useEffect(() => onJump((seconds) => jumped(seconds)), [])
  const pressed = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
    // A field takes every key itself, and a button the space bar.
    const own = event.code === 'Space' ? 'input, textarea, select, button, a' : 'input, textarea, select'
    if ((event.target as Element).closest?.(own)) return
    if (press(event.code)) event.preventDefault()
  })
  useEffect(() => {
    const hear = (event: KeyboardEvent) => pressed(event)
    window.addEventListener('keydown', hear)
    return () => window.removeEventListener('keydown', hear)
  }, [])

  const sentences = {
    broken: t('matches:watchFailed'),
    noPlayer: t('matches:watchNoPlayer'),
    noMap: t('matches:watchNoMap'),
    busy: t('matches:watchBusy'),
  }
  if (!player.page) {
    return (
      <section
        ref={stage}
        aria-label={t('matches:watchMatch')}
        className="dusk relative isolate w-full overflow-hidden bg-black"
      >
        {poster}
        {/* No higher than a band, so the charts beneath it are in sight. */}
        <div className="flex h-72 flex-col items-center justify-center gap-4 p-4 text-center md:h-88">
          <button
            type="button"
            onClick={player.open}
            className="group flex cursor-pointer flex-col items-center gap-4 outline-none"
          >
            <span className="grid size-20 place-items-center bg-primary painted text-primary-foreground group-hover:bg-primary/90 group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-ring sm:size-28">
              <PlayIcon aria-hidden className="size-10 fill-current sm:size-14" />
            </span>
            <span className="font-heading text-2xl font-semibold sm:text-3xl">{t('matches:watchMatch')}</span>
          </button>
          {player.failed && (
            <p role="alert" className="bg-canvas px-3 py-2">
              {sentences[player.failed]}
            </p>
          )}
        </div>
      </section>
    )
  }
  return (
    <section
      ref={stage}
      aria-label={t('matches:watchMatch')}
      onPointerMove={wake}
      onPointerDown={wake}
      className={cn(
        'dusk w-full bg-black text-sm',
        full ? 'fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 p-0' : 'relative'
      )}
    >
      <div style={shape} className={cn('relative mx-auto', full ? 'size-full' : WIDE)}>
        {/* Never allow-same-origin: the replay is a stranger's, and what it does to the player has to stay in there. */}
        <iframe
          ref={frame}
          src={player.page}
          sandbox="allow-scripts"
          allow="autoplay"
          referrerPolicy="no-referrer"
          title={t('matches:watchPicture')}
          className="size-full bg-black"
        />
        {/* Over the frame while nothing moves: the first movement or touch is then the page's, and wakes the controls. */}
        {resting && <div className="absolute inset-0 cursor-none" onDoubleClick={toggle} />}
        {!playing && (
          <div className="absolute inset-0 grid place-items-center bg-canvas p-4">
            <div className="flex w-full max-w-md flex-col gap-3">
              <p role="status">{t('matches:watchLoading')}</p>
              <progress
                aria-label={t('matches:watchLoaded')}
                value={player.loading?.done ?? 0}
                max={player.loading?.total || 1}
                className="h-2 w-full accent-primary"
              />
            </div>
          </div>
        )}
      </div>
      <div
        className={cn(
          'flex flex-col gap-1.5 px-3 py-2 transition-opacity duration-150 motion-reduce:transition-none sm:px-4',
          full ? 'absolute inset-x-0 bottom-0 bg-canvas/85' : 'bg-canvas',
          resting && 'pointer-events-none opacity-0 has-focus-visible:pointer-events-auto has-focus-visible:opacity-100'
        )}
      >
        {playing && <TimeLine player={player} playing={playing} pause={pause} moments={marked} seats={seats} />}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {playing && <Choices match={match} player={player} playing={playing} />}
          {playing && <SoundChoices mixes={mixes} />}
          <MomentLegend moments={marked} />
          <span className="ml-auto flex items-center gap-1">
            <Button size="sm" variant="ghost" title={t('matches:watchKeys')} aria-pressed={full} onClick={toggle}>
              {full ? <MinimizeIcon aria-hidden /> : <MaximizeIcon aria-hidden />}
              {t('matches:watchFull')}
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label={t('matches:watchClose')} onClick={close}>
              <XIcon aria-hidden />
            </Button>
          </span>
        </div>
      </div>
    </section>
  )
}

type Shown = { player: Player; playing: Playing }

/** What the replay itself knows of the match, as the frame sends it. */
function momentsIn(marks: Mark[], rate: number): Moment[] {
  return marks
    .flatMap((mark): Moment[] => {
      const at = { seat: mark.seat, at: mark.step / rate }
      if (mark.kind === 'promotion') return [{ ...at, kind: 'promotion', rank: mark.rank }]
      return mark.kind === 'defeated' ? [{ ...at, kind: 'defeat' }] : []
    })
    .concat(
      huntsIn(
        marks.flatMap((mark) =>
          mark.kind === 'builder' ? [{ seat: mark.seat, at: mark.step / rate, of: mark.of }] : []
        )
      )
    )
}

/** What there is to say, and where in the match one is. */
function TimeLine({
  player,
  playing,
  pause,
  moments,
  seats,
}: Shown & { pause: () => void; moments: Moment[]; seats: Seated[] }) {
  const { t } = useClientTranslation(['matches'])
  // Where the slider is being dragged to. Told at its end: a jump plays the match up to there, which takes time.
  const [wanted, setWanted] = useState<number>()
  const jump = () => {
    if (wanted !== undefined) player.ask({ type: 'jump', step: wanted })
    setWanted(undefined)
  }
  const clock = (frame: number) => matchLength((frame / playing.rate) * TURNS_A_SECOND)
  const length = Math.max(1, playing.frames / playing.rate)
  // Half the slider's thumb keeps its middle from either end, so the marks stay from there as well.
  const scale = { '--zero': '8px', '--second': `calc((100% - 16px) / ${length})` } as React.CSSProperties
  return (
    <>
      {playing.mismatch && <p role="alert">{t('matches:watchMismatch')}</p>}
      {playing.jump > 0 && <p role="status">{t('matches:watchJumping', { at: clock(playing.jump) })}</p>}
      {playing.missing > 0 && <p role="status">{t('matches:watchMissing')}</p>}
      {player.busy && <p role="status">{t('matches:watchBusy')}</p>}
      {playing.ended && <p role="status">{t('matches:watchEnded')}</p>}
      <div className="flex items-end gap-3">
        <div className="flex min-w-0 grow flex-col">
          <MomentRows
            moments={moments.filter(({ at }) => at <= length)}
            seats={seats}
            names={{ side: 'left', className: 'w-11 pr-2 sm:w-36' }}
            style={scale}
            onPick={({ at }) =>
              player.ask({ type: 'jump', step: Math.max(1, Math.round((at - LEAD_SECONDS) * playing.rate)) })
            }
          />
          <div className="flex items-center">
            <span className="flex w-11 shrink-0 sm:w-36">
              <Button
                size="icon-sm"
                disabled={playing.ended}
                aria-label={playing.paused ? t('matches:watchPlay') : t('matches:watchPause')}
                onClick={pause}
              >
                {playing.paused ? (
                  <PlayIcon aria-hidden className="fill-current" />
                ) : (
                  <PauseIcon aria-hidden className="fill-current" />
                )}
              </Button>
            </span>
            <input
              type="range"
              aria-label={t('matches:watchTime')}
              min={0}
              max={playing.frames}
              value={wanted ?? playing.frame}
              onChange={(event) => setWanted(Number(event.target.value))}
              onPointerUp={jump}
              onKeyUp={jump}
              className="m-0 min-w-0 grow accent-primary"
            />
          </div>
        </div>
        <span className="py-1.5 whitespace-nowrap tabular-nums">
          {clock(wanted ?? playing.frame)} / {clock(playing.frames)}
        </span>
      </div>
    </>
  )
}

/** How fast, and through whose eyes. */
function Choices({ match, player, playing }: Shown & { match: ApiType<'Match'> }) {
  const { t } = useClientTranslation(['matches'])
  const [speed, setSpeed] = useState(1)
  // Under the speed asked for, not just measured a little low.
  const slow = !playing.paused && playing.reached > 0 && playing.reached < speed * 0.9
  const eyes = match.players.filter(({ seat }) => player.seats.includes(seat))
  return (
    <>
      <div role="group" aria-label={t('matches:watchSpeed')} className="flex flex-wrap items-center gap-1">
        {SPEEDS.map((value) => (
          <Button
            key={value}
            size="sm"
            variant={value === speed ? 'secondary' : 'ghost'}
            aria-pressed={value === speed}
            onClick={() => {
              setSpeed(value)
              player.ask({ type: 'speed', value })
            }}
          >
            {t('matches:watchTimes', { value })}
          </Button>
        ))}
        {slow && (
          <span className="px-2 text-muted-foreground">{t('matches:watchReached', { value: playing.reached })}</span>
        )}
      </div>
      {eyes.length > 0 && (
        <div role="group" aria-label={t('matches:watchEyes')} className="flex flex-wrap gap-1">
          {[{ seat: NOBODY, name: t('matches:watchFree') }, ...eyes].map((one) => (
            <Button
              key={one.seat}
              size="sm"
              variant={one.seat === playing.view ? 'secondary' : 'ghost'}
              aria-pressed={one.seat === playing.view}
              onClick={() => player.ask({ type: 'view', seat: one.seat })}
            >
              {'username' in one ? (one.username ?? t('matches:deletedPlayer')) : one.name}
            </Button>
          ))}
        </div>
      )}
    </>
  )
}
