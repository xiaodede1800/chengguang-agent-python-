# Auth and Captcha Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 保持登录、验证码、健康检查与 API 文档匿名可用，接入统一的 401 错误契约，并保证登录失败仍使用现有业务码。

**Architecture:** `auth` 与 `captcha` 路由不声明权限依赖；登录流程继续使用验证码 + bcrypt + JWT；前端在 API 客户端统一处理 401，登录页只处理登录业务码。

**Tech Stack:** Python 3.13 + FastAPI、PyJWT、bcrypt、captcha/Pillow、fakeredis；React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（3.1、4.7、5.1、7.3、AC-REG-01）

---

## Global Constraints

- 匿名白名单：`GET /health`、`GET/POST /api/v1/captcha`、`POST /api/v1/auth/login`、`/docs`、`/openapi.json`、`/redoc`。
- 登录失败业务码保持：10002 用户不存在、10003 密码错误、10004 账号禁用；HTTP 状态保持 200。
- 40100/40101 仅用于受保护接口的 token 校验，不改变登录页交互。
- JWT 载荷保持 `sub/username/email`，有效期 30 分钟，HS256。
- 验证码 4 位字符、5 分钟过期，key 为 UUID，图片为 base64。
- 本计划不包含实现代码。

## Review Focus

1. 登录接口被误加登录依赖后，未登录用户无法登录；必须用手工请求证明匿名可达。
2. 验证码过期或错误时，登录失败必须返回验证码相关业务码，而不是 401。
3. 账号被禁用时，登录失败返回 10004，而不是 40101。
4. 登录页不得把 10002/10003/10004 当作会话过期处理，避免误跳转或清除表单。
5. 登录页不应因全局 401 处理被重定向到自身形成循环。

---

## 文件结构

| 动作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/modules/auth/api.py` | 保持登录路由匿名 |
| 修改 | `src/modules/auth/service.py` | 保留登录失败业务码；确认禁用用户分支 |
| 修改 | `src/modules/captcha/api.py` | 保持验证码路由匿名 |
| 修改 | `app/src/pages/Login.tsx` | 登录失败提示按业务码展示 |
| 修改 | `app/src/components/AuthGuard.tsx` | 无 token 重定向；不吞掉登录页 |
| 新建 | `test/test_auth_flow.py` | 匿名白名单与登录失败码测试 |

---

## 接口约定

| 名称 | 位置 | 输入 | 输出/语义 |
|---|---|---|---|
| `AuthService.login(data)` | `src/modules/auth/service.py` | 用户名/密码/验证码 | TokenResponse；失败抛现有业务码 |
| `CaptchaService.verify_captcha(data)` | `src/modules/captcha/service.py` | key/code | 失败抛验证码业务码 |
| `tokenStorage` | `app/src/services/api/client.ts` | —— | token 读写与清除 |
| 401 处理 | 同上 | HTTP 401 | 清除 token 与 `localStorage.user`，跳转 `/login` |

---

### Task 1: 匿名白名单与登录链路回归

**Files:**
- Modify: `src/modules/auth/api.py`、`src/modules/captcha/api.py`
- Test: `test/test_auth_flow.py`

**Interfaces:**
- Consumes: 现有 `AuthService`、`CaptchaService`。
- Produces: 匿名可访问的登录/验证码契约。

- [ ] **Step 1: 编写失败测试**

在 `test/test_auth_flow.py` 中断言：无 Authorization 时 `GET /api/v1/captcha`、`POST /api/v1/auth/login`、`GET /health` 不被 401 拦截；`GET /api/v1/users/me` 仍返回 401（证明白名单边界存在）。

- [ ] **Step 2: 运行测试确认现状**

Run: `pytest test/test_auth_flow.py -v`
Expected: 登录/验证码用例通过；受保护接口用例在核心鉴权完成后通过。

- [ ] **Step 3: 检查并修正路由依赖**

确认 auth/captcha 路由没有任何 `Depends(require_permission)` 或 `Depends(get_current_user)`；如被误加，移除。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_auth_flow.py -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`确认认证接口匿名白名单`。

---

### Task 2: 登录失败业务码

**Files:**
- Modify: `src/modules/auth/service.py`
- Test: `test/test_auth_flow.py`

**Interfaces:**
- Consumes: `UserRepository`、`verify_password`、`CaptchaService`。
- Produces: 10002/10003/10004 业务码契约。

- [ ] **Step 1: 编写失败测试**

在 `test/test_auth_flow.py` 中增加：用户不存在返回 10002；密码错误返回 10003；账号禁用返回 10004；三者 HTTP 状态均为 200，且响应体为统一结构。

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_auth_flow.py -k login_error -v`
Expected: 按现有实现可能部分失败。

- [ ] **Step 3: 修正业务码**

确保登录流程在任何分支都不抛 401；禁用用户在密码校验前或后返回 10004，且不签发 token。

- [ ] **Step 4: 运行测试**

Run: `pytest test/test_auth_flow.py -v`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

提交信息：`统一登录失败业务码`。

---

### Task 3: 登录页与路由守卫

**Files:**
- Modify: `app/src/pages/Login.tsx`
- Modify: `app/src/components/AuthGuard.tsx`

**Interfaces:**
- Consumes: `tokenStorage`、`authService.login`。
- Produces: 登录失败提示与无 token 重定向行为。

> API 客户端的 401 清理逻辑由 `frontend-rbac-plan.md` 统一负责，本计划不重复修改 `client.ts`。

- [ ] **Step 1: 登录页错误展示**

登录页对 10002/10003/10004 显示后端返回的 message；不得把登录失败当作会话过期处理，也不得清除用户正在输入的表单。

- [ ] **Step 2: 守卫行为**

`AuthGuard` 仅判断 token 是否存在：无 token 重定向 `/login`；不得在 `/login` 路径上再次触发重定向；权限控制由 `PermissionProvider` 接管。

- [ ] **Step 3: 验证构建**

Run: `cd app && npm run lint`，Expected: 无错误；Run: `npm run build`，Expected: 构建成功。

- [ ] **Step 4: 手工回归**

在浏览器中验证：错误验证码、错误密码、禁用账号三种提示；未登录访问受保护页跳转登录；登录页不出现循环跳转。

- [ ] **Step 5: 提交**

提交信息：`统一登录页错误提示与守卫`。

---

## 验收映射

| PRD 条目 | 覆盖任务 |
|---|---|
| RBAC-FR-01/03/04 | Task 1、Task 2 |
| FR-09-4（登录失败沿用 10002/10003/10004） | Task 2 |
| AC-REG-01 | Task 1、Task 3 |
| D-08 | Task 2 |

## 依赖关系

- 依赖 `rbac-core-plan.md` 的错误契约。
- `/users/me` 的返回与权限集合由 `user-plan.md` 负责。
