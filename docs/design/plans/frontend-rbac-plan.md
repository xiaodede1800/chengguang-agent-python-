# Frontend Permissions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在前端建立统一的权限上下文，按权限过滤菜单、控制路由与按钮，并统一处理 401/403 与 Mock 模式。

**Architecture:** 登录后调用 `/users/me` 建立权限上下文；纯函数负责精确/通配匹配；`RequirePermission` 控制路由，`Can` 控制按钮，`DashboardLayout` 过滤菜单；API 客户端在 401 时清理会话、403 时触发权限刷新。

**Tech Stack:** React 19 + TypeScript 5.9、Vite 7、React Router v7、shadcn/Radix；仓库暂无前端测试运行器，使用 lint、build 与手工验收。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（第 8 章、附录 C、AC-RBAC-18 ~ AC-RBAC-23）

---

## Global Constraints

- 权限匹配：精确码、`资源:*`、超级管理员 `*`；语义必须与服务端一致。
- `/users/me` 返回：用户基本信息、`is_superuser`、角色摘要、权限码集合。
- 401：清除 token 与 `localStorage.user`，跳转 `/login`。
- 403：提示无权限并重新拉取 `/users/me`；不得渲染目标页面数据。
- `VITE_USE_MOCK` 仅在显式为 `'false'` 时关闭 Mock；Mock 模式必须返回演示权限，保证全部页面可演示。
- 路由必须逐条声明权限，禁止仅按路径前缀放行。
- 不新增前端测试运行器或状态管理库。
- 本计划不包含实现代码。

## Review Focus

1. visitor 直接访问 `/system/users` 必须渲染 403 页面且不发起用户列表请求。
2. 权限被管理员修改后，用户刷新页面或收到 403 时必须重新拉取 `/users/me`。
3. 401 必须同时清除 token 与本地用户信息，避免残留权限。
4. 刷新页面后权限上下文可恢复；`/users/me` 失败时按未登录处理。
5. Mock 模式下全部页面可演示，且不受真实权限集合限制。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 新建 | `app/src/lib/permissions.ts` | 精确/通配匹配纯函数 |
| 新建 | `app/src/contexts/PermissionContext.tsx` | 权限上下文、刷新、`hasPermission` |
| 新建 | `app/src/components/RequirePermission.tsx` | 路由级权限守卫 |
| 新建 | `app/src/components/Can.tsx` | 按钮级权限渲染 |
| 新建 | `app/src/pages/Forbidden.tsx` | 403 页面 |
| 修改 | `app/src/services/api/auth.ts` | `MeRole`、`MeResponse`、`getMe` |
| 修改 | `app/src/services/mock/auth.ts` | Mock `getMe` 与演示权限 |
| 修改 | `app/src/services/auth.ts` | 导出新类型 |
| 修改 | `app/src/services/api/client.ts` | 401 清理、403 事件 |
| 修改 | `app/src/components/AuthGuard.tsx` | 保持登录守卫，配合权限上下文 |
| 修改 | `app/src/App.tsx` | Provider 与逐路由权限包装 |
| 修改 | `app/src/layouts/DashboardLayout.tsx` | 菜单按权限过滤 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `MeRole` | `app/src/services/api/auth.ts` | —— | id、code、name |
| `MeResponse` | 同上 | —— | 用户信息、is_superuser、roles、permissions |
| `authService.getMe()` | 同上 / mock | —— | `MeResponse` |
| `permissionMatches(granted, required)` | `app/src/lib/permissions.ts` | 已授予码、所需码 | 精确或 `资源:*` |
| `hasPermission(permissions, required)` | 同上 | 权限集合、所需码 | 含 `*` 或任一匹配 |
| `PermissionProvider` | `app/src/contexts/PermissionContext.tsx` | children | 提供权限上下文 |
| `usePermissions()` | 同上 | —— | `{ me, permissions, loading, hasPermission, refresh }` |
| `RequirePermission` | `app/src/components/RequirePermission.tsx` | `code`、children | 无权限渲染 403 |
| `Can` | `app/src/components/Can.tsx` | `code`、children | 无权限渲染 null |
| `Forbidden` | `app/src/pages/Forbidden.tsx` | —— | 403 页面，支持刷新权限 |

---

### Task 1: 权限类型、服务、上下文与客户端契约

**Files:**
- Modify: `app/src/services/api/auth.ts`
- Modify: `app/src/services/mock/auth.ts`
- Modify: `app/src/services/auth.ts`
- Create: `app/src/lib/permissions.ts`
- Create: `app/src/contexts/PermissionContext.tsx`
- Modify: `app/src/services/api/client.ts`

**Interfaces:**
- Consumes: `apiClient`、`tokenStorage`、`USE_MOCK`。
- Produces: `MeResponse`、`getMe`、匹配纯函数、权限上下文、401/403 行为。

- [ ] **Step 1: 增加 `getMe` 与类型**

在 API 服务中定义 `MeRole`、`MeResponse`，使用现有客户端请求 `/users/me`；Mock 服务返回演示用户与权限集合（建议 `permissions: ["*"]`），保证所有页面可演示。

- [ ] **Step 2: 实现匹配纯函数**

`permissions.ts` 支持精确、`资源:*`、`*`；不得实现前缀模糊匹配。

- [ ] **Step 3: 实现权限上下文**

挂载时若存在 token 则拉取 `/users/me`；提供 `loading`、`me`、`permissions`、`hasPermission`、`refresh`；监听 `permission-denied` 事件触发刷新；失败时按未登录处理。

- [ ] **Step 4: 客户端 401/403**

401 清除 token 与 `localStorage.user` 后跳转登录；403 读取 message、派发 `permission-denied` 事件并抛出可展示错误；业务码处理保持现状。

- [ ] **Step 5: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 6: 提交**

提交信息：`新增前端权限上下文与服务`。

---

### Task 2: 路由守卫与 403 页面

**Files:**
- Create: `app/src/components/RequirePermission.tsx`
- Create: `app/src/pages/Forbidden.tsx`
- Modify: `app/src/App.tsx`

**Interfaces:**
- Consumes: `usePermissions`、`Forbidden`。
- Produces: 逐路由权限包装；403 页面。

- [ ] **Step 1: 实现 `RequirePermission`**

权限加载中显示轻量加载态；无权限渲染 `Forbidden`；有权限渲染 children。

- [ ] **Step 2: 实现 403 页面**

展示“无权限访问”、当前账号、返回工作台、刷新权限按钮；不得渲染目标页面组件或请求数据。

- [ ] **Step 3: 包装路由**

在 `App.tsx` 的受保护布局内加入 `PermissionProvider`；按 V3 附录 C 为每个路由包 `RequirePermission`：Agent/模型/Prompt/知识库/工具/对话/统计/系统管理各路由使用对应权限码；`/`、`/profile`、`/settings` 仅需登录。

- [ ] **Step 4: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 5: 手工验收**

visitor 直达 `/system/users`、`/agents/create`、`/knowledge/:id/test` 均显示 403；admin 正常进入。

- [ ] **Step 6: 提交**

提交信息：`新增前端路由权限守卫与 403 页面`。

---

### Task 3: 菜单过滤

**Files:**
- Modify: `app/src/layouts/DashboardLayout.tsx`

**Interfaces:**
- Consumes: `usePermissions`。
- Produces: 按权限过滤的平台菜单与系统管理子菜单。

- [ ] **Step 1: 为菜单项声明权限**

平台菜单：Agent `agent:list`、模型 `model:list` 或 `provider:list`、Prompt `prompt:list`、知识库 `knowledge:list`、工具 `tool:list`、对话 `conversation:list`、统计 `analytics:view`。系统子菜单：用户 `user:list`、角色 `role:list`、权限 `permission:list`、配置 `system:config`、API 密钥 `apikey:list`、审计 `audit:list`、告警 `alert:list`。

菜单项使用 `permissions: string[]` 表达“任一满足即可”；模型管理为 `["model:list", "provider:list"]`，其余为单元素数组。

- [ ] **Step 2: 过滤渲染**

使用 `hasPermission` 过滤；系统管理分组无可见子项时整体隐藏；面包屑仍可正常生成。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 4: 手工验收**

visitor 只看到业务只读菜单，不显示系统管理；operator 显示用户/角色/权限三个系统子项；admin 显示全部（含预留项）。

- [ ] **Step 5: 提交**

提交信息：`侧边栏菜单按权限过滤`。

---

### Task 4: 按钮级组件 `Can`

**Files:**
- Create: `app/src/components/Can.tsx`

**Interfaces:**
- Consumes: `usePermissions`。
- Produces: 通用按钮级权限组件，供各模块页面使用。

- [ ] **Step 1: 实现 `Can`**

接收 `code` 与 children；无权限返回 null；不改变按钮自身样式与交互。

- [ ] **Step 2: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 成功。

- [ ] **Step 3: 交接使用约定**

在计划中明确：各模块页面使用 `Can` 包裹创建/编辑/删除/分配/上传/发布/测试/启停按钮；模块计划负责具体页面改动。

- [ ] **Step 4: 提交**

提交信息：`新增按钮级权限组件`。

---

### Task 5: 端到端手工验收

**Files:**
- 无新增文件。

- [ ] **Step 1: 启动服务**

Run: `start.bat`，Expected: 前后端就绪。

- [ ] **Step 2: 验收 AC-RBAC-18 ~ AC-RBAC-23**

| 用例 | 操作 | 期望 |
|---|---|---|
| AC-RBAC-18 | visitor 登录 | 无系统管理分组；直达 `/system/users` 显示 403 |
| AC-RBAC-19 | operator 登录 | 业务页有创建/编辑按钮、无删除按钮；系统管理仅三个查看入口 |
| AC-RBAC-20 | 模拟 401 | 清除 token 与 user，跳转登录 |
| AC-RBAC-21 | 管理员修改角色权限后刷新 | 菜单与按钮按最新权限渲染 |
| AC-RBAC-22 | `VITE_USE_MOCK=true` 启动 | 全部页面可演示 |
| AC-RBAC-23 | 仅 `agent:list` 访问 `/agents/create` | 403 页面，不请求数据 |

- [ ] **Step 3: 检查网络请求**

用浏览器开发者工具确认：403 页面不发出目标业务请求；403 后重新请求 `/users/me`。

- [ ] **Step 4: 提交**

提交信息：`完成前端权限端到端验收`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| FR-08-1 ~ FR-08-8 | Task 1–4 |
| 8.3 路由守卫 | Task 2 |
| 8.4 菜单与按钮 | Task 3–4 |
| AC-RBAC-18 ~ AC-RBAC-23 | Task 2、Task 5 |
| D-05（逐路由声明权限） | Task 2 |
| D-07（用户接口角色摘要） | Task 1 |

## 依赖关系

- 依赖 `rbac-core-plan.md` 的 `/users/me` 契约与 401/403 响应。
- 依赖 `user-plan.md` 的 `UserMeRead` 字段。
- 各模块计划依赖本计划的 `usePermissions` 与 `Can` 完成按钮控制。
- 本计划不新增前端测试运行器；验证以 lint、build 与手工验收为准。
