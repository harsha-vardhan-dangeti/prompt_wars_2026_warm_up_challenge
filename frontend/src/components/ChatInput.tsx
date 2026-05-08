import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Loader2 } from 'lucide-react'

interface Props {
  onSend: (text: string) => void
  disabled?: boolean
  loading?: boolean
}

export function ChatInput({ onSend, disabled, loading }: Props) {
  const [value, setValue] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  }, [value])

  const submit = () => {
    const text = value.trim()
    if (!text || disabled || loading) return
    onSend(text)
    setValue('')
  }

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="relative flex items-end gap-2 bg-white border border-ink-200 rounded-2xl px-4 py-3 shadow-soft focus-within:border-ink-900 focus-within:ring-4 focus-within:ring-ink-900/5 transition-all">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKey}
        placeholder="Where are we going? Try: '4 days in Goa, beachy + chill, $500'"
        disabled={disabled}
        rows={1}
        className="flex-1 resize-none bg-transparent outline-none text-[15px] leading-relaxed placeholder:text-ink-500 disabled:opacity-50 max-h-40 scrollbar-thin"
      />
      <button
        onClick={submit}
        disabled={!value.trim() || disabled || loading}
        className="shrink-0 w-9 h-9 rounded-full bg-ink-900 text-ink-50 flex items-center justify-center hover:bg-ink-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        aria-label="Send message"
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : <ArrowUp size={16} />}
      </button>
    </div>
  )
}
