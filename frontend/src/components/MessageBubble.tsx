import ReactMarkdown from 'react-markdown'
import type { ChatMessage } from '../lib/types'
import { ItineraryCard } from './ItineraryCard'

interface Props {
  message: ChatMessage
  mapsKey?: string
}

export function MessageBubble({ message, mapsKey }: Props) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-fade-up`}>
      <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-[88%]`}>
        {!isUser && (
          <div className="flex items-center gap-2 mb-1.5 px-1">
            <div className="w-5 h-5 rounded-md bg-ink-900 flex items-center justify-center">
              <span className="text-ink-50 text-[10px] font-semibold tracking-tight">V</span>
            </div>
            <span className="text-xs text-ink-500 font-medium">Voyage</span>
          </div>
        )}

        <div
          className={
            isUser
              ? 'bg-ink-900 text-ink-50 px-4 py-2.5 rounded-2xl rounded-br-md text-[15px] leading-relaxed shadow-soft'
              : 'bg-white border border-ink-200 text-ink-900 px-4 py-3 rounded-2xl rounded-bl-md text-[15px] leading-relaxed shadow-soft prose-chat'
          }
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <ReactMarkdown>{message.content}</ReactMarkdown>
          )}
        </div>

        {message.itinerary && (
          <div className="mt-3 w-full max-w-[640px]">
            <ItineraryCard itinerary={message.itinerary} mapsKey={mapsKey} />
          </div>
        )}
      </div>
    </div>
  )
}
