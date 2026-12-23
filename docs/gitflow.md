# Gitflow 说明与执行记录

## 1. 分支模型

| 分支 | 用途 | 规则 |
|---|---|---|
| `main` | 稳定发布分支 | 远程开启保护：禁止直接推送、禁止删除、仅允许通过 PR 合并 |
| `dev` | 集成分支 | 各 feature 分支合并到此，并推送到远程 |
| `feature/*` | 功能开发分支 | 每个任务从 `dev` 新建，完成后 `--no-ff` 合并回 `dev` 并删除 |

## 2. 远程仓库配置（GitHub Branch Protection / main）

- Require a pull request before merging
- Enforce admins（管理员同样受保护）
- Allow force pushes：关闭
- Allow deletions：关闭

验证：在本地向 `main` 直接推送被拒绝：

```
remote: error: GH006: Protected branch update failed for refs/heads/main.
remote: - Changes must be made through a pull request.
 ! [remote rejected] main -> main (protected branch hook declined)
```

## 3. 执行记录

| 分支 | 说明 | 结果 |
|---|---|---|
| `main` | 初始化仓库 | 已推送 |
| `dev` | 从 main 创建 | 已推送 |
| `feature/docs` | 规格设计、计划文档、AGENTS.md | 合并到 dev |
| `feature/backend-init` | FastAPI 骨架与数据库模型 | 合并到 dev |
| `feature/auth` | 登录注册与 JWT | 合并到 dev |
| `feature/conversations` | 会话管理接口 | 合并到 dev |
| `feature/chat-stream` | SSE 流式对话 | 合并到 dev |
| `feature/deep-thinking` | 深度思考 | 合并到 dev |
| `feature/web-search` | 联网搜索 | 合并到 dev |
| `feature/frontend` | React 前端与联调 | 合并到 dev |
| `feature/markdown-model` | Markdown 渲染与模型切换 | 合并到 dev |
| `feature/docker` | Docker Compose 部署 | 合并到 dev |
| `feature/ui-polish` | 切换会话滚动重置、打字指示简化 | 合并到 dev |
| `feature/docs-final` | 更新 gitflow 执行记录 | 合并到 dev |
| `dev -> main` | Pull Request 合并 | 通过 GitHub PR（`dev` → `main`）合并 |

## 4. 远程仓库

<https://github.com/YuriLi-yuhang/deepseek-chat>

## 5. 约束

- Agent 规则见仓库根目录 `AGENTS.md`
- 每次合并均使用 `git merge --no-ff` 保留分支拓扑，提交信息注明任务类型
