# AGENTS.md — AI Agent 开发规范

本文件约束所有参与本项目的 AI Agent（含 Claude Code）。任何任务开始前必须先阅读本文件。

## Gitflow 规则（必须严格遵守）

1. **绝对禁止**在 `main` 分支执行 `commit`、`push`、`merge` 操作。`main` 只接受通过 GitHub Pull Request 合并。
2. 每个 task 开始前，基于最新的 `dev` 创建 feature 分支：
   ```bash
   git checkout dev
   git pull origin dev
   git checkout -b feature/<task-name>
   ```
3. 所有代码修改、提交只在 `feature/*` 分支上进行。
4. 提交信息使用前缀：`feat:`、`fix:`、`docs:`、`chore:`、`refactor:`。AI 生成的产出（规格文档、Dockerfile 等）在提交信息中注明 `(AI generated)`。
5. 任务完成后合并回 `dev` 并推送：
   ```bash
   git checkout dev
   git pull origin dev
   git merge --no-ff feature/<task-name>
   git push origin dev
   git branch -d feature/<task-name>
   ```
6. 全部功能完成并自测后，推送 `dev`，在 GitHub 上提交 `dev -> main` 的 Pull Request 完成合并。**不得**在本地直接合并到 `main`。
7. 禁止对 `main` 强制推送、删除分支；远程 `main` 已开启分支保护（禁止直接推送、禁止删除、必须 PR 合并）。

## 技术约定

- 前端：React 18 + Vite + TypeScript，位于 `frontend/`
- 后端：FastAPI + SQLAlchemy 2 + MySQL 8，位于 `backend/`
- 所有密钥通过环境变量注入，禁止提交 `.env`
- 接口前缀统一 `/api`，对话流使用 SSE
