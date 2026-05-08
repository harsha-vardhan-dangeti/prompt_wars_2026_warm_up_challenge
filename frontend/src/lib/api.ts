import type { ChatMessage, ChatResponse } from './types'

const API_BASE = '/api'

export async function sendChat(
  messages: ChatMessage[],
  userMessage: string,
): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, user_message: userMessage }),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Chat failed (${res.status}): ${text || res.statusText}`)
  }
  return (await res.json()) as ChatResponse
}

export async function fetchMapsKey(): Promise<string> {
  try {
    const r = await fetch(`${API_BASE}/maps-key`)
    if (!r.ok) return ''
    const data = await r.json()
    return data.key || ''
  } catch {
    return ''
  }
}

export async function fetchHealth(): Promise<{
  status: string
  gemini_configured: boolean
  maps_configured: boolean
}> {
  const r = await fetch(`${API_BASE}/health`)
  return r.json()
}
