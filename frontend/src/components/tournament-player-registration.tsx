import { useEffect, useState } from 'react'
import { UserPlus } from 'lucide-react'
import { PlayerAvatar } from '@/components/common'
import { NativeSelect, useAction } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { api } from '@/lib/api'
import type { Player, TournamentDetail } from '@/lib/types'

export function TournamentPlayerRegistration({ tournament }: { tournament: TournamentDetail }) {
  const [open, setOpen] = useState(false)
  const [teamId, setTeamId] = useState(tournament.teams[0]?.id ?? '')
  const [players, setPlayers] = useState<Player[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { busy, run } = useAction()

  useEffect(() => {
    if (!open || !teamId) return
    let active = true
    setLoading(true)
    setError(null)
    Promise.all([api.team(teamId), api.playerRegistrations(tournament.id)])
      .then(([team, registrations]) => {
        if (!active) return
        setPlayers(team.players)
        setSelected(registrations.find((registration) => registration.teamId === teamId)?.playerIds ?? [])
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Could not load team players')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [open, teamId, tournament.id])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" className="bg-white/95 text-foreground hover:bg-white"><UserPlus /> Register players</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Register tournament players</DialogTitle>
          <DialogDescription>Choose each team's tournament squad. This does not change the team's full roster.</DialogDescription>
        </DialogHeader>
        {!tournament.teams.length ? (
          <p className="py-4 text-sm text-muted-foreground">Add a team to the tournament before registering players.</p>
        ) : (
          <>
            <NativeSelect value={teamId} onChange={(event) => setTeamId(event.target.value)} aria-label="Team">
              {tournament.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </NativeSelect>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="max-h-72 overflow-y-auto rounded-xl border">
              {loading ? <p className="p-4 text-sm text-muted-foreground">Loading players…</p> :
                players.length ? players.map((player) => (
                  <label key={player.id} className="flex cursor-pointer items-center gap-3 border-b p-3 last:border-b-0 hover:bg-muted/50">
                    <Checkbox checked={selected.includes(player.id)} onCheckedChange={(checked) => {
                      setSelected((current) => checked === true
                        ? [...current, player.id]
                        : current.filter((id) => id !== player.id))
                    }} />
                    <PlayerAvatar name={player.name} photoUrl={player.photoUrl} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{player.name}</span>
                    <span className="text-xs capitalize text-muted-foreground">{player.availability ?? 'available'}</span>
                  </label>
                )) : <p className="p-4 text-sm text-muted-foreground">This team has no players yet.</p>}
            </div>
            <p className="text-xs text-muted-foreground">{selected.length} player{selected.length === 1 ? '' : 's'} selected</p>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Close</Button>
          {tournament.teams.length > 0 && (
            <Button disabled={busy || loading || !teamId} onClick={async () => {
              const saved = await run(() => api.savePlayerRegistration(tournament.id, teamId, selected), 'Tournament squad saved')
              if (saved) setOpen(false)
            }}>Save squad</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
