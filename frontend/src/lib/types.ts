// Mirrors backend/models.py — keep in sync.

export type TimeBlock = 'morning' | 'afternoon' | 'evening'

export interface Activity {
  time_block: TimeBlock
  title: string
  description: string
  location_name: string
  lat: number | null
  lng: number | null
  estimated_cost_usd: number
  duration_minutes: number
  category: string
}

export interface DayPlan {
  day_number: number
  date: string | null
  theme: string
  activities: Activity[]
}

export interface Itinerary {
  destination: string
  summary: string
  days: DayPlan[]
  total_estimated_cost_usd: number
  currency: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  itinerary?: Itinerary | null
}

export interface ChatResponse {
  reply: string
  itinerary: Itinerary | null
  suggestions: string[]
}
