# Knowledge Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为知识库模块全部接口接入统一鉴权，区分查看、创建、修改、删除、上传与检索测试权限，并保持 MinIO 上传能力与既有业务流程不变。

**Architecture:** API 层声明 `knowledge:*` 权限；上传接口从“仅登录”改为 `knowledge:upload`；检索测试使用 `knowledge:test`；文档与分段删除统一使用 `knowledge:delete`；前端按权限控制上传、重试、编辑、删除与测试入口。

**Tech Stack:** Python 3.13 + FastAPI、SQLAlchemy 2.0 async、Pydantic v2、MinIO SDK、pytest；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（3.7、5.8、附录 A/C）

---

## Global Constraints

- 知识库接口权限：`knowledge:list`、`knowledge:create`、`knowledge:update`、`knowledge:delete`、`knowledge:upload`、`knowledge:test`。
- 全部 GET（知识库、文档、分段、文档分段）使用 `knowledge:list`。
- 文档上传使用 `knowledge:upload`，不得复用 `knowledge:update`。
- 配置更新、分段编辑、文档重试使用 `knowledge:update`。
- 知识库、文档、分段删除使用 `knowledge:delete`。
- 检索测试使用 `knowledge:test`。
- MinIO 不可用时上传返回明确错误，不得影响其他接口。
- 本计划不包含实现代码。

## Review Focus

1. 仅有 `knowledge:list` 的用户不能上传文档、重试处理或编辑分段。
2. 上传接口必须使用 `knowledge:upload`，不能因为“也是更新知识库”而放行 `knowledge:update`。
3. 删除文档或分段必须使用 `knowledge:delete`，不能复用 `knowledge:update`。
4. MinIO 不可用时上传失败但不得删除已存在的文档记录或产生半成品。
5. 检索测试失败不得修改知识库、文档或分段数据。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/knowledge/api.py` | 全部路由的权限依赖；上传改为 `knowledge:upload` |
| 新建 | `test/test_knowledge_permissions.py` | 知识库权限矩阵与上传/检索测试 |
| 修改 | `app/src/pages/knowledge/List.tsx` | 新建/删除入口权限 |
| 修改 | `app/src/pages/knowledge/Create.tsx` | 保存按钮权限 |
| 修改 | `app/src/pages/knowledge/Detail.tsx` | 上传、重试、删除、编辑入口权限 |
| 修改 | `app/src/pages/knowledge/Documents.tsx` | 上传、重试、查看分段权限 |
| 修改 | `app/src/pages/knowledge/Segments.tsx` | 编辑/删除分段权限 |
| 修改 | `app/src/pages/knowledge/Test.tsx` | 检索测试按钮与路由权限 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `GET /knowledge-bases/**` | `src/modules/knowledge/api.py` | —— | 受 `knowledge:list` 保护 |
| `POST /knowledge-bases` | 同上 | 创建请求 | 受 `knowledge:create` 保护 |
| `PUT /knowledge-bases/{id}`、`/config`、`/segments/{seg_id}` | 同上 | 更新请求 | 受 `knowledge:update` 保护 |
| `POST /knowledge-bases/{id}/documents/{doc_id}/retry` | 同上 | —— | 受 `knowledge:update` 保护 |
| `DELETE /knowledge-bases/{id}`、`/documents/{doc_id}`、`/segments/{seg_id}` | 同上 | —— | 受 `knowledge:delete` 保护 |
| `POST /knowledge-bases/{id}/documents` | 同上 | 文件 | 受 `knowledge:upload` 保护 |
| `POST /knowledge-bases/{id}/retrieval-test` | 同上 | 检索请求 | 受 `knowledge:test` 保护 |

---

### Task 1: 读、写、删接口鉴权

**Files:**
- Modify: `src/modules/knowledge/api.py`
- Test: `test/test_knowledge_permissions.py`

**Interfaces:**
- Consumes: `require_permission`。
- Produces: 除上传与检索测试外的全部知识库路由权限声明。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 所需权限 | 无权限期望 |
|---|---|---|
| 知识库/文档/分段的全部 GET | `knowledge:list` | 403 |
| `POST /knowledge-bases` | `knowledge:create` | 403 |
| `PUT /knowledge-bases/{id}`、`/config`、`/segments/{seg_id}` | `knowledge:update` | 403 |
| `POST .../retry` | `knowledge:update` | 403 |
| `DELETE /knowledge-bases/{id}`、`/documents/{doc_id}`、`/segments/{seg_id}` | `knowledge:delete` | 403 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_knowledge_permissions.py -k crud -v`
Expected: FAIL。

- [ ] **Step 3: 接入依赖**

为每个路由添加对应 `require_permission`；保持请求与响应结构不变。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_knowledge_permissions.py -k crud -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`接入知识库读写删接口鉴权`。

---

### Task 2: 上传与检索测试权限

**Files:**
- Modify: `src/modules/knowledge/api.py`
- Test: `test/test_knowledge_permissions.py`

**Interfaces:**
- Consumes: `require_permission`、现有上传服务与检索服务。
- Produces: 上传 `knowledge:upload`、检索测试 `knowledge:test` 的权限行为。

- [ ] **Step 1: 编写失败测试**

用例表：

| 请求 | 身份 | 期望 |
|---|---|---|
| `POST .../documents` | 仅 `knowledge:update` | 403 |
| `POST .../documents` | `knowledge:upload` | 到达业务层（MinIO 可用时成功） |
| `POST .../retrieval-test` | 仅 `knowledge:list` | 403 |
| `POST .../retrieval-test` | `knowledge:test` | 200 或业务结果 |

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_knowledge_permissions.py -k upload_or_test -v`
Expected: FAIL。

- [ ] **Step 3: 替换上传依赖并添加检索测试依赖**

上传路由移除单独使用 `get_current_user` 的依赖，改为 `require_permission("knowledge:upload")`；检索测试路由添加 `require_permission("knowledge:test")`。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_knowledge_permissions.py -k upload_or_test -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`区分知识库上传与检索测试权限`。

---

### Task 3: 前端知识库页面

**Files:**
- Modify: `app/src/pages/knowledge/List.tsx`
- Modify: `app/src/pages/knowledge/Create.tsx`
- Modify: `app/src/pages/knowledge/Detail.tsx`
- Modify: `app/src/pages/knowledge/Documents.tsx`
- Modify: `app/src/pages/knowledge/Segments.tsx`
- Modify: `app/src/pages/knowledge/Test.tsx`

**Interfaces:**
- Consumes: `usePermissions`、`Can`。
- Produces: 创建、上传、重试、编辑、删除、检索测试按钮的权限控制。

- [ ] **Step 1: 列表与创建页**

新建使用 `knowledge:create`；列表删除使用 `knowledge:delete`；创建页保存使用 `knowledge:create`。

- [ ] **Step 2: 详情、文档与分段页**

上传使用 `knowledge:upload`；重试与分段编辑使用 `knowledge:update`；删除知识库/文档/分段使用 `knowledge:delete`；查看分段使用 `knowledge:list`。

- [ ] **Step 3: 检索测试页**

检索按钮与路由使用 `knowledge:test`；无权限时显示 403 页面或隐藏入口。

- [ ] **Step 4: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 5: 手工验收**

用 visitor/operator/admin 检查按钮差异；MinIO 未启动时上传失败提示明确；检索测试不修改数据。

- [ ] **Step 6: 提交**

提交信息：`知识库页面接入权限控制`。

---

### Task 4: 模块回归

- [ ] **Step 1: 运行知识库测试**

Run: `pytest test/test_knowledge_permissions.py -v`
Expected: 全部 PASS。

- [ ] **Step 2: 回归既有知识库流程**

验证创建、文档上传、文档列表、分段查看/编辑/删除、检索测试；确认 MinIO 可用时上传仍正常。

- [ ] **Step 3: 提交**

提交信息：`完成知识库模块 RBAC 接入`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| KB-01 ~ KB-06 | Task 1–3 |
| AC-RBAC-06/07 | Task 1 |
| 附录 A 知识库权限矩阵 | Task 1–2 |
| AC-REG-04 | Task 4 |

## 依赖关系

- 依赖 `rbac-core-plan.md`。
- 前端依赖 `frontend-rbac-plan.md` 的 `Can`/`usePermissions` 与路由守卫。
- MinIO 部署方式见 V3 第 2.4 节，本计划不改变启动策略。
