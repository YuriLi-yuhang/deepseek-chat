# DeepSeek 聊天页面

使用 **React + FastAPI + MySQL** 实现的 DeepSeek 聊天页面，支持登录注册、SSE 流式对话、会话管理、深度思考、联网搜索、Markdown 流式渲染、Flash / v4 Pro 模型切换，并通过 **Docker Compose** 编排前端、后端、数据库三个容器。

## 功能

- 用户登录、注册（JWT 鉴权，bcrypt 密码哈希）
- SSE 流式对话（逐字输出，可停止生成）
- 会话管理：会话列表、新建会话、删除会话、重命名会话
- 深度思考：实时展示模型思考过程，可折叠
- 联网搜索：先检索网页，展示来源列表并基于结果回答
- Markdown 流式渲染：标题、列表、表格、代码块高亮
- 模型切换：DeepSeek-V4.1-Flash / DeepSeek-V4.1-Pro

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | React 18、Vite、TypeScript、react-router-dom、react-markdown、remark-gfm、rehype-highlight |
| 后端 | FastAPI、SQLAlchemy 2、PyMySQL、PyJWT、bcrypt、httpx |
| 数据库 | MySQL 8（utf8mb4） |
| 部署 | Docker、Docker Compose、nginx |

## 目录结构

```
├── AGENTS.md              # AI Agent 必须遵守的 gitflow 规则
├── docs/                  # 规格设计 / 计划 / gitflow 记录
├── backend/               # FastAPI 后端
│   ├── app/
│   │   ├── routers/       # auth / conversations / chat / models
│   │   └── services/      # llm.py（模型适配）、search.py（联网搜索）
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/              # React 前端
│   ├── src/
│   │   ├── pages/         # Login / Register / Chat
│   │   ├── components/    # Sidebar / MessageList / MessageItem / Composer / MarkdownRenderer
│   │   └── api/           # http.ts、sse.ts
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml
└── .env.example
```

## 快速启动（Docker Compose）

1. 准备环境变量：

   ```bash
   cp .env.example .env
   # 编辑 .env，至少填写 DEEPSEEK_API_KEY
   ```

2. 构建并启动三个容器：

   ```bash
   docker compose up -d --build
   ```

3. 浏览器访问 <http://localhost:8080>，注册账号后即可对话。

4. 停止：

   ```bash
   docker compose down
   ```

> `backend` 启动时会自动建表（`users`、`conversations`、`messages`）。`db` 容器带有健康检查，`backend` 会等待 MySQL 就绪后再启动。

## 本地开发

后端：

```bash
cd backend
cp .env.example .env            # 修改 DATABASE_URL / DEEPSEEK_API_KEY
python -m venv .venv && .venv/Scripts/activate   # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

前端（Vite 已配置 `/api` 代理到 `http://127.0.0.1:8000`）：

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

本地调试后端时也可以临时用 SQLite：`DATABASE_URL=sqlite:///./dev.db`。

## 环境变量

| 变量 | 说明 | 默认值 |
|---|---|---|
| `DATABASE_URL` | 数据库连接串 | `mysql+pymysql://root:root123@localhost:3306/deepseek_chat?charset=utf8mb4` |
| `JWT_SECRET` | JWT 签名密钥 | `change-me-in-env` |
| `DEEPSEEK_API_KEY` | DeepSeek API Key | 空 |
| `DEEPSEEK_BASE_URL` | DeepSeek API 地址（兼容 OpenAI 协议） | `https://api.deepseek.com` |
| `MODELS_JSON` | 自定义模型注册表（JSON 数组） | 内置 flash / pro |
| `TAVILY_API_KEY` | Tavily 搜索 Key（可选，不填用 Bing 网页检索） | 空 |
| `CORS_ORIGINS` | 允许的前端来源，逗号分隔 | `*` |

### 模型注册表

默认映射（可在 `MODELS_JSON` 中覆盖）：

```json
[
  {"id":"deepseek-v4-flash","name":"DeepSeek-V4.1-Flash","upstream":"deepseek-chat","thinking_upstream":"deepseek-reasoner","supports_thinking":true,"supports_search":true},
  {"id":"deepseek-v4-pro","name":"DeepSeek-V4.1-Pro","upstream":"deepseek-reasoner","thinking_upstream":null,"supports_thinking":true,"supports_search":true}
]
```

- 前端传 `id`，后端映射为 `upstream` 调用上游接口。
- 开启"深度思考"时，若模型配置了 `thinking_upstream` 则改用该上游模型（如 `deepseek-reasoner`），并流式推送 `reasoning_content`。

## API 概览

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/auth/register` | 注册 |
| POST | `/api/auth/login` | 登录 |
| GET | `/api/auth/me` | 当前用户 |
| GET | `/api/models` | 模型列表 |
| GET/POST | `/api/conversations` | 会话列表 / 新建会话 |
| PATCH/DELETE | `/api/conversations/{id}` | 重命名或切换模型 / 删除会话 |
| GET | `/api/conversations/{id}/messages` | 历史消息 |
| POST | `/api/chat` | SSE 流式对话（`meta` / `search` / `reasoning` / `content` / `done` / `error`） |
| GET | `/api/health` | 健康检查 |

## Git 工作流

- `main`：受保护分支，禁止直接推送与删除，仅通过 PR 合并
- `dev`：集成分支，各 feature 分支合并后推送
- `feature/*`：每个任务从 `dev` 新建，完成后 `--no-ff` 合并回 `dev`

详见 `docs/gitflow.md` 与 `AGENTS.md`。
