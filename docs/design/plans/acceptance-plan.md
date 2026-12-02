# Acceptance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立覆盖 RBAC 全链路的验收计划，把 V3 PRD 的 28 条 RBAC 验收标准与存量回归标准落成可执行的测试与手工检查清单。

**Architecture:** 验收分四层：权限匹配单元测试、认证/授权契约测试、全部受保护接口的权限矩阵测试、前端权限呈现与迁移幂等的手工验收。模块计划各自提供局部测试，本计划负责跨模块与端到端验收。

**Tech Stack:** pytest + pytest-asyncio + httpx（后端）；`npm run lint` + `npm run build` + 浏览器手工验收（前端，仓库暂无测试运行器）。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（第 4 章、第 10 章、附录 A/C）

---

## Global Constraints

- 验收基线：V3 的 AC-RBAC-01 ~ AC-RBAC-28 与 AC-REG-01 ~ AC-REG-07。
- 身份矩阵：匿名、visitor、operator、admin 角色（非 superuser）、superuser。
- 错误契约：401/40100、401/40101、403/40300；业务异常仍为 HTTP 200。
- 权限码：53 个精确码 + 5 个资源通配码；裸 `*` 不落库。
- SQLite 未启用外键级联，删除用户/角色必须验证应用层清理。
- 前端暂无测试运行器；验收以 lint、build 与浏览器手工检查为准。
- 本计划不包含实现代码。

## Review Focus

1. 匿名访问全部受保护接口必须返回统一 401，而不是框架默认 `detail`。
2. 禁用或删除用户后，旧 token 的下一次请求必须立即失效。
3. 最后一名启用超级管理员与最后一名启用 admin 角色持有者，不能通过删除、禁用或改角色任一入口消失。
4. 非超级管理员不能通过 `user:assign` 或 `role:assign` 获得受保护权限。
5. 前端直达无权限路由、菜单隐藏、按钮隐藏、403 后刷新权限必须同时成立。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 新建 | `test/test_acceptance_auth.py` | 匿名/非法令牌/禁用用户契约 |
| 新建 | `test/test_acceptance_matrix.py` | 五身份 × 全部接口的权限矩阵 |
| 扩展 | `test/test_user_management.py` | 用户、默认角色、最后管理员 |
| 扩展 | `test/test_role_management.py` | 角色删除、防提权 |
| 扩展 | `test/test_permission_management.py` | 权限码、引用保护 |
| 扩展 | `test/test_rbac_seed.py` | 种子幂等与存量回填 |
| 扩展 | `docs/design/ui/` | 前端手工验收记录（截图与清单） |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `client` | `test/conftest.py` | —— | 覆盖 `get_db` 的异步 HTTP 客户端 |
| `db` | 同上 | —— | 临时 SQLite 会话 |
| `make_user` | 同上 | 用户名、权限、superuser | 带角色与权限的测试用户 |
| `auth_header` | 同上 | 用户 | Bearer 请求头 |
| `PERMISSION_MATRIX` | 本计划 | —— | 身份 × 接口 × 期望状态 |
| 手工验收清单 | 本计划 Task 6 | —— | AC-RBAC-18 ~ 23 的浏览器检查 |

---

### Task 1: 验收基线与矩阵

**Files:**
- Modify: `docs/design/plans/acceptance-plan.md`
- Test: 无

**Interfaces:**
- Consumes: V3 第 10 章、附录 A/C。
- Produces: 可执行的验收矩阵与责任划分。

- [ ] **Step 1: 建立验收矩阵**

按附录 A 逐条列出接口、权限码、匿名期望、visitor、operator、admin、superuser、以及对应的 AC 编号。矩阵必须覆盖全部精确权限码对应的路由。

- [ ] **Step 2: 标注归属**

每条用例归属到对应模块测试文件；跨模块用例留在本计划。确认没有 AC 无归属。

- [ ] **Step 3: 提交**

提交信息：`新增 RBAC 验收矩阵`。

---

### Task 2: 认证与错误契约验收

**Files:**
- Create: `test/test_acceptance_auth.py`
- Test: 本文件

**Interfaces:**
- Consumes: `client`、`make_user`、`auth_header`。
- Produces: AC-RBAC-01/02/03/13/28 的自动化验收。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 请求 | 期望 |
|---|---|---|
| 匿名受保护接口 | 无 Authorization 访问用户/角色/权限/业务接口 | 401，40100，统一响应体，无 `detail` |
| 非法令牌 | `Bearer invalid` | 401，40100 |
| 用户不存在 | 合法 JWT，sub 不存在 | 401，40101 |
| 用户禁用 | 合法 JWT，用户被禁用 | 401，40101 |
| 业务异常 | 触发既有业务异常 | HTTP 200，业务码不变 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_acceptance_auth.py -v`
Expected: 按尚未实现项失败。

- [ ] **Step 3: 实现验收测试**

使用共享夹具与真实应用；不绕过鉴权依赖。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_acceptance_auth.py -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`新增认证错误契约验收`。

---

### Task 3: 接口权限矩阵验收

**Files:**
- Create: `test/test_acceptance_matrix.py`
- Test: 本文件

**Interfaces:**
- Consumes: `client`、`make_user`、`auth_header`、验收矩阵。
- Produces: 五身份 × 全部受保护接口的自动化验收。

- [ ] **Step 1: 编写失败测试**

对每个接口断言：

| 身份 | 期望 |
|---|---|
| 匿名 | 401 |
| visitor | 仅有 `*:list` 业务接口放行，其余 403 |
| operator | 业务查询/创建/修改/发布/上传/测试放行；删除与系统管理写接口 403 |
| admin 角色（非 superuser） | 用户/角色/权限接口按权限放行；防提权与最后管理员场景按规则拒绝 |
| superuser | 全部受保护接口放行 |

同时断言：403 请求不产生数据变化；401 请求不泄露资源存在性。

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_acceptance_matrix.py -v`
Expected: 按尚未接入的模块失败。

- [ ] **Step 3: 实现矩阵测试**

使用参数化用例；每个接口至少覆盖一个放行身份与一个拒绝身份；写操作需在请求后查询数据库确认无副作用。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_acceptance_matrix.py -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`新增接口权限矩阵验收`。

---

### Task 4: 用户与角色安全边界验收

**Files:**
- Modify: `test/test_user_management.py`
- Modify: `test/test_role_management.py`
- Test: 上述文件

**Interfaces:**
- Consumes: 模块计划已定义的 Service 行为。
- Produces: AC-RBAC-10/14/15/16/17/24/25/26/27 的自动化验收。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 创建用户省略角色 | 获得 visitor |
| 创建用户 `role_ids: []` | 40002，无用户创建 |
| 仅 `user:create` 携带角色 | 403 |
| 删除仍被引用的角色/权限 | 失败，数据不变 |
| 删除/禁用最后超级管理员 | 拒绝 |
| 移除最后 admin 角色持有者 | 拒绝 |
| 操作当前登录用户自身 | 拒绝 |
| `user:list` 查看用户详情 | 仅角色摘要，无权限明细 |
| 非超级管理员授予/回收受保护权限 | 40014 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_management.py test/test_role_management.py -v`
Expected: 按尚未实现项失败。

- [ ] **Step 3: 补齐测试与修正实现**

只修正验收暴露的问题，不扩大范围。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_user_management.py test/test_role_management.py -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`补全用户角色安全边界验收`。

---

### Task 5: 迁移与种子验收

**Files:**
- Modify: `test/test_rbac_seed.py`
- Test: 本文件

**Interfaces:**
- Consumes: `seed_rbac`、`backfill_default_role`。
- Produces: AC-REG-07 与 FR-11 的自动化验收。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 连续执行种子两次 | 角色/权限/关联数量不变 |
| admin 权限 | 持有全部权限记录 |
| operator/visitor | 不持有通配码，权限集合符合 V3 4.4 |
| 存量零角色用户 | 补 visitor；超级管理员与已有角色用户不修改 |
| 默认角色缺失 | 迁移失败并给出明确错误 |
| 迁移后管理员 | 至少保留一个启用的超级管理员 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_seed.py -v`
Expected: 按尚未实现项失败。

- [ ] **Step 3: 补齐测试**

使用临时 SQLite 库；不触碰真实 `chenguang.db`。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_rbac_seed.py -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`补全种子与迁移验收`。

---

### Task 6: 前端权限呈现手工验收

**Files:**
- Modify: `docs/design/ui/`（验收记录与截图）
- Test: 浏览器手工验收

**Interfaces:**
- Consumes: `frontend-rbac-plan.md` 的实现。
- Produces: AC-RBAC-18 ~ AC-RBAC-23 的验收记录。

- [ ] **Step 1: 准备三种视角**

使用 superuser、operator、visitor 三种视角分别登录原型或真实前端。

- [ ] **Step 2: 执行验收清单**

| AC | 检查 |
|---|---|
| 18 | visitor 不显示系统管理分组；直达 `/system/users` 显示 403 |
| 19 | operator 可见创建/编辑，不可见删除；系统管理仅三个查看入口 |
| 20 | 401 清除 token 与用户信息并跳转登录 |
| 21 | 权限变更后刷新，菜单与按钮按最新权限渲染 |
| 22 | Mock 模式全部页面可演示 |
| 23 | 仅 `agent:list` 直达 `/agents/create` 显示 403，不请求数据 |

- [ ] **Step 3: 记录证据**

保存关键页面截图与浏览器网络面板截图；在验收记录中写明视角、路径、预期与实际结果。

- [ ] **Step 4: 提交**

提交信息：`完成前端权限手工验收`。

---

### Task 7: 全量回归与签收

**Files:**
- Test: 全部后端测试

- [ ] **Step 1: 运行后端全量测试**

Run: `pytest -v`
Expected: 全部 PASS；记录通过数量。

- [ ] **Step 2: 运行前端检查**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 3: 对照 AC 清单签收**

逐条核对 AC-RBAC-01 ~ 28 与 AC-REG-01 ~ 07；未通过项必须记录原因与后续任务，不得标记完成。

- [ ] **Step 4: 提交**

提交信息：`完成 RBAC 全量验收`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| AC-RBAC-01/02/03/13/28 | Task 2 |
| AC-RBAC-04 ~ 09/12/14/15/26/27 | Task 3 |
| AC-RBAC-10/11/16/17/24/25 | Task 4 |
| AC-REG-07、FR-11 | Task 5 |
| AC-RBAC-18 ~ 23 | Task 6 |
| AC-REG-01 ~ 06 | Task 7 |
| D-01 ~ D-08 | Task 3、Task 4 |

## 依赖关系

- 依赖全部模块计划完成实现。
- `user-plan.md`、`role-plan.md`、`permission-plan.md`、`rbac-core-plan.md` 提供共享夹具与权限契约。
- 前端验收依赖 `frontend-rbac-plan.md` 的权限上下文与路由守卫。
