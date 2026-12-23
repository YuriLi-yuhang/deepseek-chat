import { useState } from 'react'
import type { Conversation, User } from '../api/types'

interface Props {
  conversations: Conversation[]
  currentId: number | null
  user: User | null
  onNew: () => void
  onSelect: (id: number) => void
  onRename: (id: number, title: string) => void
  onDelete: (id: number) => void
  onLogout: () => void
}

export default function Sidebar({
  conversations,
  currentId,
  user,
  onNew,
  onSelect,
  onRename,
  onDelete,
  onLogout,
}: Props) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [draft, setDraft] = useState('')

  const startEdit = (c: Conversation) => {
    setEditingId(c.id)
    setDraft(c.title)
  }

  const commitEdit = () => {
    if (editingId == null) return
    const title = draft.trim()
    if (title) onRename(editingId, title)
    setEditingId(null)
  }

  const cancelEdit = () => setEditingId(null)

  return (
    <aside className="sidebar">
      <button className="new-chat-btn" onClick={onNew}>
        <span className="plus">＋</span> 新建对话
      </button>

      <div className="conv-list">
        {conversations.length === 0 && <div className="conv-empty">暂无对话</div>}
        {conversations.map((c) => (
          <div
            key={c.id}
            className={`conv-item ${c.id === currentId ? 'active' : ''}`}
            onClick={() => editingId !== c.id && onSelect(c.id)}
            onDoubleClick={() => startEdit(c)}
            title={c.title}
          >
            {editingId === c.id ? (
              <input
                className="conv-rename-input"
                value={draft}
                autoFocus
                maxLength={100}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitEdit}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit()
                  if (e.key === 'Escape') cancelEdit()
                }}
              />
            ) : (
              <>
                <span className="conv-title">{c.title}</span>
                <span className="conv-actions">
                  <button
                    className="icon-btn"
                    title="重命名"
                    onClick={(e) => {
                      e.stopPropagation()
                      startEdit(c)
                    }}
                  >
                    ✎
                  </button>
                  <button
                    className="icon-btn danger"
                    title="删除会话"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (window.confirm(`确定删除会话「${c.title}」吗？`)) onDelete(c.id)
                    }}
                  >
                    🗑
                  </button>
                </span>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <div className="user-row">
          <span className="avatar">{user?.username?.[0]?.toUpperCase() || 'U'}</span>
          <span className="username">{user?.username || ''}</span>
        </div>
        <button className="logout-btn" onClick={onLogout}>
          退出登录
        </button>
      </div>
    </aside>
  )
}
