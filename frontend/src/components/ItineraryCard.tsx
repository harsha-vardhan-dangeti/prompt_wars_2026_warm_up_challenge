import { useState } from 'react'
import { Sun, CloudSun, Moon, MapPin, Clock, Wallet, Download } from 'lucide-react'
import type { Itinerary, Activity, TimeBlock } from '../lib/types'
import { MapView } from './MapView'

interface Props {
  itinerary: Itinerary
  mapsKey?: string
}

const blockMeta: Record<TimeBlock, { label: string; Icon: typeof Sun }> = {
  morning: { label: 'Morning', Icon: Sun },
  afternoon: { label: 'Afternoon', Icon: CloudSun },
  evening: { label: 'Evening', Icon: Moon },
}

export function ItineraryCard({ itinerary, mapsKey = '' }: Props) {
  const [activeDay, setActiveDay] = useState(0)
  const day = itinerary.days[activeDay]

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(itinerary, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `voyage-${itinerary.destination.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="bg-white border border-ink-200 rounded-2xl shadow-card overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-4 border-b border-ink-100">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-medium mb-1.5">
              Itinerary
            </p>
            <h3 className="font-display text-2xl font-semibold leading-tight text-ink-900 truncate">
              {itinerary.destination}
            </h3>
            <p className="text-sm text-ink-500 mt-1.5 line-clamp-2">{itinerary.summary}</p>
          </div>
          <button
            onClick={handleExport}
            className="shrink-0 flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border border-ink-200 hover:bg-ink-50 transition-colors text-ink-700"
            title="Export as JSON"
          >
            <Download size={14} />
            Export
          </button>
        </div>

        <div className="flex items-center gap-4 mt-4 text-sm">
          <div className="flex items-center gap-1.5 text-ink-700">
            <Clock size={14} className="text-ink-500" />
            <span>{itinerary.days.length} {itinerary.days.length === 1 ? 'day' : 'days'}</span>
          </div>
          <div className="flex items-center gap-1.5 text-ink-700">
            <Wallet size={14} className="text-ink-500" />
            <span>~${itinerary.total_estimated_cost_usd}</span>
          </div>
        </div>
      </div>

      {/* Day tabs */}
      <div className="flex gap-1 px-3 pt-3 overflow-x-auto scrollbar-thin border-b border-ink-100">
        {itinerary.days.map((d, i) => (
          <button
            key={d.day_number}
            onClick={() => setActiveDay(i)}
            className={`shrink-0 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
              i === activeDay
                ? 'bg-ink-900 text-ink-50'
                : 'text-ink-700 hover:bg-ink-100'
            }`}
          >
            Day {d.day_number}
          </button>
        ))}
      </div>

      {/* Day content */}
      <div className="p-5 space-y-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-medium">Theme</p>
          <p className="font-display text-lg font-medium text-ink-900 mt-0.5">{day.theme}</p>
        </div>

        <div className="space-y-3">
          {day.activities.map((a, i) => (
            <ActivityRow key={i} activity={a} index={i} />
          ))}
        </div>

        {/* Map */}
        <div className="pt-2">
          <MapView apiKey={mapsKey} activities={day.activities} />
        </div>
      </div>
    </div>
  )
}

function ActivityRow({ activity, index }: { activity: Activity; index: number }) {
  const { Icon, label } = blockMeta[activity.time_block]
  return (
    <div className="flex gap-3 group">
      <div className="shrink-0 w-7 h-7 rounded-full bg-ink-100 text-ink-700 flex items-center justify-center text-[11px] font-semibold mt-0.5">
        {index + 1}
      </div>
      <div className="min-w-0 flex-1 pb-3 border-b border-ink-100 last:border-0 last:pb-0">
        <div className="flex items-center gap-2 mb-0.5">
          <Icon size={12} className="text-ink-500" />
          <span className="text-[11px] uppercase tracking-wider text-ink-500 font-medium">
            {label}
          </span>
          {activity.estimated_cost_usd > 0 && (
            <span className="text-[11px] text-ink-500">· ${activity.estimated_cost_usd}</span>
          )}
        </div>
        <h4 className="font-medium text-ink-900 leading-snug">{activity.title}</h4>
        <p className="text-sm text-ink-700 mt-1 leading-relaxed">{activity.description}</p>
        <div className="flex items-center gap-1 mt-1.5 text-xs text-ink-500">
          <MapPin size={11} />
          <span className="truncate">{activity.location_name}</span>
        </div>
      </div>
    </div>
  )
}
