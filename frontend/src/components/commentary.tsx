import { useMemo, useState } from 'react'
import { Flame, ListOrdered, MessageSquareText } from 'lucide-react'
import { BallChip } from '@/components/scorecard'
import { buildCommentary } from '@/lib/commentary'
import type { MatchDetail } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Ball-by-ball commentary derived from the stored balls. Works from a cached
 * snapshot too, so it stays available offline.
 */
export function Commentary({ match, balls }: { match: MatchDetail; balls?: MatchDetail['balls'] }) {
  const [keyMomentsOnly, setKeyMomentsOnly] = useState(false)
  const [inningsFilter, setInningsFilter] = useState<number | null>(null)

  const name = useMemo(() => {
    const byId = new Map<string, string>()
    for (const squad of Object.values(match.squads ?? {})) for (const p of squad) byId.set(p.id, p.name)
    return (id: string) => byId.get(id) ?? '—'
  }, [match.squads])

  const events = useMemo(() => buildCommentary({ balls: balls ?? [], name }), [balls, name])
  if (!events.length) return null

  const inningsCount = (match.innings ?? []).length
  const shown = events.filter((event) =>
    (inningsFilter === null || event.innings === inningsFilter) && (!keyMomentsOnly || event.important),
  )

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/50 px-4 py-3">
        <MessageSquareText className="size-4 text-primary" />
        <span className="font-bold">Commentary</span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {inningsCount > 1 && (
            <div className="inline-flex rounded-lg bg-background p-0.5 text-xs">
              <button type="button" onClick={() => setInningsFilter(null)}
                className={cn('rounded-md px-2 py-1 font-semibold', inningsFilter === null ? 'bg-card shadow-sm' : 'text-muted-foreground')}>
                All
              </button>
              {match.innings.map((inn, i) => {
                const team = inn.battingTeamId === match.teamA.id ? match.teamA : match.teamB
                return (
                  <button key={i} type="button" onClick={() => setInningsFilter(i)}
                    className={cn('rounded-md px-2 py-1 font-semibold', inningsFilter === i ? 'bg-card shadow-sm' : 'text-muted-foreground')}>
                    {team.shortName}
                  </button>
                )
              })}
            </div>
          )}
          <button type="button" onClick={() => setKeyMomentsOnly((v) => !v)}
            className={cn('inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition',
              keyMomentsOnly ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary/40')}>
            {keyMomentsOnly ? <Flame className="size-3.5" /> : <ListOrdered className="size-3.5" />}
            Key moments
          </button>
        </div>
      </div>

      <ol className="max-h-[28rem] divide-y overflow-y-auto">
        {shown.map((event) => (
          <li key={event.key} className="flex gap-3 px-4 py-2.5 text-sm">
            <span className="tabular w-10 shrink-0 pt-0.5 text-xs font-semibold text-muted-foreground">{event.over}</span>
            <BallChip label={event.chip} size="sm" />
            <div className="min-w-0 flex-1">
              <p className={cn('leading-snug', event.wicket && 'font-semibold text-live', event.six && 'font-semibold text-success', event.four && 'font-semibold text-sky')}>
                {event.headline}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{event.batter} · {event.batterLine}</p>
            </div>
          </li>
        ))}
        {!shown.length && (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">No key moments yet.</li>
        )}
      </ol>
    </div>
  )
}
