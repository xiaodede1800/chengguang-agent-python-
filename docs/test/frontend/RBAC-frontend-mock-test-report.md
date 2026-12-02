# RBAC 前端 Mock 测试报告

| 项目 | 内容 |
|---|---|
| 测试对象 | `app/` 下 RBAC 前端模块（权限上下文、路由/菜单/按钮守卫、401/403、Mock 身份） |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md`、`docs/design/plans/rbac-core-plan.md`、`docs/design/plans/frontend-rbac-plan.md` |
| 测试类型 | Mock 单元测试 + Mock 组件测试 + 真实浏览器 Mock E2E |
| 测试日期 | 2026-12-02 |
| 测试结论 | **通过**：Vitest 29/29，浏览器 E2E 15/15 |

---

## 1. 测试范围

| 模块 | 文件 | 验证点 |
|---|---|---|
| 权限匹配 | `src/lib/permissions.ts` | 精确匹配、资源通配、跨资源拒绝、超级管理员标记 |
| 菜单过滤 | `src/lib/navigation.ts` | 平台菜单、系统菜单、任一权限满足、无权限隐藏 |
| 当前用户 | `src/services/api/auth.ts`、`src/services/mock/auth.ts` | `/users/me` 类型、Mock 身份与权限集合 |
| 权限上下文 | `src/contexts/PermissionProvider.tsx`、`usePermissions.ts` | 加载、失败清空、403 事件刷新 |
| 按钮守卫 | `src/components/Can.tsx` | 有权限渲染、无权限不渲染 |
| 路由守卫 | `src/components/RequirePermission.tsx`、`src/pages/Forbidden.tsx` | 加载骨架、403 页面、缺失权限展示 |
| 错误契约 | `src/services/api/client.ts` | 401 清 token/user、403 派发事件、成功解包 |
| 页面接入 | `src/App.tsx`、`src/layouts/DashboardLayout.tsx`、系统页 | 路由权限、菜单过滤、用户信息、按钮隐藏 |

不在本次范围：后端接口实现、真实 JWT/数据库鉴权、业务模块的完整按钮矩阵、浏览器兼容性矩阵。

---

## 2. 测试环境

| 项 | 值 |
|---|---|
| 操作系统 | Windows 11 |
| Node.js | v22.23.5 |
| npm | 10.9.9 |
| React / React DOM | 19.2 |
| Vite | 7.3.1 |
| TypeScript | 5.9.3 |
| 测试框架 | Vitest 4.1.12 |
| 组件测试 | @testing-library/react 16.3.3、@testing-library/jest-dom 6.10.0、jsdom 31 |
| E2E | Playwright 1.65.2 + Microsoft Edge（headless） |
| Vitest Pool | `vmThreads`（当前环境默认 pool 启动异常，使用 `vmThreads` 可稳定运行） |

---

## 3. Mock 身份策略

Mock 登录按用户名映射身份，写入 `localStorage.user`，`getMe()` 返回对应角色与权限：

| 用户名 | 角色 | 权限规模 | 关键权限 |
|---|---|---|---|
| `visitor` | 访客 | 6 | 仅 `provider/model/prompt/knowledge/tool/agent:list` |
| `operator` | 运营人员 | 30 | 业务查询/创建/修改/发布/上传/测试；`user:list`、`role:list`、`permission:list` |
| `admin` 及其他 | 管理员 | 全量 | `permissions = ["*"]`，`is_superuser = true` |

该策略用于在无后端环境下验证菜单、路由与按钮的权限呈现，不代表生产环境身份来源。

---

## 4. 自动化测试结果

### 4.1 汇总

| 指标 | 结果 |
|---|---|
| 测试文件 | 7 |
| 测试用例 | 29 |
| 通过 | 29 |
| 失败 | 0 |
| 执行时长 | 约 5.2s |

### 4.2 权限匹配与菜单过滤（15 例）

| 编号 | 用例 | 期望 | 结果 |
|---|---|---|---|
| P-01 | 精确匹配 | `user:list` 匹配 `user:list` | 通过 |
| P-02 | 资源通配 | `agent:*` 匹配 `agent:delete` | 通过 |
| P-03 | 跨资源拒绝 | `agent:*` 不匹配 `user:list` | 通过 |
| P-04 | 超级管理员标记 | `*` 匹配 `system:config` | 通过 |
| P-05 | 未知权限 | `role:list` 不匹配 `user:list` | 通过 |
| P-06 | 空权限集合 | 返回 false | 通过 |
| P-07 | 多权限并集 | 任一匹配返回 true | 通过 |
| P-08 | 资源通配查询 | `knowledge:*` 匹配 `knowledge:upload` | 通过 |
| P-09 | 任一权限满足 | `model:list` 满足模型菜单 | 通过 |
| P-10 | 全部不满足 | 返回 false | 通过 |
| P-11 | visitor 系统菜单 | 系统菜单为空 | 通过 |
| P-12 | visitor 平台菜单 | 仅业务只读菜单 | 通过 |
| P-13 | operator 系统菜单 | 用户/角色/权限三项 | 通过 |
| P-14 | admin 全部菜单 | 菜单数量与配置一致 | 通过 |
| P-15 | 多权限任一满足 | 模型菜单可用 | 通过 |

### 4.3 Mock 身份（4 例）

| 编号 | 用例 | 期望 | 结果 |
|---|---|---|---|
| A-01 | visitor 登录 | 访客角色，只读业务权限，无 `user:list`/`agent:create` | 通过 |
| A-02 | operator 登录 | 运营角色，含 `user:list`、`agent:create`，不含删除权限 | 通过 |
| A-03 | admin 登录 | 管理员角色，`is_superuser=true`，`["*"]` | 通过 |
| A-04 | 未知用户 | 默认管理员身份 | 通过 |

### 4.4 权限上下文（3 例）

| 编号 | 用例 | 期望 | 结果 |
|---|---|---|---|
| C-01 | 加载当前用户 | 权限加载完成后 `hasPermission` 正确 | 通过 |
| C-02 | 403 事件刷新 | 收到 `permission-denied` 后重新拉取 `/users/me` | 通过 |
| C-03 | 无 token | 不请求 `/users/me`，权限为空 | 通过 |

### 4.5 按钮与路由守卫（4 例）

| 编号 | 用例 | 期望 | 结果 |
|---|---|---|---|
| G-01 | `Can` 有权限 | 渲染 children | 通过 |
| G-02 | `Can` 无权限 | 不渲染 children | 通过 |
| G-03 | 路由有权限 | 渲染页面内容 | 通过 |
| G-04 | 路由无权限 | 渲染 403 页面，不渲染目标内容 | 通过 |

### 4.6 API 错误契约（3 例）

| 编号 | 用例 | 期望 | 结果 |
|---|---|---|---|
| E-01 | 401 | 清除 token 与 `localStorage.user`，抛出登录过期错误 | 通过 |
| E-02 | 403 | 派发 `permission-denied` 事件，抛出后端 message | 通过 |
| E-03 | 200 | 自动解包 `data` 字段 | 通过 |

---

## 5. 浏览器 Mock E2E

使用 Playwright + Edge，以 `VITE_USE_MOCK=true` 启动真实前端，分别登录三种身份：

| 编号 | 场景 | 期望 | 结果 |
|---|---|---|---|
| E2E-01 | visitor 登录 | 侧边栏不含“系统管理” | 通过 |
| E2E-02 | visitor 菜单 | 可见 Agent/模型/Prompt/知识库/工具 | 通过 |
| E2E-03 | visitor 用户区 | 显示“访客”角色 | 通过 |
| E2E-04 | visitor 直达 `/system/users` | 显示 403 页面 | 通过 |
| E2E-05 | visitor 直达 `/agents/create` | 显示 403 页面 | 通过 |
| E2E-06 | operator 登录 | 侧边栏含“系统管理” | 通过 |
| E2E-07 | operator 展开系统菜单 | 仅用户/角色/权限三项 | 通过 |
| E2E-08 | operator 系统菜单 | 不含系统配置 | 通过 |
| E2E-09 | operator 访问用户列表 | 正常加载用户管理页 | 通过 |
| E2E-10 | operator 用户列表 | 不显示“添加用户”按钮 | 通过 |
| E2E-11 | operator 访问 `/agents/create` | 允许进入，不显示 403 | 通过 |
| E2E-12 | admin 登录 | 可见对话日志、数据统计 | 通过 |
| E2E-13 | admin 系统菜单 | 可见系统配置 | 通过 |
| E2E-14 | admin 用户列表 | 显示“添加用户”按钮 | 通过 |
| E2E-15 | 全流程页面错误 | 无 `pageerror` | 通过 |

E2E 结果：**15/15 通过**。

---

## 6. 验收标准映射

| 验收项 | 验证方式 | 结果 |
|---|---|---|
| AC-RBAC-18 visitor 无系统管理入口，直达用户管理 403 | E2E-01/04 | 通过 |
| AC-RBAC-19 operator 仅三个系统查看入口，无删除/创建入口 | E2E-07/08/10 | 通过 |
| AC-RBAC-20 401 清除 token 与用户信息 | E-01 | 通过（组件级） |
| AC-RBAC-21 权限变更后刷新重新拉取 | C-02 | 通过（组件级） |
| AC-RBAC-22 Mock 模式可演示 | E2E 全流程 | 通过（核心链路） |
| AC-RBAC-23 仅有 `agent:list` 直达创建页 403 | E2E-05 | 通过 |

> AC-RBAC-20/21 未做完整浏览器跳转断言，分别由组件测试覆盖 token/user 清理与 403 刷新逻辑。

---

## 7. 执行命令与结果

| 命令 | 结果 |
|---|---|
| `npm test` | 7 个测试文件，29 个用例全部通过，约 5.2s |
| `npx tsc -b` | 0 errors |
| `npm run build`（tsc + vite） | 成功，1939 modules，约 4.6s，JS 648.96 kB / CSS 81.10 kB |
| `npm run lint` | 0 errors，24 warnings（均为 `react-hooks/exhaustive-deps` 既有警告） |

### 类型修复说明

本次除 RBAC 模块外，还修复了项目既有的 Mock 类型与页面类型不一致问题，使完整 `npm run build` 通过，主要包括：

- 统一分页类型 `PaginatedResponse<T>` 与 Mock 返回结构；
- 补齐 Analytics / Conversation / System 类型与实际 Mock 字段；
- 修正审计日志、系统设置、API Key、Provider 等 Mock 数据字段；
- 为 Agent 配置定义 `AgentConfig`，替换页面中的 `Record<string, unknown>` 访问；
- 补充 API 客户端的 `getBlob`，移除不支持的 `responseType` 选项；
- 清理未使用导入、未使用参数与显式 `any`。

RBAC 的权限判定、菜单过滤与路由行为未因类型修复发生改变，E2E 回归仍为 15/15。

---

## 8. 已知限制

1. Mock 身份按用户名硬编码；生产环境应使用后端 `/users/me` 返回的角色与权限。
2. Vitest 使用 `vmThreads`；默认 pool 在当前 Windows/Node 组合下无法启动。覆盖率工具与 `vmThreads` 不兼容，因此本报告不提供覆盖率百分比。
3. E2E 使用外部 Playwright + Edge 执行，未作为项目依赖固化；仓库内的正式自动化测试为 Vitest 套件。
4. 本次未逐一验证全部业务页面的按钮矩阵；当前覆盖系统管理页与业务列表页创建入口。
5. `npm run lint` 仍有 24 个 `react-hooks/exhaustive-deps` 警告，属于既有列表页加载函数依赖问题，不影响构建与运行。

---

## 9. 结论

RBAC 前端模块的 Mock 单元/组件测试与真实浏览器 Mock E2E 均通过：

- 权限匹配、菜单过滤、按钮守卫、路由守卫、401/403 契约、Mock 身份全部符合 V3 PRD 的前端验收口径。
- 当前实现可直接在 `VITE_USE_MOCK=true` 下演示 visitor/operator/admin 三种权限视角。
- 后续接入真实后端时，只需保证 `/users/me` 返回 `roles` 与 `permissions`，前端权限逻辑无需改动。
