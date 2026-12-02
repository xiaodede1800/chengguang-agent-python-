# Role Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在角色模块接入 RBAC 鉴权，补齐内置角色保护、删除引用校验、默认角色保护与分配权限时的防提权。

**Architecture:** API 层声明 `role:*` 权限；Service 层负责删除前校验、内置标识判断与受保护权限判定；Repository 提供用户引用计数与默认角色查询。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（4.4、4.6、5.3、附录 A）

---

## Global Constraints

- 角色接口权限：`role:list`、`role:create`、`role:update`、`role:delete`、`role:assign`。
- 内置角色：`admin`、`operator`、`visitor`，不可删除；名称/描述可改，code 不可改。
- 删除角色前必须校验：无用户引用、非默认角色、非内置角色；并在事务内清理 `role_permissions`。
- 分配权限时，非超级管理员新增/移除受保护权限必须拒绝（40014）。
- 受保护权限：前缀 `role:`、`permission:`、`system:`，以及 `user:assign`、`user:delete`。
- 本期角色没有启用/禁用状态，默认角色只校验“存在”。
- 本计划不包含实现代码。

## Review Focus

1. 删除仍被用户引用的角色必须失败，且不得留下 `role_permissions` 残留。
2. 删除默认角色必须失败；必须先更换默认角色。
3. 非超级管理员通过 `role:assign` 给角色加入 `permission:delete` 必须 403/40014。
4. 内置角色不能被删除，但可以修改名称与描述。
5. 角色 code 不可修改，更新接口不得接受 code 变更。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/role/service.py` | 删除校验、内置保护、防提权、关联清理 |
| 修改 | `src/modules/role/api.py` | 权限依赖、操作者注入 |
| 修改 | `src/modules/role/repository.py` | 用户引用计数 |
| 修改 | `src/modules/role/schema.py` | `RoleRead.is_system`（核心计划已定义，本计划只消费） |
| 修改 | `src/modules/permission/repository.py` | 复用权限引用与批量查询 |
| 新建 | `test/test_role_management.py` | 角色规则与鉴权测试 |
| 修改 | `app/src/pages/system/Roles.tsx` | 内置标识、按钮权限、默认角色提示 |
| 修改 | `app/src/services/api/system.ts` | 角色类型与接口字段 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `RoleRepository.count_user_references(role_id)` | `src/modules/role/repository.py` | 角色 ID | 引用该角色的用户数 |
| `RoleService.delete_role(role_id, actor)` | `src/modules/role/service.py` | 角色、操作者 | None；校验内置/引用/默认角色 |
| `RoleService.assign_permissions(role_id, permission_ids, actor)` | 同上 | 角色、权限 ID、操作者 | Role；含防提权 |
| `RoleRead.is_system` | `src/modules/role/schema.py` | —— | 布尔只读字段 |
| `SystemSettingRepository.get_value("rbac.default_role_code")` | 系统配置模块 | key | 默认角色 code 或 None |

---

### Task 1: 删除校验与内置保护

**Files:**
- Modify: `src/modules/role/service.py`
- Modify: `src/modules/role/repository.py`
- Test: `test/test_role_management.py`

**Interfaces:**
- Consumes: `Role.is_system`、`count_user_references`、默认角色配置。
- Produces: `delete_role(role_id, actor)` 的保护行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 删除普通未被引用角色 | 成功；`role_permissions` 清理完成 |
| 删除 admin/operator/visitor | 40004 |
| 删除仍被用户引用的角色 | 40005 |
| 删除默认角色 | 40006 |
| 删除不存在的角色 | 40003 |
| 更新角色时提交 `code` 字段 | code 不变，仅名称/描述更新 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_role_management.py -k delete -v`
Expected: FAIL。

- [ ] **Step 3: 实现删除校验**

按内置 → 默认角色 → 用户引用顺序校验；通过后在事务内清理角色权限关联并删除角色；失败时回滚。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_role_management.py -k delete -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现角色删除保护`。

---

### Task 2: 分配权限与防提权

**Files:**
- Modify: `src/modules/role/service.py`
- Test: `test/test_role_management.py`

**Interfaces:**
- Consumes: `PermissionRepository.get_by_ids`、`is_protected_permission`。
- Produces: `assign_permissions(role_id, permission_ids, actor)` 的保护行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 超级管理员整体替换角色权限 | 成功 |
| 普通管理员新增普通业务权限 | 成功 |
| 普通管理员新增 `permission:delete` | 40014 |
| 普通管理员移除 `role:assign` | 40014 |
| 权限 ID 含不存在项 | 40003 |
| 空列表清空角色权限 | 成功（非受保护场景） |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_role_management.py -k assign_v2 -v`
Expected: FAIL。

- [ ] **Step 3: 实现防提权**

计算新增与移除的权限差集；若非超级管理员且差集中包含任一受保护权限，拒绝；校验全部权限存在；整体替换并记录操作日志。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_role_management.py -k assign_v2 -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现角色权限分配防提权`。

---

### Task 3: 角色接口鉴权

**Files:**
- Modify: `src/modules/role/api.py`
- Test: `test/test_role_management.py`

**Interfaces:**
- Consumes: `require_permission`。
- Produces: 全部角色路由的权限声明与操作者传递。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 所需权限 | 无权限期望 |
|---|---|---|
| `GET /roles/`、`/roles/search`、`/roles/{id}` | `role:list` | 403 |
| `POST /roles` | `role:create` | 403 |
| `PUT /roles/{id}` | `role:update` | 403 |
| `DELETE /roles/{id}` | `role:delete` | 403 |
| `PUT /roles/{id}/permissions` | `role:assign` | 403 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_role_management.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖**

为每个路由添加 `Depends(require_permission(...))`；写操作将当前用户传给 Service。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_role_management.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入角色接口鉴权`。

---

### Task 4: 前端角色管理页

**Files:**
- Modify: `app/src/pages/system/Roles.tsx`
- Modify: `app/src/services/api/system.ts`

**Interfaces:**
- Consumes: `usePermissions`、`Can`、`RoleRead.is_system`。
- Produces: 内置角色标识、按钮权限、默认角色保护提示。

- [ ] **Step 1: 更新类型**

角色类型增加 `is_system`；分配权限请求结构保持 ID 列表。

- [ ] **Step 2: 应用按钮权限**

新建、编辑、删除、分配权限按钮分别使用 `role:create`、`role:update`、`role:delete`、`role:assign`；内置角色隐藏删除按钮并展示“内置”标签。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

用不同角色检查按钮可见性；尝试删除内置角色与默认角色，确认提示来自后端。

- [ ] **Step 5: 提交**

提交信息：`角色管理页接入权限控制`。

---

### Task 5: 模块回归

- [ ] **Step 1: 运行角色模块测试**

Run: `pytest test/test_role_management.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有角色 CRUD 与分配权限**

确认功能不变，仅新增鉴权与保护规则。

- [ ] **Step 3: 提交**

提交信息：`完成角色管理 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| ROLE-01 ~ ROLE-05 | Task 1–4 |
| AC-RBAC-14 | Task 1 |
| AC-RBAC-16（移除最后 admin 角色） | `user-plan.md` Task 5 |
| AC-RBAC-27 | Task 2 |
| 内置角色保护 | Task 1、Task 4 |

## 依赖关系

- 依赖 `rbac-core-plan.md` 的 `is_system` 与 `require_permission`。
- 依赖 `system-plan.md` 的默认角色读取。
- 复用 `user-plan.md` 定义的 `RoleSummary` 与最后 admin 校验约定。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions`。
