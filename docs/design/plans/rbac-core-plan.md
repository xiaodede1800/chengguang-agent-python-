# RBAC Auth Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立全平台复用的权限码目录、权限匹配规则、登录/权限依赖与 401/403 错误契约，为所有业务模块提供统一的鉴权能力。

**Architecture:** 权限码目录与匹配逻辑集中在 `src/core/`；鉴权依赖放在 `src/core/deps.py`；权限聚合查询放在 `PermissionRepository`；异常状态码由 `BizException.status_code` 承载；各模块只负责在路由上声明权限码。

**Tech Stack:** Python 3.13、FastAPI、SQLAlchemy 2.0 async、Pydantic v2、Alembic、pytest + pytest-asyncio + httpx。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（第 4 章、第 7.1–7.3 节、附录 A/B）

---

## Global Constraints

- 权限码共 53 个精确码：系统管理 15、业务模块 33、预留 5；另有 5 个资源通配码（`agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*`）保留为数据库记录。
- 权限判定顺序：先认证（401）→ `is_superuser` 直通 → 精确匹配或 `资源:*` 匹配 → 否则 403。
- 裸 `*` 不写入数据库，只作为 `/users/me` 对超级管理员的展示标记。
- 认证/授权错误统一响应体 `{code, message, data}`：40100（未登录/令牌无效）、40101（账号不存在/禁用）、40300（无权限）；业务校验失败仍为 HTTP 200 + 现有业务码。
- 受保护权限：前缀 `role:`、`permission:`、`system:`，以及 `user:assign`、`user:delete`。
- 业务错误码：40001 默认角色未配置、40002 role_ids 不能为空数组、40003 角色不存在、40004 内置角色不可删除、40005 角色仍被用户引用、40006 默认角色不可删除、40007 内置权限不可删除、40008 权限仍被角色引用、40009 权限码格式非法、40010 至少保留一个启用的超级管理员、40011 至少保留一个启用的 admin 角色持有者、40012 不能操作当前登录用户自身、40013 无权管理超级管理员、40014 无权授予或回收受保护权限。
- SQLite 运行库未开启 `PRAGMA foreign_keys`，关联数据清理必须在应用层事务内完成。
- 不新增运行时依赖；pytest、httpx、pytest-asyncio 已在依赖中。
- 本文档不包含任何实现代码；测试步骤以用例名、输入与断言口径描述。

## Review Focus

1. 缺失 token 时不得返回 FastAPI 默认的 `detail` 结构，必须是统一响应体与 401。
2. 用户被禁用或删除后，已签发的 token 在下一次请求必须立即失效。
3. `资源:*` 只能匹配同一资源；不得让 `agent:*` 放行 `user:list`，也不得让裸 `*` 成为可落库权限。
4. 超级管理员放行不得依赖权限表中存在任何记录。
5. 未知权限码、空权限集合、重复角色关联都必须稳定返回 403，而不是 500。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 新建 | `src/core/permission_catalog.py` | 权限、角色、默认角色、受保护权限的静态目录 |
| 新建 | `src/core/permissions.py` | 精确/通配匹配与受保护判定 |
| 修改 | `src/core/exceptions.py` | `BizException.status_code`、错误码常量、异常处理器 |
| 修改 | `src/utils/jwt_utils.py` | `oauth2_scheme` 改为 `auto_error=False` |
| 修改 | `src/core/deps.py` | `get_current_user` 重写、`require_permission`、`ensure_permission` |
| 修改 | `src/modules/permission/repository.py` | 用户权限码聚合查询、权限引用计数 |
| 修改 | `src/modules/role/model.py` | `Role.is_system` |
| 修改 | `src/modules/permission/model.py` | `Permission.is_system` |
| 修改 | `src/modules/role/schema.py`、`src/modules/permission/schema.py` | `is_system` 字段 |
| 修改 | `alembic/env.py` | 导入新增/变更模型 |
| 新建 | `alembic/versions/<rev>_rbac_is_system.py` | `is_system` 列迁移 |
| 新建 | `test/conftest.py` | 测试数据库、会话、应用客户端、用户/角色工厂 |
| 新建 | `test/test_permissions_unit.py` | 匹配与受保护判定单测 |
| 新建 | `test/test_auth_contract.py` | 401/40100/40101 契约测试 |
| 新建 | `test/test_permission_dependency.py` | 403/通配/超级管理员测试 |
| 新建 | `test/test_models_metadata.py` | `is_system` 字段与迁移结构测试 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `PERMISSION_DEFS` | `src/core/permission_catalog.py` | —— | 53 个精确权限的 `(code, name, description)` 列表 |
| `LEGACY_WILDCARD_DEFS` | 同上 | —— | 5 个资源通配码定义 |
| `ROLE_DEFS` | 同上 | —— | admin/operator/visitor 三个内置角色定义 |
| `ROLE_PERMISSION_MAP` | 同上 | —— | operator 与 visitor 的权限码集合；admin 由种子授予全部记录 |
| `DEFAULT_ROLE_CODE` | 同上 | —— | 固定为 `visitor` |
| `BUILTIN_ROLE_CODES` | 同上 | —— | `admin`、`operator`、`visitor` |
| `PROTECTED_PREFIXES` / `PROTECTED_CODES` | 同上 | —— | 受保护权限判定依据 |
| `permission_matches(granted, required) -> bool` | `src/core/permissions.py` | 已授予码、所需码 | 精确相等或 `资源:*` 成立 |
| `has_permission(codes, required) -> bool` | 同上 | 权限码集合、所需码 | 任一匹配即真 |
| `is_protected_permission(code) -> bool` | 同上 | 权限码 | 是否属于受保护权限 |
| `BizException(code, message, status_code=200)` | `src/core/exceptions.py` | 业务码、消息、HTTP 状态 | 异常处理器按 `status_code` 返回 |
| `get_current_user(token, db) -> User` | `src/core/deps.py` | Bearer token、会话 | 无效/禁用抛 40100/40101 |
| `require_permission(required) -> 依赖` | 同上 | 所需权限码 | 返回依赖函数，校验通过返回 User |
| `ensure_permission(user, db, required) -> None` | 同上 | 当前用户、会话、所需码 | 供 Service 组合校验使用，失败抛 40300 |
| `PermissionRepository.get_codes_by_user_id(user_id) -> list[str]` | `src/modules/permission/repository.py` | 用户 ID | 角色权限并集，去重 |
| `PermissionRepository.count_role_references(permission_id) -> int` | 同上 | 权限 ID | 被角色引用数量 |
| `Role.is_system` / `Permission.is_system` | 模型 | —— | 布尔字段，默认 False |

---

### Task 1: 权限目录与匹配规则

**Files:**
- Create: `src/core/permission_catalog.py`
- Create: `src/core/permissions.py`
- Test: `test/test_permissions_unit.py`

**Interfaces:**
- Consumes: 无。
- Produces: `PERMISSION_DEFS`、`LEGACY_WILDCARD_DEFS`、`ROLE_DEFS`、`ROLE_PERMISSION_MAP`、`DEFAULT_ROLE_CODE`、`BUILTIN_ROLE_CODES`、`PROTECTED_PREFIXES`、`PROTECTED_CODES`、`permission_matches`、`has_permission`、`is_protected_permission`。

- [ ] **Step 1: 编写失败测试**

在 `test/test_permissions_unit.py` 中编写以下用例：

| 用例 | 输入 | 期望 |
|---|---|---|
| 精确匹配 | granted=`user:list`，required=`user:list` | True |
| 资源通配匹配 | granted=`agent:*`，required=`agent:delete` | True |
| 跨资源不匹配 | granted=`agent:*`，required=`user:list` | False |
| 无权限 | granted=`visitor` 空集合，required=`user:list` | False |
| 受保护前缀 | `role:list`、`permission:create`、`system:config` | True |
| 受保护精确码 | `user:assign`、`user:delete` | True |
| 非受保护 | `agent:list`、`model:update` | False |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permissions_unit.py -v`
Expected: FAIL，模块或函数不存在。

- [ ] **Step 3: 实现目录与匹配函数**

在 `permission_catalog.py` 中补齐 V3 附录 A/B 的全部精确权限、通配码、内置角色与角色权限映射；在 `permissions.py` 中实现三个函数。匹配只允许动作位通配，不允许裸 `*` 或前缀模糊匹配。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permissions_unit.py -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

`git add src/core/permission_catalog.py src/core/permissions.py test/test_permissions_unit.py`，提交信息：`新增权限目录与匹配规则`。

---

### Task 2: 错误契约与登录依赖

**Files:**
- Modify: `src/core/exceptions.py`
- Modify: `src/utils/jwt_utils.py`
- Modify: `src/core/deps.py`
- Create: `test/conftest.py`
- Test: `test/test_auth_contract.py`

**Interfaces:**
- Consumes: `BizException`、`oauth2_scheme`、`verify_jwt`、`get_db`。
- Produces: `ERR_TOKEN_INVALID=40100`、`ERR_ACCOUNT_UNAVAILABLE=40101`、`ERR_FORBIDDEN=40300`、`BizException.status_code`、重写后的 `get_current_user`；测试工厂函数 `make_user`、`auth_header`。

- [ ] **Step 1: 搭建测试夹具**

在 `test/conftest.py` 中建立临时 SQLite 文件库、异步会话与应用客户端夹具；提供创建用户、角色、权限与生成 Bearer 头的辅助函数。夹具必须覆盖 `get_db`，且不启动 MinIO 生命周期。

- [ ] **Step 2: 编写失败测试**

在 `test/test_auth_contract.py` 中编写：

| 用例 | 请求 | 期望 |
|---|---|---|
| 缺失令牌 | 无 Authorization 请求 `GET /api/v1/users/me` | HTTP 401，`code=40100`，响应体无 `detail` 字段 |
| 非法令牌 | `Bearer not-a-token` | HTTP 401，`code=40100` |
| 用户不存在 | 合法 JWT 但 sub 指向不存在用户 | HTTP 401，`code=40101` |
| 用户禁用 | 已禁用用户的合法 JWT | HTTP 401，`code=40101` |
| 业务异常不变 | 触发一个现有业务异常 | HTTP 200，业务码保持原值 |

- [ ] **Step 3: 运行测试确认失败**

Run: `pytest test/test_auth_contract.py -v`
Expected: FAIL。

- [ ] **Step 4: 实现错误契约与登录依赖**

`BizException` 增加 `status_code` 参数（默认 200），异常处理器使用该值；`oauth2_scheme` 改为不自动报错；`get_current_user` 对缺失/非法 token 抛 40100、对不存在/禁用用户抛 40101，均使用统一响应体。

- [ ] **Step 5: 运行测试确认通过**

Run: `pytest test/test_auth_contract.py -v`
Expected: 全部 PASS。

- [ ] **Step 6: 提交**

`git add` 上述文件，提交信息：`统一认证错误契约`。

---

### Task 3: 权限依赖与权限聚合查询

**Files:**
- Modify: `src/core/deps.py`
- Modify: `src/modules/permission/repository.py`
- Test: `test/test_permission_dependency.py`

**Interfaces:**
- Consumes: `get_current_user`、`has_permission`、`PermissionRepository`。
- Produces: `require_permission`、`ensure_permission`、`get_codes_by_user_id`。

- [ ] **Step 1: 编写失败测试**

在 `test/test_permission_dependency.py` 中编写。测试夹具注册仅用于测试的受保护路由（不进入生产路由），避免依赖尚未改造的业务模块：

| 用例 | 身份 | 请求 | 期望 |
|---|---|---|---|
| 无权限拒绝 | 无角色用户 | 受 `user:list` 保护的测试路由 | 403，`code=40300` |
| 精确权限放行 | 角色含 `user:list` | 受 `user:list` 保护的测试路由 | 200 |
| 通配权限放行 | 角色含 `agent:*` | 受 `agent:list` 保护的测试路由 | 200 |
| 跨资源拒绝 | 角色含 `agent:*` | 受 `user:list` 保护的路由 | 403 |
| 超级管理员直通 | `is_superuser=true`、无权限记录 | 任意受保护路由 | 200 |
| 多角色并集 | 两个角色分别含两个权限 | 受任一权限保护的路由 | 200 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_dependency.py -v`
Expected: FAIL。

- [ ] **Step 3: 实现依赖与查询**

在 `PermissionRepository` 中实现用户权限码聚合（用户→用户角色→角色权限→权限码，去重）与角色引用计数；在 `deps.py` 中实现 `require_permission` 与 `ensure_permission`，后者供 Service 组合权限校验使用。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permission_dependency.py -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`新增权限校验依赖`。

---

### Task 4: 内置标识字段与迁移

**Files:**
- Modify: `src/modules/role/model.py`
- Modify: `src/modules/permission/model.py`
- Modify: `src/modules/role/schema.py`
- Modify: `src/modules/permission/schema.py`
- Modify: `alembic/env.py`
- Create: `alembic/versions/<rev>_rbac_is_system.py`
- Test: `test/test_models_metadata.py`

**Interfaces:**
- Consumes: `BaseModel`。
- Produces: `Role.is_system: bool`、`Permission.is_system: bool`；`RoleRead.is_system`、`PermissionRead.is_system`。

- [ ] **Step 1: 编写失败测试**

在 `test/test_models_metadata.py` 中断言：`Role` 与 `Permission` 均包含 `is_system` 字段；新建实例默认 False；`RoleRead`/`PermissionRead` 能序列化该字段。

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_models_metadata.py -v`
Expected: FAIL。

- [ ] **Step 3: 增加字段与迁移**

为两个模型增加布尔字段（默认 False），Schema 增加只读字段；在 `alembic/env.py` 导入当前全部模型；基于当前 head `d858feccac09` 生成迁移，确认只包含两个列的变更，并为已有行填充 False。

- [ ] **Step 4: 运行迁移与测试**

Run: `alembic upgrade head`，Expected: 成功；Run: `pytest test/test_models_metadata.py -v`，Expected: PASS。

- [ ] **Step 5: 提交**

提交信息：`新增角色权限内置标识`。

---

### Task 5: 回归与契约复核

**Files:**
- Modify: 无（仅检查）。
- Test: `test/test_permissions_unit.py`、`test/test_auth_contract.py`、`test/test_permission_dependency.py`、`test/test_models_metadata.py`

- [ ] **Step 1: 运行核心测试**

Run: `pytest test/test_permissions_unit.py test/test_auth_contract.py test/test_permission_dependency.py test/test_models_metadata.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 检查全仓库鉴权调用**

确认除 `GET /users/me` 与知识库上传外，没有业务路由仍直接使用 `get_current_user` 作为唯一保护；记录待后续模块接入的端点清单。

- [ ] **Step 3: 更新文档**

在 `docs/design/plans/` 的模块计划中保持权限码、错误码与接口名一致；本任务不修改 PRD。

- [ ] **Step 4: 提交**

提交信息：`完成 RBAC 核心鉴权`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| RBAC-FR-01/02/03/04/05 | Task 2 |
| RBAC-FR-06/07 | Task 3 |
| AC-RBAC-01/02/03/28 | Task 2 |
| AC-RBAC-06/12 | Task 3 |
| 通配与受保护判定 | Task 1 |
| 内置标识 | Task 4 |
| D-03（裸 `*` 不落库） | Task 1 |
| D-08（401 仅 token 校验） | Task 2 |

## 依赖关系

- 本计划是全部模块计划的前置依赖。
- `migration-plan.md` 使用本计划的权限目录与错误码。
- `frontend-rbac-plan.md` 使用本计划返回的 `/users/me` 权限集合契约。
