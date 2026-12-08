/* Applies scoring actions locally, without the server — the mirror of
   backend/services/matches.js for offline play. The scorer page keeps the
   MatchDetail plus the stored balls; every action updates both here. */

import type { LiveState, MatchDetail, WicketType } from './types'
import { computeMatch, nextCrease, type Crease, type InningsMeta, type StoredBall } from './scoring'

/** Converts a queued ball into the shape the scoring engine (and the server) stores. */
export function toStoredBall(inningsIndex: number, seq: number, crease: Crease, ball: {
  runs: number
  extra?: string | null
  wicket?: { type: WicketType; playerOutId: string; fielderId?: string } | null
}): StoredBall {
  return {
    innings: inningsIndex,
    seq,
    strikerId: crease.strikerId,
    nonStrikerId: crease.nonStrikerId,
    bowlerId: crease.bowlerId,
    runs: ball.runs,
    extra: (ball.extra ?? null) as StoredBall['extra'],
    wicket: ball.wicket ?? null,
  }
}

function nameLookup(match: MatchDetail) {
  const byId = new Map<string, string>()
  for (const squad of Object.values(match.squads)) for (const p of squad) byId.set(p.id, p.name)
  return (id: string) => byId.get(id) ?? '?'
}

/** Recomputes innings/result/live from the local ball list (same rules as the backend). */
export function recompute(match: MatchDetail, balls: StoredBall[]): MatchDetail {
  const name = nameLookup(match)
  const teamName = (id: string) => (id === match.teamA.id ? match.teamA.name : match.teamB.name)
  const metas: InningsMeta[] = match.innings.map((inn, index) => ({
    battingTeamId: inn.battingTeamId,
    bowlingTeamId: inn.bowlingTeamId,
    closed: index < match.innings.length - 1,
  }))
  const computed = computeMatch(
    { overs: match.overs, status: match.status, live: match.live, playingXI: match.playingXI, instantStart: match.instantStart, innings: metas },
    balls,
    { name, teamName },
  )
  return { ...match, innings: computed.innings, result: computed.result, live: computed.live }
}

export function currentCrease(match: MatchDetail): Crease {
  return { strikerId: match.live?.strikerId ?? null, nonStrikerId: match.live?.nonStrikerId ?? null, bowlerId: match.live?.bowlerId ?? null }
}

const emptyInnings = (battingTeamId: string, bowlingTeamId: string): InningsMeta => ({ battingTeamId, bowlingTeamId, closed: false })

/** Records a ball locally: appends it, advances the crease, recomputes the scorecard. */
export function applyBall(match: MatchDetail, balls: StoredBall[], ball: { runs: number; extra?: string | null; wicket?: StoredBall['wicket'] }) {
  const crease = currentCrease(match)
  const inningsIndex = match.live?.inningsIndex ?? 0
  const innings = match.innings[inningsIndex]
  const legalAfter = innings.legalBalls + ((ball.extra === 'wide' || ball.extra === 'noball') ? 0 : 1)
  const stored = toStoredBall(inningsIndex, (balls.at(-1)?.seq ?? 0) + 1, crease, ball)
  const nextBalls = [...balls, stored]
  const nextMatch = recompute({ ...match, live: { ...match.live, ...nextCrease(stored, legalAfter) } as LiveState }, nextBalls)
  return { match: nextMatch, balls: nextBalls }
}

/** Removes the last ball and restores the crease that existed before it. */
export function applyUndo(match: MatchDetail, balls: StoredBall[]) {
  const last = balls.at(-1)
  if (!last) return { match, balls }
  const nextBalls = balls.slice(0, -1)
  const nextMatch = recompute(
    {
      ...match,
      status: 'live',
      result: null,
      innings: match.innings.slice(0, last.innings + 1),
      live: { ...match.live, strikerId: last.strikerId, nonStrikerId: last.nonStrikerId, bowlerId: last.bowlerId } as LiveState,
    },
    nextBalls,
  )
  return { match: nextMatch, balls: nextBalls }
}

/** Sets the crease (batter/bowler pick or strike swap) locally. */
export function applyCrease(match: MatchDetail, balls: StoredBall[], data: { strikerId?: string; nonStrikerId?: string; bowlerId?: string }) {
  const merged: Crease = {
    strikerId: data.strikerId ?? match.live?.strikerId ?? null,
    nonStrikerId: data.nonStrikerId ?? match.live?.nonStrikerId ?? null,
    bowlerId: data.bowlerId ?? match.live?.bowlerId ?? null,
  }
  return { match: recompute({ ...match, live: { ...match.live, ...merged } as LiveState }, balls), balls }
}

/** Starts the second innings locally after the innings break. */
export function applyNextInnings(match: MatchDetail, balls: StoredBall[], data: { strikerId: string; nonStrikerId: string; bowlerId: string }) {
  if (!match.innings[0]) return { match, balls }
  const first = match.innings[0]
  const meta = emptyInnings(first.bowlingTeamId, first.battingTeamId)
  return {
    match: recompute(
      {
        ...match,
        innings: [...match.innings, {
          ...match.innings[0],
          battingTeamId: meta.battingTeamId,
          bowlingTeamId: meta.bowlingTeamId,
          runs: 0, wickets: 0, legalBalls: 0, overs: '0.0', runRate: 0,
          extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
          allOut: false, complete: false, target: null,
          batting: [], bowling: [], fallOfWickets: [], overHistory: [],
        }],
        live: { ...match.live, ...data } as LiveState,
      },
      balls,
    ),
    balls,
  }
}

/** Closes the current innings early (declaration, rain). The next recompute marks it closed. */
export function applyEndInnings(match: MatchDetail, balls: StoredBall[]) {
  return { match: recompute(match, balls), balls }
}

export type { StoredBall }
