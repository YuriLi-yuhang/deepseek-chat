import { useEffect, useRef } from 'react'
import type { Message } from '../api/types'
import MessageItem from './MessageItem'

interface Props {
  messages: Message[]
  streaming: boolean
  username?: string
  conversationId?: number | null
}

export default function MessageList({ messages, streaming, username, conversationId }: Props) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const stickRef = useRef(true)

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  useEffect(() => {
    const el = scrollRef.current
    if (el && stickRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages])

  useEffect(() => {
    stickRef.current = true
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
    // jump to the bottom when switching conversations
  }, [conversationId])

  return (
    <div className="messages-scroll" ref={scrollRef} onScroll={handleScroll}>
      {messages.length === 0 ? (
        <div className="empty-state">
          <div className="empty-logo">D</div>
          <h2>{username ? `你好，${username}` : '你好'}</h2>
          <p>我是 DeepSeek，有什么可以帮您？</p>
        </div>
      ) : (
        <div className="messages-inner">
          {messages.map((m, idx) => (
            <MessageItem
              key={m.id}
              message={m}
              streaming={streaming && idx === messages.length - 1 && m.role === 'assistant'}
            />
          ))}
        </div>
      )}
    </div>
  )
}
