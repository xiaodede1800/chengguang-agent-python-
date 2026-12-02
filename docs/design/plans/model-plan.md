# Model Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为模型模块接入统一鉴权，保留 `model:test` 预留权限码并控制前端模型测试页入口。

**Architecture:** API 层声明 `model:*` 权限；`model:test` 本期仅用于前端路由与按钮控制，后端测试接口尚未实现；前端通过共享权限组件控制入口。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（5.6、附录 A/C）

---

## Global Constraints

- 模型接口权限：`model:list`、`model:create`、`model:update`、`model:delete`；`model:test` 为预留码。
- `model:test` 本期没有后端路由，不得伪造 `/models/{id}/test` 后端接口。
- 模型列表与详情使用 `model:list`；新增、修改、删除分别使用对应权限。
- 模型与供应商的关联不得因鉴权改造而改变。
- 本计划不包含实现代码。

## Review Focus

1. 仅具备 `model:list` 的用户不能创建、修改或删除模型。
2. `model:test` 不存在于后端路由时，前端测试页仍应按预留权限码拦截。
3. 删除模型不影响其所属供应商。
4. 模型列表分页、供应商筛选行为不变。
5. 前端“测试模型”路由无权限时必须显示 403 页面，而不是空白页。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/model/api.py` | 5 个路由的权限依赖 |
| 新建 | `test/test_model_permissions.py` | 模型权限矩阵测试 |
| 修改 | `app/src/pages/model/List.tsx` | 新建/编辑/删除按钮权限 |
| 修改 | `app/src/pages/model/Create.tsx` | 保存按钮权限（复用 `model:create`/`model:update`） |
| 修改 | `app/src/pages/model/Test.tsx` | 预留 `model:test` 说明与页面级守卫 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `POST /models` | `src/modules/model/api.py` | 模型创建请求 | 受 `model:create` 保护 |
| `GET /models`、`GET /models/{id}` | 同上 | —— | 受 `model:list` 保护 |
| `PUT /models/{id}` | 同上 | 更新请求 | 受 `model:update` 保护 |
| `DELETE /models/{id}` | 同上 | —— | 受 `model:delete` 保护 |
| `model:test` | 权限目录 | —— | 预留；仅前端路由/按钮使用 |

---

### Task 1: 模型接口鉴权

**Files:**
- Modify: `src/modules/model/api.py`
- Test: `test/test_model_permissions.py`

**Interfaces:**
- Consumes: `require_permission`。
- Produces: 模型 CRUD 路由的权限声明。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 所需权限 | 无权限期望 |
|---|---|---|
| `GET /models`、`/models/{id}` | `model:list` | 403 |
| `POST /models` | `model:create` | 403 |
| `PUT /models/{id}` | `model:update` | 403 |
| `DELETE /models/{id}` | `model:delete` | 403 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_model_permissions.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖**

为 5 个路由添加对应 `require_permission`；不新增 `/models/{id}/test` 路由。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_model_permissions.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入模型接口鉴权`。

---

### Task 2: 前端模型页与预留测试入口

**Files:**
- Modify: `app/src/pages/model/List.tsx`
- Modify: `app/src/pages/model/Create.tsx`
- Modify: `app/src/pages/model/Test.tsx`

**Interfaces:**
- Consumes: `usePermissions`、`Can`、路由守卫。
- Produces: 模型页按钮权限与测试页守卫。

- [ ] **Step 1: 应用按钮权限**

列表页新建、编辑、删除分别使用 `model:create`、`model:update`、`model:delete`；创建/编辑页保存按钮在编辑态使用 `model:update`、创建态使用 `model:create`。

- [ ] **Step 2: 测试页守卫**

`/models/:id/test` 使用 `model:test` 作为路由权限；无权限时渲染 403 页面；页面内标注“后端测试接口待实现”，不得调用不存在的 API。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

用不同角色检查按钮与测试页入口；确认无权限直达测试页时显示 403。

- [ ] **Step 5: 提交**

提交信息：`模型页接入权限控制`。

---

### Task 3: 模块回归

- [ ] **Step 1: 运行模型测试**

Run: `pytest test/test_model_permissions.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有模型 CRUD 与供应商关联**

确认仅新增鉴权，业务行为不变；删除模型后其所属供应商仍存在，供应商下的模型数量正确减少。

- [ ] **Step 3: 提交**

提交信息：`完成模型模块 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| MODEL-01 ~ MODEL-03 | Task 1–2 |
| 附录 A 模型权限矩阵 | Task 1 |
| 附录 C `/models/:id/test` | Task 2 |
| AC-REG-03 | Task 3 |

## 依赖关系

- 依赖 `rbac-core-plan.md`。
- 依赖 `provider-plan.md` 的供应商入口与页面结构。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions` 与路由守卫。
