import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { Pencil } from 'lucide-react'
import { ErrorState, LoadingBlock } from '@/components/common'
import { Field, NativeSelect, useAction } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/api'
import { PLAYER_ROLES, type PlayerRole } from '@/lib/types'
import { PlayerView } from '@/views/player-view'

export function PlayerPage() {
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useApi(() => api.player(id), id)
  const [editOpen, setEditOpen] = useState(false)
  const { busy, run } = useAction()
  if (loading && !data) return <LoadingBlock />
  if (error || !data) return <ErrorState message={error ?? 'Not found'} onRetry={reload} />
  const profile = data

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const jersey = String(form.get('jerseyNumber') ?? '')
    const photoUrl = String(form.get('photoUrl') ?? '').trim()
    const updated = await run(() => api.updatePlayer(profile.player.id, {
      name: String(form.get('name')).trim(),
      role: form.get('role') as PlayerRole,
      jerseyNumber: jersey ? Number(jersey) : undefined,
      battingStyle: String(form.get('battingStyle') || '') || undefined,
      bowlingStyle: String(form.get('bowlingStyle') || '') || undefined,
      photoUrl: photoUrl || '',
    }), 'Profile updated')
    if (updated) {
      setEditOpen(false)
      reload()
    }
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil /> Edit player</Button>
      </div>
      <PlayerView profile={data} />
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit player profile</DialogTitle>
            <DialogDescription>Update the player's photo and squad data.</DialogDescription>
          </DialogHeader>
          <form id="edit-player-form" onSubmit={submit} className="grid gap-3">
            <Field label="Player name" htmlFor="edit-player-name">
              <Input id="edit-player-name" name="name" required maxLength={60} defaultValue={data.player.name} />
            </Field>
            <Field label="Photo URL" htmlFor="edit-player-photo" hint="Public HTTP or HTTPS image link">
              <Input id="edit-player-photo" name="photoUrl" type="url" maxLength={500} defaultValue={data.player.photoUrl ?? ''} placeholder="https://example.com/player.jpg" />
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
            </div>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" form="edit-player-form" disabled={busy}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
