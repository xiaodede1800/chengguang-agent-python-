# System Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新增系统配置模块与 `/system/settings` 接口，支持 `rbac.default_role_code` 的读写，并在前端系统配置页提供默认角色设置。

**Architecture:** 新建 `system` 模块五件套；配置以 key/value 形式存入 `system_settings` 表；Service 校验默认角色存在；API 受 `system:config` 保护；种子数据写入默认值。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、Alembic、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（3.3、4.4、5.13、6.3、7.4）

---

## Global Constraints

- 配置键固定为 `rbac.default_role_code`，默认值 `visitor`。
- `GET/PUT /api/v1/system/settings` 需要 `system:config`。
- 更新默认角色时必须引用存在的角色；角色不存在返回 40003。
- 配置变更只影响后续新建用户，不回溯。
- 默认角色不允许删除；删除保护由角色模块执行。
- 本期角色无启用/禁用状态，只校验存在。
- 本计划不包含实现代码。

## Review Focus

1. 非 `system:config` 用户访问配置接口必须 403。
2. 保存不存在的角色 code 必须失败，且原配置不变。
3. 默认角色配置缺失时，新建用户必须失败并返回 40001，而不是产生裸用户。
4. 配置接口返回值必须稳定包含 `default_role_code`。
5. 配置变更不得批量修改已有用户的角色。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 新建 | `src/modules/system/model.py` | `SystemSetting`（key/value） |
| 新建 | `src/modules/system/schema.py` | `SystemSettingsRead`、`SystemSettingsUpdate` |
| 新建 | `src/modules/system/repository.py` | 按 key 查询、upsert |
| 新建 | `src/modules/system/service.py` | 读取配置、校验并更新默认角色 |
| 新建 | `src/modules/system/api.py` | `GET/PUT /system/settings` |
| 修改 | `src/main.py` | 注册 system 路由 |
| 修改 | `alembic/env.py` | 导入 system 模型 |
| 新建 | `alembic/versions/<rev>_system_settings.py` | 创建 `system_settings` 表 |
| 新建 | `test/test_system_settings.py` | 配置读写与鉴权测试 |
| 修改 | `app/src/pages/system/Settings.tsx` | 默认角色选择与保存 |
| 修改 | `app/src/services/api/system.ts` | 配置读写接口 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `SystemSetting` | `src/modules/system/model.py` | —— | key（唯一）、value、id、时间戳 |
| `SystemSettingsRead` | `src/modules/system/schema.py` | —— | `default_role_code: str` |
| `SystemSettingsUpdate` | 同上 | `default_role_code: str` | 更新请求 |
| `SystemSettingRepository.get_value(key)` | `src/modules/system/repository.py` | key | 返回字符串或 None |
| `SystemSettingRepository.upsert(key, value) -> None` | 同上 | key、value | 插入或更新 |
| `SystemSettingService.get_settings() -> SystemSettingsRead` | `src/modules/system/service.py` | —— | 读取配置，缺失时返回默认值 |
| `SystemSettingService.update_default_role(code) -> SystemSettingsRead` | 同上 | 角色 code | 校验角色存在后保存 |
| `GET /api/v1/system/settings` | `src/modules/system/api.py` | —— | 受 `system:config` 保护 |
| `PUT /api/v1/system/settings` | 同上 | 更新请求 | 受 `system:config` 保护 |

---

### Task 1: 模型、Schema 与迁移

**Files:**
- Create: `src/modules/system/model.py`
- Create: `src/modules/system/schema.py`
- Create: `src/modules/system/repository.py`
- Modify: `alembic/env.py`
- Create: `alembic/versions/<rev>_system_settings.py`
- Test: `test/test_system_settings.py`

**Interfaces:**
- Consumes: `BaseModel`。
- Produces: `SystemSetting`、`SystemSettingsRead`、`SystemSettingsUpdate`、`get_value`、`upsert`。

- [ ] **Step 1: 编写失败测试**

断言：`SystemSetting` 表名为 `system_settings`；`key` 唯一；`SystemSettingsRead` 能序列化 `default_role_code`；`upsert` 对同一 key 连续写入只保留一行。

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_system_settings.py -k model -v`
Expected: FAIL。

- [ ] **Step 3: 实现模型与迁移**

创建模型、Schema、Repository；在 `alembic/env.py` 导入新模型；在当前 head 基础上生成迁移，确认只新增 `system_settings` 表及必要索引。

- [ ] **Step 4: 运行迁移与测试**

Run: `alembic upgrade head`，Expected: 成功；Run: `pytest test/test_system_settings.py -k model -v`，Expected: PASS。

- [ ] **Step 5: 提交**

提交信息：`新增系统配置模型与迁移`。

---

### Task 2: 配置服务

**Files:**
- Create: `src/modules/system/service.py`
- Test: `test/test_system_settings.py`

**Interfaces:**
- Consumes: `SystemSettingRepository`、`RoleRepository`、`DEFAULT_ROLE_CODE`。
- Produces: `get_settings`、`update_default_role`。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 配置为空时读取 | 返回 `visitor` |
| 更新为 operator | 保存成功，再次读取为 operator |
| 更新为不存在角色 | 40003，原值不变 |
| 更新为空字符串 | 40003 |
| 连续更新 | 只保留一行，值以最后一次为准 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_system_settings.py -k service -v`
Expected: FAIL。

- [ ] **Step 3: 实现服务**

读取时若 key 缺失返回 `DEFAULT_ROLE_CODE`；更新前按 code 查询角色，存在才 upsert；不修改任何用户角色。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_system_settings.py -k service -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`实现默认角色配置服务`。

---

### Task 3: 配置接口与鉴权

**Files:**
- Create: `src/modules/system/api.py`
- Modify: `src/main.py`
- Test: `test/test_system_settings.py`

**Interfaces:**
- Consumes: `require_permission("system:config")`。
- Produces: `GET/PUT /api/v1/system/settings`。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 身份 | 期望 |
|---|---|---|
| `GET /system/settings` | 无 `system:config` | 403 |
| `GET /system/settings` | 有 `system:config` | 200，含 default_role_code |
| `PUT /system/settings` | 无 `system:config` | 403，配置不变 |
| `PUT /system/settings` | 有 `system:config` | 200，配置更新 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_system_settings.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 实现接口并注册路由**

创建 router（prefix `/system`），注册到 `/api/v1`；两个方法均声明 `system:config`；响应使用 `ResponseSchema[SystemSettingsRead]`。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_system_settings.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`新增系统配置接口`。

---

### Task 4: 前端系统配置页

**Files:**
- Modify: `app/src/pages/system/Settings.tsx`
- Modify: `app/src/services/api/system.ts`

**Interfaces:**
- Consumes: `usePermissions`、`Can`、配置接口、角色列表接口。
- Produces: 默认角色下拉与保存。

- [ ] **Step 1: 接入配置接口**

服务层增加配置读写；页面加载时读取配置与角色列表，展示当前默认角色。

- [ ] **Step 2: 保存与权限控制**

保存按钮使用 `system:config` 控制；保存前前端只做非空校验，角色存在性以后端结果为准；保存成功刷新显示。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

超级管理员可修改并保存；operator/visitor 不显示保存入口；选择不存在角色或空值时显示后端错误。

- [ ] **Step 5: 提交**

提交信息：`系统配置页支持默认角色`。

---

### Task 5: 模块回归

- [ ] **Step 1: 运行配置模块测试**

Run: `pytest test/test_system_settings.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 验证默认角色链路**

创建新用户不指定角色，确认获得当前配置的默认角色；修改配置后创建的新用户使用新默认角色，旧用户不变。

- [ ] **Step 3: 提交**

提交信息：`完成系统配置模块`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| RBAC-FR-11 | Task 3 |
| AC-RBAC-10（默认角色来源） | Task 2、Task 5 |
| 默认角色配置校验与保护 | Task 2 |
| D-01（角色无启停） | Global Constraints |

## 依赖关系

- 依赖 `rbac-core-plan.md` 的 `require_permission` 与错误码。
- 依赖 `migration-plan.md` 写入初始配置与 `visitor` 角色。
- `user-plan.md` 通过本模块读取默认角色。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions`。
