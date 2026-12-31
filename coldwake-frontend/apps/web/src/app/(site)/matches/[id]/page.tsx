import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { cache } from 'react'

import { MatchCharts } from '@/components/app-matches/MatchCharts'
import { MatchCourse } from '@/components/app-matches/MatchCourse'
import { MatchTeams } from '@/components/app-matches/MatchTeams'
import { MatchTimeline } from '@/components/app-matches/MatchTimeline'
import { MatchesPage } from '@/components/app-matches/MatchesPage'
import { playerName } from '@/components/app-matches/PlayerName'
import { ReplayPlayer } from '@/components/app-matches/ReplayPlayer'
import { WatchClosed } from '@/components/app-matches/WatchClosed'
import { DetailPanel, DetailRow } from '@/components/app/DetailPanel'
import { SceneArt } from '@/components/app/SceneArt'
import { TablePanel } from '@/components/app/TablePanel'
import { When } from '@/components/app/When'
import { Badge } from '@/components/base/badge'
import { Button } from '@/components/base/button'

import { sUseTranslation } from '@/i18n'
import { gamePicture } from '@/lib/gamePictures'
import { siblingOrigin } from '@/lib/hosts'
import { statisticsOf } from '@/lib/matchCourse'
import { formatName, mapPath, matchLength, numberedPlayers, sideOf } from '@/lib/matches'
import { momentsOf } from '@/lib/moments'
import { requestOrigin } from '@/lib/requestOrigin'
import { serverApi } from '@/lib/serverApi'

import { replayPath } from '@coldwake-server/api'

type Asked = { params: Promise<{ id: string }> }

// Asked once for the title and the page.
const readMatch = cache(async (id: string) => (await (await serverApi()).match(id)).data ?? notFound())

export async function generateMetadata({ params }: Asked): Promise<Metadata> {
  return { title: (await readMatch((await params).id)).map }
}

export default async function MatchPage({ params }: Asked) {
  const read = await readMatch((await params).id)
  const [{ t }, requestHeaders, api] = await Promise.all([sUseTranslation(['matches']), headers(), serverApi()])
  const { data: course } = await api.matchCourse(read.id)
  const seats = new Map(course?.seats.map((each) => [each.seat, each]))
  // The game that played the replay again knows what chance gave to whoever left it to chance.
  const players = numberedPlayers(read.players).map((player) => ({
    ...player,
    faction: seats.get(player.seat)?.faction || player.faction,
  }))
  const match = { ...read, players, statistics: course ? statisticsOf(course) : read.statistics }
  const first = players.find(({ team }) => team === match.winning_team) ?? players[0]
  const disputed = match.status === 'disputed'
  const quick = match.quick && (match.rated ? t('matches:quickMatchRated') : t('matches:quickMatch'))
  const files = siblingOrigin(requestOrigin(requestHeaders), 'api')
  const colors = new Map(course?.seats.map(({ seat, color }) => [seat, color]))
  const moments = course && momentsOf(course)
  const replay = match.replay && files + replayPath(match.replay.id)
  const views = match.replay?.views.length ?? 0

  return (
    <MatchesPage
      heading={
        <Link href={mapPath(match.map)} className="underline-offset-8 hover:underline">
          {match.map}
        </Link>
      }
      back={{ href: '/matches', label: t('matches:allMatches') }}
      scene={sideOf(first.faction)}
      portrait={gamePicture(`maps/${match.map.toLowerCase()}`)}
      badge={
        disputed ? (
          <Badge variant="destructive">{t('matches:disputed')}</Badge>
        ) : (
          quick && <Badge variant="secondary">{quick}</Badge>
        )
      }
      description={disputed && t('matches:disputedHint')}
      actions={
        replay && (
          <span className="flex flex-col items-start gap-1 sm:items-end">
            <Button variant="outline" render={<a href={replay} title={t('matches:replayHint')} />}>
              {t('matches:replayDownload')}
            </Button>
            {views > 0 && (
              <small className="bg-canvas px-2 py-0.5 text-xs">{t('matches:replayViews', { count: views })}</small>
            )}
          </span>
        )
      }
    >
      <MatchTeams match={match} colors={colors} t={t} />
      {match.watchable === 'yes' && (
        <ReplayPlayer
          match={match}
          moments={moments}
          colors={colors}
          poster={
            <SceneArt
              pictures={['battle']}
              pixels="night"
              pixelsAt="68%"
              className="absolute inset-0 -z-10 opacity-40"
            />
          }
        />
      )}
      {match.watchable === 'closed' && <WatchClosed here={`/matches/${match.id}`} />}
      {match.watchable === 'other_rules' && <p>{t('matches:watchNoPlayer')}</p>}
      {match.watchable === 'other_map' && <p>{t('matches:watchNoMap')}</p>}
      {course && (
        <TablePanel title={t('matches:charts')}>
          <MatchCharts
            course={course}
            // The server keeps no course of a seat nobody sat in.
            names={course.seats.map(({ seat }) =>
              playerName(
                players.find((each) => each.seat === seat)!,
                t
              )
            )}
            jumps={match.watchable === 'yes'}
          />
        </TablePanel>
      )}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {course ? (
            <TablePanel title={t('matches:course')}>
              <div className="p-4">
                {match.statistics.some(({ promotions, powers }) => promotions.length > 0 || !!powers?.length) ? (
                  <MatchTimeline match={match} t={t} />
                ) : (
                  <p className="text-sm">{t('matches:courseNone')}</p>
                )}
              </div>
            </TablePanel>
          ) : (
            match.statistics.length > 0 && <MatchCourse match={match} t={t} />
          )}
        </div>
        <DetailPanel>
          <DetailRow label={t('matches:columnPlayed')}>
            <When at={match.created_at} />
          </DetailRow>
          <DetailRow label={t('matches:columnFormat')}>{formatName(match.format, t)}</DetailRow>
          <DetailRow label={t('matches:columnLength')}>{matchLength(match.turns)}</DetailRow>
          {match.rules && <DetailRow label={t('matches:rules')}>{match.rules}</DetailRow>}
        </DetailPanel>
      </div>
    </MatchesPage>
  )
}
