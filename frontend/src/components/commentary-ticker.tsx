import { useMemo } from 'react'
import { MessageSquareText } from 'lucide-react'
import { buildCommentary } from '@/lib/commentary'
import type { StoredBall } from '@/lib/scoring'
import type { MatchDetail } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Compact commentary ticker for the scorer. Reads the local ball list, so it
 * updates instantly after each tap — including while scoring offline.
 */
export function CommentaryTicker({ match, balls, visible = 3 }: { match: MatchDetail; balls: StoredBall[]; visible?: number }) {
  const name = useMemo(() => {
    const byId = new Map<string, string>()
    for (const squad of Object.values(match.squads ?? {})) for (const p of squad) byId.set(p.id, p.name)
    return (id: string) => byId.get(id) ?? '—'
  }, [match.squads])

  const events = useMemo(() => buildCommentary({ balls, name }).slice(0, visible), [balls, name, visible])
  if (!events.length) return null

  return (
    <div className="rounded-2xl border bg-card">
      <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2">
        <MessageSquareText className="size-4 text-primary" />
        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Commentary</span>
        <span className="ml-auto text-xs text-muted-foreground">latest first</span>
      </div>
      <ol className="divide-y">
        {events.map((event, index) => (
          <li key={event.key}
            className={cn('flex items-start gap-3 px-4 py-2.5 text-sm transition-colors', index === 0 && 'bg-accent/40')}>
            <span className="tabular w-9 shrink-0 pt-0.5 text-xs font-semibold text-muted-foreground">{event.over}</span>
            <span className={cn(
              'tabular inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border px-1 text-[10px] font-bold',
              event.wicket ? 'border-live bg-live text-white'
                : event.six ? 'border-success bg-success text-white'
                  : event.four ? 'border-sky bg-sky text-white'
                    : 'bg-card',
            )}>
              {event.chip}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('leading-snug', event.wicket && 'font-semibold text-live', event.six && 'font-semibold text-success', event.four && 'font-semibold text-sky')}>
                {event.headline}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {event.batter} · {event.batterLine}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
