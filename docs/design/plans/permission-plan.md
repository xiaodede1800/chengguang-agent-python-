# Permission Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在权限模块接入 RBAC 鉴权，补齐权限码格式校验、内置权限保护与删除引用校验。

**Architecture:** API 层声明 `permission:*` 权限；Service 层校验 code 格式与删除前置条件；Repository 提供角色引用计数；权限码不可修改由 Schema 保证。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（4.2、4.6、5.4、附录 A/B）

---

## Global Constraints

- 权限接口权限：`permission:list`、`permission:create`、`permission:update`、`permission:delete`。
- 权限码格式：`^[a-z][a-z0-9_]*:[a-z][a-z0-9_]*$` 或 `^[a-z][a-z0-9_]*:\*$`；裸 `*` 禁止创建（40009）。
- code 创建后不可修改；更新只允许名称与描述。
- 内置权限不可删除（40007）；被任何角色引用不可删除（40008）。
- 权限列表按模块前缀分组展示，模块名由 code 前缀推导。
- 本计划不包含实现代码。

## Review Focus

1. 创建裸 `*`、`User:List`、`user:`、`user:li st` 等非法 code 必须返回 40009。
2. 更新接口不得接受 code 变更；即使提交了 code 也应被忽略或以只读字段处理。
3. 删除仍被角色引用的权限必须失败，且角色权限关联不变。
4. 删除内置权限必须失败；内置权限名称/描述仍可修改。
5. 权限列表的模块分组必须基于 code 前缀，不得按名称猜测。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/permission/service.py` | code 格式校验、删除保护 |
| 修改 | `src/modules/permission/api.py` | 权限依赖 |
| 修改 | `src/modules/permission/repository.py` | 角色引用计数 |
| 修改 | `src/modules/permission/schema.py` | `PermissionRead.is_system`（核心计划已定义，本计划只消费） |
| 新建 | `test/test_permission_management.py` | 权限规则与鉴权测试 |
| 修改 | `app/src/pages/system/Permissions.tsx` | 内置标识、按钮权限、模块分组 |
| 修改 | `app/src/services/api/system.ts` | 权限类型 `is_system` |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `PermissionRepository.count_role_references(permission_id)` | `src/modules/permission/repository.py` | 权限 ID | 引用该权限的角色数 |
| `PermissionService.create_permission(data)` | `src/modules/permission/service.py` | 权限创建请求 | Permission；格式非法抛 40009 |
| `PermissionService.delete_permission(permission_id, actor)` | 同上 | 权限 ID、操作者 | None；内置/引用保护 |
| `PermissionRead.is_system` | `src/modules/permission/schema.py` | —— | 布尔只读字段 |

---

### Task 1: 权限码格式校验

**Files:**
- Modify: `src/modules/permission/service.py`
- Test: `test/test_permission_management.py`

**Interfaces:**
- Consumes: `PermissionCreate`。
- Produces: 创建时的格式校验行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| code | 期望 |
|---|---|
| `user:list` | 成功 |
| `agent:*` | 成功 |
| `*` | 40009 |
| `User:List` | 40009 |
| `user:` | 40009 |
| `user:li st` | 40009 |
| `role:assign` 重复创建 | 业务错误（已存在） |
| 更新时提交 `code` 字段 | code 不变（更新结构只接受名称/描述） |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_management.py -k format -v`
Expected: FAIL。

- [ ] **Step 3: 实现格式校验**

在创建前按 Global Constraints 的正则校验；对通配码只允许动作位 `*`；重复 code 保留现有唯一性错误处理。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_permission_management.py -k format -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`新增权限码格式校验`。

---

### Task 2: 删除保护与引用校验

**Files:**
- Modify: `src/modules/permission/service.py`
- Modify: `src/modules/permission/repository.py`
- Test: `test/test_permission_management.py`

**Interfaces:**
- Consumes: `Permission.is_system`、`count_role_references`。
- Produces: `delete_permission` 的保护行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 删除普通未被引用权限 | 成功 |
| 删除内置权限 | 40007 |
| 删除仍被角色引用的权限 | 40008 |
| 删除不存在权限 | 40003 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_management.py -k delete -v`
Expected: FAIL。

- [ ] **Step 3: 实现删除保护**

先判断存在性，再判断内置，再统计角色引用；通过后删除权限。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_permission_management.py -k delete -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现权限删除保护`。

---

### Task 3: 权限接口鉴权

**Files:**
- Modify: `src/modules/permission/api.py`
- Test: `test/test_permission_management.py`

**Interfaces:**
- Consumes: `require_permission`。
- Produces: 全部权限路由的权限声明。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 所需权限 | 无权限期望 |
|---|---|---|
| `GET /permissions/`、`/search`、`/{id}` | `permission:list` | 403 |
| `POST /permissions` | `permission:create` | 403 |
| `PUT /permissions/{id}` | `permission:update` | 403 |
| `DELETE /permissions/{id}` | `permission:delete` | 403 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_management.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖**

为每个路由添加对应 `require_permission`；写操作传递当前用户用于日志。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_permission_management.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入权限接口鉴权`。

---

### Task 4: 前端权限管理页

**Files:**
- Modify: `app/src/pages/system/Permissions.tsx`
- Modify: `app/src/services/api/system.ts`

**Interfaces:**
- Consumes: `usePermissions`、`Can`、`PermissionRead.is_system`。
- Produces: 内置标识、按钮权限、模块分组。

- [ ] **Step 1: 更新类型**

权限类型增加 `is_system`；列表按 code 前缀聚合模块分组。

- [ ] **Step 2: 应用按钮权限**

新建、编辑、删除分别使用 `permission:create/update/delete`；内置权限隐藏删除按钮并展示“内置”标签。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

检查模块分组、搜索、创建非法 code 的后端提示、内置权限删除按钮隐藏。

- [ ] **Step 5: 提交**

提交信息：`权限管理页接入权限控制`。

---

### Task 5: 模块回归

- [ ] **Step 1: 运行权限模块测试**

Run: `pytest test/test_permission_management.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有权限 CRUD 与分页搜索**

确认功能不变，仅新增校验与鉴权。

- [ ] **Step 3: 提交**

提交信息：`完成权限管理 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| PERM-01 ~ PERM-04 | Task 1–4 |
| AC-RBAC-15 | Task 2 |
| 权限码规范与裸 `*` 禁止 | Task 1 |
| 内置权限保护 | Task 2、Task 4 |

## 依赖关系

- 依赖 `rbac-core-plan.md` 的 `is_system`、错误码与 `require_permission`。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions`。
- 种子数据中的内置权限由 `migration-plan.md` 写入。
