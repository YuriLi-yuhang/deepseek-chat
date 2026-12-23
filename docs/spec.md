# DeepSeek 聊天页面 · 规格设计文件

## 1. 项目目标

使用 React + FastAPI + MySQL 实现一套 DeepSeek 聊天页面，支持用户登录注册、SSE 流式对话、会话管理、深度思考、联网搜索、Markdown 流式渲染、Flash / v4 Pro 模型切换，并通过 Docker Compose 完成前端、后端、数据库三容器编排。

## 2. 功能需求

| 编号 | 功能 | 说明 |
|---|---|---|
| F1 | 用户登录注册 | 用户名 + 密码；密码 bcrypt 加密存储；JWT 鉴权 |
| F2 | SSE 流式对话 | 用户发送消息后，助手回答以 SSE 逐字推送，可随时停止生成 |
| F3 | 会话管理 | 会话列表（按最近更新排序）、新建会话、删除会话、重命名会话 |
| F4 | 深度思考 | 开启后展示模型思考过程（reasoning），可折叠查看 |
| F5 | 联网搜索 | 开启后先检索网页，展示来源列表，并把搜索结果作为上下文交给模型 |
| F6 | Markdown 流式渲染 | 回答中的标题、列表、表格、代码块实时渲染 |
| F7 | 模型切换 | 在下拉框中切换 DeepSeek-V4.1-Flash / DeepSeek-V4.1-Pro，选择持久化到会话 |

## 3. 页面设计

- `/login`、`/register`：居中卡片表单，校验失败给出提示，成功后跳转 `/`
- `/` 聊天页：
  - 左侧 240px 侧栏：`+ 新建对话` 按钮、会话列表（悬浮显示重命名与删除按钮）、底部当前用户与退出
  - 右侧：消息区（用户消息右对齐、助手消息左对齐，含复制 / 重新生成）+ 底部输入框
  - 输入框内：深度思考、联网搜索开关；右下角模型下拉框；发送 / 停止按钮

## 4. 数据模型（MySQL，utf8mb4）

- `users(id, username UNIQUE, password_hash, created_at)`
- `conversations(id, user_id FK CASCADE, title, model, created_at, updated_at)`
- `messages(id, conversation_id FK CASCADE, role, content LONGTEXT, reasoning LONGTEXT NULL, search_results JSON NULL, model, created_at)`

## 5. 接口设计

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/auth/register` | 注册，返回 token |
| POST | `/api/auth/login` | 登录，返回 token |
| GET | `/api/auth/me` | 当前用户 |
| GET | `/api/models` | 可用模型列表 |
| GET | `/api/conversations` | 会话列表 |
| POST | `/api/conversations` | 新建会话 |
| PATCH | `/api/conversations/{id}` | 重命名会话 |
| DELETE | `/api/conversations/{id}` | 删除会话 |
| GET | `/api/conversations/{id}/messages` | 会话历史消息 |
| POST | `/api/chat` | SSE 流式对话 |
| GET | `/api/health` | 健康检查 |

除注册、登录、模型列表、健康检查外，均需 `Authorization: Bearer <token>`。

### SSE 事件协议（`POST /api/chat`）

请求体：`{conversation_id, content, model, thinking, web_search}`

响应：`text/event-stream`，事件格式 `event: <name>\ndata: <json>\n\n`

| 事件 | 数据 | 说明 |
|---|---|---|
| `meta` | `{user_message_id, assistant_message_id, title}` | 开始，返回消息 ID |
| `search` | `{results: [{title, url, snippet}]}` | 联网搜索结果 |
| `reasoning` | `{delta}` | 思考过程增量 |
| `content` | `{delta}` | 正式回答增量 |
| `done` | `{message_id}` | 结束，已落库 |
| `error` | `{message}` | 出错 |

## 6. 模型适配设计

- 所有模型通过 OpenAI 兼容接口 `POST {DEEPSEEK_BASE_URL}/chat/completions`，`stream=true`。
- `backend/app/services/deepseek.py` 维护模型注册表（env 可覆盖），每个模型包含：`id`、`name`、`upstream`（上游模型名）、`supports_thinking`、`supports_search`。
- 深度思考：开启时使用支持推理的上游模型/参数，解析 `delta.reasoning_content` 并推送 `reasoning` 事件。
- 联网搜索：由后端 `services/search.py` 检索（支持 Tavily，未配置则使用 DuckDuckGo HTML 兜底），结果以 system 上下文注入并推送 `search` 事件。

## 7. 非功能要求

- SSE 响应禁用代理缓冲（`X-Accel-Buffering: no`，nginx `proxy_buffering off`）
- 资源归属校验：只能访问自己的会话
- 删除会话级联删除消息
- Docker Compose 三容器：frontend(nginx:80) + backend(uvicorn:8000) + db(mysql:8.0)，db 带健康检查
