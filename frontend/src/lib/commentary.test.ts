import { describe, expect, it } from 'vitest'
import { buildCommentary, ballText } from './commentary'
import type { StoredBall } from './scoring'

const ball = (fields: Partial<StoredBall> = {}): StoredBall => ({
  innings: 0, seq: 1, strikerId: 's', nonStrikerId: 'n', bowlerId: 'b', runs: 0, extra: null, wicket: null, ...fields,
})
const name = (id: string) => ({ s: 'Rahul', n: 'Nikhil', b: 'Kohli', f: 'Fielder' })[id] ?? id

describe('commentary', () => {
  it('describes each ball type', () => {
    expect(ballText(ball({ runs: 6 }), name, 0)).toMatch(/^SIX! Rahul smashes Kohli/)
    expect(ballText(ball({ runs: 4 }), name, 0)).toMatch(/^FOUR! Rahul/)
    expect(ballText(ball({ runs: 0 }), name, 0)).toMatch(/Dot ball/)
    expect(ballText(ball({ extra: 'wide' }), name, 0)).toMatch(/Wide/)
    expect(ballText(ball({ extra: 'noball', runs: 1 }), name, 0)).toMatch(/No-ball/)
    expect(ballText(ball({ extra: 'legbye', runs: 2 }), name, 0)).toMatch(/2 leg byes/)
  })

  it('describes dismissals', () => {
    expect(ballText(ball({ wicket: { type: 'bowled', playerOutId: 's' } }), name, 3)).toBe('Rahul is bowled by Kohli!')
    expect(ballText(ball({ wicket: { type: 'caught', playerOutId: 's', fielderId: 'f' } }), name, 3)).toBe('Rahul caught by Fielder off Kohli!')
    expect(ballText(ball({ wicket: { type: 'runout', playerOutId: 'n' } }), name, 3)).toBe('Nikhil is run out!')
    expect(ballText(ball({ wicket: { type: 'retired', playerOutId: 's' } }), name, 3)).toBe('Rahul retires hurt.')
  })

  it('is deterministic for the same ball', () => {
    const a = ballText(ball({ runs: 6, seq: 7 }), name, 0)
    const b = ballText(ball({ runs: 6, seq: 7 }), name, 0)
    expect(a).toBe(b)
  })

  it('builds a newest-first feed with running batter totals and over numbers', () => {
    const events = buildCommentary({
      balls: [
        ball({ seq: 1, runs: 4 }),
        ball({ seq: 2, runs: 1 }),
        ball({ seq: 3, extra: 'wide' }),
        ball({ seq: 4, runs: 6 }),
      ],
      name,
    })
    expect(events).toHaveLength(4)
    expect(events[0].seq).toBe(4)
    // Over labels ignore the wide: legal balls are 0.1 and 0.2, then the wide ships before 0.3 (the six).
    expect(events.map((e) => e.over).reverse()).toEqual(['0.1', '0.2', '0.3', '0.3'])
    // Rahul: 4 + 1 + 6 off 3 legal balls faced.
    expect(events[0].batter).toBe('Rahul 11 (3)')
    expect(events[0].six).toBe(true)
    expect(events[0].important).toBe(true)
    expect(events.find((e) => e.chip === 'Wd')?.important).toBe(false)
    expect(events.find((e) => e.chip === 'Wd')?.chip).toBe('Wd')
  })
})
