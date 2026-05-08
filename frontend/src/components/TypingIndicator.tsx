export function TypingIndicator() {
  return (
    <div className="flex justify-start animate-fade-up">
      <div className="flex flex-col items-start max-w-[88%]">
        <div className="flex items-center gap-2 mb-1.5 px-1">
          <div className="w-5 h-5 rounded-md bg-ink-900 flex items-center justify-center">
            <span className="text-ink-50 text-[10px] font-semibold">V</span>
          </div>
          <span className="text-xs text-ink-500 font-medium">Voyage</span>
        </div>
        <div className="bg-white border border-ink-200 px-4 py-3.5 rounded-2xl rounded-bl-md shadow-soft">
          <div className="flex items-center gap-1">
            <Dot delay={0} />
            <Dot delay={0.2} />
            <Dot delay={0.4} />
          </div>
        </div>
      </div>
    </div>
  )
}

function Dot({ delay }: { delay: number }) {
  return (
    <span
      className="w-1.5 h-1.5 rounded-full bg-ink-500 animate-pulse-soft"
      style={{ animationDelay: `${delay}s` }}
    />
  )
}
