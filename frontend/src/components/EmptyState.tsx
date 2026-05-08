import { Sparkles, Map, Wallet } from 'lucide-react'

interface Props {
  onPick: (s: string) => void
}

const starters = [
  '4 days in Goa, beachy + chill, $500',
  'Weekend in Tokyo, foodie focused',
  '5 days in Lisbon, history + wine',
  '3 days in Jaipur, culture + photography',
]

export function EmptyState({ onPick }: Props) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 max-w-2xl mx-auto text-center animate-fade-up">
      <div className="w-12 h-12 rounded-2xl bg-ink-900 flex items-center justify-center mb-5 shadow-card">
        <Sparkles size={20} className="text-ink-50" />
      </div>

      <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight text-ink-900 leading-[1.05]">
        Plan a trip,
        <br />
        <span className="italic font-normal text-ink-700">conversationally.</span>
      </h1>

      <p className="text-ink-500 mt-4 text-[15px] leading-relaxed max-w-md">
        Tell Voyage where you want to go and what you care about. Get a real itinerary
        in seconds — and refine it just by talking.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-8 mb-8 w-full max-w-xl">
        <Feature Icon={Sparkles} label="AI-planned days" hint="Realistic, not generic" />
        <Feature Icon={Map} label="Live map" hint="Every stop, pinned" />
        <Feature Icon={Wallet} label="Stays on budget" hint="Tracks every dollar" />
      </div>

      <p className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-medium mb-3">
        Try one of these
      </p>
      <div className="flex flex-wrap justify-center gap-2 max-w-xl">
        {starters.map((s) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="text-sm px-4 py-2 rounded-full bg-white border border-ink-200 text-ink-700 hover:bg-ink-100 hover:border-ink-300 hover:text-ink-900 transition-all shadow-soft"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

function Feature({ Icon, label, hint }: { Icon: typeof Sparkles; label: string; hint: string }) {
  return (
    <div className="text-left bg-white border border-ink-200 rounded-xl p-3.5 shadow-soft">
      <Icon size={16} className="text-ink-700 mb-2" />
      <p className="text-sm font-medium text-ink-900 leading-tight">{label}</p>
      <p className="text-xs text-ink-500 mt-0.5">{hint}</p>
    </div>
  )
}
