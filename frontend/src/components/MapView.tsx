import { useMemo } from 'react'
import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps'
import type { Activity } from '../lib/types'

interface Props {
  apiKey: string
  activities: Activity[]
}

export function MapView({ apiKey, activities }: Props) {
  const points = useMemo(
    () =>
      activities
        .filter((a) => a.lat != null && a.lng != null)
        .map((a, i) => ({ ...a, _key: `${i}-${a.title}` })),
    [activities],
  )

  const center = useMemo(() => {
    if (points.length === 0) return { lat: 20, lng: 0 }
    const avgLat = points.reduce((s, p) => s + (p.lat as number), 0) / points.length
    const avgLng = points.reduce((s, p) => s + (p.lng as number), 0) / points.length
    return { lat: avgLat, lng: avgLng }
  }, [points])

  if (!apiKey) {
    return (
      <div className="w-full h-64 rounded-xl bg-ink-100 border border-ink-200 flex items-center justify-center text-ink-500 text-sm">
        Map will appear once <code className="mx-1.5 px-1.5 py-0.5 bg-white rounded text-xs">MAPS_API_KEY</code> is set.
      </div>
    )
  }

  if (points.length === 0) {
    return null
  }

  return (
    <div className="w-full h-64 rounded-xl overflow-hidden border border-ink-200 shadow-soft">
      <APIProvider apiKey={apiKey}>
        <Map
          defaultCenter={center}
          defaultZoom={12}
          mapId="VOYAGE_MAP"
          gestureHandling="cooperative"
          disableDefaultUI={false}
        >
          {points.map((p, i) => (
            <AdvancedMarker key={p._key} position={{ lat: p.lat as number, lng: p.lng as number }}>
              <Pin
                background={'#0F172A'}
                borderColor={'#020617'}
                glyphColor={'#F1F5F9'}
                glyph={String(i + 1)}
              />
            </AdvancedMarker>
          ))}
        </Map>
      </APIProvider>
    </div>
  )
}
