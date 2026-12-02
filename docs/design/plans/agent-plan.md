# Agent Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 Agent 模块接入统一鉴权，区分查看、创建、修改、删除、启停与发布/回滚权限，并让前端 Agent 页面按权限呈现入口。

**Architecture:** API 层声明 `agent:*` 权限；启停统一使用 `agent:execute`，发布与回滚统一使用 `agent:publish`；版本列表归 `agent:list`；前端通过共享权限组件控制按钮与路由。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（3.8、5.10、附录 A/C）

---

## Global Constraints

- Agent 接口权限：`agent:list`、`agent:create`、`agent:update`、`agent:delete`、`agent:execute`、`agent:publish`。
- `GET /agents/{id}/versions` 使用 `agent:list`。
- 启动/停止使用 `agent:execute`；发布/回滚使用 `agent:publish`。
- Agent 版本发布必须生成版本快照，回滚必须切换到目标版本。
- 本计划不包含实现代码。

## Review Focus

1. 仅有 `agent:update` 的用户不能启动、停止、发布或回滚 Agent。
2. 版本列表查询不得要求 `agent:publish`。
3. 发布/回滚失败时不得改变当前版本标记。
4. 前端无 `agent:execute` 时测试与启停入口不可见；无 `agent:publish` 时发布/回滚不可见。
5. 直达 `/agents/:id/test` 或 `/agents/:id/edit` 的无权限用户必须看到 403 页面。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/agent/api.py` | 10 个路由的权限依赖 |
| 新建 | `test/test_agent_permissions.py` | Agent 权限矩阵与版本操作测试 |
| 修改 | `app/src/pages/agent/List.tsx` | 新建/编辑/删除/启停/发布按钮权限 |
| 修改 | `app/src/pages/agent/Create.tsx` | 保存/发布按钮权限 |
| 修改 | `app/src/pages/agent/Detail.tsx` | 启停/发布/编辑/删除入口权限 |
| 修改 | `app/src/pages/agent/Test.tsx` | 测试页路由与按钮权限 |
| 修改 | `app/src/pages/agent/Versions.tsx` | 版本列表与回滚权限 |
| 修改 | `app/src/pages/agent/Monitor.tsx` | 监控页路由权限 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `POST /agents` | `src/modules/agent/api.py` | 创建请求 | 受 `agent:create` 保护 |
| `GET /agents`、`GET /agents/{id}`、`/versions` | 同上 | —— | 受 `agent:list` 保护 |
| `PUT /agents/{id}` | 同上 | 更新请求 | 受 `agent:update` 保护 |
| `DELETE /agents/{id}` | 同上 | —— | 受 `agent:delete` 保护 |
| `POST /agents/{id}/start`、`/stop` | 同上 | —— | 受 `agent:execute` 保护 |
| `POST /agents/{id}/publish`、`/rollback` | 同上 | 发布/回滚请求 | 受 `agent:publish` 保护 |

---

### Task 1: Agent 接口鉴权

**Files:**
- Modify: `src/modules/agent/api.py`
- Test: `test/test_agent_permissions.py`

**Interfaces:**
- Consumes: `require_permission`。
- Produces: 10 个 Agent 路由的权限声明。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 所需权限 | 无权限期望 |
|---|---|---|
| `GET /agents`、`/agents/{id}`、`/versions` | `agent:list` | 403 |
| `POST /agents` | `agent:create` | 403 |
| `PUT /agents/{id}` | `agent:update` | 403 |
| `DELETE /agents/{id}` | `agent:delete` | 403 |
| `POST /start`、`POST /stop` | `agent:execute` | 403 |
| `POST /publish`、`POST /rollback` | `agent:publish` | 403 |
| 发布/回滚失败（有权限） | `agent:publish` | 当前版本标记不变，历史版本仍可查询 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_agent_permissions.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖**

为每个路由添加对应 `require_permission`；版本查询使用 `agent:list`；启停与发布不得混用权限码。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_agent_permissions.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入 Agent 接口鉴权`。

---

### Task 2: 前端 Agent 页面

**Files:**
- Modify: `app/src/pages/agent/List.tsx`
- Modify: `app/src/pages/agent/Create.tsx`
- Modify: `app/src/pages/agent/Detail.tsx`
- Modify: `app/src/pages/agent/Test.tsx`
- Modify: `app/src/pages/agent/Versions.tsx`
- Modify: `app/src/pages/agent/Monitor.tsx`

**Interfaces:**
- Consumes: `usePermissions`、`Can`、路由守卫。
- Produces: Agent 页面按钮与路由的权限控制。

- [ ] **Step 1: 列表与创建页**

新建使用 `agent:create`；编辑保存使用 `agent:update`；删除使用 `agent:delete`；启停使用 `agent:execute`；发布使用 `agent:publish`。

- [ ] **Step 2: 详情、测试、版本与监控页**

详情页按权限呈现启停/发布/编辑/删除；测试页使用 `agent:execute`；版本页列表使用 `agent:list`、回滚使用 `agent:publish`；监控页使用 `agent:list`。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

检查 visitor/operator/admin 的按钮与路由差异；发布/回滚后版本标记正确；无权限直达测试页显示 403。

- [ ] **Step 5: 提交**

提交信息：`Agent 页面接入权限控制`。

---

### Task 3: 模块回归

- [ ] **Step 1: 运行 Agent 测试**

Run: `pytest test/test_agent_permissions.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有 Agent CRUD、启停、发布与回滚**

确认仅新增鉴权，业务行为不变。

- [ ] **Step 3: 提交**

提交信息：`完成 Agent 模块 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| AGENT-01 ~ AGENT-05 | Task 1–2 |
| 附录 A Agent 权限矩阵 | Task 1 |
| 附录 C Agent 路由权限 | Task 2 |
| AC-REG-05 | Task 3 |

## 依赖关系

- 依赖 `rbac-core-plan.md`。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions` 与路由守卫。
