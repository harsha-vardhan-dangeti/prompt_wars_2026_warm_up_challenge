interface Props {
  suggestions: string[]
  onPick: (s: string) => void
  disabled?: boolean
}

export function SuggestionChips({ suggestions, onPick, disabled }: Props) {
  if (!suggestions.length) return null
  return (
    <div className="flex flex-wrap gap-2 mb-3">
      {suggestions.map((s) => (
        <button
          key={s}
          onClick={() => onPick(s)}
          disabled={disabled}
          className="text-xs font-medium px-3 py-1.5 rounded-full bg-white border border-ink-200 text-ink-700 hover:bg-ink-100 hover:border-ink-300 transition-colors disabled:opacity-50"
        >
          {s}
        </button>
      ))}
    </div>
  )
}
