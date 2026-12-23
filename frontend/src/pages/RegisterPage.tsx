import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, setToken } from '../api/http'
import type { AuthResponse } from '../api/types'

export default function RegisterPage() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (username.trim().length < 2) {
      setError('用户名至少 2 个字符')
      return
    }
    if (password.length < 6) {
      setError('密码至少 6 位')
      return
    }
    if (password !== confirm) {
      setError('两次输入的密码不一致')
      return
    }
    setLoading(true)
    try {
      const res = await api<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      })
      setToken(res.access_token)
      navigate('/', { replace: true })
    } catch (err: any) {
      setError(err.message || '注册失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-logo">D</div>
        <h1>注册 DeepSeek</h1>
        <p className="auth-sub">创建一个新账号开始对话</p>
        <label>
          用户名
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="2-30 个字符" autoFocus />
        </label>
        <label>
          密码
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="至少 6 位"
          />
        </label>
        <label>
          确认密码
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="再次输入密码"
          />
        </label>
        {error && <div className="form-error">{error}</div>}
        <button className="auth-submit" type="submit" disabled={loading}>
          {loading ? '注册中…' : '注册'}
        </button>
        <div className="auth-switch">
          已有账号？<Link to="/login">去登录</Link>
        </div>
      </form>
    </div>
  )
}
