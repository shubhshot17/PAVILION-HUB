/* Shapes returned by the PAVILION HUB API. */

export type MatchStatus = 'upcoming' | 'live' | 'completed' | 'abandoned'
export type PlayerRole = 'batter' | 'bowler' | 'all-rounder' | 'wicket-keeper'
export type PlayerAvailability = 'available' | 'unavailable' | 'injured'
export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye'
export type WicketType = 'bowled' | 'caught' | 'lbw' | 'runout' | 'stumped' | 'hitwicket' | 'retired'

export const PLAYER_ROLES: { value: PlayerRole; label: string }[] = [
  { value: 'batter', label: 'Batter' },
  { value: 'bowler', label: 'Bowler' },
  { value: 'all-rounder', label: 'All-rounder' },
  { value: 'wicket-keeper', label: 'Wicket-keeper' },
]

export interface User {
  id: string
  name: string
  email: string
}

export interface Team {
  id: string
  name: string
  shortName: string
  color: string
  city?: string
  playerCount?: number
}

export interface Player {
  id: string
  teamId: string
  name: string
  role: PlayerRole
  jerseyNumber?: number
  battingStyle?: string
  bowlingStyle?: string
  photoUrl?: string
  dateOfBirth?: string
  battingHand?: 'right' | 'left'
  bowlingHand?: 'right' | 'left' | 'none'
  nationality?: string
  availability: PlayerAvailability
  injuryNote?: string
  expectedReturnDate?: string
  transferHistory: {
    fromTeamId: string
    fromTeamName: string
    toTeamId: string
    toTeamName: string
    transferredAt: string
  }[]
}

export interface PlayerRegistration {
  teamId: string
  playerIds: string[]
  updatedAt: string
}

export interface InningsScore {
  teamId: string
  runs: number
  wickets: number
  legalBalls: number
  allOut: boolean
}

export interface MatchResult {
  winnerId: string | null
  tie: boolean
  text: string
}

export interface MatchSummary {
  id: string
  title: string | null
  instantStart: boolean
  tournamentId: string | null
  tournamentName: string | null
  venue: string | null
  date: string
  overs: number
  status: MatchStatus
  teamA: Team
  teamB: Team
  toss: { winnerId: string; decision: 'bat' | 'bowl' } | null
  scores: InningsScore[]
  result: MatchResult | null
}

export interface BattingEntry {
  playerId: string
  name: string
  runs: number
  balls: number
  fours: number
  sixes: number
  out: boolean
  dismissal: string | null
  strikeRate: number
}

export interface BowlingEntry {
  playerId: string
  name: string
  legalBalls: number
  overs: string
  runs: number
  wickets: number
  maidens: number
  wides: number
  noBalls: number
  economy: number
}

export interface Innings {
  battingTeamId: string
  bowlingTeamId: string
  runs: number
  wickets: number
  legalBalls: number
  overs: string
  runRate: number
  extras: { wides: number; noBalls: number; byes: number; legByes: number; total: number }
  allOut: boolean
  complete: boolean
  target: number | null
  batting: BattingEntry[]
  bowling: BowlingEntry[]
  fallOfWickets: { wicket: number; runs: number; overs: string; playerId: string; name: string }[]
  overHistory: { number: number; bowlerId: string; bowlerName: string; runs: number; balls: string[] }[]
}

export interface LiveState {
  inningsIndex: number
  strikerId: string | null
  nonStrikerId: string | null
  bowlerId: string | null
  needsBatter: boolean
  needsBowler: boolean
  inningsComplete: boolean
  awaitingNextInnings: boolean
  previousBowlerId: string | null
  currentOver: string[]
  target: number | null
  runsNeeded: number | null
  ballsLeft: number
  requiredRunRate: number | null
}

export interface MatchDetail extends MatchSummary {
  tournamentShareCode: string | null
  squads: Record<string, Player[]>
  playingXI: Record<string, string[]> | null
  innings: Innings[]
  live: LiveState | null
  /** Ball-by-ball history, used for commentary. Absent on some cached payloads. */
  balls?: import('./scoring').StoredBall[]
}

export interface StandingRow {
  teamId: string
  name: string
  shortName: string
  color: string
  played: number
  won: number
  lost: number
  tied: number
  noResult: number
  points: number
  netRunRate: number
}

export interface LeaderRow {
  playerId: string
  name: string
  teamId: string
  teamShortName: string
  teamColor: string
  value: number
  detail: string
}

export interface Leaders {
  mostRuns: LeaderRow[]
  mostWickets: LeaderRow[]
  mostSixes: LeaderRow[]
  bestStrikeRate: LeaderRow[]
  bestEconomy: LeaderRow[]
}

export interface Tournament {
  id: string
  name: string
  season?: string
  city?: string
  ground?: string
  organizer?: string
  overs: number
  startDate?: string
  endDate?: string
  shareCode: string
  teamIds: string[]
  teamCount?: number
  matchCount?: number
  liveCount?: number
}

export interface TournamentDetail extends Tournament {
  teams: Team[]
  matches: MatchSummary[]
  standings: StandingRow[]
  leaders: Leaders
}

export interface TeamDetail extends Team {
  players: Player[]
  matches: MatchSummary[]
}

export interface PlayerProfile {
  player: Player
  team: Team
  achievements: PlayerAchievement[]
  stats: {
    matches: number
    batting: {
      innings: number; runs: number; balls: number; fours: number; sixes: number; notOuts: number
      highest: number; highestNotOut: boolean; fifties: number; hundreds: number
      average: number | null; strikeRate: number
    }
    bowling: {
      innings: number; legalBalls: number; overs: string; runs: number; wickets: number; maidens: number
      best: { wickets: number; runs: number } | null; economy: number; average: number | null
    }
  }
  recent: {
    matchId: string
    date: string
    status: MatchStatus
    opponent: Team
    result: string | null
    batting: { runs: number; balls: number; out: boolean; dismissal: string | null } | null
    bowling: { overs: string; runs: number; wickets: number } | null
  }[]
}

export interface PlayerAchievement {
  id: string
  title: string
  description: string
  target: number
  unit: 'matches' | 'runs' | 'wickets'
  progress: number
  unlocked: boolean
  date: string | null
  matchId: string | null
}

export interface Dashboard {
  live: MatchSummary[]
  upcoming: MatchSummary[]
  recent: MatchSummary[]
  counts: { tournaments: number; teams: number; players: number; matches: number }
}

export interface BallInput {
  runs: number
  extra?: ExtraType | null
  wicket?: { type: WicketType; playerOutId: string; fielderId?: string } | null
}

/* "Ask the scorecard" — the server picks a metric from a fixed list and reads
   the figures from stored balls. No numbers come from the model. */
export type StatMetric = 'runs' | 'wickets' | 'sixes' | 'fours' | 'strikeRate' | 'economy' | 'average' | 'catches' | 'matches'

export interface StatQuerySpec {
  metric: StatMetric
  direction: 'top' | 'bottom'
  role: PlayerRole | null
  teamId: string | null
  limit: number
}

export interface StatQueryRow {
  rank: number
  playerId: string
  name: string
  teamShortName: string
  teamColor: string
  value: number
  detail: string
}

export interface StatQueryAnswer {
  question: string | null
  answer: string
  title: string
  unit: string
  spec: StatQuerySpec
  rows: StatQueryRow[]
  /** 'model' when an LLM chose the spec, 'local' for keyword matching, 'spec' for a direct query. */
  source: 'model' | 'local' | 'spec'
  model: string | null
  note?: string
  aiEnabled: boolean
}

export interface StatQueryCatalog {
  metrics: StatMetric[]
  roles: PlayerRole[]
  directions: ('top' | 'bottom')[]
  teams: { id: string; name: string; shortName: string; color: string }[]
  aiEnabled: boolean
  model: string | null
}

export type CoachChatMessage = {
  role: 'user' | 'assistant'
  content: string
}
