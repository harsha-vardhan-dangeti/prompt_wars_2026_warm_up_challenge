import { useEffect, useRef, useState } from 'react'
import { Compass } from 'lucide-react'

import { sendChat, fetchMapsKey, fetchHealth } from './lib/api'
import type { ChatMessage } from './lib/types'

import { EmptyState } from './components/EmptyState'
import { MessageBubble } from './components/MessageBubble'
import { ChatInput } from './components/ChatInput'
import { SuggestionChips } from './components/SuggestionChips'
import { TypingIndicator } from './components/TypingIndicator'

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [mapsKey, setMapsKey] = useState('')
  const [healthOk, setHealthOk] = useState<boolean | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)

  // Load Maps key + health once
  useEffect(() => {
    fetchMapsKey().then(setMapsKey)
    fetchHealth()
      .then((h) => setHealthOk(h.gemini_configured))
      .catch(() => setHealthOk(false))
  }, [])

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  const handleSend = async (text: string) => {
    setError(null)
    const userMsg: ChatMessage = { role: 'user', content: text }
    const next = [...messages, userMsg]
    setMessages(next)
    setLoading(true)

    try {
      const res = await sendChat(messages, text)
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: res.reply,
        itinerary: res.itinerary,
      }
      setMessages([...next, assistantMsg])
      setSuggestions(res.suggestions || [])
    } catch (e: any) {
      setError(e?.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  // Pull the most recent itinerary from the conversation (sticks the rendered card to latest plan)
  const latestItinerary = [...messages].reverse().find((m) => m.itinerary)?.itinerary || null

  return (
    <div className="min-h-screen bg-ink-50 grid-bg flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-ink-50/85 backdrop-blur-md border-b border-ink-200/80">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-ink-900 flex items-center justify-center">
              <Compass size={15} className="text-ink-50" />
            </div>
            <div>
              <p className="font-display font-semibold text-ink-900 leading-none">Voyage</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-ink-500 mt-0.5">
                Conversational Trip Planner
              </p>
            </div>
          </div>
          <StatusPill ok={healthOk} />
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 pb-4 flex flex-col">
        {messages.length === 0 ? (
          <EmptyState onPick={handleSend} />
        ) : (
          <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin py-6 space-y-4">
            {messages.map((m, i) => {
              // Only show itinerary on the LAST assistant message that has one,
              // to avoid stale duplicates after a replan.
              const isLatestItin =
                m.itinerary && latestItinerary && m === [...messages].reverse().find((x) => x.itinerary)
              return (
                <MessageBubble
                  key={i}
                  message={isLatestItin ? m : { ...m, itinerary: null }}
                  mapsKey={mapsKey}
                />
              )
            })}
            {loading && <TypingIndicator />}
          </div>
        )}

        {/* Sticky bottom: keyed itinerary preview is inside chat; input is here */}
        <div className="pt-3">
          {error && (
            <div className="mb-3 text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
              {error}
            </div>
          )}
          <SuggestionChips
            suggestions={suggestions}
            onPick={handleSend}
            disabled={loading}
          />
          <ChatInput onSend={handleSend} loading={loading} disabled={loading} />
          <p className="text-[11px] text-ink-500 mt-2 text-center">
            Voyage uses Gemini & Google Maps. Estimates may vary — always verify before booking.
          </p>
        </div>
      </main>
    </div>
  )
}

function StatusPill({ ok }: { ok: boolean | null }) {
  if (ok === null) return null
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-ink-500">
      <span
        className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`}
      />
      <span className="font-medium">{ok ? 'Live' : 'Demo mode'}</span>
    </div>
  )
}
