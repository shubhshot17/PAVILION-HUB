import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Plus, Search, Users } from 'lucide-react'
import { EmptyState, ErrorState, LoadingBlock, PageHeader, PlayerAvatar } from '@/components/common'
import { Field, NativeSelect, useAction } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/api'
import { ROLE_LABEL } from '@/lib/format'
import { PLAYER_ROLES, type PlayerRole } from '@/lib/types'

function AddPlayerDialog({ open, onOpenChange, onAdded }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdded: () => void
}) {
  const { data: teams } = useApi(api.teams, 'teams')
  const { busy, run } = useAction()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const jersey = String(form.get('jerseyNumber') ?? '')
    const photo = form.get('photo')
    const created = await run(() => api.createPlayer({
      teamId: String(form.get('teamId')),
      name: String(form.get('name')).trim(),
      role: form.get('role') as PlayerRole,
      jerseyNumber: jersey ? Number(jersey) : undefined,
      battingStyle: String(form.get('battingStyle') || '') || undefined,
      bowlingStyle: String(form.get('bowlingStyle') || '') || undefined,
      dateOfBirth: String(form.get('dateOfBirth') || '') || undefined,
      battingHand: String(form.get('battingHand') || '') as 'right' | 'left' || undefined,
      bowlingHand: String(form.get('bowlingHand') || '') as 'right' | 'left' | 'none' || undefined,
      nationality: String(form.get('nationality') || '') || undefined,
      availability: String(form.get('availability') || 'available') as 'available' | 'unavailable' | 'injured',
      injuryNote: String(form.get('injuryNote') || '') || undefined,
      expectedReturnDate: String(form.get('expectedReturnDate') || '') || undefined,
    }), 'Player created')
    if (created) {
      if (photo instanceof File && photo.size > 0) {
        await run(() => api.uploadPlayerPhoto(created.id, photo))
      }
      onOpenChange(false)
      onAdded()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add player</DialogTitle>
          <DialogDescription>Add the complete profile to a team.</DialogDescription>
        </DialogHeader>
        <form id="add-player-form" onSubmit={submit} className="grid gap-3">
          <Field label="Team" htmlFor="player-team">
            <NativeSelect id="player-team" name="teamId" required>
              <option value="" disabled>Select team</option>
              {teams?.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Player name" htmlFor="player-name">
            <Input id="player-name" name="name" required maxLength={60} placeholder="Rohan Sharma" />
          </Field>
          <Field label="Player photo" htmlFor="player-photo" hint="JPEG, PNG, or WebP; up to 5 MB">
            <Input id="player-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role" htmlFor="player-role">
              <NativeSelect id="player-role" name="role" defaultValue="batter">
                {PLAYER_ROLES.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Jersey no." htmlFor="player-jersey">
              <Input id="player-jersey" name="jerseyNumber" type="number" min={0} max={999} />
            </Field>
            <Field label="Batting" htmlFor="player-batting">
              <NativeSelect id="player-batting" name="battingStyle" defaultValue="Right-hand bat">
                <option>Right-hand bat</option><option>Left-hand bat</option>
              </NativeSelect>
            </Field>
            <Field label="Bowling" htmlFor="player-bowling">
              <NativeSelect id="player-bowling" name="bowlingStyle" defaultValue="">
                <option value="">Doesn't bowl</option>
                <option>Right-arm fast</option><option>Right-arm medium</option><option>Right-arm off-break</option>
                <option>Right-arm leg-break</option><option>Left-arm fast</option><option>Left-arm medium</option>
                <option>Left-arm orthodox</option><option>Left-arm wrist-spin</option>
              </NativeSelect>
            </Field>
            <Field label="Date of birth" htmlFor="player-dob">
              <Input id="player-dob" name="dateOfBirth" type="date" />
            </Field>
            <Field label="Nationality" htmlFor="player-nationality">
              <Input id="player-nationality" name="nationality" maxLength={56} placeholder="Indian" />
            </Field>
            <Field label="Batting hand" htmlFor="player-batting-hand">
              <NativeSelect id="player-batting-hand" name="battingHand" defaultValue="right">
                <option value="right">Right-handed</option><option value="left">Left-handed</option>
              </NativeSelect>
            </Field>
            <Field label="Bowling hand" htmlFor="player-bowling-hand">
              <NativeSelect id="player-bowling-hand" name="bowlingHand" defaultValue="none">
                <option value="none">Doesn't bowl</option><option value="right">Right-arm</option><option value="left">Left-arm</option>
              </NativeSelect>
            </Field>
            <Field label="Availability" htmlFor="player-availability">
              <NativeSelect id="player-availability" name="availability" defaultValue="available">
                <option value="available">Available</option><option value="unavailable">Unavailable</option><option value="injured">Injured</option>
              </NativeSelect>
            </Field>
            <Field label="Expected return" htmlFor="player-return">
              <Input id="player-return" name="expectedReturnDate" type="date" />
            </Field>
            <Field label="Injury note" htmlFor="player-injury" className="col-span-2">
              <Input id="player-injury" name="injuryNote" maxLength={280} placeholder="Optional injury details" />
            </Field>
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="add-player-form" disabled={busy}>Add player</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PlayersPage() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [teamFilter, setTeamFilter] = useState('')
  const playersRequest = useApi(api.players, 'players')
  const teamsRequest = useApi(api.teams, 'teams')
  const players = playersRequest.data
  const teams = teamsRequest.data
  const teamById = new Map(teams?.map((team) => [team.id, team]) ?? [])
  const query = search.trim().toLowerCase()
  const filtered = players?.filter((player) => {
    const team = teamById.get(player.teamId)
    return (!teamFilter || player.teamId === teamFilter)
      && (!query || [player.name, player.role, player.battingStyle, player.bowlingStyle, player.nationality, player.availability, team?.name]
        .some((value) => value?.toLowerCase().includes(query)))
  }) ?? []

  function reloadAll() {
    playersRequest.reload()
    teamsRequest.reload()
  }

  return (
    <>
      <PageHeader
        title="Players"
        description="One place for every player profile and squad record."
        actions={<Button onClick={() => setOpen(true)}><Plus /> Add player</Button>}
      />
      {playersRequest.loading && !players ? <LoadingBlock /> :
        playersRequest.error ? <ErrorState message={playersRequest.error} onRetry={reloadAll} /> :
        !players?.length ? (
          <EmptyState icon={<Users />} title="No players yet" description="Add a player to create the first profile."
            action={<Button onClick={() => setOpen(true)}><Plus /> Add player</Button>} />
        ) : (
          <>
            <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_220px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, team or style" className="pl-9" />
              </div>
              <NativeSelect value={teamFilter} onChange={(event) => setTeamFilter(event.target.value)}>
                <option value="">All teams</option>
                {teams?.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </NativeSelect>
            </div>
            {filtered.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((player) => {
                  const team = teamById.get(player.teamId)
                  return (
                    <Link key={player.id} to={`/players/${player.id}`}
                      className="flex items-center gap-4 rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                      <PlayerAvatar name={player.name} color={team?.color} photoUrl={player.photoUrl} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold">{player.name}</div>
                        <div className="text-sm text-muted-foreground">{team?.name ?? 'Unknown team'}</div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {ROLE_LABEL[player.role]}{player.jerseyNumber !== undefined ? ` · #${player.jerseyNumber}` : ''}
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            ) : <EmptyState icon={<Search />} title="No matching players" description="Try another name or team." />}
          </>
        )}
      <AddPlayerDialog open={open} onOpenChange={setOpen} onAdded={reloadAll} />
    </>
  )
}
