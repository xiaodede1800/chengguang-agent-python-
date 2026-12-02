# User Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在用户模块接入 RBAC 鉴权，补齐默认角色、用户启停、最后管理员保护、角色摘要返回与 `/users/me` 权限集合。

**Architecture:** API 层通过 `require_permission` 声明权限；Service 层负责默认角色、防提权、最后管理员与关联清理；Repository 负责权限聚合与计数查询；Schema 统一输出角色摘要。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest + pytest-asyncio；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（3.3、4.4、4.6、5.2、附录 A）

---

## Global Constraints

- 用户接口权限：`user:list`、`user:create`、`user:update`、`user:assign`、`user:delete`。
- `POST /users` 携带非空 `role_ids` 时必须同时具备 `user:create` 与 `user:assign`。
- `role_ids` 省略（null）→ 默认角色；空数组 → 创建拒绝（40002）；更新时为空数组表示清空全部角色。
- 默认角色来自系统配置 `rbac.default_role_code`，默认 `visitor`；未配置或角色不存在时创建失败（40001）。
- 用户列表/详情只返回角色摘要（id/code/name），不得嵌套权限明细。
- 最后管理员保护：删除、禁用、移除 admin 角色三个入口都必须校验 SR-01/SR-02。
- 禁止删除或禁用当前登录用户自身（40012）；仅超级管理员可管理其他超级管理员（40013）。
- SQLite 未启用外键级联，删除用户必须在事务内显式清理 `user_roles`。
- 本计划不包含实现代码。

## Review Focus

1. `role_ids` 为 null 与空数组必须产生不同结果：默认角色 vs 创建失败。
2. 仅具备 `user:create` 的操作者携带 `role_ids` 时必须 403，不能绕过 `user:assign`。
3. 最后一个启用超级管理员与最后一个启用 admin 角色持有者，不能通过删除、禁用或改角色任一入口消失。
4. `user:list` 用户查看用户详情时不得拿到角色权限明细。
5. 被禁用用户的旧 token 在下一次请求必须返回 40101。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/role/schema.py` | 新增 `RoleSummary`（id/code/name） |
| 修改 | `src/modules/user/schema.py` | `UserCreate.role_ids`、`UserRead` 角色摘要、`UserMeRead`、`UserStatusUpdate` |
| 修改 | `src/modules/user/repository.py` | 启用超级管理员计数、admin 角色持有者计数、清理用户角色 |
| 修改 | `src/modules/user/service.py` | 默认角色、启停、分配角色、删除、防提权与最后管理员校验 |
| 修改 | `src/modules/user/api.py` | 权限依赖、`/me`、`PUT /{id}/status` |
| 修改 | `src/core/deps.py` | 复用 `require_permission` / `ensure_permission` |
| 新建 | `test/test_user_management.py` | 用户模块鉴权与业务规则测试 |
| 修改 | `app/src/pages/system/Users.tsx` | 角色摘要、启停按钮、权限隐藏 |
| 修改 | `app/src/services/api/system.ts` | 用户类型与启停接口 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `RoleSummary` | `src/modules/role/schema.py` | —— | id、code、name；不包含 permissions |
| `UserCreate.role_ids` | `src/modules/user/schema.py` | `list[int]`（可选） | None=默认角色；[]=拒绝；非空=指定角色 |
| `UserStatusUpdate` | 同上 | `is_active: bool` | 启停请求体 |
| `UserMeRead` | 同上 | —— | 基本信息、is_superuser、roles(RoleSummary[])、permissions(string[]) |
| `PermissionRepository.get_codes_by_user_id(user_id)` | `src/modules/permission/repository.py` | 用户 ID | 权限码列表（由核心计划提供） |
| `UserRepository.count_enabled_superusers(exclude_user_id=None)` | 同上 | 排除 ID | 计数 |
| `UserRepository.count_enabled_admins(exclude_user_id=None)` | 同上 | 排除 ID | 计数（role.code=admin） |
| `UserRepository.clear_user_roles(user_id)` | 同上 | 用户 ID | 删除关联行 |
| `UserService.create_user(data, actor)` | `src/modules/user/service.py` | 请求、当前用户 | User；含默认角色与防提权 |
| `UserService.set_status(user_id, is_active, actor)` | 同上 | 目标、状态、操作者 | User；含自身与最后管理员保护 |
| `UserService.assign_roles(user_id, role_ids, actor)` | 同上 | 目标、角色、操作者 | User；含防提权与最后 admin 保护 |
| `UserService.delete_user(user_id, actor)` | 同上 | 目标、操作者 | None；事务内清理关联 |
| `UserService.get_me(user)` | 同上 | 当前用户 | `UserMeRead`；超级管理员权限为 `["*"]` |

---

### Task 1: Schema 与角色摘要

**Files:**
- Modify: `src/modules/role/schema.py`
- Modify: `src/modules/user/schema.py`
- Test: `test/test_user_management.py`

**Interfaces:**
- Consumes: `Role`、`User` ORM。
- Produces: `RoleSummary`、`UserCreate.role_ids`、`UserStatusUpdate`、`UserMeRead`、调整后的 `UserRead`/`UserWithRolesRead`。

- [ ] **Step 1: 编写失败测试**

在 `test/test_user_management.py` 中增加 Schema 用例：`RoleSummary` 序列化后不含 `permissions`；`UserCreate` 接受 `role_ids=None` 与 `[1,2]`；`UserMeRead` 包含 `is_superuser`、`roles`、`permissions`；`UserStatusUpdate` 只接受布尔值。

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_management.py -k schema -v`
Expected: FAIL。

- [ ] **Step 3: 实现 Schema 调整**

新增 `RoleSummary`；`UserRead` 增加 `is_superuser` 与 `roles: list[RoleSummary]`；`UserWithRolesRead.roles` 改为 `RoleSummary`；新增 `UserMeRead` 与 `UserStatusUpdate`；`UserCreate` 增加可选 `role_ids`。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_user_management.py -k schema -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`调整用户与角色摘要模型`。

---

### Task 2: Repository 计数与关联清理

**Files:**
- Modify: `src/modules/user/repository.py`
- Modify: `src/modules/permission/repository.py`
- Test: `test/test_user_management.py`

**Interfaces:**
- Consumes: `user_roles`、`role_permissions`、`User`、`Role`。
- Produces: `count_enabled_superusers`、`count_enabled_admins`、`clear_user_roles`。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 数据 | 期望 |
|---|---|---|
| 超级管理员计数 | 2 个启用 + 1 个禁用超级管理员 | 2 |
| 排除自身计数 | 排除其中一个 | 1 |
| admin 角色持有者计数 | 2 个启用用户持有 admin | 2 |
| 用户角色清理 | 用户有 2 个角色 | 清理后关联为 0，用户仍在 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_management.py -k repository -v`
Expected: FAIL。

- [ ] **Step 3: 实现查询**

使用显式 join 完成计数与关联清理；清理关联使用 `delete` 语句并 flush，不依赖 SQLite 外键级联。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_user_management.py -k repository -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`新增用户权限聚合与计数查询`。

---

### Task 3: 创建用户与默认角色

**Files:**
- Modify: `src/modules/user/service.py`
- Modify: `src/modules/user/api.py`
- Test: `test/test_user_management.py`

**Interfaces:**
- Consumes: `SystemSettingRepository`、`RoleRepository`、`ensure_permission`、`UserRepository`。
- Produces: `create_user(data, actor)`；`POST /users` 的默认角色与防提权行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 操作者权限 | 请求 | 期望 |
|---|---|---|---|
| 省略角色 | `user:create` | `role_ids` 缺省 | 用户获得 visitor |
| 显式角色 | `user:create` + `user:assign` | `role_ids=[operator]` | 只获得 operator |
| 空数组 | `user:create` | `role_ids=[]` | 40002，用户未创建 |
| 无 assign 指定角色 | 仅 `user:create` | `role_ids=[operator]` | 403，用户未创建 |
| 默认角色缺失 | 具备权限 | 缺省 | 40001，用户未创建 |
| 默认角色不存在 | 具备权限 | 缺省 | 40001，用户未创建 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_management.py -k create -v`
Expected: FAIL。

- [ ] **Step 3: 实现创建逻辑**

Service 读取系统配置默认角色；按 null/空数组/非空三分支处理；非空时用 `ensure_permission(actor, db, "user:assign")` 校验；角色必须全部存在；创建与角色关联在同一事务内完成。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_user_management.py -k create -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现新建用户默认角色`。

---

### Task 4: 用户启停与管理员保护

**Files:**
- Modify: `src/modules/user/service.py`
- Modify: `src/modules/user/api.py`
- Test: `test/test_user_management.py`

**Interfaces:**
- Consumes: `count_enabled_superusers`、`count_enabled_admins`。
- Produces: `set_status(user_id, is_active, actor)`；`PUT /users/{id}/status`。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 管理员禁用普通用户 | 成功；旧 token 下一次请求 40101 |
| 禁用自身 | 40012 |
| 非超级管理员禁用超级管理员 | 40013 |
| 禁用最后一个启用超级管理员 | 40010 |
| 禁用最后一个启用 admin 角色持有者 | 40011 |
| 启用已禁用用户 | 成功；新登录可正常获取权限 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_management.py -k status -v`
Expected: FAIL。

- [ ] **Step 3: 实现启停逻辑**

校验操作者身份、自身操作、目标是否超级管理员、禁用后是否仍保留至少一个启用超级管理员与 admin 角色持有者；通过后更新 `is_active`。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_user_management.py -k status -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`新增用户启停与管理员保护`。

---

### Task 5: 分配角色与防提权

**Files:**
- Modify: `src/modules/user/service.py`
- Modify: `src/modules/user/api.py`
- Test: `test/test_user_management.py`

**Interfaces:**
- Consumes: `is_protected_permission`、`count_enabled_admins`、`ensure_permission`。
- Produces: `assign_roles(user_id, role_ids, actor)`；`PUT /users/{id}/roles` 的保护行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 整体替换角色 | 旧角色移除，新角色生效 |
| 角色 ID 含不存在项 | 40003 |
| 非超级管理员分配含受保护权限的角色 | 40014 |
| 非超级管理员回收自己的 admin 角色 | 40013 或 40014 |
| 清空最后一个 admin 角色持有者的角色 | 40011 |
| 清空普通用户角色 | 成功（允许成为无角色用户） |
| 修改后下一次请求权限立即变化 | 200/403 符合新权限 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_management.py -k assign -v`
Expected: FAIL。

- [ ] **Step 3: 实现分配逻辑**

校验角色存在；非超级管理员不得授予/回收含 `role:`、`permission:`、`system:`、`user:assign`、`user:delete` 的角色；清空或移除 admin 角色时校验最后一个 admin 角色持有者；操作写入应用日志。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_user_management.py -k assign -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现用户角色分配与防提权`。

---

### Task 6: 删除用户与关联清理

**Files:**
- Modify: `src/modules/user/service.py`
- Modify: `src/modules/user/api.py`
- Test: `test/test_user_management.py`

**Interfaces:**
- Consumes: `clear_user_roles`、`count_enabled_superusers`、`count_enabled_admins`。
- Produces: `delete_user(user_id, actor)`；`DELETE /users/{id}` 的保护行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 删除普通用户 | 成功；`user_roles` 无残留 |
| 删除自身 | 40012 |
| 非超级管理员删除超级管理员 | 40013 |
| 删除最后一个启用超级管理员 | 40010 |
| 删除最后一个启用 admin 角色持有者 | 40011 |
| 被删除用户的旧 token 请求 | 40101 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_management.py -k delete -v`
Expected: FAIL。

- [ ] **Step 3: 实现删除逻辑**

在事务内先清理 `user_roles`，再删除用户；保护规则与启停一致；失败时回滚，不得留下半删除状态。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_user_management.py -k delete -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现用户删除与关联清理`。

---

### Task 7: 用户接口鉴权与 `/users/me`

**Files:**
- Modify: `src/modules/user/api.py`
- Modify: `src/modules/user/service.py`
- Test: `test/test_user_management.py`

**Interfaces:**
- Consumes: `require_permission`、`get_current_user`、`PermissionRepository.get_codes_by_user_id`。
- Produces: 全部用户路由的权限声明；`GET /users/me` 返回 `UserMeRead`。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 身份 | 期望 |
|---|---|---|
| `GET /users/search` | 无 `user:list` | 403 |
| `GET /users/{id}` | 有 `user:list` | 200，roles 为摘要且无 permissions |
| `GET /users/{id}/roles` | 有 `user:list` | 200，RoleSummary 列表 |
| `POST /users` | 无 `user:create` | 403 |
| `PUT /users/{id}/status` | 无 `user:update` | 403 |
| `PUT /users/{id}/roles` | 无 `user:assign` | 403 |
| `DELETE /users/{id}` | 无 `user:delete` | 403 |
| `GET /users/me` | 任意登录用户 | 200；普通用户 permissions 为并集，超级管理员为 `["*"]` |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_management.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖与 `/me`**

为每个路由添加对应 `Depends(require_permission(...))`；`/me` 仅使用 `get_current_user`；服务层组装角色摘要与权限集合。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_user_management.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入用户接口鉴权与当前用户信息`。

---

### Task 8: 前端用户管理页

**Files:**
- Modify: `app/src/pages/system/Users.tsx`
- Modify: `app/src/services/api/system.ts`

**Interfaces:**
- Consumes: `usePermissions`、`Can`、`authService.getMe`、用户类型。
- Produces: 用户列表角色摘要展示、启停按钮、按钮级权限隐藏。

- [ ] **Step 1: 更新类型与服务**

用户类型增加 `is_superuser` 与角色摘要；系统服务增加启停接口；不引入新的状态库。

- [ ] **Step 2: 应用按钮权限**

新建、分配角色、启停、删除按钮分别使用 `user:create`、`user:assign`、`user:update`、`user:delete` 控制；无权限时不渲染按钮。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

用 visitor/operator/admin 三种账号检查：用户列表可见性、按钮可见性、启停操作提示。

- [ ] **Step 5: 提交**

提交信息：`用户管理页接入权限控制`。

---

### Task 9: 模块回归

**Files:**
- Test: `test/test_user_management.py`

- [ ] **Step 1: 运行用户模块全部测试**

Run: `pytest test/test_user_management.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有用户 CRUD**

手工或接口验证：创建、查询、分页、分配角色、删除；确认仅新增鉴权与默认角色行为。

- [ ] **Step 3: 提交**

提交信息：`完成用户管理 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| USER-01 ~ USER-07 | Task 3–7 |
| RBAC-FR-05/08/09 | Task 1、Task 7 |
| AC-RBAC-04/05/10/11/13/16/17/24/25 | Task 3–7 |
| SR-01 ~ SR-06 | Task 4–6 |
| D-02、D-06、D-07 | Task 3、Task 7 |

## 依赖关系

- 依赖 `rbac-core-plan.md`。
- 依赖 `system-plan.md` 提供默认角色读取接口/仓储。
- `role-plan.md` 复用本计划的 `RoleSummary`。
- `frontend-rbac-plan.md` 提供 `usePermissions` 与 `Can`。
