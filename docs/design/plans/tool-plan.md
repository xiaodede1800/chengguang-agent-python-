# Tool Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为工具模块接入统一鉴权，区分查看、注册、修改、删除、启停与测试权限，并让前端工具页面按权限呈现操作。

**Architecture:** API 层声明 `tool:*` 权限；启停统一使用 `tool:toggle`，测试使用 `tool:test`；前端通过共享权限组件控制按钮。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（3.9、5.9、附录 A/C）

---

## Global Constraints

- 工具接口权限：`tool:list`、`tool:create`、`tool:update`、`tool:delete`、`tool:toggle`、`tool:test`。
- 启用/禁用分别使用 `POST /tools/{id}/enable`、`/disable`，统一归 `tool:toggle`。
- 测试工具使用 `tool:test`，不得复用 `tool:update`。
- 工具类型保持：builtin / http_api / custom_function。
- 本计划不包含实现代码。

## Review Focus

1. 仅有 `tool:list` 的用户不能启用、禁用或测试工具。
2. 启停操作必须使用 `tool:toggle`，不能因“也是修改工具”而复用 `tool:update`。
3. 工具测试失败不得改变工具启用状态或配置。
4. 删除工具后 Agent 配置中的引用处理按既有策略执行，不因鉴权改造改变。
5. 前端无权限时启停/测试按钮不可见。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/tool/api.py` | 8 个路由的权限依赖 |
| 新建 | `test/test_tool_permissions.py` | 工具权限矩阵与启停/测试测试 |
| 修改 | `app/src/pages/tool/List.tsx` | 注册/编辑/删除/启停按钮权限 |
| 修改 | `app/src/pages/tool/Create.tsx` | 保存按钮权限 |
| 修改 | `app/src/pages/tool/Detail.tsx` | 测试、启停、编辑、删除入口权限 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `POST /tools` | `src/modules/tool/api.py` | 注册请求 | 受 `tool:create` 保护 |
| `GET /tools`、`GET /tools/{id}` | 同上 | —— | 受 `tool:list` 保护 |
| `PUT /tools/{id}` | 同上 | 更新请求 | 受 `tool:update` 保护 |
| `DELETE /tools/{id}` | 同上 | —— | 受 `tool:delete` 保护 |
| `POST /tools/{id}/enable`、`/disable` | 同上 | —— | 受 `tool:toggle` 保护 |
| `POST /tools/{id}/test` | 同上 | JSON 参数 | 受 `tool:test` 保护 |

---

### Task 1: 工具接口鉴权

**Files:**
- Modify: `src/modules/tool/api.py`
- Test: `test/test_tool_permissions.py`

**Interfaces:**
- Consumes: `require_permission`。
- Produces: 8 个工具路由的权限声明。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 所需权限 | 无权限期望 |
|---|---|---|
| `GET /tools`、`/tools/{id}` | `tool:list` | 403 |
| `POST /tools` | `tool:create` | 403 |
| `PUT /tools/{id}` | `tool:update` | 403 |
| `DELETE /tools/{id}` | `tool:delete` | 403 |
| `POST /enable`、`POST /disable` | `tool:toggle` | 403 |
| `POST /test` | `tool:test` | 403 |
| 测试失败（有权限） | `tool:test` | 工具启用状态与配置不变，仅返回失败结果 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_tool_permissions.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖**

为每个路由添加对应 `require_permission`；启停不得误用 `tool:update`，测试不得误用 `tool:toggle`。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_tool_permissions.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入工具接口鉴权`。

---

### Task 2: 前端工具页面

**Files:**
- Modify: `app/src/pages/tool/List.tsx`
- Modify: `app/src/pages/tool/Create.tsx`
- Modify: `app/src/pages/tool/Detail.tsx`

**Interfaces:**
- Consumes: `usePermissions`、`Can`。
- Produces: 注册/编辑/删除/启停/测试按钮的权限控制。

- [ ] **Step 1: 列表与创建页**

注册使用 `tool:create`；编辑保存使用 `tool:update`；删除使用 `tool:delete`。

- [ ] **Step 2: 详情页**

启用/禁用使用 `tool:toggle`；测试使用 `tool:test`；编辑/删除使用对应权限；无权限按钮不渲染。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

用不同角色检查按钮；测试失败时工具状态不变；启停后状态标签正确。

- [ ] **Step 5: 提交**

提交信息：`工具页面接入权限控制`。

---

### Task 3: 模块回归

- [ ] **Step 1: 运行工具测试**

Run: `pytest test/test_tool_permissions.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有工具 CRUD、启停与测试**

确认仅新增鉴权，业务行为不变；删除工具后 Agent 配置中的引用按既有策略处理，不因鉴权改造改变。

- [ ] **Step 3: 提交**

提交信息：`完成工具模块 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| TOOL-01 ~ TOOL-03 | Task 1–2 |
| 附录 A 工具权限矩阵 | Task 1 |
| AC-REG-03 | Task 3 |

## 依赖关系

- 依赖 `rbac-core-plan.md`。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions` 与路由守卫。
