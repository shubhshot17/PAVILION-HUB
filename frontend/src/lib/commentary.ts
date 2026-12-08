/* Auto-generated ball-by-ball commentary from stored balls.
   Pure and deterministic (seeded per ball), so it works offline and is the
   same every time the page re-renders. */

import { isLegal, ballLabel, type StoredBall } from './scoring'

export interface CommentaryEvent {
  /** Stable key: innings-seq. */
  key: string
  innings: number
  seq: number
  /** "12.4" — overs at the moment the ball was bowled. */
  over: string
  /** "12 runs off the 3rd over: 1 4 W …" */
  headline: string
  /** "Rahul c Kohli b Bhumrah" */
  batter: string
  /** "1 (2) · SR 50.0" after the ball */
  batterLine: string
  wicket: boolean
  four: boolean
  six: boolean
  /** Scorecard-style chip label, e.g. "4", "Wd+1", "W". */
  chip: string
  /** Weight used for filtering to the "key moments" feed. */
  important: boolean
}

export interface CommentInput {
  balls: StoredBall[]
  name: (id: string) => string
  /** Total balls in the innings so far, up to and including this ball. */
  legalBallsBefore?: number
}

/** Tiny deterministic PRNG so the wording is stable for the same ball. */
function seeded(seq: number, salt = 0) {
  let x = (seq * 2654435761 + salt * 97) ^ 0x9e3779b9
  return () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5
    return Math.abs(x) / 0x7fffffff
  }
}

const pick = <T,>(items: T[], random: () => number) => items[Math.floor(random() * items.length) % items.length]

const SHOTS = ['down the ground', 'through the covers', 'over mid-wicket', 'past point', 'through extra cover', 'over long-on', 'square of the wicket', 'straight down the ground']

/** Headline for one ball. */
export function ballText(ball: StoredBall, name: (id: string) => string, oversBefore: number): string {
  const batter = name(ball.strikerId ?? '')
  const bowler = name(ball.bowlerId ?? '')
  const random = seeded(ball.seq, ball.innings)
  const shot = pick(SHOTS, random)
  const wk = ball.wicket

  if (wk) {
    const out = name(wk.playerOutId)
    const fielder = wk.fielderId ? name(wk.fielderId) : null
    switch (wk.type) {
      case 'bowled': return `${out} is bowled by ${bowler}!`
      case 'caught': return wk.fielderId === ball.bowlerId ? `${out} c & b ${bowler}!` : `${out} caught by ${fielder ?? 'a fielder'} off ${bowler}!`
      case 'lbw': return `${out} trapped LBW by ${bowler}!`
      case 'runout': return `${out} is run out${fielder ? ` by ${fielder}` : ''}!`
      case 'stumped': return `${out} stumped${fielder ? ` by ${fielder}` : ''} off ${bowler}!`
      case 'hitwicket': return `${out} hit wicket off ${bowler}!`
      default: return `${out} retires hurt.`
    }
  }

  const over = `${Math.floor(oversBefore / 6)}.${(oversBefore % 6) + 1}`
  if (ball.extra === 'wide') {
    const taken = ball.runs ? `, plus ${ball.runs} more${ball.runs > 1 ? ' runs' : ' run'}` : ''
    return `Wide down the leg side by ${bowler}${taken}.`
  }
  if (ball.extra === 'noball') {
    return ball.runs
      ? `No-ball! ${batter} hits it for ${ball.runs}, ${shot}.`
      : `No-ball from ${bowler} — free hit coming up.`
  }
  if (ball.extra === 'bye' || ball.extra === 'legbye') {
    const label = ball.extra === 'bye' ? 'byes' : 'leg byes'
    return `${ball.runs} ${label} — ${batter} misses, the keeper can't gather.`
  }

  switch (ball.runs) {
    case 0:
      return `Dot ball — ${batter} defends off ${bowler} at ${over}.`
    case 1:
      return `Single for ${batter}, worked ${shot}.`
    case 2:
      return `Two runs! ${batter} works it ${shot}.`
    case 3:
      return `Three! Good running by ${batter}, ${shot}.`
    case 4:
      return `FOUR! ${batter}, a boundary ${shot}.`
    case 6:
      return `SIX! ${batter} smashes ${bowler} ${shot}!`
    default:
      return `${ball.runs} runs! ${batter} cuts loose.`
  }
}

/** Builds the commentary feed, newest first, with per-ball context. */
export function buildCommentary(input: CommentInput): CommentaryEvent[] {
  const { balls, name } = input
  const events: CommentaryEvent[] = []
  const stats = new Map<string, { runs: number; balls: number }>()

  // `legalSoFar` is the legal-ball count BEFORE this delivery. A wide/noball does
  // not advance it, so the wide and the next legal ball share a label (e.g. both 0.3).
  let legalSoFar = 0
  for (const ball of balls) {
    const strikerId = ball.strikerId ?? ''
    const entry = stats.get(strikerId) ?? { runs: 0, balls: 0 }
    if (ball.extra !== 'wide') entry.balls += 1
    if (!ball.extra || ball.extra === 'noball') entry.runs += ball.runs
    stats.set(strikerId, entry)

    const strikeRate = entry.balls ? ((entry.runs * 100) / entry.balls).toFixed(1) : '0.0'
    const wicketType = ball.wicket?.type ?? null
    events.push({
      key: `${ball.innings}-${ball.seq}`,
      innings: ball.innings,
      seq: ball.seq,
      over: `${Math.floor(legalSoFar / 6)}.${(legalSoFar % 6) + 1}`,
      headline: ballText(ball, name, legalSoFar),
      batter: `${name(strikerId)} ${entry.runs} (${entry.balls})`,
      batterLine: `SR ${strikeRate}`,
      wicket: Boolean(ball.wicket) && wicketType !== 'retired',
      four: ball.runs === 4 && !ball.extra,
      six: ball.runs === 6 && !ball.extra,
      chip: ballLabel(ball),
      important: Boolean(ball.wicket) || ball.runs >= 4,
    })
    if (isLegal(ball)) legalSoFar += 1
  }

  // Newest first: the live score page reads top-down.
  return events.reverse()
}


