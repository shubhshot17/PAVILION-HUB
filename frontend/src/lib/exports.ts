import { formatDate } from './format'
import type { Leaders, MatchDetail, PlayerProfile, StandingRow } from './types'

export type ExportRows = readonly (readonly unknown[])[]

export function csvContent(rows: ExportRows) {
  return rows.map((row) => row.map((value) => {
    let text = value === undefined || value === null ? '' : String(value)
    if (typeof value === 'string' && /^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`
    return `"${text.replace(/"/g, '""')}"`
  }).join(',')).join('\r\n')
}

export function downloadCsv(filename: string, rows: ExportRows) {
  const blob = new Blob(['\uFEFF', csvContent(rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function scorecardExportRows(match: MatchDetail): ExportRows {
  const rows: unknown[][] = [
    ['Section', 'Match', 'Date', 'Venue', 'Innings', 'Team', 'Score', 'Overs', 'Player', 'Runs', 'Balls', 'Fours', 'Sixes', 'Strike rate', 'Dismissal', 'Maidens', 'Wickets', 'Economy', 'Details'],
    ['Match', `${match.teamA.name} vs ${match.teamB.name}`, formatDate(match.date, false), match.venue ?? '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', match.result?.text ?? match.status],
  ]

  match.innings.forEach((innings, index) => {
    const team = innings.battingTeamId === match.teamA.id ? match.teamA : match.teamB
    const bowlingTeam = innings.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB
    rows.push(['Innings', '', '', '', index + 1, team.name, `${innings.runs}/${innings.wickets}`, innings.overs])
    innings.batting.forEach((entry) => rows.push([
      'Batting', '', '', '', index + 1, team.name, '', '', entry.name, entry.runs, entry.balls, entry.fours, entry.sixes,
      entry.strikeRate, entry.dismissal ?? (entry.out ? 'Out' : 'Not out'),
    ]))
    innings.bowling.forEach((entry) => rows.push([
      'Bowling', '', '', '', index + 1, bowlingTeam.name, '', '', entry.name, entry.runs, entry.legalBalls, '', '', '',
      '', entry.maidens, entry.wickets, entry.economy, `${entry.overs} overs`,
    ]))
    rows.push([
      'Extras', '', '', '', index + 1, team.name, '', '', '', '', '', '', '', '', '', '', '', '',
      `Total ${innings.extras.total}; wides ${innings.extras.wides}; no-balls ${innings.extras.noBalls}; byes ${innings.extras.byes}; leg-byes ${innings.extras.legByes}`,
    ])
    if (innings.fallOfWickets.length) {
      rows.push([
        'Fall of wickets', '', '', '', index + 1, team.name, '', '', '', '', '', '', '', '', '', '', '', '',
        innings.fallOfWickets.map((wicket) => `${wicket.runs}-${wicket.wicket} (${wicket.name}, ${wicket.overs})`).join('; '),
      ])
    }
    innings.overHistory.forEach((over) => rows.push([
      'Over', '', '', '', index + 1, bowlingTeam.name, '', String(over.number), over.bowlerName, over.runs, '', '', '', '', '', '', '', '',
      over.balls.join(' '),
    ]))
  })

  return rows
}

export function standingsExportRows(name: string, standings: StandingRow[]): ExportRows {
  return [
    ['Tournament', 'Position', 'Team', 'Played', 'Won', 'Lost', 'Tied', 'No result', 'Points', 'Net run rate'],
    ...standings.map((row, index) => [
      name, index + 1, row.name, row.played, row.won, row.lost, row.tied, row.noResult, row.points,
      Number(row.netRunRate.toFixed(3)),
    ]),
  ]
}

export function leaderboardExportRows(leaders: Leaders): ExportRows {
  const boards: [string, Leaders[keyof Leaders]][] = [
    ['Most runs', leaders.mostRuns],
    ['Most wickets', leaders.mostWickets],
    ['Most sixes', leaders.mostSixes],
    ['Best strike rate', leaders.bestStrikeRate],
    ['Best economy', leaders.bestEconomy],
  ]
  return [
    ['Category', 'Rank', 'Player', 'Team', 'Value', 'Details'],
    ...boards.flatMap(([category, rows]) => rows.map((row, index) => [
      category, index + 1, row.name, row.teamShortName, row.value, row.detail,
    ])),
  ]
}

export function playerStatsExportRows(profile: PlayerProfile): ExportRows {
  const { player, team, stats } = profile
  const rows: unknown[][] = [
    ['Section', 'Metric', 'Value'],
    ['Player', 'Name', player.name],
    ['Player', 'Team', team.name],
    ['Career', 'Matches', stats.matches],
    ['Batting', 'Innings', stats.batting.innings],
    ['Batting', 'Runs', stats.batting.runs],
    ['Batting', 'Balls faced', stats.batting.balls],
    ['Batting', 'Highest score', `${stats.batting.highest}${stats.batting.highestNotOut ? '*' : ''}`],
    ['Batting', 'Average', stats.batting.average],
    ['Batting', 'Strike rate', stats.batting.strikeRate],
    ['Batting', 'Fours', stats.batting.fours],
    ['Batting', 'Sixes', stats.batting.sixes],
    ['Batting', 'Fifties', stats.batting.fifties],
    ['Batting', 'Hundreds', stats.batting.hundreds],
    ['Bowling', 'Innings', stats.bowling.innings],
    ['Bowling', 'Overs', stats.bowling.overs],
    ['Bowling', 'Runs conceded', stats.bowling.runs],
    ['Bowling', 'Wickets', stats.bowling.wickets],
    ['Bowling', 'Best figures', stats.bowling.best ? `${stats.bowling.best.wickets}/${stats.bowling.best.runs}` : ''],
    ['Bowling', 'Economy', stats.bowling.legalBalls ? stats.bowling.economy : ''],
    ['Bowling', 'Average', stats.bowling.average],
    ['Bowling', 'Maidens', stats.bowling.maidens],
  ]
  profile.recent.forEach((match) => {
    rows.push([
      'Recent match',
      `${formatDate(match.date, false)} vs ${match.opponent?.name ?? 'Unknown'}`,
      [
        match.result,
        match.batting ? `Batting ${match.batting.runs} runs off ${match.batting.balls} balls` : 'Did not bat',
        match.bowling ? `Bowling ${match.bowling.wickets}/${match.bowling.runs} (${match.bowling.overs} overs)` : '',
      ].filter(Boolean).join('; '),
    ])
  })
  return rows
}
