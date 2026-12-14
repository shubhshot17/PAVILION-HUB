import { Router } from 'express'
import express from 'express'
import { db, newId } from '../db/mongo.js'
import { buildPlayerAchievements } from '../lib/achievements.js'
import { HttpError } from '../middleware/errorHandler.js'
import { aggregateStats, emptyStats } from '../lib/stats.js'
import { body, defined, integer, isoDate, notFound, oneOf, text } from '../lib/validate.js'
import { removePlayerPhoto, savePlayerPhoto } from '../lib/player-photos.js'
import { computeMatches, playerApi, teamApi } from '../services/context.js'

export const PLAYER_ROLES = ['batter', 'bowler', 'all-rounder', 'wicket-keeper']
const AVAILABILITY = ['available', 'unavailable', 'injured']
const router = Router()

function clearableText(data, field, options) {
  return data[field] === '' || data[field] === null ? null : text(data, field, options)
}

function playerFields(data, partial) {
  let photoUrl
  if (data.photoUrl === '' || data.photoUrl === null) {
    photoUrl = null
  } else if (data.photoUrl !== undefined) {
    photoUrl = text(data, 'photoUrl', { max: 500 })
    if (photoUrl) {
      try {
        const url = new URL(photoUrl)
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error()
      } catch {
        throw new HttpError(400, 'photoUrl must be a valid HTTP or HTTPS URL')
      }
    }
  }
  const dateOfBirth = data.dateOfBirth === '' || data.dateOfBirth === null
    ? null
    : isoDate(data, 'dateOfBirth')
  if (dateOfBirth && dateOfBirth > new Date().toISOString().slice(0, 10)) {
    throw new HttpError(400, 'dateOfBirth cannot be in the future')
  }
  const availability = oneOf(data, 'availability', AVAILABILITY)
  const injuryNote = clearableText(data, 'injuryNote', { max: 280 })
  const expectedReturnDate = data.expectedReturnDate === '' || data.expectedReturnDate === null
    ? null
    : isoDate(data, 'expectedReturnDate')
  if (expectedReturnDate && availability && availability !== 'injured') {
    throw new HttpError(400, 'expectedReturnDate is only valid for injured players')
  }
  return defined({
    name: text(data, 'name', { required: !partial, max: 60 }),
    role: oneOf(data, 'role', PLAYER_ROLES) ?? (partial ? undefined : 'batter'),
    jerseyNumber: integer(data, 'jerseyNumber', 0, 999),
    battingStyle: text(data, 'battingStyle'),
    bowlingStyle: text(data, 'bowlingStyle'),
    photoUrl,
    dateOfBirth,
    battingHand: oneOf(data, 'battingHand', ['right', 'left']),
    bowlingHand: oneOf(data, 'bowlingHand', ['right', 'left', 'none']),
    nationality: clearableText(data, 'nationality', { max: 56 }),
    availability: availability ?? (partial ? undefined : 'available'),
    injuryNote,
    expectedReturnDate,
  })
}

router.get('/', async (req, res) => {
  const filter = req.query.teamId ? { teamId: String(req.query.teamId) } : {}
  const players = await db().players.find(filter).sort({ name: 1 }).toArray()
  res.json(players.map(playerApi))
})

router.get('/registrations/:tournamentId', async (req, res) => {
  notFound(await db().tournaments.findOne({ _id: req.params.tournamentId }), 'Tournament')
  const registrations = await db().playerRegistrations
    .find({ tournamentId: req.params.tournamentId })
    .sort({ teamId: 1 })
    .toArray()
  res.json(registrations.map((registration) => ({
    teamId: registration.teamId,
    playerIds: registration.playerIds,
    updatedAt: registration.updatedAt,
  })))
})

router.put('/registrations/:tournamentId/:teamId', async (req, res) => {
  const tournament = notFound(await db().tournaments.findOne({ _id: req.params.tournamentId }), 'Tournament')
  const { teamId } = req.params
  if (!(tournament.teamIds ?? []).includes(teamId)) {
    throw new HttpError(400, 'Team must be part of this tournament')
  }
  const data = body(req)
  if (!Array.isArray(data.playerIds) || data.playerIds.some((id) => typeof id !== 'string')) {
    throw new HttpError(400, 'playerIds must be a list of player IDs')
  }
  const playerIds = [...new Set(data.playerIds)]
  if (playerIds.length > 100) throw new HttpError(400, 'A team can register at most 100 players')
  if (playerIds.length && await db().players.countDocuments({ _id: { $in: playerIds }, teamId }) !== playerIds.length) {
    throw new HttpError(400, 'Every registered player must belong to this team')
  }
  if (!playerIds.length) {
    await db().playerRegistrations.deleteOne({ tournamentId: tournament._id, teamId })
    return res.json({ teamId, playerIds: [], updatedAt: new Date().toISOString() })
  }
  const updatedAt = new Date().toISOString()
  await db().playerRegistrations.updateOne(
    { tournamentId: tournament._id, teamId },
    { $set: { playerIds, updatedAt }, $setOnInsert: { _id: newId(), tournamentId: tournament._id, teamId } },
    { upsert: true },
  )
  res.json({ teamId, playerIds, updatedAt })
})

router.post('/', async (req, res) => {
  const data = body(req)
  const teamId = text(data, 'teamId', { required: true, max: 40 })
  if (!await db().teams.findOne({ _id: teamId })) throw new HttpError(400, 'teamId must reference an existing team')
  const player = { _id: newId(), teamId, ...playerFields(data, false), createdAt: new Date().toISOString() }
  if (player.expectedReturnDate && player.availability !== 'injured') {
    throw new HttpError(400, 'expectedReturnDate is only valid for injured players')
  }
  await db().players.insertOne(player)
  res.status(201).json(playerApi(player))
})

/** Player profile with career (or one tournament's) batting and bowling stats. */
router.get('/:id', async (req, res) => {
  const player = notFound(await db().players.findOne({ _id: req.params.id }), 'Player')
  const teamIds = [...new Set([player.teamId, ...(player.transferHistory ?? []).flatMap((transfer) => [transfer.fromTeamId, transfer.toTeamId])])]
  const filter = { $or: [{ teamAId: { $in: teamIds } }, { teamBId: { $in: teamIds } }] }
  if (req.query.tournamentId) filter.tournamentId = String(req.query.tournamentId)
  const { computed, teamsById } = await computeMatches(filter)
  const played = computed.filter(({ match }) => teamIds.some((teamId) => match.playingXI?.[teamId]?.includes(player._id)))
  const stats = aggregateStats(played).get(player._id) ?? emptyStats(player._id)
  const recent = played
    .sort((a, b) => b.match.date.localeCompare(a.match.date))
    .slice(0, 10)
    .map(({ match, innings, result }) => {
      const playerTeamId = teamIds.find((teamId) => match.playingXI?.[teamId]?.includes(player._id))
      const opponentId = match.teamAId === playerTeamId ? match.teamBId : match.teamAId
      const batting = innings.flatMap((inn) => inn.batting).find((entry) => entry.playerId === player._id) ?? null
      const bowling = innings.flatMap((inn) => inn.bowling).find((entry) => entry.playerId === player._id) ?? null
      return {
        matchId: match._id,
        date: match.date,
        status: match.status,
        opponent: teamApi(teamsById.get(opponentId)),
        result: result?.text ?? null,
        batting: batting && { runs: batting.runs, balls: batting.balls, out: batting.out, dismissal: batting.dismissal },
        bowling: bowling && { overs: bowling.overs, runs: bowling.runs, wickets: bowling.wickets },
      }
    })
  const team = await db().teams.findOne({ _id: player.teamId })
  res.json({
    player: playerApi(player),
    team: teamApi(team),
    stats,
    achievements: buildPlayerAchievements(played, player._id),
    recent,
  })
})

router.patch('/:id', async (req, res) => {
  const player = notFound(await db().players.findOne({ _id: req.params.id }), 'Player')
  const data = body(req)
  const fields = playerFields(data, true)
  if (fields.expectedReturnDate && (fields.availability ?? player.availability ?? 'available') !== 'injured') {
    throw new HttpError(400, 'expectedReturnDate is only valid for injured players')
  }
  const update = { $set: fields }
  if (data.teamId !== undefined) {
    const newTeamId = text(data, 'teamId', { required: true, max: 40 })
    const newTeam = notFound(await db().teams.findOne({ _id: newTeamId }), 'Team')
    if (newTeamId !== player.teamId) {
      const oldTeam = await db().teams.findOne({ _id: player.teamId })
      update.$set.teamId = newTeamId
      update.$push = {
        transferHistory: {
          fromTeamId: player.teamId,
          fromTeamName: oldTeam?.name ?? 'Unknown team',
          toTeamId: newTeamId,
          toTeamName: newTeam.name,
          transferredAt: new Date().toISOString(),
        },
      }
    }
  }
  await db().players.updateOne({ _id: req.params.id }, update)
  if (update.$push?.transferHistory) {
    await db().playerRegistrations.updateMany({}, { $pull: { playerIds: req.params.id } })
  }
  res.json(playerApi(await db().players.findOne({ _id: req.params.id })))
})

router.post('/:id/photo', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }), async (req, res) => {
  const player = notFound(await db().players.findOne({ _id: req.params.id }), 'Player')
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new HttpError(415, 'Upload a JPEG, PNG, or WebP image')
  }
  const photoUrl = await savePlayerPhoto(req.body, req.get('content-type'))
  if (!photoUrl) throw new HttpError(400, 'The uploaded file does not match its image format')
  try {
    await db().players.updateOne({ _id: player._id }, { $set: { photoUrl } })
  } catch (error) {
    await removePlayerPhoto(photoUrl)
    throw error
  }
  await removePlayerPhoto(player.photoUrl)
  res.json(playerApi(await db().players.findOne({ _id: player._id })))
})

router.delete('/:id/photo', async (req, res) => {
  const player = notFound(await db().players.findOne({ _id: req.params.id }), 'Player')
  await db().players.updateOne({ _id: player._id }, { $unset: { photoUrl: '' } })
  await removePlayerPhoto(player.photoUrl)
  res.json(playerApi(await db().players.findOne({ _id: player._id })))
})

router.delete('/:id', async (req, res) => {
  const player = notFound(await db().players.findOne({ _id: req.params.id }), 'Player')
  const used = await db().balls.findOne({
    $or: [{ strikerId: req.params.id }, { nonStrikerId: req.params.id }, { bowlerId: req.params.id }],
  })
  if (used) throw new HttpError(409, 'This player has match records and cannot be deleted')
  await db().players.deleteOne({ _id: req.params.id })
  await removePlayerPhoto(player.photoUrl)
  await db().playerRegistrations.updateMany({}, { $pull: { playerIds: req.params.id } })
  res.status(204).end()
})

export default router
