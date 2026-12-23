export interface User {
  id: number
  username: string
  created_at: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: User
}

export interface Conversation {
  id: number
  title: string
  model: string
  created_at: string
  updated_at: string
}

export interface SearchResult {
  title: string
  url: string
  snippet: string
}

export interface Message {
  id: number
  role: 'user' | 'assistant'
  content: string
  reasoning?: string | null
  search_results?: SearchResult[] | null
  model?: string | null
  created_at?: string
}

export interface ModelInfo {
  id: string
  name: string
  supports_thinking: boolean
  supports_search: boolean
}
