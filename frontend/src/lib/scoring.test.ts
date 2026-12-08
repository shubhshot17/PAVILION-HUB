import { describe, expect, it } from 'vitest'
import { ballLabel, computeInnings, nextCrease, runRate, teamRuns, type StoredBall } from './scoring'

const ball = (fields: Partial<StoredBall> = {}): StoredBall => ({
  innings: 0, seq: 1, strikerId: 's', nonStrikerId: 'n', bowlerId: 'b', runs: 0, extra: null, wicket: null, ...fields,
})

const innings = (balls: StoredBall[], opts = {}) => computeInnings(balls, {
  battingTeamId: 'A', bowlingTeamId: 'B', xiSize: 11, maxBalls: 12, target: null, closed: false,
  name: (id) => id.toUpperCase(), ...opts,
})

describe('scoring engine (offline port)', () => {
  it('matches the backend: extras, strike rotation and figures', () => {
    const result = innings([
      ball({ runs: 4 }),
      ball({ runs: 1 }),
      ball({ extra: 'wide', runs: 1, strikerId: 'n', nonStrikerId: 's' }),
      ball({ extra: 'legbye', runs: 1 }),
      ball({ strikerId: 'n', nonStrikerId: 's', runs: 1 }),
    ])
    expect(result.runs).toBe(9)
    expect(result.legalBalls).toBe(4)
    expect(result.extras).toMatchObject({ wides: 2, legByes: 1, total: 3 })
    // A wide never counts as a ball faced; the leg-bye runs go to team, not batter.
    expect(result.batting.find((e) => e.playerId === 's')).toMatchObject({ runs: 5, balls: 3, fours: 1 })
    expect(result.batting.find((e) => e.playerId === 'n')).toMatchObject({ runs: 1, balls: 1 })
  })

  it('rotates strike on odd runs and at the end of an over, and frees the bowler', () => {
    expect(nextCrease(ball({ runs: 1 }), 1)).toEqual({ strikerId: 'n', nonStrikerId: 's', bowlerId: 'b' })
    expect(nextCrease(ball({ runs: 2 }), 2)).toEqual({ strikerId: 's', nonStrikerId: 'n', bowlerId: 'b' })
    expect(nextCrease(ball(), 6)).toEqual({ strikerId: 'n', nonStrikerId: 's', bowlerId: null })
    expect(nextCrease(ball({ extra: 'wide' }), 6)).toEqual({ strikerId: 's', nonStrikerId: 'n', bowlerId: 'b' })
    expect(nextCrease(ball({ wicket: { type: 'bowled', playerOutId: 's' } }), 3))
      .toEqual({ strikerId: null, nonStrikerId: 'n', bowlerId: 'b' })
  })

  it('marks the innings complete on all out, quota and target', () => {
    expect(innings([ball({ wicket: { type: 'bowled', playerOutId: 's' } })], { xiSize: 2 }).complete).toBe(true)
    expect(innings(Array.from({ length: 12 }, () => ball()), { maxBalls: 12 }).complete).toBe(true)
    expect(innings([ball({ runs: 6 })], { target: 6 }).complete).toBe(true)
    expect(innings([ball({ runs: 5 })], { target: 6 }).complete).toBe(false)
  })

  it('labels balls like the backend', () => {
    expect(ballLabel(ball({ runs: 4 }))).toBe('4')
    expect(ballLabel(ball({ extra: 'wide' }))).toBe('Wd')
    expect(ballLabel(ball({ extra: 'wide', runs: 2 }))).toBe('Wd+2')
    expect(ballLabel(ball({ extra: 'noball', runs: 1 }))).toBe('Nb+1')
    expect(ballLabel(ball({ extra: 'bye', runs: 2 }))).toBe('2B')
    expect(ballLabel(ball({ extra: 'legbye', runs: 1 }))).toBe('1Lb')
    expect(ballLabel(ball({ wicket: { type: 'bowled', playerOutId: 's' } }))).toBe('W')
    expect(ballLabel(ball({ runs: 1, wicket: { type: 'runout', playerOutId: 'n' } }))).toBe('1 W')
    expect(ballLabel(ball({ wicket: { type: 'retired', playerOutId: 's' } }))).toBe('RH')
  })

  it('counts team runs the same way', () => {
    expect(teamRuns(ball({ runs: 2 }))).toBe(2)
    expect(teamRuns(ball({ extra: 'wide' }))).toBe(1)
    expect(teamRuns(ball({ extra: 'bye', runs: 3 }))).toBe(3)
    expect(runRate(12, 12)).toBe(6)
  })
})
