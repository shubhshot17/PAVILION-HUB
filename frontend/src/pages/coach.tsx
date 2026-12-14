import { useEffect, useRef, useState } from 'react'
import { Bot, CornerDownLeft, MessageCircle, RotateCcw, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import type { CoachChatMessage } from '@/lib/types'

const SUGGESTIONS = [
  'How do I play a fast yorker?',
  'How can I handle a leg-spinner?',
  'Give me a batting drill to improve timing.',
  'What should I do against short-pitched bowling?',
]

export function CoachPage() {
  const [messages, setMessages] = useState<CoachChatMessage[]>([])
  const [question, setQuestion] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.statQueryCatalog()
      .then((catalog) => setAiEnabled(catalog.aiEnabled))
      .catch(() => setAiEnabled(null))
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, pending, error])

  async function ask(rawQuestion: string) {
    const content = rawQuestion.trim()
    if (!content || pending) return

    const conversation = [...messages, { role: 'user' as const, content }]
    setMessages(conversation)
    setQuestion('')
    setError('')
    setPending(true)
    try {
      const result = await api.coachChat(conversation.slice(-12))
      setMessages([...conversation, { role: 'assistant', content: result.reply }])
    } catch (cause) {
      setMessages(messages)
      setQuestion(content)
      setError(cause instanceof Error ? cause.message : 'Cricket Coach could not answer. Please try again.')
    } finally {
      setPending(false)
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault()
    void ask(question)
  }

  return (
    <>
      <PageHeader
        title="Cricket Coach"
        description="Ask about batting, bowling, fielding, tactics, or practice drills."
        eyebrow="AI training assistant"
        actions={messages.length > 0 && (
          <Button variant="outline" disabled={pending} onClick={() => { setMessages([]); setError(''); setQuestion('') }}>
            <RotateCcw /> New chat
          </Button>
        )}
      />

      {aiEnabled === false && (
        <p role="status" className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-muted-foreground">
          Cricket Coach needs an AI provider key. Configure <code className="rounded bg-muted px-1">AI_API_KEY</code> in the backend environment to enable answers.
        </p>
      )}

      <section className="mx-auto flex h-[min(70vh,760px)] min-h-[480px] max-w-3xl flex-col overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b bg-muted/40 px-4 py-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Bot className="size-5" />
          </span>
          <div>
            <h2 className="font-bold">Pavilion Cricket Coach</h2>
            <p className="text-xs text-muted-foreground">Practical tips and drills for your game</p>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
          {messages.length === 0 && (
            <div className="mx-auto mt-8 max-w-lg space-y-5 text-center">
              <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                <MessageCircle className="size-7" />
              </span>
              <div>
                <h3 className="text-lg font-bold">What would you like to work on?</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ask a cricket question and get clear tips or a practice drill.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void ask(suggestion)}
                    disabled={pending}
                    className="rounded-full border bg-background px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message, index) => (
            <div
              key={`${index}-${message.role}`}
              className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                message.role === 'user'
                  ? 'ml-auto rounded-br-sm bg-primary text-primary-foreground'
                  : 'mr-auto rounded-bl-sm border bg-background'
              }`}
            >
              {message.content}
            </div>
          ))}

          {pending && (
            <div className="mr-auto flex items-center gap-2 rounded-2xl border bg-background px-4 py-3 text-sm text-muted-foreground">
              <Sparkles className="size-4 animate-pulse text-primary" />
              Thinking of a practice tip…
            </div>
          )}
          {error && (
            <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>

        <form onSubmit={submit} className="border-t bg-background p-3 sm:p-4">
          <div className="flex items-end gap-2">
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void ask(question)
                }
              }}
              placeholder="Ask how to play spin, bowl a yorker, or practise a skill…"
              maxLength={1000}
              rows={2}
              aria-label="Ask the cricket coach"
              className="min-h-11 flex-1 resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
              disabled={pending}
            />
            <Button type="submit" size="icon" disabled={pending || !question.trim()} aria-label="Send question">
              <CornerDownLeft />
            </Button>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Coaching guidance is general, not based on your personal performance. For injuries, consult a qualified professional.
          </p>
        </form>
      </section>
    </>
  )
}
