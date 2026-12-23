import { getToken, setToken } from './http'

export interface SSEHandlers {
  onMeta?: (data: any) => void
  onSearch?: (data: any) => void
  onReasoning?: (data: any) => void
  onContent?: (data: any) => void
  onDone?: (data: any) => void
  onError?: (data: any) => void
}

/** POST and read a text/event-stream response (fetch + ReadableStream). */
export async function postSSE(
  path: string,
  body: unknown,
  handlers: SSEHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken() || ''}`,
    },
    body: JSON.stringify(body),
    signal,
  })

  if (res.status === 401) {
    setToken(null)
    location.href = '/login'
    throw new Error('未登录或登录已过期')
  }
  if (!res.ok || !res.body) {
    let detail = `请求失败 (${res.status})`
    try {
      const data = await res.json()
      if (typeof data.detail === 'string') detail = data.detail
    } catch {
      // ignore
    }
    throw new Error(detail)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  const dispatch = (raw: string) => {
    let event = 'message'
    const dataLines: string[] = []
    for (const line of raw.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim()
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
    }
    if (!dataLines.length) return
    let data: any
    try {
      data = JSON.parse(dataLines.join('\n'))
    } catch {
      return
    }
    switch (event) {
      case 'meta':
        handlers.onMeta?.(data)
        break
      case 'search':
        handlers.onSearch?.(data)
        break
      case 'reasoning':
        handlers.onReasoning?.(data)
        break
      case 'content':
        handlers.onContent?.(data)
        break
      case 'done':
        handlers.onDone?.(data)
        break
      case 'error':
        handlers.onError?.(data)
        break
    }
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let idx: number
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const raw = buffer.slice(0, idx)
      buffer = buffer.slice(idx + 2)
      dispatch(raw)
    }
  }
  if (buffer.trim()) dispatch(buffer)
}
