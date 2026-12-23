import { useState } from 'react'
import type { Message } from '../api/types'
import MarkdownRenderer from './MarkdownRenderer'

interface Props {
  message: Message
  streaming: boolean
}

export default function MessageItem({ message, streaming }: Props) {
  const [reasoningOpen, setReasoningOpen] = useState<boolean | null>(null)
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  if (message.role === 'user') {
    return (
      <div className="msg-row user">
        <div className="user-bubble">{message.content}</div>
      </div>
    )
  }

  const hasReasoning = !!message.reasoning
  const reasoningExpanded = reasoningOpen ?? !message.content
  const results = message.search_results || []

  return (
    <div className="msg-row assistant">
      <div className="assistant-avatar">D</div>
      <div className="assistant-body">
        {results.length > 0 && (
          <div className="search-panel">
            <div className="search-panel-title">已搜索 {results.length} 个网页</div>
            <ol className="search-list">
              {results.map((r, i) => (
                <li key={i}>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.title || r.url}
                  </a>
                  {r.snippet && <div className="search-snippet">{r.snippet}</div>}
                </li>
              ))}
            </ol>
          </div>
        )}

        {hasReasoning && (
          <div className="thinking-panel">
            <button className="thinking-header" onClick={() => setReasoningOpen(!reasoningExpanded)}>
              <span className="thinking-icon">✦</span>
              <span>{streaming && !message.content ? '深度思考中…' : '已深度思考'}</span>
              <span className="thinking-arrow">{reasoningExpanded ? '▲' : '▼'}</span>
            </button>
            {reasoningExpanded && <div className="thinking-content">{message.reasoning}</div>}
          </div>
        )}

        <div className="assistant-content">
          {message.content ? (
            <MarkdownRenderer content={message.content} />
          ) : streaming && !hasReasoning ? (
            <div className="typing">
              <span></span>
              <span></span>
              <span></span>
            </div>
          ) : streaming && hasReasoning ? (
            <div className="typing">
              <span></span>
              <span></span>
              <span></span>
            </div>
          ) : null}
          {streaming && message.content && <span className="cursor-blink" />}
        </div>

        {message.content && !streaming && (
          <div className="assistant-actions">
            <button className="text-btn" onClick={copy}>
              {copied ? '已复制' : '复制'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
