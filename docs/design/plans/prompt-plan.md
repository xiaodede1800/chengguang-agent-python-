# Prompt Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 Prompt 模块接入统一鉴权，区分查看、编辑、删除与发布/回滚权限，并让前端 Prompt 页面按权限呈现操作。

**Architecture:** API 层声明 `prompt:*` 权限；版本查询归入 `prompt:list`，发布与回滚统一归入 `prompt:publish`；前端通过共享权限组件控制按钮。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（3.6、5.7、附录 A/C）

---

## Global Constraints

- Prompt 接口权限：`prompt:list`、`prompt:create`、`prompt:update`、`prompt:delete`、`prompt:publish`。
- `GET /prompts/{id}/versions` 使用 `prompt:list`。
- `POST /prompts/{id}/publish` 与 `POST /prompts/{id}/rollback` 使用 `prompt:publish`。
- Prompt 版本发布必须生成版本快照；回滚必须切换到目标版本。
- Prompt 测试能力前端已具备，后端接口本期不实现；不得伪造测试接口。
- 本计划不包含实现代码。

## Review Focus

1. 仅有 `prompt:update` 的用户不能发布或回滚版本。
2. 发布/回滚失败时不得改变当前版本标记。
3. 版本列表查询不得要求 `prompt:publish`。
4. 删除 Prompt 后其版本记录必须按既有策略处理，不得留下不可访问的孤儿数据。
5. 前端无 `prompt:publish` 时发布/回滚按钮不可见，直达版本页仍可查看。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/prompt/api.py` | 8 个路由的权限依赖 |
| 新建 | `test/test_prompt_permissions.py` | Prompt 权限矩阵与版本操作测试 |
| 修改 | `app/src/pages/prompt/List.tsx` | 新建/编辑/删除按钮权限 |
| 修改 | `app/src/pages/prompt/Create.tsx` | 保存/发布按钮权限 |
| 修改 | `app/src/pages/prompt/Versions.tsx` | 回滚按钮权限与版本展示 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `POST /prompts` | `src/modules/prompt/api.py` | 创建请求 | 受 `prompt:create` 保护 |
| `GET /prompts`、`GET /prompts/{id}` | 同上 | —— | 受 `prompt:list` 保护 |
| `PUT /prompts/{id}` | 同上 | 更新请求 | 受 `prompt:update` 保护 |
| `DELETE /prompts/{id}` | 同上 | —— | 受 `prompt:delete` 保护 |
| `GET /prompts/{id}/versions` | 同上 | —— | 受 `prompt:list` 保护 |
| `POST /prompts/{id}/publish`、`/rollback` | 同上 | 发布/回滚请求 | 受 `prompt:publish` 保护 |

---

### Task 1: Prompt 接口鉴权

**Files:**
- Modify: `src/modules/prompt/api.py`
- Test: `test/test_prompt_permissions.py`

**Interfaces:**
- Consumes: `require_permission`。
- Produces: 8 个 Prompt 路由的权限声明。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 所需权限 | 无权限期望 |
|---|---|---|
| `GET /prompts`、`/prompts/{id}`、`/versions` | `prompt:list` | 403 |
| `POST /prompts` | `prompt:create` | 403 |
| `PUT /prompts/{id}` | `prompt:update` | 403 |
| `DELETE /prompts/{id}` | `prompt:delete` | 403 |
| `POST /publish`、`POST /rollback` | `prompt:publish` | 403 |
| 发布/回滚失败（有权限） | `prompt:publish` | 当前版本标记不变，历史版本仍可查询 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_prompt_permissions.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖**

为每个路由添加对应 `require_permission`；版本查询不得误用 `prompt:publish`。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_prompt_permissions.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入 Prompt 接口鉴权`。

---

### Task 2: 前端 Prompt 页面

**Files:**
- Modify: `app/src/pages/prompt/List.tsx`
- Modify: `app/src/pages/prompt/Create.tsx`
- Modify: `app/src/pages/prompt/Versions.tsx`

**Interfaces:**
- Consumes: `usePermissions`、`Can`。
- Produces: 新建/编辑/删除/发布/回滚按钮的权限控制。

- [ ] **Step 1: 列表与创建页**

新建使用 `prompt:create`；编辑保存使用 `prompt:update`；删除使用 `prompt:delete`；发布按钮使用 `prompt:publish`。

- [ ] **Step 2: 版本页**

版本列表对 `prompt:list` 可见；回滚按钮使用 `prompt:publish`；无权限时只读展示版本。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

检查 operator（有 publish）与 visitor（无 publish）的按钮差异；回滚后当前版本标记正确。

- [ ] **Step 5: 提交**

提交信息：`Prompt 页面接入权限控制`。

---

### Task 3: 模块回归

- [ ] **Step 1: 运行 Prompt 测试**

Run: `pytest test/test_prompt_permissions.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有 Prompt CRUD、发布与回滚**

确认仅新增鉴权，业务行为不变；删除 Prompt 后其版本记录按既有策略处理，不出现可查询但无法访问的孤儿版本。

- [ ] **Step 3: 提交**

提交信息：`完成 Prompt 模块 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| PROMPT-01 ~ PROMPT-04 | Task 1–2 |
| 附录 A Prompt 权限矩阵 | Task 1 |
| AC-REG-05 | Task 3 |

## 依赖关系

- 依赖 `rbac-core-plan.md`。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions` 与路由守卫。
