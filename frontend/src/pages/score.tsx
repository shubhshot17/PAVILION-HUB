import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, ArrowLeftRight, ClipboardList, CloudOff, MoreVertical, Share2, Trophy, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorState, LoadingBlock } from '@/components/common'
import { Field, NativeSelect } from '@/components/form'
import { BallChip } from '@/components/scorecard'
import { CommentaryTicker } from '@/components/commentary-ticker'
import { ShareDialog } from '@/components/share-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/api'
import { enqueue, loadOffline, saveSnapshot, type OfflineAction } from '@/lib/offline'
import {
  applyBall as applyBallLocally, applyCrease as applyCreaseLocally,
  applyNextInnings as applyNextInningsLocally, applyUndo as applyUndoLocally,
  currentCrease, recompute, type StoredBall,
} from '@/lib/offline-scorer'
import type { BallInput, ExtraType, MatchDetail, Player, WicketType } from '@/lib/types'
import { cn } from '@/lib/utils'

const EXTRAS: { value: ExtraType; label: string }[] = [
  { value: 'wide', label: 'WD' },
  { value: 'noball', label: 'NB' },
  { value: 'bye', label: 'BYE' },
  { value: 'legbye', label: 'LB' },
]

const WICKETS: { value: WicketType; label: string }[] = [
  { value: 'bowled', label: 'Bowled' },
  { value: 'caught', label: 'Caught' },
  { value: 'lbw', label: 'LBW' },
  { value: 'runout', label: 'Run out' },
  { value: 'stumped', label: 'Stumped' },
  { value: 'hitwicket', label: 'Hit wicket' },
  { value: 'retired', label: 'Retired hurt' },
]

const buzz = () => navigator.vibrate?.(12)



/** Undo the last ball of a match, updating state and surfacing errors via toast. */
async function undoLastBall(matchId: string, setMatch: (m: MatchDetail) => void) {
  try {
    setMatch(await api.undoBall(matchId))
    toast('Last ball undone')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not undo')
  }
}

/** Everything the scorer needs, derived once from the match. */
function useScoringContext(match: MatchDetail) {
  return useMemo(() => {
    const live = match.live ?? null
    if (!live) throw new Error('Scoring context used for a match that is not live')
    const innings = match.innings[live.inningsIndex] ?? match.innings[0]
    const team = (id: string) => (id === match.teamA.id ? match.teamA : match.teamB)
    const xi = (teamId: string) => (match.squads[teamId] ?? []).filter((p) => match.playingXI?.[teamId]?.includes(p.id))
    const battingTeam = team(innings.battingTeamId)
    const bowlingTeam = team(innings.bowlingTeamId)
    const outIds = new Set(innings.batting.filter((e) => e.out).map((e) => e.playerId))
    const atCrease = new Set([live.strikerId, live.nonStrikerId].filter(Boolean) as string[])
    return {
      live,
      innings,
      battingTeam,
      bowlingTeam,
      battingXI: xi(battingTeam.id),
      bowlingXI: xi(bowlingTeam.id),
      availableBatters: xi(battingTeam.id).filter((p) => !outIds.has(p.id) && !atCrease.has(p.id)),
      batter: (id: string | null) => innings.batting.find((e) => e.playerId === id),
      bowlerFigures: (id: string | null) => innings.bowling.find((e) => e.playerId === id),
      name: (id: string | null) => [...xi(match.teamA.id), ...xi(match.teamB.id)].find((p) => p.id === id)?.name ?? '—',
    }
  }, [match])
}

function PickerDialog({ open, title, description, players, onPick, onAddPlayer, busy = false, detail, footer }: {
  open: boolean
  title: string
  description: string
  players: Player[]
  onPick: (player: Player) => void
  onAddPlayer?: (name: string) => void
  busy?: boolean
  detail?: (player: Player) => ReactNode
  footer?: ReactNode
}) {
  function addPlayer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const name = String(new FormData(form).get('name') ?? '').trim()
    if (!name) return
    onAddPlayer?.(name)
    form.reset()
  }

  return (
    <Dialog open={open}>
      <DialogContent className="sm:max-w-md" showCloseButton={false} onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[55svh] gap-1.5 overflow-y-auto">
          {players.map((player) => (
            <button key={player.id} type="button" onClick={() => onPick(player)}
              className="flex items-center gap-3 rounded-xl border px-3 py-3 text-left transition hover:border-primary hover:bg-accent">
              <span className="flex-1 font-semibold">{player.name}</span>
              <span className="tabular text-xs text-muted-foreground">{detail?.(player)}</span>
            </button>
          ))}
          {!players.length && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {onAddPlayer ? 'No players available. Add one to continue.' : 'No players available.'}
            </p>
          )}
        </div>
        {!players.length && onAddPlayer && (
          <form onSubmit={addPlayer} className="flex gap-2">
            <Input name="name" required maxLength={60} placeholder="Player name" aria-label="Player name" />
            <Button type="submit" variant="outline" disabled={busy}>Add</Button>
          </form>
        )}
        {footer}
      </DialogContent>
    </Dialog>
  )
}

function WicketDialog({ open, onOpenChange, ctx, extra, onConfirm }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  ctx: ReturnType<typeof useScoringContext>
  extra: ExtraType | null
  onConfirm: (ball: BallInput) => void
}) {
  const allowed = extra === 'wide' ? ['runout', 'stumped', 'retired'] : extra === 'noball' ? ['runout', 'retired'] : WICKETS.map((w) => w.value)
  const [type, setType] = useState<WicketType>(extra ? 'runout' : 'bowled')
  const [outId, setOutId] = useState(ctx.live.strikerId ?? '')
  const [fielderId, setFielderId] = useState('')
  const [runs, setRuns] = useState(0)
  const canChooseBatter = type === 'runout' || type === 'retired'
  const needsFielder = type === 'caught' || type === 'runout' || type === 'stumped'

  function confirm() {
    onConfirm({
      runs: type === 'runout' ? runs : 0,
      extra,
      wicket: { type, playerOutId: canChooseBatter ? outId : ctx.live.strikerId!, ...(needsFielder && fielderId ? { fielderId } : {}) },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{type === 'retired' ? 'Batter retiring' : 'Wicket!'}{extra ? ` (${EXTRAS.find((e) => e.value === extra)?.label})` : ''}</DialogTitle>
          <DialogDescription>How did it happen?</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {WICKETS.filter((w) => allowed.includes(w.value)).map((wicket) => (
            <button key={wicket.value} type="button" onClick={() => setType(wicket.value)}
              className={cn('rounded-xl border-2 px-3 py-2.5 text-sm font-bold transition',
                type === wicket.value ? 'border-live bg-live/10 text-live' : 'hover:border-live/40')}>
              {wicket.label}
            </button>
          ))}
        </div>
        {canChooseBatter && (
          <Field label="Who is out?">
            <div className="grid grid-cols-2 gap-2">
              {[ctx.live.strikerId, ctx.live.nonStrikerId].map((id, i) => id && (
                <button key={id} type="button" onClick={() => setOutId(id)}
                  className={cn('rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold', outId === id ? 'border-primary bg-accent' : '')}>
                  {ctx.name(id)} <span className="block text-xs font-normal text-muted-foreground">{i === 0 ? 'Striker' : 'Non-striker'}</span>
                </button>
              ))}
            </div>
          </Field>
        )}
        {type === 'runout' && (
          <Field label="Runs completed before the run out">
            <div className="flex gap-2">
              {[0, 1, 2, 3].map((value) => (
                <button key={value} type="button" onClick={() => setRuns(value)}
                  className={cn('size-11 rounded-full border-2 font-bold', runs === value ? 'border-primary bg-primary text-primary-foreground' : '')}>{value}</button>
              ))}
            </div>
          </Field>
        )}
        {needsFielder && (
          <Field label={type === 'stumped' ? 'Wicket-keeper' : 'Fielder'} htmlFor="w-fielder">
            <NativeSelect id="w-fielder" value={fielderId} onChange={(e) => setFielderId(e.target.value)}>
              <option value="">Not recorded</option>
              {ctx.bowlingXI.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </NativeSelect>
          </Field>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button className="bg-live hover:bg-live/90" onClick={confirm} disabled={canChooseBatter && !outId}>Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function NextInningsDialog({ match, onStart, busy }: { match: MatchDetail; onStart: (crease: { strikerId: string; nonStrikerId: string; bowlerId: string }) => void; busy: boolean }) {
  const first = match.innings[0]
  const chasing = first.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB
  const fielding = chasing.id === match.teamA.id ? match.teamB : match.teamA
  const xi = (teamId: string) => (match.squads[teamId] ?? []).filter((p) => match.playingXI?.[teamId]?.includes(p.id))
  const [striker, setStriker] = useState('')
  const [nonStriker, setNonStriker] = useState('')
  const [bowler, setBowler] = useState('')
  return (
    <Dialog open>
      <DialogContent className="sm:max-w-md" showCloseButton={false} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Innings break</DialogTitle>
          <DialogDescription>
            {chasing.name} need <b className="text-foreground">{first.runs + 1}</b> runs in {match.overs} overs to win.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Field label={`Striker (${chasing.shortName})`} htmlFor="n-striker">
            <NativeSelect id="n-striker" value={striker} onChange={(e) => setStriker(e.target.value)}>
              <option value="" disabled>Select</option>
              {xi(chasing.id).map((p) => <option key={p.id} value={p.id} disabled={p.id === nonStriker}>{p.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label={`Non-striker (${chasing.shortName})`} htmlFor="n-non">
            <NativeSelect id="n-non" value={nonStriker} onChange={(e) => setNonStriker(e.target.value)}>
              <option value="" disabled>Select</option>
              {xi(chasing.id).map((p) => <option key={p.id} value={p.id} disabled={p.id === striker}>{p.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label={`Opening bowler (${fielding.shortName})`} htmlFor="n-bowler">
            <NativeSelect id="n-bowler" value={bowler} onChange={(e) => setBowler(e.target.value)}>
              <option value="" disabled>Select</option>
              {xi(fielding.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </NativeSelect>
          </Field>
        </div>
        <DialogFooter>
          <Button asChild variant="outline"><Link to={`/matches/${match.id}`}>View scorecard</Link></Button>
          <Button disabled={!striker || !nonStriker || !bowler || busy}
            onClick={() => onStart({ strikerId: striker, nonStrikerId: nonStriker, bowlerId: bowler })}>
            Start 2nd innings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PadButton({ children, onClick, disabled, className }: { children: ReactNode; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button type="button" disabled={disabled} onClick={() => { buzz(); onClick() }}
      className={cn('flex h-16 items-center justify-center rounded-2xl border bg-card text-2xl font-extrabold shadow-xs transition active:scale-95 disabled:opacity-40 sm:h-20', className)}>
      {children}
    </button>
  )
}

function Scorer({ match, setMatch }: { match: MatchDetail; setMatch: (m: MatchDetail) => void }) {
  const ctx = useScoringContext(match)
  const { live, innings, battingTeam } = ctx
  const [extra, setExtra] = useState<ExtraType | null>(null)
  const [wicketOpen, setWicketOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  // Balls come from the loaded snapshot; the scorer keeps them alongside the match.
  const [balls, setBalls] = useState<StoredBall[]>(match.balls ?? [])
  useEffect(() => { setBalls(match.balls ?? []) }, [match])
  const [offline, setOffline] = useState<{ queue: OfflineAction[] } | null>(null)

  // Track connectivity: when we go offline we keep the last known ball list.
  useEffect(() => {
    let cancelled = false
    function goOffline() {
      if (cancelled) return
      void loadOffline(match.id).then((entry) => {
        if (cancelled) return
        setOffline({ queue: entry?.queue ?? [] })
      })
    }
    function goOnline() {
      if (cancelled) return
      setOffline(null)
      void syncQueue()
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) goOffline()
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      cancelled = true
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.id])

  /** Replays queued offline actions against the server once we're back. */
  async function syncQueue() {
    const entry = await loadOffline(match.id)
    if (!entry || !entry.queue.length) return
    const replay = [...entry.queue]
    for (const action of replay) {
      try {
        if (action.kind === 'ball') await api.recordBall(match.id, action.ball)
        else if (action.kind === 'undo') await api.undoBall(match.id)
        else if (action.kind === 'crease') await api.setCrease(match.id, action.data)
        else if (action.kind === 'next-innings') await api.nextInnings(match.id, action.data)
        else if (action.kind === 'end-innings') await api.endInnings(match.id)
      } catch (error) {
        toast.error(`Sync failed: ${error instanceof Error ? error.message : 'server refused an action'}. Kept for retry.`)
        return // keep the remaining queue for the next online event / reload
      }
    }
    // Synced cleanly: refresh from the server and clear the queue.
    try {
      const [fresh, syncedBalls] = await Promise.all([api.match(match.id), api.balls(match.id).catch(() => [] as StoredBall[])])
      setBalls(syncedBalls)
      setMatch(fresh)
      void saveSnapshot(fresh, syncedBalls)
    } catch { /* offline again; the queue is already cleared via the responses above */ }
    toast.success('Offline scoring synced')
  }

  async function act(action: () => Promise<MatchDetail>, message?: string) {
    setBusy(true)
    try {
      const fresh = await action()
      setMatch(fresh)
      // Keep the cached ball list in step so commentary works offline after a reload.
      void api.balls(match.id).catch(() => [] as StoredBall[]).then((list) => {
        setBalls(list)
        void saveSnapshot(fresh, list)
      })
      if (message) toast(message)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  /** Runs a scoring action; when offline it's applied locally and queued for sync. */
  function actOffline(action: OfflineAction, applyLocal: () => { match: MatchDetail; balls: StoredBall[] }) {
    const { match: nextMatch, balls: nextBalls } = applyLocal()
    setMatch(nextMatch)
    setBalls(nextBalls)
    setOffline((current) => ({ queue: [...(current?.queue ?? []), action] }))
    void enqueue(match.id, action, nextMatch, nextBalls)
  }

  const score = (runs: number) => {
    const ball: BallInput = { runs, extra }
    if (offline) {
      actOffline({ kind: 'ball', ball, crease: currentCrease(match), inningsIndex: live.inningsIndex },
        () => applyBallLocally(match, balls, ball))
    } else {
      void act(() => api.recordBall(match.id, ball))
    }
    setExtra(null)
  }

  const striker = ctx.batter(live.strikerId)
  const nonStriker = ctx.batter(live.nonStrikerId)
  const bowler = ctx.bowlerFigures(live.bowlerId)
  const blocked = busy || live.needsBatter || live.needsBowler || live.inningsComplete
  const overNumber = Math.floor(innings.legalBalls / 6) + 1
  const addPlayerToMatch = (teamId: string, type: 'batter' | 'bowler') => (name: string) => {
    void act(async () => {
      const player = await api.addMatchPlayer(match.id, { teamId, name })
      return api.setCrease(match.id, type === 'batter'
        ? live.strikerId ? { nonStrikerId: player.id } : { strikerId: player.id }
        : { bowlerId: player.id })
    }, 'Player added and selected')
  }

  return (
    <div className="mx-auto max-w-xl space-y-3">
      {offline && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-600 dark:text-amber-400">
          <CloudOff className="size-4 shrink-0" />
          Offline — {offline.queue.length ? `${offline.queue.length} action${offline.queue.length === 1 ? '' : 's'} waiting to sync` : 'scoring locally'}
        </div>
      )}
      {/* Scoreboard */}
      <div className="summer-gradient rounded-3xl p-5 text-white shadow-lg">
        <div className="flex items-center justify-between text-sm font-semibold text-white/90">
          <span>{battingTeam.name}</span>
          <span>{live.inningsIndex === 0 ? '1st innings' : '2nd innings'}</span>
        </div>
        <div className="mt-1 flex items-end justify-between gap-3">
          <div className="tabular text-5xl font-extrabold tracking-tight">{innings.runs}/{innings.wickets}</div>
          <div className="tabular pb-1 text-right text-sm">
            <div className="text-lg font-bold">{innings.overs} <span className="text-white/75">/ {match.overs} ov</span></div>
            <div className="text-white/85">CRR {innings.runRate.toFixed(2)}</div>
          </div>
        </div>
        {live.target && (
          <div className="mt-3 rounded-xl bg-white/20 px-3 py-2 text-sm font-semibold backdrop-blur">
            Need {live.runsNeeded} off {live.ballsLeft} balls · RRR {live.requiredRunRate?.toFixed(2)}
          </div>
        )}
      </div>

      {/* Crease */}
      <div className="rounded-2xl border bg-card">
        {[{ entry: striker, id: live.strikerId, isStriker: true }, { entry: nonStriker, id: live.nonStrikerId, isStriker: false }].map(({ entry, id, isStriker }) => (
          <div key={isStriker ? 's' : 'n'} className={cn('flex items-center gap-3 px-4 py-2.5', !isStriker && 'border-t')}>
            <span className={cn('size-2 rounded-full', isStriker ? 'bg-primary' : 'bg-transparent')} />
            <span className={cn('flex-1 truncate', isStriker && 'font-bold')}>{id ? ctx.name(id) : <span className="text-muted-foreground">Select batter</span>}</span>
            <span className="tabular text-lg font-extrabold">{entry?.runs ?? 0}</span>
            <span className="tabular w-10 text-sm text-muted-foreground">({entry?.balls ?? 0})</span>
            <span className="tabular hidden w-16 text-right text-xs text-muted-foreground sm:block">{entry?.fours ?? 0}×4 {entry?.sixes ?? 0}×6</span>
          </div>
        ))}
        <div className="flex items-center gap-3 border-t bg-muted/40 px-4 py-2.5 text-sm">
          <span className="text-xs font-bold text-muted-foreground uppercase">Bowl</span>
          <span className="flex-1 truncate font-semibold">{live.bowlerId ? ctx.name(live.bowlerId) : 'Select bowler'}</span>
          <span className="tabular font-bold">{bowler ? `${bowler.overs}-${bowler.maidens}-${bowler.runs}-${bowler.wickets}` : '0.0-0-0-0'}</span>
        </div>
      </div>

      {/* This over */}
      <div className="flex min-h-12 items-center gap-2 overflow-x-auto rounded-2xl border bg-card px-4 py-2">
        <span className="shrink-0 text-xs font-bold text-muted-foreground uppercase">Over {overNumber}</span>
        {live.currentOver.length ? live.currentOver.map((ball, i) => <BallChip key={i} label={ball} />)
          : <span className="text-sm text-muted-foreground">New over</span>}
      </div>

      {/* Extras toggles */}
      <div className="grid grid-cols-4 gap-2">
        {EXTRAS.map((option) => (
          <button key={option.value} type="button" disabled={blocked}
            onClick={() => setExtra((current) => (current === option.value ? null : option.value))}
            className={cn('h-11 rounded-xl border-2 text-sm font-extrabold transition disabled:opacity-40',
              extra === option.value ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/40')}>
            {option.label}
          </button>
        ))}
      </div>
      {extra && (
        <p className="text-center text-xs font-semibold text-primary">
          {extra === 'wide' || extra === 'noball' ? 'Tap runs taken (0 = just the extra)' : 'Tap runs taken'}
        </p>
      )}

      {/* Run pad */}
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2, 3, 4, 6].map((runs) => (
          <PadButton key={runs} onClick={() => score(runs)} disabled={blocked || ((extra === 'bye' || extra === 'legbye') && runs === 0)}
            className={cn(runs === 4 && 'border-sky/40 bg-sky/10 text-sky', runs === 6 && 'border-success/40 bg-success-soft text-success')}>
            {extra && runs === 0 ? EXTRAS.find((e) => e.value === extra)?.label : runs}
          </PadButton>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <PadButton onClick={() => setWicketOpen(true)} disabled={blocked} className="border-live/30 bg-live text-xl text-white">OUT</PadButton>
        <PadButton onClick={() => {
          const data = { strikerId: live.nonStrikerId!, nonStrikerId: live.strikerId! }
          if (offline) actOffline({ kind: 'crease', data }, () => applyCreaseLocally(match, balls, data))
          else void act(() => api.setCrease(match.id, data), 'Strike swapped')
        }}
          disabled={busy || !live.strikerId || !live.nonStrikerId} className="text-base">
          <ArrowLeftRight className="mr-1.5 size-5" /> Swap
        </PadButton>
        <PadButton onClick={() => {
          if (offline) actOffline({ kind: 'undo' }, () => applyUndoLocally(match, balls))
          else void act(() => api.undoBall(match.id), 'Last ball undone')
        }} disabled={busy || (!innings.overHistory.length && live.inningsIndex === 0)} className="text-base">
          <Undo2 className="mr-1.5 size-5" /> Undo
        </PadButton>
      </div>

      <CommentaryTicker match={match} balls={balls} />

      {wicketOpen && (
        <WicketDialog open ctx={ctx} extra={extra} onOpenChange={setWicketOpen}
          onConfirm={(ball) => {
            setWicketOpen(false); setExtra(null)
            if (offline) actOffline({ kind: 'ball', ball, crease: currentCrease(match), inningsIndex: live.inningsIndex },
              () => applyBallLocally(match, balls, ball))
            else void act(() => api.recordBall(match.id, ball))
          }} />
      )}

      <PickerDialog
        open={live.needsBatter && !live.inningsComplete}
        title="Next batter"
        description={`Who comes in for ${battingTeam.name}?`}
        players={ctx.availableBatters}
        onPick={(player) => {
          const data = live.strikerId ? { nonStrikerId: player.id } : { strikerId: player.id }
          if (offline) actOffline({ kind: 'crease', data }, () => applyCreaseLocally(match, balls, data))
          else void act(() => api.setCrease(match.id, data))
        }}
        onAddPlayer={match.instantStart && ctx.battingXI.length < 15 ? addPlayerToMatch(battingTeam.id, 'batter') : undefined}
        busy={busy}
        footer={(
          <Button variant="ghost" size="sm" onClick={() => act(() => api.undoBall(match.id), 'Last ball undone')}>
            <Undo2 /> Undo last ball
          </Button>
        )}
      />
      <PickerDialog
        open={!live.needsBatter && live.needsBowler && !live.inningsComplete}
        title={`Bowler for over ${overNumber}`}
        description={live.previousBowlerId ? `${ctx.name(live.previousBowlerId)} bowled the last over.` : 'Who bowls next?'}
        players={ctx.bowlingXI.filter((p) => p.id !== live.previousBowlerId)}
        detail={(player) => {
          const figures = ctx.bowlerFigures(player.id)
          return figures ? `${figures.overs} ov · ${figures.wickets}/${figures.runs}` : ''
        }}
        onPick={(player) => {
          const data = { bowlerId: player.id }
          if (offline) actOffline({ kind: 'crease', data }, () => applyCreaseLocally(match, balls, data))
          else void act(() => api.setCrease(match.id, data))
        }}
        onAddPlayer={match.instantStart && ctx.bowlingXI.length < 15 ? addPlayerToMatch(ctx.bowlingTeam.id, 'bowler') : undefined}
        busy={busy}
        footer={(
          <Button variant="ghost" size="sm" onClick={() => act(() => api.undoBall(match.id), 'Last ball undone')}>
            <Undo2 /> Undo last ball
          </Button>
        )}
      />
      {live.awaitingNextInnings && (
        <NextInningsDialog match={match} busy={busy} onStart={(crease) => {
          if (offline) actOffline({ kind: 'next-innings', data: crease }, () => applyNextInningsLocally(match, balls, crease))
          else void act(() => api.nextInnings(match.id, crease), '2nd innings started')
        }} />
      )}
    </div>
  )
}

function Finished({ match, setMatch }: { match: MatchDetail; setMatch: (m: MatchDetail) => void }) {
  return (
    <div className="mx-auto max-w-xl space-y-4 text-center">
      <div className="summer-gradient rounded-3xl p-8 text-white shadow-lg">
        <Trophy className="mx-auto mb-3 size-12" />
        <div className="text-sm font-semibold text-white/85">{match.status === 'abandoned' ? 'Match abandoned' : 'Match over'}</div>
        <h2 className="mt-1 text-2xl font-extrabold">{match.result?.text}</h2>
        <div className="tabular mt-4 flex justify-center gap-6 text-sm">
          {match.innings.map((inn) => {
            const team = inn.battingTeamId === match.teamA.id ? match.teamA : match.teamB
            return <span key={team.id}><b>{team.shortName}</b> {inn.runs}/{inn.wickets} ({inn.overs})</span>
          })}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild><Link to={`/matches/${match.id}`}><ClipboardList /> Full scorecard</Link></Button>
        {match.tournamentShareCode && (
          <ShareDialog path={`/t/${match.tournamentShareCode}/m/${match.id}`} title="result"
            message={`${match.result?.text} — full scorecard:`} trigger={<Button variant="outline"><Share2 /> Share result</Button>} />
        )}
        {match.status === 'completed' && (
          <Button variant="ghost" onClick={() => void undoLastBall(match.id, setMatch)}><Undo2 /> Undo last ball</Button>
        )}
      </div>
    </div>
  )
}

export function ScorePage() {
  const { id = '' } = useParams()
  const { data: match, error, loading, reload, setData } = useApi<MatchDetail>(async () => {
    const [fresh, balls] = await Promise.all([api.match(id), api.balls(id).catch(() => [] as StoredBall[])])
    void saveSnapshot(fresh, balls)
    return { ...fresh, balls }
  }, id)

  // Fall back to the cached snapshot when the server can't be reached.
  useEffect(() => {
    if (!error || !id) return
    void loadOffline(id).then((entry) => {
      if (entry?.snapshot) setData({ ...recompute(entry.snapshot, entry.storedBalls), balls: entry.storedBalls })
    })
  }, [error, id, setData])

  // Replay anything queued while offline as soon as the page (re)connects.
  useEffect(() => {
    if (!id || error) return
    void (async () => {
      const entry = await loadOffline(id)
      if (!entry || !entry.queue.length) return
      for (const action of entry.queue) {
        try {
          if (action.kind === 'ball') await api.recordBall(id, action.ball)
          else if (action.kind === 'undo') await api.undoBall(id)
          else if (action.kind === 'crease') await api.setCrease(id, action.data)
          else if (action.kind === 'next-innings') await api.nextInnings(id, action.data)
          else if (action.kind === 'end-innings') await api.endInnings(id)
        } catch (caught) {
          toast.error(`Sync failed: ${caught instanceof Error ? caught.message : 'server refused an action'}`)
          return
        }
      }
      const fresh = await api.match(id)
      const balls = await api.balls(id).catch(() => [] as StoredBall[])
      setData({ ...fresh, balls })
      void saveSnapshot(fresh, balls)
      toast.success('Offline scoring synced')
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, error])

  if (loading && !match) return <LoadingBlock />
  if (error && !match) return <ErrorState message={error} onRetry={reload} />
  if (!match) return null

  return (
    <>
      <div className="mx-auto mb-4 flex max-w-xl items-center gap-2">
        <Button asChild variant="ghost" size="icon" aria-label="Back to match"><Link to={`/matches/${match.id}`}><ArrowLeft /></Link></Button>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{match.teamA.shortName} vs {match.teamB.shortName}</div>
          <div className="truncate text-xs text-muted-foreground">{match.tournamentName ?? 'Friendly'}{match.title ? ` · ${match.title}` : ''}</div>
        </div>
        {match.status === 'live' && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="More"><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild><Link to={`/matches/${match.id}`}><ClipboardList /> Scorecard</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={async () => {
                if (!confirm('End this innings now (declared, rain, or time)?')) return
                try { setData(await api.endInnings(match.id)) } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed') }
              }}>End innings</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive" onSelect={async () => {
                if (!confirm('Abandon this match (no result)?')) return
                try { setData(await api.abandonMatch(match.id)) } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed') }
              }}>Abandon match</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {match.status === 'live' && match.live ? <Scorer match={match} setMatch={setData} />
        : match.status === 'upcoming' ? (
          <div className="mx-auto max-w-xl"><ErrorState message="This match hasn't started yet." />
            <Button asChild className="mt-3 w-full"><Link to={`/matches/${match.id}/start`}>Start match</Link></Button></div>
        ) : <Finished match={match} setMatch={setData} />}
    </>
  )
}
