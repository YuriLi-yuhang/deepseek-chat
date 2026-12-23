# DeepSeek 聊天页面 · 开发计划

## 1. 分支与任务拆解

所有任务基于最新 `dev` 新建 `feature/*` 分支，完成后 `--no-ff` 合并回 `dev`。

| 序号 | 分支 | 任务 | 验收标准 |
|---|---|---|---|
| 1 | `feature/docs` | 规格设计文件、计划文档、gitflow 规则、AGENTS.md | 文档齐全并提交 |
| 2 | `feature/backend-init` | FastAPI 项目骨架、配置、SQLAlchemy 模型、健康检查 | `uvicorn` 可启动，`/api/health` 返回 ok |
| 3 | `feature/auth` | 注册、登录、JWT、bcrypt 密码哈希 | 注册/登录/me 接口通过 |
| 4 | `feature/conversations` | 会话列表、新建、重命名、删除、历史消息 | 用户隔离、级联删除正常 |
| 5 | `feature/chat-stream` | DeepSeek 适配层、SSE 流式对话、消息落库、模型列表 | 流式输出、历史保存正常 |
| 6 | `feature/deep-thinking` | 思考过程事件、reasoning 落库 | 开启后收到 reasoning 事件 |
| 7 | `feature/web-search` | 联网搜索服务、搜索结果上下文注入与事件 | 返回来源并基于结果回答 |
| 8 | `feature/frontend` | React + Vite 初始化、登录注册页、聊天页面、SSE 接入、会话管理 | 页面完整可用 |
| 9 | `feature/markdown-model` | Markdown 流式渲染、模型下拉切换与持久化 | 标题/列表/代码块渲染正常，模型可切换 |
| 10 | `feature/docker` | 前后端 Dockerfile、nginx 配置、docker-compose 三容器编排 | `docker compose up -d --build` 成功 |

## 2. 里程碑

1. M1 文档与仓库规范（分支保护、gitflow）
2. M2 后端 API 全部完成并 curl / 脚本自测通过
3. M3 前端页面完成并联调通过
4. M4 Docker 部署验证
5. M5 `dev -> main` 提交 PR 合并

## 3. 验收清单

- [ ] 注册、登录正常，未登录不能访问聊天页
- [ ] SSE 流式输出、停止生成
- [ ] 会话列表、新建、重命名、删除
- [ ] 深度思考过程展示与折叠
- [ ] 联网搜索来源展示
- [ ] Markdown 流式渲染
- [ ] Flash / v4 Pro 模型切换
- [ ] Docker Compose 三容器启动并全流程可用
