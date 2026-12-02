# Provider Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为供应商模块接入统一鉴权，补齐删除前的模型引用校验，并让前端供应商页按权限呈现操作入口。

**Architecture:** API 层声明 `provider:*` 权限；Service 层负责删除前引用校验；前端通过共享权限组件控制按钮。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（5.5、附录 A）

---

## Global Constraints

- 供应商接口权限：`provider:list`、`provider:create`、`provider:update`、`provider:delete`、`provider:test`。
- 列表与详情只读接口使用 `provider:list`；测试连接使用 `provider:test`，不得复用 `provider:update`。
- 删除供应商前校验是否被模型引用；被引用时拒绝删除。
- 供应商类型保持：openai / anthropic / aliyun / azure / local / custom。
- 本计划不包含实现代码。

## Review Focus

1. 仅具备 `provider:list` 的用户不能调用测试连接接口。
2. 供应商仍被模型引用时删除必须失败。
3. 测试连接失败不应删除或修改供应商数据。
4. 列表分页与搜索行为不受鉴权改造影响。
5. 供应商删除后不得留下孤儿模型引用。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/provider/api.py` | 6 个路由的权限依赖 |
| 修改 | `src/modules/provider/service.py` | 删除前模型引用校验 |
| 修改 | `src/modules/provider/repository.py` | 供应商引用计数（或复用模型仓储） |
| 新建 | `test/test_provider_permissions.py` | 权限矩阵与删除保护测试 |
| 修改 | `app/src/pages/model/Providers.tsx` | 新建/编辑/删除/测试按钮权限 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `ProviderRepository.count_model_references(provider_id)` | `src/modules/provider/repository.py` | 供应商 ID | 引用该供应商的模型数 |
| `ProviderService.delete_provider(provider_id, actor)` | `src/modules/provider/service.py` | 供应商、操作者 | None；被引用时拒绝 |
| `POST /providers/{id}/test` | `src/modules/provider/api.py` | 供应商 ID | 受 `provider:test` 保护 |

---

### Task 1: 接口鉴权

**Files:**
- Modify: `src/modules/provider/api.py`
- Test: `test/test_provider_permissions.py`

**Interfaces:**
- Consumes: `require_permission`。
- Produces: 全部供应商路由的权限声明。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 所需权限 | 无权限期望 |
|---|---|---|
| `GET /providers`、`/providers/{id}` | `provider:list` | 403 |
| `POST /providers` | `provider:create` | 403 |
| `PUT /providers/{id}` | `provider:update` | 403 |
| `DELETE /providers/{id}` | `provider:delete` | 403 |
| `POST /providers/{id}/test` | `provider:test` | 403 |
| 测试连接失败（有权限） | `provider:test` | 供应商记录与状态不变，仅返回失败结果 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_provider_permissions.py -k api -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖**

为每个路由添加对应 `require_permission`；写操作将当前用户传给 Service（用于日志）。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_provider_permissions.py -k api -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入供应商接口鉴权`。

---

### Task 2: 删除引用校验

**Files:**
- Modify: `src/modules/provider/service.py`
- Modify: `src/modules/provider/repository.py`
- Test: `test/test_provider_permissions.py`

**Interfaces:**
- Consumes: `LLMModel.provider_id`。
- Produces: `delete_provider` 的引用保护。

- [ ] **Step 1: 编写失败测试**

用例表：

| 用例 | 期望 |
|---|---|
| 删除未被模型引用的供应商 | 成功 |
| 删除仍被模型引用的供应商 | 业务错误，供应商仍在 |
| 删除不存在供应商 | 业务错误（资源不存在） |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_provider_permissions.py -k delete -v`
Expected: FAIL。

- [ ] **Step 3: 实现引用校验**

在删除前统计该供应商下的模型数量；大于 0 时返回明确业务错误；否则删除。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_provider_permissions.py -k delete -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`供应商删除前校验模型引用`。

---

### Task 3: 前端供应商页

**Files:**
- Modify: `app/src/pages/model/Providers.tsx`

**Interfaces:**
- Consumes: `usePermissions`、`Can`。
- Produces: 新建/编辑/删除/测试按钮的权限控制。

- [ ] **Step 1: 应用按钮权限**

新建使用 `provider:create`，编辑使用 `provider:update`，删除使用 `provider:delete`，测试连接使用 `provider:test`；无权限不渲染按钮。

- [ ] **Step 2: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 3: 手工验收**

用不同角色检查按钮可见性；删除被模型引用的供应商时显示后端错误。

- [ ] **Step 4: 提交**

提交信息：`供应商页接入权限控制`。

---

### Task 4: 模块回归

- [ ] **Step 1: 运行供应商测试**

Run: `pytest test/test_provider_permissions.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有供应商 CRUD 与测试连接**

确认仅新增鉴权与删除保护，业务行为不变。

- [ ] **Step 3: 提交**

提交信息：`完成供应商模块 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| PROV-01 ~ PROV-04 | Task 1–3 |
| 附录 A 供应商权限矩阵 | Task 1 |
| AC-REG-03 | Task 4 |

## 依赖关系

- 依赖 `rbac-core-plan.md`。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions`。
- 模型模块计划与本计划共享供应商类型与页面入口。
