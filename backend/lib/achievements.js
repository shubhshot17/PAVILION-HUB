const MILESTONES = [
  { id: 'debut', title: 'Match debut', description: 'Played your first completed match', target: 1, unit: 'matches' },
  { id: 'half-century', title: 'First half-century', description: 'Scored 50 runs in an innings', target: 50, unit: 'runs' },
  { id: 'century', title: 'First century', description: 'Scored 100 runs in an innings', target: 100, unit: 'runs' },
  { id: 'five-wicket-haul', title: 'Five-wicket haul', description: 'Took 5 wickets in an innings', target: 5, unit: 'wickets' },
  { id: 'runs-100', title: '100 career runs', description: 'Reached 100 career runs', target: 100, unit: 'runs' },
  { id: 'runs-500', title: '500 career runs', description: 'Reached 500 career runs', target: 500, unit: 'runs' },
  { id: 'runs-1000', title: '1,000 career runs', description: 'Reached 1,000 career runs', target: 1000, unit: 'runs' },
  { id: 'wickets-10', title: '10 career wickets', description: 'Reached 10 career wickets', target: 10, unit: 'wickets' },
  { id: 'wickets-25', title: '25 career wickets', description: 'Reached 25 career wickets', target: 25, unit: 'wickets' },
  { id: 'wickets-50', title: '50 career wickets', description: 'Reached 50 career wickets', target: 50, unit: 'wickets' },
]

/** Builds earned and in-progress milestones from completed scorecards. */
export function buildPlayerAchievements(matches, playerId) {
  const progress = Object.fromEntries(MILESTONES.map(({ id }) => [id, 0]))
  const unlocked = new Map()
  const recordUnlock = (id, match) => {
    if (!unlocked.has(id)) unlocked.set(id, { date: match.date, matchId: match._id })
  }

  const completed = matches
    .filter(({ match }) => match.status === 'completed')
    .sort((a, b) => a.match.date.localeCompare(b.match.date) || a.match._id.localeCompare(b.match._id))

  let careerRuns = 0
  let careerWickets = 0
  let highestInnings = 0
  let bestHaul = 0

  for (const { match, innings } of completed) {
    progress.debut = 1
    recordUnlock('debut', match)

    for (const inning of innings) {
      const batting = inning.batting.find((entry) => entry.playerId === playerId)
      const bowling = inning.bowling.find((entry) => entry.playerId === playerId)

      if (batting) {
        highestInnings = Math.max(highestInnings, batting.runs)
        careerRuns += batting.runs
        if (highestInnings >= 50) recordUnlock('half-century', match)
        if (highestInnings >= 100) recordUnlock('century', match)
        for (const target of [100, 500, 1000]) {
          if (careerRuns >= target) recordUnlock(`runs-${target}`, match)
        }
      }

      if (bowling) {
        bestHaul = Math.max(bestHaul, bowling.wickets)
        careerWickets += bowling.wickets
        if (bestHaul >= 5) recordUnlock('five-wicket-haul', match)
        for (const target of [10, 25, 50]) {
          if (careerWickets >= target) recordUnlock(`wickets-${target}`, match)
        }
      }
    }
  }

  Object.assign(progress, {
    'half-century': highestInnings,
    century: highestInnings,
    'five-wicket-haul': bestHaul,
    'runs-100': careerRuns,
    'runs-500': careerRuns,
    'runs-1000': careerRuns,
    'wickets-10': careerWickets,
    'wickets-25': careerWickets,
    'wickets-50': careerWickets,
  })

  return MILESTONES.map((milestone) => ({
    ...milestone,
    progress: Math.min(progress[milestone.id], milestone.target),
    unlocked: unlocked.has(milestone.id),
    date: unlocked.get(milestone.id)?.date ?? null,
    matchId: unlocked.get(milestone.id)?.matchId ?? null,
  }))
}
