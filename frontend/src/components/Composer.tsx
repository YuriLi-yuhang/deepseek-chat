import { KeyboardEvent, useEffect, useRef, useState } from 'react'
import type { ModelInfo } from '../api/types'

interface Props {
  models: ModelInfo[]
  model: string
  onModelChange: (model: string) => void
  thinking: boolean
  onThinkingChange: (v: boolean) => void
  webSearch: boolean
  onWebSearchChange: (v: boolean) => void
  streaming: boolean
  onSend: (text: string) => void
  onStop: () => void
}

export default function Composer({
  models,
  model,
  onModelChange,
  thinking,
  onThinkingChange,
  webSearch,
  onWebSearchChange,
  streaming,
  onSend,
  onStop,
}: Props) {
  const [text, setText] = useState('')
  const taRef = useRef<HTMLTextAreaElement | null>(null)

  const currentModel = models.find((m) => m.id === model)

  useEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 180) + 'px'
  }, [text])

  const submit = () => {
    if (streaming) return
    const value = text.trim()
    if (!value) return
    setText('')
    onSend(value)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="composer">
      <textarea
        ref={taRef}
        className="composer-input"
        rows={1}
        value={text}
        placeholder="给 DeepSeek 发送消息"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className="composer-toolbar">
        <div className="composer-left">
          <button
            className={`toggle-btn ${thinking ? 'active' : ''}`}
            disabled={currentModel ? !currentModel.supports_thinking : false}
            onClick={() => onThinkingChange(!thinking)}
            title="开启后将展示模型的思考过程"
          >
            <span className="toggle-icon">✦</span> 深度思考
          </button>
          <button
            className={`toggle-btn ${webSearch ? 'active' : ''}`}
            disabled={currentModel ? !currentModel.supports_search : false}
            onClick={() => onWebSearchChange(!webSearch)}
            title="开启后先联网检索再回答"
          >
            <span className="toggle-icon">🌐</span> 联网搜索
          </button>
        </div>
        <div className="composer-right">
          <select
            className="model-select"
            value={model}
            onChange={(e) => onModelChange(e.target.value)}
            title="切换模型"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          {streaming ? (
            <button className="send-btn stop" onClick={onStop} title="停止生成" aria-label="停止生成">
              <span className="stop-square" />
            </button>
          ) : (
            <button className="send-btn" onClick={submit} disabled={!text.trim()} title="发送" aria-label="发送">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
