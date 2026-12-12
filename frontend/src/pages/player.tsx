import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { Download, Pencil, Printer, Trash2 } from 'lucide-react'
import { ErrorState, LoadingBlock } from '@/components/common'
import { Field, NativeSelect, useAction } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/api'
import { downloadCsv, playerStatsExportRows } from '@/lib/exports'
import { PLAYER_ROLES, type PlayerRole } from '@/lib/types'
import { PlayerView } from '@/views/player-view'

export function PlayerPage() {
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useApi(() => api.player(id), id)
  const teamsRequest = useApi(api.teams, 'teams')
  const [editOpen, setEditOpen] = useState(false)
  const { busy, run } = useAction()
  if (loading && !data) return <LoadingBlock />
  if (error || !data) return <ErrorState message={error ?? 'Not found'} onRetry={reload} />
  const profile = data

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const jersey = String(form.get('jerseyNumber') ?? '')
    const photo = form.get('photo')
    const updated = await run(() => api.updatePlayer(profile.player.id, {
      name: String(form.get('name')).trim(),
      teamId: String(form.get('teamId')),
      role: form.get('role') as PlayerRole,
      jerseyNumber: jersey ? Number(jersey) : undefined,
      battingStyle: String(form.get('battingStyle') || '') || undefined,
      bowlingStyle: String(form.get('bowlingStyle') || '') || undefined,
      dateOfBirth: String(form.get('dateOfBirth') || '') || '',
      battingHand: String(form.get('battingHand') || '') as 'right' | 'left',
      bowlingHand: String(form.get('bowlingHand') || '') as 'right' | 'left' | 'none',
      nationality: String(form.get('nationality') || '') || '',
      availability: String(form.get('availability') || 'available') as 'available' | 'unavailable' | 'injured',
      injuryNote: String(form.get('injuryNote') || '') || '',
      expectedReturnDate: String(form.get('expectedReturnDate') || '') || '',
    }), 'Profile updated')
    if (updated) {
      if (photo instanceof File && photo.size > 0) await run(() => api.uploadPlayerPhoto(profile.player.id, photo))
      setEditOpen(false)
      reload()
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => window.print()}><Printer /> Save PDF</Button>
        <Button variant="outline" onClick={() => downloadCsv(`player-stats-${data.player.id}.csv`, playerStatsExportRows(data))}><Download /> CSV</Button>
        <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil /> Edit player</Button>
      </div>
      <PlayerView profile={data} />
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit player profile</DialogTitle>
            <DialogDescription>Update the player's profile, availability, and team.</DialogDescription>
          </DialogHeader>
          <form id="edit-player-form" onSubmit={submit} className="grid gap-3">
            <Field label="Team" htmlFor="edit-player-team">
              <NativeSelect id="edit-player-team" name="teamId" defaultValue={data.player.teamId} required>
                {teamsRequest.data?.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Player name" htmlFor="edit-player-name">
              <Input id="edit-player-name" name="name" required maxLength={60} defaultValue={data.player.name} />
            </Field>
            <Field label="Player photo" htmlFor="edit-player-photo" hint="JPEG, PNG, or WebP; up to 5 MB">
              <Input id="edit-player-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Role" htmlFor="edit-player-role">
                <NativeSelect id="edit-player-role" name="role" defaultValue={data.player.role}>
                  {PLAYER_ROLES.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Jersey no." htmlFor="edit-player-jersey">
                <Input id="edit-player-jersey" name="jerseyNumber" type="number" min={0} max={999} defaultValue={data.player.jerseyNumber ?? ''} />
              </Field>
              <Field label="Batting" htmlFor="edit-player-batting">
                <NativeSelect id="edit-player-batting" name="battingStyle" defaultValue={data.player.battingStyle ?? 'Right-hand bat'}>
                  <option>Right-hand bat</option><option>Left-hand bat</option>
                </NativeSelect>
              </Field>
              <Field label="Bowling" htmlFor="edit-player-bowling">
                <NativeSelect id="edit-player-bowling" name="bowlingStyle" defaultValue={data.player.bowlingStyle ?? ''}>
                  <option value="">Doesn't bowl</option>
                  <option>Right-arm fast</option><option>Right-arm medium</option><option>Right-arm off-break</option>
                  <option>Right-arm leg-break</option><option>Left-arm fast</option><option>Left-arm medium</option>
                  <option>Left-arm orthodox</option><option>Left-arm wrist-spin</option>
                </NativeSelect>
              </Field>
              <Field label="Date of birth" htmlFor="edit-player-dob">
                <Input id="edit-player-dob" name="dateOfBirth" type="date" defaultValue={data.player.dateOfBirth ?? ''} />
              </Field>
              <Field label="Nationality" htmlFor="edit-player-nationality">
                <Input id="edit-player-nationality" name="nationality" maxLength={56} defaultValue={data.player.nationality ?? ''} />
              </Field>
              <Field label="Batting hand" htmlFor="edit-player-batting-hand">
                <NativeSelect id="edit-player-batting-hand" name="battingHand" defaultValue={data.player.battingHand ?? 'right'}>
                  <option value="right">Right-handed</option><option value="left">Left-handed</option>
                </NativeSelect>
              </Field>
              <Field label="Bowling hand" htmlFor="edit-player-bowling-hand">
                <NativeSelect id="edit-player-bowling-hand" name="bowlingHand" defaultValue={data.player.bowlingHand ?? 'none'}>
                  <option value="none">Doesn't bowl</option><option value="right">Right-arm</option><option value="left">Left-arm</option>
                </NativeSelect>
              </Field>
              <Field label="Availability" htmlFor="edit-player-availability">
                <NativeSelect id="edit-player-availability" name="availability" defaultValue={data.player.availability ?? 'available'}>
                  <option value="available">Available</option><option value="unavailable">Unavailable</option><option value="injured">Injured</option>
                </NativeSelect>
              </Field>
              <Field label="Expected return" htmlFor="edit-player-return">
                <Input id="edit-player-return" name="expectedReturnDate" type="date" defaultValue={data.player.expectedReturnDate ?? ''} />
              </Field>
              <Field label="Injury note" htmlFor="edit-player-injury" className="col-span-2">
                <Input id="edit-player-injury" name="injuryNote" maxLength={280} defaultValue={data.player.injuryNote ?? ''} />
              </Field>
            </div>
          </form>
          <DialogFooter>
            {data.player.photoUrl && (
              <Button variant="ghost" className="mr-auto text-destructive" onClick={async () => {
                if (await run(() => api.deletePlayerPhoto(profile.player.id), 'Photo removed')) {
                  setEditOpen(false)
                  reload()
                }
              }}><Trash2 /> Remove photo</Button>
            )}
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" form="edit-player-form" disabled={busy}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
