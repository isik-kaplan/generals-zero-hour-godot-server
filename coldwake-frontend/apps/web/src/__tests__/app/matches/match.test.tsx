import MatchPage, { generateMetadata } from '@/app/(site)/matches/[id]/page'

import { ANN, BEN, courseSeat, match, rowsIn, seat, statistics } from '../../support/matches'
import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const read = vi.hoisted(() => vi.fn())
const matchCourse = vi.hoisted(() => vi.fn())
const gamePicture = vi.hoisted(() => vi.fn())
vi.mock('@/lib/gamePictures', () => ({ gamePicture }))
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))
vi.mock('@/lib/serverApi', () => ({ serverApi: async () => ({ match: read, matchCourse }) }))
vi.mock('@/lib/requestOrigin', () => ({ requestOrigin: () => 'https://coldwake.example.test' }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  notFound: () => {
    throw new Error('not found')
  },
}))

const forgetGameFiles = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/lib/gameFiles', () => ({ forgetGameFiles }))

const asked = { params: Promise.resolve({ id: 'm1' }) }
const show = async () => render(await MatchPage(asked))
const sides = () => screen.getAllByRole('region', { name: /^Side \d$/ }).map((side) => side.textContent)
const REPLAY = {
  id: 'r1',
  match: 'm1',
  uploader: 'ann',
  steps: 9000,
  rules: 11,
  size: 80_000,
  views: [],
  created_at: '2027-01-02T10:00:00Z',
  updated_at: '2027-01-02T10:00:00Z',
}

describe('MatchPage', () => {
  beforeEach(() => {
    forgetGameFiles.mockClear()
    gamePicture.mockReset()
    matchCourse.mockResolvedValue({ data: undefined })
    read.mockResolvedValue({ data: match() })
  })

  it('says who played, how it ended and what it did to the ratings', async () => {
    await show()

    expect(read).toHaveBeenCalledWith('m1')
    expect(screen.getByRole('heading', { level: 1, name: 'Tournament Desert' })).toBeTruthy()
    expect(screen.getByText('Quick match, rated')).toBeTruthy()
    for (const said of ['Jan 2, 2027, 10:00 AM', '9:05', 'cash 10000']) expect(screen.getByText(said)).toBeTruthy()
    expect(sides()).toEqual(['Side 1WonAnnUSA1516+16 rating', 'Side 2LostBenChina1484-16 rating'])
    expect(screen.getByRole('link', { name: 'Tournament Desert' }).getAttribute('href')).toBe(
      '/maps/tournament%20desert'
    )
    expect(screen.queryByRole('link', { name: 'Download replay' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Watch the match' })).toBeNull()
  })

  it('offers the replay for download', async () => {
    read.mockResolvedValue({ data: match({ replay: REPLAY }) })
    await show()

    const address = 'https://api.coldwake.example.test/v0/replays/r1/download/'
    expect(screen.getByRole('link', { name: 'Download replay' }).getAttribute('href')).toBe(address)
  })

  it('offers to watch it here to whoever may, downloads or none', async () => {
    read.mockResolvedValue({ data: match({ watchable: 'yes' }) })
    await show()

    expect(screen.getByRole('button', { name: 'Watch the match' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Download replay' })).toBeNull()
  })

  it.each([
    [
      'no player has its rules',
      'other_rules',
      "This replay needs a version of the game that can't be played in the browser.",
    ],
    ["its map's files are not here", 'other_map', "Replays on this map can't be watched in the browser."],
  ] as const)('says so instead of a button when %s', async (_why, watchable, sentence) => {
    read.mockResolvedValue({ data: match({ watchable }) })
    await show()

    expect(screen.getByText(sentence)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Watch the match' })).toBeNull()
  })

  it('leaves nothing of the game with whoever may not watch', async () => {
    read.mockResolvedValue({ data: match({ watchable: 'other_map' }) })
    await show()
    expect(forgetGameFiles).not.toHaveBeenCalled()

    forgetGameFiles.mockRejectedValueOnce(new Error('denied'))
    read.mockResolvedValue({ data: match({ watchable: 'closed' }) })
    await show()
    expect(forgetGameFiles).toHaveBeenCalledExactlyOnceWith()
  })

  it("says how many players' own views are in the replay", async () => {
    const views = [
      { ...REPLAY, id: 'v1', user: 'ann' },
      { ...REPLAY, id: 'v2', user: 'ben' },
    ]
    read.mockResolvedValue({ data: match({ replay: { ...REPLAY, views } }) })
    await show()

    expect(screen.getByText('With the views of 2 players')).toBeTruthy()
  })

  it('shows what each player did as unchecked, on one scale', async () => {
    const counted = [
      statistics({ income: [0, 1000] }),
      statistics({ seat: 1, promotions: [], powers: undefined, builders_killed: 0, income: [500] }),
      statistics({ seat: 2, promotions: [], powers: [], builders_killed: 0, income: [] }),
    ]
    read.mockResolvedValue({
      data: match({ players: [ANN, BEN, seat(2, { name: 'Carl' })], rated: false, statistics: counted }),
    })
    await show()

    expect(sides()).toEqual([
      'Side 1WonAnnUSAIncome a minute500Rank reached2Dozers and workers destroyed3',
      'Side 2LostBenChinaIncome a minute500Rank reached1Dozers and workers destroyed0',
      'Side 3LostCarl (guest)USAIncome a minute–Rank reached1Dozers and workers destroyed0',
    ])
    const course = within(screen.getByRole('region', { name: 'Course of the match' }))
    expect(course.getByText(/not checked/)).toBeTruthy()
    expect(
      within(course.getByRole('list', { name: /Ann/ }))
        .getAllByRole('listitem')
        .map((each) => each.title)
    ).toEqual(['Rank 2 at 1:30', 'Cash Bounty at 1:31'])
    expect(rowsIn(screen.getByRole('region', { name: 'Income a minute' }))).toEqual([
      ['Time', 'Ann', 'Ben', expect.stringMatching(/^Carl/)],
      ['0:00', '0', '500', '–'],
      ['1:00', '1,000', '–', '–'],
    ])
  })

  it('says so instead of drawing when nobody earned anything', async () => {
    read.mockResolvedValue({
      data: match({ statistics: [statistics({ income: [0, 0], promotions: [], powers: [] })] }),
    })
    await show()

    expect(screen.getByText('No income in the whole match.')).toBeTruthy()
    expect(screen.getByText('Nothing recorded in this match.')).toBeTruthy()
    expect(screen.queryByRole('table', { hidden: true })).toBeNull()
  })

  it('shows the course worked out from the replay in place of what a game claims', async () => {
    const promoted = courseSeat(1, {
      faction: 'GLAToxinGeneral',
      promotions: [{ turn: 300, rank: 2 }],
      earned: Array(6).fill(100),
    })
    matchCourse.mockResolvedValue({ data: { every: 10, seats: [courseSeat(0, { faction: '' }), promoted] } })
    read.mockResolvedValue({ data: match({ rated: false, statistics: [statistics()] }) })
    await show()

    expect(matchCourse).toHaveBeenCalledWith('m1')
    const charts = within(screen.getByRole('region', { name: 'The match in numbers' }))
    expect(charts.getByRole('button', { name: 'Ann' })).toBeTruthy()
    // Nothing to watch here, so nothing to press for it.
    expect(charts.queryByText(/Press a moment/)).toBeNull()
    expect(screen.queryByRole('region', { name: 'Income a minute' })).toBeNull()
    expect(screen.queryByText(/not checked/)).toBeNull()
    // What chance chose for Ben, and what was counted here.
    expect(sides()).toEqual([
      'Side 1WonAnnUSAIncome a minute–Rank reached1Dozers and workers destroyed0',
      'Side 2LostBenGLA ToxinIncome a minute600Rank reached2Dozers and workers destroyed0',
    ])
    expect(screen.getByRole('list', { name: /Ben/ })).toBeTruthy()
  })

  it('says so when nobody rose or chose anything', async () => {
    matchCourse.mockResolvedValue({ data: { every: 10, seats: [courseSeat(0)] } })
    await show()
    expect(screen.getByText('Nothing recorded in this match.')).toBeTruthy()
  })

  it("wears the winner's side and the map, where this site has the game's pictures", async () => {
    gamePicture.mockImplementation((name: string) => `/there/${name}`)
    read.mockResolvedValue({ data: match({ winning_team: 1 }) })
    const { container, unmount } = await show()
    const worn = (of: HTMLElement) => [...of.querySelectorAll('header img')].map((img) => img.getAttribute('src'))
    expect(worn(container)).toEqual(['/there/scenes/china', '/there/maps/tournament desert'])
    unmount()

    read.mockResolvedValue({ data: match({ winning_team: null, players: [{ ...ANN, faction: 'Boss' }] }) })
    expect(worn((await show()).container)[0]).toBe('/there/scenes/village')
  })

  it('tells computers of the same name apart, among the players and in the course', async () => {
    const hard = { name: 'Hard computer', computer: true }
    const counted = [statistics({ seat: 2 })]
    read.mockResolvedValue({ data: match({ players: [ANN, seat(1, hard), seat(2, hard)], statistics: counted }) })
    await show()

    expect(sides()[1]).toContain('Computer (hard) 1')
    expect(sides()[2]).toContain('Computer (hard) 2')
    expect(screen.getByRole('list', { name: /Computer \(hard\) 2/ })).toBeTruthy()
  })

  it('explains a dispute, which nobody won', async () => {
    read.mockResolvedValue({ data: match({ status: 'disputed', rated: false, winning_team: null, rules: '' }) })
    await show()

    expect(screen.getByText('Disputed')).toBeTruthy()
    expect(screen.getByText(/did not agree/)).toBeTruthy()
    expect(sides()[0]).toMatch(/^Side 1(?!Won|Lost)/)
    expect(screen.queryByText('Rules')).toBeNull()
  })

  it.each([
    ['a quick match that moved none', { quick: true }, ['Quick match']],
    ['a hosted match', { quick: false }, []],
  ])('says nothing of ratings on %s', async (_, more, said) => {
    read.mockResolvedValue({ data: match({ rated: false, ...more }) })
    await show()

    expect(screen.queryAllByText(/quick match/i).map((each) => each.textContent)).toEqual(said)
    expect(screen.queryAllByText(/rat(ed|ing)/i)).toEqual([])
  })

  it('is not found where the server has none to show', async () => {
    read.mockResolvedValue({ data: undefined })

    await expect(MatchPage(asked)).rejects.toThrow('not found')
  })

  it('is titled by its map', async () => {
    expect(await generateMetadata(asked)).toEqual({ title: 'Tournament Desert' })
  })
})
