# Data Migration and Seed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 以幂等方式补齐 RBAC 种子数据（角色、权限、角色权限映射、默认角色配置），并为存量零角色用户补默认角色。

**Architecture:** 静态权限目录由 `permission_catalog.py` 提供；`src/infra/rbac_seed.py` 负责按 code 幂等 upsert 与回填；根目录 `rbac_migrate.py` 提供命令行入口；`bootstrap_db.py` 与 `init_data.py` 在数据库就绪后调用。

**Tech Stack:** Python 3.13、SQLAlchemy 2.0 async、Alembic、pytest。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（3.6、4.4、6.4、11 章、FR-11）

---

## Global Constraints

- 种子必须幂等：重复执行不产生重复角色、权限或角色权限关联。
- 角色：`admin`、`operator`、`visitor`；权限：53 个精确码 + 5 个资源通配码。
- admin 持有权限表中的全部记录（含通配码与精确码）；operator/visitor 只持有精确码。
- 默认配置写入 `rbac.default_role_code = visitor`。
- 存量回填：仅对“启用、非超级管理员、零角色”的用户分配默认角色，并输出数量日志。
- 迁移不得删除既有自定义角色、权限或用户角色关系。
- 迁移完成后至少保留一个启用的超级管理员；若不存在则中止并报错。
- 本计划不包含实现代码。

## Review Focus

1. 连续执行两次种子，角色/权限/关联数量不变。
2. 存量普通零角色用户被补 visitor；超级管理员与已有多角色用户不被修改。
3. admin 角色拥有全部记录；operator/visitor 不获得通配码。
4. 已有自定义角色或权限不被删除或覆盖 code。
5. 若迁移前不存在启用的超级管理员，迁移必须失败并给出明确提示，而不是静默继续。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 新建 | `src/infra/rbac_seed.py` | 幂等 upsert、角色权限映射、默认角色回填 |
| 新建 | `rbac_migrate.py` | 命令行入口：打开会话、执行种子、提交 |
| 修改 | `bootstrap_db.py` | 数据库就绪后调用 `rbac_migrate.py` |
| 修改 | `init_data.py` | 初始化数据后调用 `seed_rbac` |
| 新建 | `test/test_rbac_seed.py` | 幂等、回填、角色映射测试 |
| 修改 | `src/core/permission_catalog.py` | 由核心计划提供；本计划只消费 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `seed_rbac(db)` | `src/infra/rbac_seed.py` | AsyncSession | 幂等写入角色/权限/映射/默认配置 |
| `backfill_default_role(db)` | 同上 | AsyncSession | 返回补角色用户数 |
| `DEFAULT_ROLE_CODE` | `src/core/permission_catalog.py` | —— | `visitor` |
| `rbac_migrate.py` | 根目录 | 无参数 | 执行迁移并打印统计 |
| `bootstrap_db.py` | 根目录 | —— | 在迁移/建库完成后调用 rbac_migrate |

---

### Task 1: 角色与权限 upsert

**Files:**
- Create: `src/infra/rbac_seed.py`
- Test: `test/test_rbac_seed.py`

**Interfaces:**
- Consumes: `PERMISSION_DEFS`、`LEGACY_WILDCARD_DEFS`、`ROLE_DEFS`、`BUILTIN_ROLE_CODES`。
- Produces: `seed_rbac(db)` 的角色/权限 upsert 行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 空库执行一次 | 3 个内置角色、全部精确权限与 5 个通配权限存在 |
| 连续执行两次 | 角色/权限数量不变，无重复 code |
| 已有自定义角色 | 保留，不被删除或改名 |
| 已有同名权限但名称不同 | 按 code 更新名称/描述，不新增 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_seed.py -k upsert -v`
Expected: FAIL。

- [ ] **Step 3: 实现 upsert**

按 code 查询后更新或插入；内置角色/权限设置 `is_system=true`；不删除任何未在目录中的记录。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_rbac_seed.py -k upsert -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现 RBAC 角色权限幂等种子`。

---

### Task 2: 角色权限映射

**Files:**
- Modify: `src/infra/rbac_seed.py`
- Test: `test/test_rbac_seed.py`

**Interfaces:**
- Consumes: `ROLE_PERMISSION_MAP`、权限表。
- Produces: admin/operator/visitor 的权限关联。

- [ ] **Step 1: 编写失败测试**

用例表：

| 角色 | 期望 |
|---|---|
| admin | 持有全部权限记录（含通配码） |
| operator | 持有 V3 4.4 定义的精确权限，不含 `user:delete`、`user:assign`、`role:*` 管理类 |
| visitor | 只持有 6 个业务只读权限 |
| 重复执行 | 关联数量不变 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_seed.py -k mapping -v`
Expected: FAIL。

- [ ] **Step 3: 实现映射**

内置角色的权限关联采用确定性替换：先清理该角色既有 `role_permissions`，再按定义插入；不触碰自定义角色。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_rbac_seed.py -k mapping -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现内置角色权限映射`。

---

### Task 3: 默认配置与存量回填

**Files:**
- Modify: `src/infra/rbac_seed.py`
- Test: `test/test_rbac_seed.py`

**Interfaces:**
- Consumes: `DEFAULT_ROLE_CODE`、`SystemSetting`、`User`、`user_roles`。
- Produces: `backfill_default_role(db) -> int`。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用户 | 期望 |
|---|---|
| 启用、普通、零角色 | 补 visitor |
| 启用、普通、已有角色 | 不修改 |
| 禁用、普通、零角色 | 不补 |
| 超级管理员、零角色 | 不补 |
| 重复执行 | 第二次返回 0，关联不重复 |
| 默认角色不存在 | 抛明确业务错误，不产生裸用户 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_seed.py -k backfill -v`
Expected: FAIL。

- [ ] **Step 3: 实现默认配置与回填**

写入默认配置键；按条件查询零角色用户，批量插入 `user_roles`；返回补角色数量；若默认角色不存在则中止。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_rbac_seed.py -k backfill -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现默认角色配置与存量回填`。

---

### Task 4: 命令行入口与启动集成

**Files:**
- Create: `rbac_migrate.py`
- Modify: `bootstrap_db.py`
- Modify: `init_data.py`

**Interfaces:**
- Consumes: `seed_rbac`、`backfill_default_role`、`AsyncSessionLocal`。
- Produces: 可重复执行的迁移命令；启动时自动执行。

- [ ] **Step 1: 创建命令行入口**

`rbac_migrate.py` 打开会话，依次执行种子与回填，提交并打印角色/权限/关联/回填数量；异常时回滚并非零退出。

- [ ] **Step 2: 接入 bootstrap_db**

在数据库建表/迁移/stamp 成功的每条分支后，统一执行 `rbac_migrate.py`；执行失败则数据库初始化失败并提示。

- [ ] **Step 3: 接入 init_data**

在种子用户创建后调用 `seed_rbac` 与 `backfill_default_role`，保证全新库与存量库行为一致。

- [ ] **Step 4: 验证命令**

Run: `python rbac_migrate.py` 两次，Expected: 第二次数量不增长；Run: `pytest test/test_rbac_seed.py -v`，Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入 RBAC 数据迁移入口`。

---

### Task 5: 迁移回归与文档

- [ ] **Step 1: 运行种子测试**

Run: `pytest test/test_rbac_seed.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 全库迁移验证**

在备份的 `chenguang.db` 副本上执行 `python rbac_migrate.py`，检查：3 个内置角色、53+5 权限、默认配置、零角色用户回填、至少一个启用超级管理员。

- [ ] **Step 3: 记录执行顺序**

在计划目录说明：先执行核心 `is_system` 迁移，再执行系统配置 `system_settings` 迁移，最后执行数据迁移脚本。

- [ ] **Step 4: 提交**

提交信息：`完成 RBAC 数据迁移与种子`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| FR-11-1 ~ FR-11-6 | Task 1–4 |
| RBAC-FR-13 | Task 3 |
| 6.4 迁移与种子 | Task 1–4 |
| AC-REG-07 | Task 5 |
| D-04（精确码与通配码并存） | Task 1–2 |

## 依赖关系

- 依赖 `rbac-core-plan.md` 的权限目录与 `is_system` 迁移。
- 依赖 `system-plan.md` 的 `system_settings` 表。
- `user-plan.md` 依赖本计划的默认角色与回填结果。
