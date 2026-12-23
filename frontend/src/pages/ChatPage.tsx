import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, setToken } from '../api/http'
import { postSSE } from '../api/sse'
import type { Conversation, Message, ModelInfo, SearchResult, User } from '../api/types'
import Sidebar from '../components/Sidebar'
import MessageList from '../components/MessageList'
import Composer from '../components/Composer'

export default function ChatPage() {
  const navigate = useNavigate()
  const [user, setUser] = useState<User | null>(null)
  const [models, setModels] = useState<ModelInfo[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentId, setCurrentId] = useState<number | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [model, setModel] = useState('deepseek-v4-flash')
  const [thinking, setThinking] = useState(false)
  const [webSearch, setWebSearch] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  const refreshConversations = useCallback(async () => {
    const list = await api<Conversation[]>('/api/conversations')
    setConversations(list)
    return list
  }, [])

  const loadMessages = useCallback(async (id: number) => {
    const list = await api<Message[]>(`/api/conversations/${id}/messages`)
    setMessages(list)
    return list
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [me, ms, convs] = await Promise.all([
          api<User>('/api/auth/me'),
          api<ModelInfo[]>('/api/models'),
          api<Conversation[]>('/api/conversations'),
        ])
        if (cancelled) return
        setUser(me)
        setModels(ms)
        setConversations(convs)
        if (convs.length > 0) {
          setCurrentId(convs[0].id)
          setModel(convs[0].model)
          await loadMessages(convs[0].id)
        } else if (ms.length > 0) {
          setModel(ms[0].id)
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || '加载失败')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loadMessages])

  const stopStreaming = () => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
      setStreaming(false)
    }
  }

  const selectConversation = async (id: number) => {
    stopStreaming()
    setError('')
    setCurrentId(id)
    const conv = conversations.find((c) => c.id === id)
    if (conv) setModel(conv.model)
    try {
      await loadMessages(id)
    } catch (err: any) {
      setError(err?.message || '加载消息失败')
    }
  }

  const newConversation = async () => {
    stopStreaming()
    setError('')
    try {
      const conv = await api<Conversation>('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({ model }),
      })
      setConversations((prev) => [conv, ...prev])
      setCurrentId(conv.id)
      setMessages([])
    } catch (err: any) {
      setError(err?.message || '新建会话失败')
    }
  }

  const renameConversation = async (id: number, title: string) => {
    try {
      const updated = await api<Conversation>(`/api/conversations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      })
      setConversations((prev) => prev.map((c) => (c.id === id ? updated : c)))
    } catch (err: any) {
      setError(err?.message || '重命名失败')
    }
  }

  const deleteConversation = async (id: number) => {
    try {
      await api(`/api/conversations/${id}`, { method: 'DELETE' })
      const remaining = conversations.filter((c) => c.id !== id)
      setConversations(remaining)
      if (currentId === id) {
        stopStreaming()
        if (remaining.length > 0) {
          setCurrentId(remaining[0].id)
          setModel(remaining[0].model)
          await loadMessages(remaining[0].id)
        } else {
          setCurrentId(null)
          setMessages([])
        }
      }
    } catch (err: any) {
      setError(err?.message || '删除失败')
    }
  }

  const changeModel = async (value: string) => {
    setModel(value)
    if (currentId != null) {
      try {
        const updated = await api<Conversation>(`/api/conversations/${currentId}`, {
          method: 'PATCH',
          body: JSON.stringify({ model: value }),
        })
        setConversations((prev) => prev.map((c) => (c.id === currentId ? updated : c)))
      } catch (err: any) {
        setError(err?.message || '切换模型失败')
      }
    }
  }

  const send = async (text: string) => {
    const content = text.trim()
    if (!content || streaming) return
    setError('')

    let convId = currentId
    try {
      if (convId == null) {
        const conv = await api<Conversation>('/api/conversations', {
          method: 'POST',
          body: JSON.stringify({ model }),
        })
        convId = conv.id
        setConversations((prev) => [conv, ...prev])
        setCurrentId(conv.id)
      }
    } catch (err: any) {
      setError(err?.message || '新建会话失败')
      return
    }
    const targetConv = convId
    const now = Date.now()
    let userId = -now
    let assistantId = -(now + 1)

    setMessages((prev) => [
      ...prev,
      { id: userId, role: 'user', content },
      { id: assistantId, role: 'assistant', content: '', reasoning: '', search_results: null, model },
    ])
    setStreaming(true)
    const controller = new AbortController()
    abortRef.current = controller

    try {
      await postSSE(
        '/api/chat',
        { conversation_id: targetConv, content, model, thinking, web_search: webSearch },
        {
          onMeta: (d: any) => {
            const oldUserId = userId
            const oldAssistantId = assistantId
            userId = d.user_message_id
            assistantId = d.assistant_message_id
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id === oldUserId) return { ...m, id: d.user_message_id }
                if (m.id === oldAssistantId) return { ...m, id: d.assistant_message_id, model }
                return m
              }),
            )
            if (d.title) {
              setConversations((prev) =>
                prev.map((c) => (c.id === targetConv ? { ...c, title: d.title, model } : c)),
              )
            }
          },
          onSearch: (d: any) => {
            const results: SearchResult[] = d.results || []
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, search_results: results } : m)),
            )
          },
          onReasoning: (d: any) => {
            const delta = d.delta || ''
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, reasoning: (m.reasoning || '') + delta } : m)),
            )
          },
          onContent: (d: any) => {
            const delta = d.delta || ''
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m)),
            )
          },
          onDone: (d: any) => {
            if (d?.message_id) assistantId = d.message_id
            refreshConversations().catch(() => {})
          },
          onError: (d: any) => {
            setError(d?.message || '生成失败')
          },
        },
        controller.signal,
      )
    } catch (err: any) {
      if (err?.name !== 'AbortError') setError(err?.message || '请求失败')
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setStreaming(false)
      }
      refreshConversations().catch(() => {})
    }
  }

  const stop = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
    refreshConversations().catch(() => {})
  }

  const logout = () => {
    stopStreaming()
    setToken(null)
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <Sidebar
        conversations={conversations}
        currentId={currentId}
        user={user}
        onNew={newConversation}
        onSelect={selectConversation}
        onRename={renameConversation}
        onDelete={deleteConversation}
        onLogout={logout}
      />
      <main className="chat-main">
        <MessageList messages={messages} streaming={streaming} username={user?.username} conversationId={currentId} />
        <div className="composer-wrap">
          {error && (
            <div className="error-banner">
              <span>{error}</span>
              <button onClick={() => setError('')} aria-label="关闭">
                ×
              </button>
            </div>
          )}
          <Composer
            models={models}
            model={model}
            onModelChange={changeModel}
            thinking={thinking}
            onThinkingChange={setThinking}
            webSearch={webSearch}
            onWebSearchChange={setWebSearch}
            streaming={streaming}
            onSend={send}
            onStop={stop}
          />
          <div className="composer-tip">内容由 AI 生成，请仔细甄别</div>
        </div>
      </main>
    </div>
  )
}
