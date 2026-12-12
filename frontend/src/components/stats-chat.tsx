import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Bot, CornerDownLeft, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useLinks } from '@/lib/links'
import type { StatQueryAnswer, StatQuerySpec } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * "Ask the scorecard" — a chat panel that is intentionally NOT general-purpose.
 *
 * The server turns the question into a stats query and answers from stored
 * balls, so this can never invent a score. Examples and the input are phrased
 * as cricket-stat questions on purpose; anything else falls back to the
 * default "most runs" board rather than pretending to be a chatbot.
 */

interface Exchange {
  id: number
  question: string | null
  answer?: StatQueryAnswer
  error?: string
  pending: boolean
}

const EXAMPLES: { label: string; spec?: StatQuerySpec; question?: string }[] = [
  { label: 'Most runs', spec: { metric: 'runs', direction: 'top', role: null, teamId: null, limit: 5 } },
  { label: 'Top wicket-takers', spec: { metric: 'wickets', direction: 'top', role: null, teamId: null, limit: 5 } },
  { label: 'Best strike rate (30+ balls)', spec: { metric: 'strikeRate', direction: 'top', role: null, teamId: null, limit: 5 } },
  { label: 'Worst economy', spec: { metric: 'economy', direction: 'bottom', role: null, teamId: null, limit: 5 } },
  { label: 'Most sixes', spec: { metric: 'sixes', direction: 'top', role: null, teamId: null, limit: 5 } },
]

export function StatsChat() {
  const links = useLinks()
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)

  useEffect(() => {
    api.statQueryCatalog().then((catalog) => setAiEnabled(catalog.aiEnabled)).catch(() => setAiEnabled(false))
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [exchanges])

  async function ask(payload: { question?: string; spec?: StatQuerySpec }) {
    const id = nextId.current++
    const label = payload.question ?? (payload.spec ? EXAMPLES.find((example) => specsEqual(example.spec, payload.spec))?.label ?? payload.spec.metric : null)
    setExchanges((current) => [...current, { id, question: label, pending: true }])
    setQuestion('')
    try {
      const answer = await api.statQuery(payload)
      setExchanges((current) => current.map((entry) => (entry.id === id ? { ...entry, answer, pending: false } : entry)))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong'
      setExchanges((current) => current.map((entry) => (entry.id === id ? { ...entry, error: message, pending: false } : entry)))
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const text = question.trim()
    if (!text) return
    void ask({ question: text })
  }

  const panel = (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-3">
        <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary"><Bot className="size-4" /></span>
        <div className="min-w-0">
          <div className="font-bold">Ask the scorecard</div>
          <div className="truncate text-xs text-muted-foreground">
            {aiEnabled === null ? 'Checking…' : aiEnabled ? 'AI picks the stat · numbers from stored balls' : 'Answers from stored stats · key matching'}
          </div>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded-md p-1 text-muted-foreground hover:bg-accent lg:hidden" aria-label="Close">
          <X className="size-4" />
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {exchanges.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Ask about batting, bowling or fielding. Answers are computed from every stored ball — the AI only chooses which table to read.
            </p>
            <label className="grid gap-1.5 text-sm font-semibold" htmlFor="stats-chat-input">
              Try a question, or tap a shortcut:
            </label>
          </div>
        )}
        {exchanges.map((exchange) => (
          <div key={exchange.id} className="space-y-2">
            {exchange.question && (
              <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
                {exchange.question}
              </div>
            )}
            {exchange.pending ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Sparkles className="size-4 animate-pulse text-primary" /> Reading the scorecard…
              </div>
            ) : exchange.error ? (
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">{exchange.error}</div>
            ) : exchange.answer ? (
              <AnswerCard answer={exchange.answer} playerLink={links.player} />
            ) : null}
          </div>
        ))}
      </div>

      <div className="space-y-2 border-t px-3 pt-2">
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => void ask(example.spec ? { spec: example.spec } : { question: example.question })}
              className="rounded-full border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              {example.label}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="flex items-center gap-2 pb-3">
          <Input
            id="stats-chat-input"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="e.g. best strike rate among all-rounders"
            maxLength={200}
            aria-label="Ask a cricket stats question"
          />
          <Button type="submit" size="icon" disabled={!question.trim()} aria-label="Ask">
            <CornerDownLeft />
          </Button>
        </form>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop: sticky sidebar beside the leaderboards. */}
      <aside className="hidden lg:block">
        <div className="sticky top-6 h-[calc(100vh-8rem)]">{panel}</div>
      </aside>

      {/* Mobile: a floating trigger opens the same panel over the page. */}
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-30 gap-2 rounded-full shadow-lg lg:hidden"
        aria-haspopup="dialog"
      >
        <Bot className="size-4" /> Ask the scorecard
      </Button>
      {open && (
        <div className="fixed inset-0 z-40 flex flex-col bg-background/80 backdrop-blur-sm lg:hidden" role="dialog" aria-modal="true">
          <div className="mt-auto h-[85vh] w-full p-2">{panel}</div>
        </div>
      )}
    </>
  )
}

function specsEqual(a?: StatQuerySpec, b?: StatQuerySpec) {
  if (!a || !b) return false
  return a.metric === b.metric && a.direction === b.direction && a.role === b.role
    && a.teamId === b.teamId && a.limit === b.limit
}

function AnswerCard({ answer, playerLink }: { answer: StatQueryAnswer; playerLink: (id: string) => string }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <p className="text-sm leading-relaxed">{answer.answer}</p>
      {answer.rows.length > 0 && (
        <ol className="mt-2 divide-y">
          {answer.rows.map((row) => (
            <li key={row.playerId}>
              <Link to={playerLink(row.playerId)} className="flex items-center gap-2 py-1.5 text-sm hover:text-primary">
                <span className="w-4 text-center text-xs font-semibold text-muted-foreground">{row.rank}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
                <span className="text-xs font-semibold" style={{ color: row.teamColor }}>{row.teamShortName}</span>
                <span className="tabular w-12 text-right font-bold">{row.value}</span>
                <span className="hidden w-8 text-[10px] uppercase text-muted-foreground sm:inline">{answer.unit}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <div className={cn('mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground')}>
        <span className="rounded bg-muted px-1.5 py-0.5">{answer.source === 'model' ? `AI · ${answer.model}` : answer.source === 'local' ? 'Keyword match' : 'Direct query'}</span>
        {answer.note && <span>{answer.note}</span>}
      </div>
    </div>
  )
}
