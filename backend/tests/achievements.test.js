import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildPlayerAchievements } from '../lib/achievements.js'

const innings = ({ runs = 0, wickets = 0 } = {}) => ({
  batting: runs ? [{ playerId: 'player-1', runs }] : [],
  bowling: wickets ? [{ playerId: 'player-1', wickets }] : [],
})

test('player milestones unlock from completed innings in chronological order', () => {
  const matches = [
    { match: { _id: 'later', date: '2026-02-01', status: 'completed' }, innings: [innings({ runs: 45, wickets: 5 })] },
    { match: { _id: 'first', date: '2026-01-01', status: 'completed' }, innings: [innings({ runs: 55, wickets: 5 })] },
    { match: { _id: 'live', date: '2026-03-01', status: 'live' }, innings: [innings({ runs: 100, wickets: 10 })] },
  ]

  const achievements = buildPlayerAchievements(matches, 'player-1')
  const byId = Object.fromEntries(achievements.map((achievement) => [achievement.id, achievement]))

  assert.equal(byId.debut.unlocked, true)
  assert.equal(byId.debut.matchId, 'first')
  assert.equal(byId['half-century'].matchId, 'first')
  assert.equal(byId['five-wicket-haul'].matchId, 'first')
  assert.equal(byId.century.unlocked, false)
  assert.equal(byId['runs-100'].unlocked, true)
  assert.equal(byId['runs-100'].matchId, 'later')
  assert.equal(byId['wickets-10'].matchId, 'later')
})

test('player milestones show progress without unlocking on live matches', () => {
  const achievements = buildPlayerAchievements([
    { match: { _id: 'live', date: '2026-03-01', status: 'live' }, innings: [innings({ runs: 40, wickets: 4 })] },
  ], 'player-1')
  const byId = Object.fromEntries(achievements.map((achievement) => [achievement.id, achievement]))

  assert.equal(byId.debut.unlocked, false)
  assert.equal(byId['half-century'].progress, 0)
  assert.equal(byId['five-wicket-haul'].progress, 0)
})
