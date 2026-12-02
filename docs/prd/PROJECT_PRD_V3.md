# 辰光 Agent 平台 PRD（V3）

| 项目 | 内容 |
|---|---|
| 文档类型 | 产品需求文档（完整版 / 单一事实来源） |
| 版本 | V3.0 |
| 日期 | 2026-12-02 |
| 状态 | 待审核 |
| 合并来源 | [PROJECT_SPEC.md](../PROJECT_SPEC.md)（V1 项目说明书）+ [PROJECT_PRD_V2.md](PROJECT_PRD_V2.md)（RBAC 增量 PRD） |
| 本期交付重点 | RBAC 权限体系补齐 |
| 范围声明 | 本文档只定义产品需求、业务规则与验收口径，不包含实现代码；技术方案与开发计划由后续文档承接 |

---

## 0. 文档说明

### 0.1 合并原则

1. **本文档是当前唯一完整的 PRD（V3）**。V1 SPEC 提供产品与架构基线，V2 PRD 提供 RBAC 增量；两者冲突时以本文档为准。
2. **现状描述以代码为准**。V1 中"业务模块待实现""使用 MySQL/Redis"等描述已与当前代码不一致，本文已按实际运行环境与已注册接口修正。
3. **区分"存量能力"与"本期交付"**。存量能力描述系统现在能做什么；标注"本期"的内容是 RBAC 交付范围。
4. **不把实现细节写进需求**。权限码、接口、角色、验收标准写到可验收的粒度；具体代码结构由技术方案承接。

### 0.2 修订记录

| 版本 | 日期 | 说明 |
|---|---|---|
| V1.0 | 2026-09-28 | 项目说明书：架构、已实现模块、开发约定 |
| V2.0-draft | 2026-12-01 | RBAC 增量 PRD：鉴权、默认角色、前端权限、安全边界 |
| V3.0 | 2026-12-02 | 合并 V1 与 V2，形成完整 PRD（V3）；修正过时的现状描述 |

---

## 1. 产品概述

### 1.1 产品定位

辰光 Agent 平台是一个**企业级 AI Agent 管理平台**，覆盖 Agent 全生命周期管理、知识库（RAG）、Prompt 工程、模型与供应商管理、工具编排、对话日志分析与权限治理。

产品采用前后端分离架构：

- **后端**：Python 3.13 + FastAPI（异步），位于 `src/`
- **前端**：React 19 + TypeScript + Vite，位于 `app/`
- **本地运行**：SQLite + fakeredis（无需 Docker）；MySQL / Redis / MinIO 可通过 Docker 可选启用
- **数据库迁移**：Alembic

### 1.2 目标用户与角色

| 角色 | 典型用户 | 核心诉求 |
|---|---|---|
| 超级管理员 | 平台负责人 / 运维 | 全平台配置、账号与权限治理、故障处理 |
| 管理员 | 业务管理员 | 管理用户、角色、业务资源，但受超级管理员约束 |
| 运营人员 | 业务运营 / 内容运营 | 创建和维护 Agent、Prompt、知识库、工具，不能删除或管理权限 |
| 访客 | 新入职员工 / 只读用户 | 浏览业务模块，不能做任何变更 |

> 角色在系统中以"角色（Role）+ 权限码（Permission）"实现，详见第 4 章。

### 1.3 能力全景与实现状态

| 能力域 | 现状 | 本期工作 |
|---|---|---|
| 认证与验证码 | 已实现：图片验证码、登录、JWT | 统一 401/403 契约，`/me` 返回角色与权限 |
| 用户管理 | 已实现基础 CRUD、分页搜索、分配角色 | 接口鉴权、默认角色、启停、最后管理员保护 |
| 角色管理 | 已实现基础 CRUD、分配权限 | 接口鉴权、内置角色保护、引用完整性 |
| 权限管理 | 已实现基础 CRUD | 接口鉴权、权限码规范、内置权限保护 |
| 供应商 / 模型 | 后端接口与前端页面已具备基础 CRUD、连接测试 | 接入统一鉴权 |
| Prompt | 后端接口与前端页面已具备 CRUD、版本发布/回滚 | 接入统一鉴权 |
| 知识库 | 后端接口与前端页面已具备知识库 CRUD、文档上传、分段管理、检索测试 | 接入统一鉴权 |
| 工具 | 后端接口与前端页面已具备注册、启停、测试 | 接入统一鉴权 |
| Agent | 后端接口与前端页面已具备 CRUD、启停、版本发布/回滚 | 接入统一鉴权 |
| 对话日志 | 前端页面与 Mock 已就绪；后端模块未实现 | 预留权限码与菜单控制 |
| 数据统计 | 前端页面与 Mock 已就绪；后端模块未实现 | 预留权限码与菜单控制 |
| 系统扩展（API Key / 审计 / 告警） | 前端页面与 Mock 已就绪；后端模块未实现 | 预留权限码与菜单控制 |
| 系统配置 | 前端页面与 Mock 已就绪 | 新增后端配置接口 + 默认角色配置 |
| RBAC 鉴权 | **未实现**：除 `/users/me` 与知识库上传外，接口不校验登录，更不校验权限 | **本期核心** |

> 状态口径：以代码中已注册路由与已具备的能力判定；"已具备基础能力"不等于生产完备，高级运行时能力（真实模型调用、向量检索、工具真实执行、统计聚合等）仍按各自模块后续迭代完善。

### 1.4 当前问题与本期目标

| 优先级 | 问题 | 影响 |
|---|---|---|
| P0 | 绝大多数接口匿名可访问，包括创建、修改、删除用户/角色/权限 | 任何能访问服务的人都能破坏数据 |
| P0 | 没有权限码判定机制 | 登录与未登录、不同角色之间没有区别 |
| P0 | 新建用户没有角色，没有默认策略 | 新用户登录后既无权限也无引导 |
| P0 | 前端只判断"有没有 token"，菜单全量展示 | 无权限用户能看到并进入所有页面 |
| P1 | 通配权限码无匹配规则，`is_superuser` 未参与鉴权 | 权限语义不统一，存在提权空间 |
| P1 | 401/403 契约不统一，前端无法正确处理 | 错误提示与跳转行为不一致 |
| P1 | 内置角色/权限无保护，缺少最后管理员保护 | 误操作可导致系统失控 |

**本期目标**：在不改变现有 `User↔Role↔Permission` 模型的前提下，把「用户 → 角色 → 权限码」真正接入接口鉴权与前端呈现，形成完整、可验证的 RBAC 闭环。

### 1.5 术语

| 术语 | 定义 |
|---|---|
| Agent | 可配置模型、Prompt、知识库与工具的业务实体，支持版本发布与启停 |
| RAG | 检索增强生成：文档入库、分段、向量化、检索后拼接上下文 |
| 权限码 | 形如 `资源:动作` 的授权标识，如 `user:create`、`agent:publish` |
| 超级管理员 | `User.is_superuser = true`，绕过全部权限判定 |
| 默认角色 | 新建用户未显式指定角色时自动获得的角色 |
| 内置角色/权限 | 随初始化写入、用于保障系统基础可用的数据，不可删除 |

---

## 2. 总体架构

### 2.1 架构概览

```
┌───────────────────────────────────────────────┐
│ 前端 app/（React 19 + TypeScript + Vite）      │
│  页面 → services（Mock/API 切换）→ fetch      │
└──────────────────────┬────────────────────────┘
                       │ HTTP /api/v1（Bearer JWT）
┌──────────────────────▼────────────────────────┐
│ 后端 src/（FastAPI）                           │
│  中间件 → 路由 → Service → Repository → ORM   │
│  统一响应 / 异常 / 鉴权                        │
└───────┬───────────────┬───────────────┬───────┘
        │               │               │
   SQLite/MySQL    fakeredis/Redis    MinIO（可选）
```

### 2.2 技术栈

| 层 | 技术 | 说明 |
|---|---|---|
| 后端框架 | Python 3.13 + FastAPI | 异步 ASGI |
| ORM | SQLAlchemy 2.0（async） | 类型化 ORM |
| 校验 | Pydantic v2 / pydantic-settings | Schema 与配置 |
| 迁移 | Alembic | 异步迁移环境 |
| 认证 | PyJWT（HS256）+ bcrypt | JWT 30 分钟有效 |
| 验证码 | captcha + Pillow | 4 位字符图片 |
| 缓存 | fakeredis（本地）/ Redis | 验证码存储，5 分钟过期 |
| 对象存储 | MinIO（可选） | 知识库文档 |
| 日志 | Loguru | 请求日志与启动日志 |
| 前端框架 | React 19 + TypeScript 5.9 | 严格模式 |
| 构建 | Vite 7 | 开发与构建 |
| 路由 | React Router v7 | 页面路由 |
| UI | Tailwind CSS v4 + shadcn/Radix | 组件体系 |
| 图标 | Lucide React | —— |
| HTTP | 原生 fetch 封装 | 统一注入 token、处理错误 |

### 2.3 目录结构

```
chenguang-agent-platform/
├── .env / .env.example          # 后端环境变量
├── start.bat                    # 一键启动（GBK + CRLF）
├── bootstrap_db.py              # 建库/迁移/损坏重建
├── init_data.py                 # 演示数据（幂等）
├── alembic/                     # 数据库迁移
├── requirements.txt
├── src/                         # ===== 后端 =====
│   ├── main.py                  # 应用工厂、lifespan、路由注册
│   ├── core/                    # 配置、依赖、异常、日志、基类
│   ├── infra/                   # 数据库、缓存、MinIO
│   ├── middlewares/             # 请求日志
│   ├── modules/                 # 业务模块（各含五件套）
│   │   ├── auth/ captcha/ user/ role/ permission/
│   │   ├── provider/ model/ prompt/ knowledge/ tool/ agent/
│   └── utils/                   # JWT、密码
├── app/                         # ===== 前端 =====
│   ├── src/pages/               # 页面
│   ├── src/services/            # Mock/API 切换层
│   ├── src/components/ui/       # shadcn 组件
│   ├── src/layouts/             # 主布局
│   └── docs/                    # 前端设计文档
├── docs/
│   ├── PROJECT_SPEC.md          # V1 项目说明书
│   └── prd/                     # PRD（本文件与 V2 增量）
└── test/                        # pytest
```

### 2.4 运行环境与启动

| 方式 | 说明 |
|---|---|
| 一键启动 | `start.bat`：检查 Python/Node、修复虚拟环境、装依赖、建库、拉起前后端、打开浏览器 |
| 后端 | `uvicorn src.main:app --port 8080 --reload` |
| 前端 | `cd app && npm run dev`（本机策略禁用 npm.ps1 时用 `npm.cmd`） |
| 可选基础设施 | `docker compose -f docker/docker-compose.yaml up -d`（MySQL/Redis/MinIO） |
| 演示账号 | `admin` / `123456` |

本地默认不需要 Docker：

- 数据库：`sqlite+aiosqlite:///./chenguang.db`
- 缓存：fakeredis（接口与 Redis 一致）
- MinIO：未启动时启动探测快速失败并告警，不影响其他功能

### 2.5 配置

后端 `.env`（经 pydantic-settings 加载）：

```env
APP_NAME=辰光Agent
APP_ENV=dev
APP_DEBUG=true
MINIO_ENDPOINT=127.0.0.1:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=knowledge-docs
LOG_LEVEL=DEBUG
LOG_DIR=logs
```

前端 `app/.env.local`：

```env
VITE_USE_MOCK=false
VITE_API_BASE=http://localhost:8080/api/v1
```

> 代码默认值为 `/api`；`VITE_USE_MOCK` 仅在显式为 `'false'` 时关闭 Mock。

---

## 3. 核心业务流程

### 3.1 登录与身份建立

1. 前端请求 `GET /api/v1/captcha`，获得 `{key, image(base64)}`。
2. 用户提交 `{username, password, captcha_key, captcha_code}` 到 `POST /api/v1/auth/login`。
3. 后端校验验证码（Redis/fakeredis，5 分钟过期）。
4. 校验用户存在、账号启用、bcrypt 密码正确。
5. 更新 `last_login`，签发 JWT（HS256，30 分钟，载荷 `sub/username/email`）。
6. 前端保存 token，调用 `GET /api/v1/users/me` 获取用户、角色摘要、有效权限码。
7. 前端建立权限上下文，渲染菜单、路由与按钮。

### 3.2 权限判定

详见 4.1。要点：先认证（401），再超级管理员直通，再权限码匹配（精确 / `资源:*`），最后拒绝（403）。判定完全在服务端完成。

### 3.3 新建用户与默认角色

1. 管理员提交 `POST /api/v1/users`。
2. 未携带 `role_ids`：自动分配系统配置的默认角色（默认 `visitor`）。
3. 携带非空 `role_ids`：需同时具备 `user:assign`，按指定角色分配。
4. 携带空数组：视为非法创建请求，拒绝。
5. 默认角色未配置或无效：创建失败并返回明确错误，禁止产生"裸用户"。

### 3.4 角色与权限变更

- 角色权限调整：`PUT /api/v1/roles/{id}/permissions`，整体替换。
- 用户角色调整：`PUT /api/v1/users/{id}/roles`，整体替换；受最后管理员保护。
- 变更对接口调用下一次请求立即生效（服务端实时查询）。
- 前端在刷新页面或收到 403 后重新拉取 `/users/me`。

### 3.5 供应商与模型

1. 创建供应商（类型：openai / anthropic / aliyun / azure / local / custom）。
2. 测试连接（`POST /providers/{id}/test`）。
3. 在供应商下添加模型（能力、上下文长度、价格等）。
4. Prompt / Agent 引用模型。

### 3.6 Prompt 版本

1. 创建 Prompt（内容、变量定义）。
2. 发布生成版本快照（`POST /prompts/{id}/publish`）。
3. 查看版本列表（`GET /prompts/{id}/versions`）。
4. 回滚到指定版本（`POST /prompts/{id}/rollback`）。

### 3.7 知识库上传与检索

1. 创建知识库，配置分段策略与检索策略。
2. 上传文档（`POST /knowledge-bases/{id}/documents`），文件写入 MinIO，生成文档记录。
3. 文档异步处理：解析、分段、向量化；状态 pending / processing / completed / failed。
4. 失败可重试（`POST .../retry`）。
5. 分段可查看、编辑、删除。
6. 检索测试（`POST .../retrieval-test`）返回命中分段与相似度。

> MinIO 未部署时，上传能力不可用；应用启动不受影响。

### 3.8 Agent 生命周期

1. 创建 Agent：名称、类型、模型、Prompt、RAG 配置、工具列表。
2. 启停：`POST /agents/{id}/start`、`POST /agents/{id}/stop`。
3. 发布：`POST /agents/{id}/publish` 生成语义化版本快照（如 v1.0）。
4. 版本列表与回滚：`GET /agents/{id}/versions`、`POST /agents/{id}/rollback`。
5. 监控页展示调用量、成功率、耗时等指标（前端已具备）。

### 3.9 工具调用

1. 注册工具：内置 / HTTP API / 自定义函数。
2. 启用或禁用（`POST /tools/{id}/enable|disable`）。
3. 测试：提交 JSON 参数（`POST /tools/{id}/test`）。
4. Agent 配置中引用工具。

---

## 4. RBAC 权限体系（本期核心）

### 4.1 模型与判定规则

**模型关系**

```
Users ──M:N──> Roles ──M:N──> Permissions
        user_roles       role_permissions
```

**服务端判定顺序**

1. 无法解析 token、token 过期、用户不存在或已被禁用 → **401**。
2. `user.is_superuser = true` → 放行，不查权限码。
3. 汇总用户所有角色的权限码，执行匹配：
   - 精确匹配：存在 `资源:动作` → 放行；
   - 资源通配：存在 `资源:*` → 放行。
4. 均不匹配 → **403**。
5. 前端隐藏与禁用只影响体验，不构成安全边界。

> 裸 `*` 不写入数据库，仅是 `/users/me` 返回给超级管理员的展示标记；服务端放行以 `is_superuser` 为准。

### 4.2 权限码规范

| 规则 | 说明 |
|---|---|
| 格式 | `资源:动作`，全小写，冒号分隔 |
| 资源 | user / role / permission / provider / model / prompt / knowledge / tool / agent / system |
| 标准动作 | list、create、update、delete、assign、publish、execute、test、upload、toggle、config |
| 通配 | 仅允许 `资源:*`；不支持 `ag*`、`*:list`；裸 `*` 禁止创建 |
| 唯一性 | 权限码全局唯一 |
| 不可变 | 创建后 code 不可修改，只能改名称与描述 |
| 预留 | 未实现模块可先建权限码后用 |

### 4.3 权限清单

#### 4.3.1 系统管理

| 权限码 | 名称 | 覆盖接口 |
|---|---|---|
| `user:list` | 查看用户 | `GET /users/search`、`GET /users`、`GET /users/{id}`、`GET /users/{id}/roles` |
| `user:create` | 创建用户 | `POST /users` |
| `user:update` | 修改用户/状态 | `PUT /users/{id}/status`（本期新增） |
| `user:assign` | 分配用户角色 | `PUT /users/{id}/roles` |
| `user:delete` | 删除用户 | `DELETE /users/{id}` |
| `role:list` | 查看角色 | `GET /roles/`、`GET /roles/search`、`GET /roles/{id}` |
| `role:create` | 创建角色 | `POST /roles` |
| `role:update` | 修改角色 | `PUT /roles/{id}` |
| `role:delete` | 删除角色 | `DELETE /roles/{id}` |
| `role:assign` | 分配角色权限 | `PUT /roles/{id}/permissions` |
| `permission:list` | 查看权限 | `GET /permissions/`、`GET /permissions/search`、`GET /permissions/{id}` |
| `permission:create` | 创建权限 | `POST /permissions` |
| `permission:update` | 修改权限 | `PUT /permissions/{id}` |
| `permission:delete` | 删除权限 | `DELETE /permissions/{id}` |
| `system:config` | 系统配置 | `GET/PUT /system/settings`（本期新增） |

#### 4.3.2 业务模块

| 权限码 | 名称 | 覆盖接口 |
|---|---|---|
| `provider:list` | 查看供应商 | `GET /providers`、`GET /providers/{id}` |
| `provider:create` | 创建供应商 | `POST /providers` |
| `provider:update` | 修改供应商 | `PUT /providers/{id}` |
| `provider:delete` | 删除供应商 | `DELETE /providers/{id}` |
| `provider:test` | 测试连接 | `POST /providers/{id}/test` |
| `model:list` | 查看模型 | `GET /models`、`GET /models/{id}` |
| `model:create` | 添加模型 | `POST /models` |
| `model:update` | 修改模型 | `PUT /models/{id}` |
| `model:delete` | 删除模型 | `DELETE /models/{id}` |
| `model:test` | 测试模型连接 | 预留（后端接口待实现） |
| `prompt:list` | 查看 Prompt | `GET /prompts`、`GET /prompts/{id}`、`GET /prompts/{id}/versions` |
| `prompt:create` | 创建 Prompt | `POST /prompts` |
| `prompt:update` | 修改 Prompt | `PUT /prompts/{id}` |
| `prompt:delete` | 删除 Prompt | `DELETE /prompts/{id}` |
| `prompt:publish` | 发布/回滚 | `POST /prompts/{id}/publish`、`POST /prompts/{id}/rollback` |
| `knowledge:list` | 查看知识库 | 知识库/文档/分段的全部 GET |
| `knowledge:create` | 创建知识库 | `POST /knowledge-bases` |
| `knowledge:update` | 修改知识库 | `PUT /knowledge-bases/{id}`、`PUT .../config`、`PUT .../segments/{id}`、`POST .../retry` |
| `knowledge:delete` | 删除知识库内容 | `DELETE /knowledge-bases/{id}`、`DELETE .../documents/{id}`、`DELETE .../segments/{id}` |
| `knowledge:upload` | 上传文档 | `POST /knowledge-bases/{id}/documents` |
| `knowledge:test` | 检索测试 | `POST /knowledge-bases/{id}/retrieval-test` |
| `tool:list` | 查看工具 | `GET /tools`、`GET /tools/{id}` |
| `tool:create` | 注册工具 | `POST /tools` |
| `tool:update` | 修改工具 | `PUT /tools/{id}` |
| `tool:delete` | 删除工具 | `DELETE /tools/{id}` |
| `tool:toggle` | 启用/禁用 | `POST /tools/{id}/enable`、`POST /tools/{id}/disable` |
| `tool:test` | 测试工具 | `POST /tools/{id}/test` |
| `agent:list` | 查看 Agent | `GET /agents`、`GET /agents/{id}`、`GET /agents/{id}/versions` |
| `agent:create` | 创建 Agent | `POST /agents` |
| `agent:update` | 修改 Agent | `PUT /agents/{id}` |
| `agent:delete` | 删除 Agent | `DELETE /agents/{id}` |
| `agent:execute` | 启动/停止 | `POST /agents/{id}/start`、`POST /agents/{id}/stop` |
| `agent:publish` | 发布/回滚 | `POST /agents/{id}/publish`、`POST /agents/{id}/rollback` |

#### 4.3.3 预留权限码

| 权限码 | 名称 | 用途 |
|---|---|---|
| `conversation:list` | 查看对话日志 | 后端模块实现后启用 |
| `analytics:view` | 查看数据统计 | 后端模块实现后启用 |
| `apikey:list` | 查看 API 密钥 | 系统管理扩展页 |
| `audit:list` | 查看审计日志 | 系统管理扩展页 |
| `alert:list` | 查看告警规则 | 系统管理扩展页 |

> 精确码与资源通配码并存：`agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` 继续保留并生效；新种子补齐精确码；admin 角色持有全部记录。

### 4.4 内置角色与默认角色

| 角色 | 权限集合 | 定位 |
|---|---|---|
| `admin` | 全部权限码 | 日常管理员；超级管理员另行直通 |
| `operator` | 业务模块查询/创建/修改/执行/发布/上传/测试；系统管理仅 3 个 `*:list` | 不能删除业务资源、不能管理角色与权限 |
| `visitor` | 业务模块只读 | 新建用户默认角色 |

operator 精确权限：

```
agent:list/create/update/execute/publish
model:list/create/update/test
provider:list/create/update/test
prompt:list/create/update/publish
knowledge:list/create/update/upload/test
tool:list/create/update/toggle/test
user:list, role:list, permission:list
```

**默认角色（方案 c）**

| 需求 | 说明 |
|---|---|
| 配置项 | `rbac.default_role_code`，默认 `visitor` |
| 生效范围 | 仅影响配置变更后新建的用户，不回溯 |
| 创建用户 | 省略 `role_ids`（null）→ 默认角色；非空 → 指定角色 |
| 空数组 | 创建时拒绝；更新时表示清空（受最后管理员保护） |
| 配置校验 | 必须引用存在的角色 |
| 默认角色保护 | 不允许删除；先更换默认角色（本期角色无启停状态） |
| 配置缺失 | 创建失败并返回明确错误，不产生裸用户 |

### 4.5 RBAC 功能需求

| 编号 | 需求 |
|---|---|
| RBAC-FR-01 | 登录、验证码、健康检查、API 文档保持匿名 |
| RBAC-FR-02 | 其余接口必须携带有效 Bearer token |
| RBAC-FR-03 | token 无效/过期/用户不存在/禁用 → 401 |
| RBAC-FR-04 | 用户禁用后旧 token 下一次请求即失效 |
| RBAC-FR-05 | `/users/me` 返回基本信息、`is_superuser`、角色摘要、有效权限码集合 |
| RBAC-FR-06 | 每个受保护接口声明唯一权限码；无权限 403 且无副作用 |
| RBAC-FR-07 | 鉴权先于业务校验，不泄露资源是否存在 |
| RBAC-FR-08 | 创建用户默认角色、指定角色、空数组规则见 4.4 |
| RBAC-FR-09 | 用户列表/详情只返回角色摘要，不嵌套权限明细 |
| RBAC-FR-10 | 角色/权限 code 不可变；内置数据不可删除 |
| RBAC-FR-11 | 默认角色配置接口受 `system:config` 控制 |
| RBAC-FR-12 | 权限变更对接口下一次请求立即生效；前端刷新或 403 后重新拉取 |
| RBAC-FR-13 | 存量零角色用户迁移时补默认角色，迁移幂等 |
| RBAC-FR-14 | 新增接口必须声明权限码，否则不得上线 |

### 4.6 安全边界

**管理员保护**

| 编号 | 规则 |
|---|---|
| SR-01 | 始终保留至少一个启用的超级管理员；校验点：删除、禁用、修改角色 |
| SR-02 | 始终保留至少一个启用的 admin 角色持有者；清空/移除时校验 |
| SR-03 | 禁止删除当前登录用户自身 |
| SR-04 | 禁止禁用当前登录用户自身 |
| SR-05 | 仅超级管理员可分配/回收 `admin` 角色 |
| SR-06 | 仅超级管理员可删除、禁用或修改其他超级管理员的角色 |

**防提权**

- 受保护权限：前缀 `role:`、`permission:`、`system:`，以及 `user:assign`、`user:delete`。
- 分配用户角色时，目标角色若含受保护权限，操作者必须是超级管理员。
- 修改角色权限时，新增/移除项若含受保护权限，操作者必须是超级管理员。
- 判定按权限码前缀/精确值，不依赖字面通配码。
- 分配动作记录操作者、目标对象、角色/权限 ID 到应用日志。

**引用完整性**

| 操作 | 规则 |
|---|---|
| 删除角色 | 有用户引用 → 拒绝；默认角色 → 拒绝；内置 → 拒绝；应用层清理 `role_permissions` |
| 删除权限 | 有角色引用 → 拒绝；内置 → 拒绝 |
| 删除用户 | 应用层事务内清理 `user_roles`（SQLite 未启用外键级联），并先通过 SR-01/02/03 |
| 删除默认角色 | 拒绝；先更换默认角色 |

### 4.7 错误契约

| 场景 | HTTP | 业务 code | message |
|---|---|---|---|
| 未登录 / token 无效 / 过期 | 401 | 40100 | 未登录或登录已过期 |
| token 有效但用户不存在/禁用 | 401 | 40101 | 账号不存在或已被禁用 |
| 已登录但无权限 | 403 | 40300 | 无权限执行该操作 |
| 业务校验失败 | 200 | 现有业务码 | 具体业务提示 |
| 服务端异常 | 500 | 500 | 服务器内部错误 |

- 所有响应保持 `{code, message, data}` 结构，不暴露框架默认 `detail`。
- 前端同时处理 HTTP 401、403 与业务 `code`；401 清除 token 与本地用户信息。
- 登录失败沿用 10002/10003/10004（HTTP 200）；40100/40101 仅用于 token 校验。
- 403 不向普通用户泄露所需权限码。

### 4.8 生效时效与性能

- 角色权限、用户角色变更对接口下一次请求立即生效。
- 前端菜单/按钮在刷新或 403 后重新拉取 `/users/me`。
- 本期不做主动推送与权限缓存；单次请求鉴权开销目标 P95 < 10ms。

---

## 5. 功能需求（分模块）

### 5.1 认证与验证码

| 编号 | 需求 |
|---|---|
| AUTH-01 | 获取验证码：4 位字符、UUID key、base64 图片、5 分钟有效 |
| AUTH-02 | 登录校验验证码、用户存在、账号启用、密码正确 |
| AUTH-03 | 登录成功签发 JWT（30 分钟），更新最后登录时间 |
| AUTH-04 | 登录失败返回明确业务码（10002/10003/10004） |
| AUTH-05 | `/users/me` 返回用户、角色摘要、权限集合 |
| AUTH-06 | 退出登录由前端清除 token；如需服务端失效，列入后续迭代 |

### 5.2 用户管理

| 编号 | 需求 |
|---|---|
| USER-01 | 用户 CRUD、分页搜索、用户名/邮箱唯一 |
| USER-02 | 分配角色（整体替换），校验角色存在 |
| USER-03 | 新建用户自动继承默认角色或指定角色 |
| USER-04 | 启用/禁用用户，禁用即时失效 |
| USER-05 | 用户详情返回角色摘要，不返回权限明细 |
| USER-06 | 最后管理员保护、禁止操作自身、仅超级管理员管理超级管理员 |
| USER-07 | 删除用户时事务内清理用户-角色关联 |

### 5.3 角色管理

| 编号 | 需求 |
|---|---|
| ROLE-01 | 角色 CRUD、分页搜索 |
| ROLE-02 | code 唯一且不可变；名称/描述可改 |
| ROLE-03 | 分配权限（整体替换），校验权限存在 |
| ROLE-04 | 内置角色不可删除；被用户引用/作为默认角色不可删除 |
| ROLE-05 | 本期角色无启用/禁用状态 |

### 5.4 权限管理

| 编号 | 需求 |
|---|---|
| PERM-01 | 权限 CRUD、分页搜索 |
| PERM-02 | code 唯一、不可变、格式校验；裸 `*` 禁止 |
| PERM-03 | 内置权限不可删除；被角色引用不可删除 |
| PERM-04 | 权限列表可按模块前缀分组展示 |

### 5.5 模型供应商

| 编号 | 需求 |
|---|---|
| PROV-01 | 供应商 CRUD、分页 |
| PROV-02 | 类型支持 openai/anthropic/aliyun/azure/local/custom |
| PROV-03 | 测试连接并返回结果 |
| PROV-04 | 删除供应商前校验是否被模型引用 |

### 5.6 模型管理

| 编号 | 需求 |
|---|---|
| MODEL-01 | 模型 CRUD、分页、按供应商归属 |
| MODEL-02 | 记录能力、上下文长度、输入/输出价格、默认模型标识 |
| MODEL-03 | 支持连接测试（后端接口待实现，前端页面已具备） |

### 5.7 Prompt 管理

| 编号 | 需求 |
|---|---|
| PROMPT-01 | Prompt CRUD、变量定义、分类与标签 |
| PROMPT-02 | 发布生成版本快照；版本列表；回滚 |
| PROMPT-03 | 发布/回滚需 `prompt:publish` |
| PROMPT-04 | Prompt 测试能力前端已具备，后端接口待补充 |

### 5.8 知识库

| 编号 | 需求 |
|---|---|
| KB-01 | 知识库 CRUD；配置分段策略与检索策略 |
| KB-02 | 文档上传至 MinIO，记录文件信息与状态 |
| KB-03 | 文档异步处理；失败可重试 |
| KB-04 | 文档列表、分段列表、分段编辑/删除 |
| KB-05 | 检索测试返回命中分段与相似度 |
| KB-06 | MinIO 不可用时上传失败并给出明确提示，不影响其他功能 |

### 5.9 工具管理

| 编号 | 需求 |
|---|---|
| TOOL-01 | 工具注册/CRUD；类型：builtin/http_api/custom_function |
| TOOL-02 | 启用/禁用；测试工具（JSON 参数） |
| TOOL-03 | 自动生成 function definition 供 Agent 引用 |

### 5.10 Agent 管理

| 编号 | 需求 |
|---|---|
| AGENT-01 | Agent CRUD；配置模型、Prompt、RAG、工具、欢迎语等 |
| AGENT-02 | 启动/停止，维护运行状态 |
| AGENT-03 | 发布版本快照（语义化版本），版本列表，回滚 |
| AGENT-04 | 监控页展示调用量、成功率、耗时（前端已具备） |
| AGENT-05 | 删除/发布/启停分别受对应权限码控制 |

### 5.11 对话日志（规划）

| 编号 | 需求 |
|---|---|
| CONV-01 | 对话列表/详情、轮次内容、链路追踪（接收/检索/工具/模型/响应） |
| CONV-02 | 标注、导出 |
| CONV-03 | 后端模块本期未实现；前端页面与 Mock 已就绪；菜单按 `conversation:list` 预留控制 |

### 5.12 数据统计（规划）

| 编号 | 需求 |
|---|---|
| ANA-01 | 用量统计、费用分析、效果评估 |
| ANA-02 | 趋势图、Agent 排行、告警 |
| ANA-03 | 后端模块本期未实现；前端页面与 Mock 已就绪；菜单按 `analytics:view` 预留控制 |

### 5.13 系统管理扩展（规划）

| 编号 | 需求 |
|---|---|
| SYS-01 | API Key 管理（`apikey:list` 预留） |
| SYS-02 | 审计日志（`audit:list` 预留） |
| SYS-03 | 告警规则（`alert:list` 预留） |
| SYS-04 | 系统配置：本期实现默认角色配置（`system:config`） |

---

## 6. 数据模型

### 6.1 核心实体

| 表 | 模型 | 关键字段 |
|---|---|---|
| `users` | User | username、email、hashed_password、is_active、is_superuser、last_login、roles(M:N) |
| `roles` | Role | code、name、description、permissions(M:N)；本期新增 is_system |
| `permissions` | Permission | code、name、description；本期新增 is_system |
| `user_roles` | 关联表 | user_id + role_id（复合主键） |
| `role_permissions` | 关联表 | role_id + permission_id（复合主键） |

### 6.2 业务实体

| 表 | 模型 | 说明 |
|---|---|---|
| `model_providers` | ModelProvider | 供应商：类型、状态、endpoint、api_key |
| `models` | LLMModel | 模型：供应商、能力、上下文、价格、默认标识 |
| `prompts` | Prompt | Prompt：内容、变量、分类、状态、版本号 |
| `prompt_versions` | PromptVersion | Prompt 版本快照 |
| `knowledge_bases` | KnowledgeBase | 知识库：分段策略、检索策略、统计 |
| `documents` | Document | 文档：文件名、类型、状态、MinIO 路径 |
| `segments` | Segment | 分段：内容、token 数、关键词、命中次数 |
| `tools` | Tool | 工具：类型、状态、配置、function definition |
| `agents` | Agent | Agent：类型、状态、模型、配置、版本 |
| `agent_versions` | AgentVersion | Agent 版本快照 |

### 6.3 本期新增

| 模型 | 字段 | 说明 |
|---|---|---|
| `system_settings` | key（主键）、value、updated_at | 通用配置；首个键 `rbac.default_role_code` |

> `roles`、`permissions` 增加 `is_system` 标识，用于保护内置数据。

### 6.4 迁移与种子

1. 新增 `visitor` 角色；补齐全部精确权限码；保留资源通配码。
2. admin 持有全部权限记录；operator 按 4.4；visitor 只读。
3. 写入 `rbac.default_role_code = visitor`。
4. 对"启用、非超级管理员、零角色"的存量用户补默认角色。
5. 迁移幂等；迁移后至少保留一个启用的超级管理员。

### 6.5 约束与注意事项

- 唯一索引：`users.username`、`users.email`、`roles.code`、`permissions.code`。
- SQLite 未开启 `PRAGMA foreign_keys`，关联删除必须在应用层事务内显式处理。
- 权限查询链路：用户 → 用户角色 → 角色权限 → 权限码，建议在关联表外键列建索引。

---

## 7. 接口规范

### 7.1 统一响应

```json
{ "code": 200, "message": "success", "data": {} }
```

分页：

```json
{
  "code": 200,
  "message": "success",
  "data": { "items": [], "total": 0, "page": 1, "page_size": 20 }
}
```

### 7.2 认证

- 请求头：`Authorization: Bearer <token>`
- 登录：`POST /api/v1/auth/login`
- 当前用户：`GET /api/v1/users/me`
- 401/403 契约见 4.7。

### 7.3 匿名白名单

| 方法 | 路径 |
|---|---|
| GET | `/health` |
| GET | `/api/v1/captcha` |
| POST | `/api/v1/captcha` |
| POST | `/api/v1/auth/login` |
| GET | `/docs`、`/openapi.json`、`/redoc` |

> 白名单外全部 `/api/v1/**` 必须登录；除 `/users/me` 外还须通过权限校验。

### 7.4 本期新增/变更接口

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/api/v1/system/settings` | `system:config` | 获取系统配置（含默认角色） |
| PUT | `/api/v1/system/settings` | `system:config` | 更新系统配置 |
| PUT | `/api/v1/users/{id}/status` | `user:update` | 启用/禁用用户 |
| GET | `/api/v1/users/me` | 仅登录 | 响应新增角色摘要与权限集合 |
| POST | `/api/v1/users` | `user:create`（+`user:assign`） | 支持可选 `role_ids` |
| 全部受保护接口 | —— | 见附录 A | 新增登录与权限校验 |

完整接口—权限矩阵见附录 A。

---

## 8. 前端需求

### 8.1 数据服务层

前端采用 **Mock/API 无缝切换**：

```
services/config.ts       USE_MOCK 开关 + API_BASE
services/<module>.ts     export const xxxService = USE_MOCK ? mock : api
services/mock/           内存数据与模拟延迟
services/api/            fetch 封装，自动解析 data
```

- `VITE_USE_MOCK !== 'false'` 时使用 Mock。
- API 客户端自动注入 `Authorization: Bearer <token>`。
- 401：清除 token 与用户信息，跳转登录。
- 403：提示无权限，刷新 `/users/me`。

### 8.2 权限数据流

```
登录成功 → 保存 token → GET /users/me → { user, roles, permissions }
        → 全局权限上下文 → 菜单/路由/按钮按权限渲染
```

- 刷新页面：存在 token 时重新拉取 `/users/me`。
- 权限判断支持精确匹配、`资源:*`、超级管理员 `*`。
- Mock 模式返回演示权限集合，保证页面完整可演示。

### 8.3 路由守卫

| 状态 | 行为 |
|---|---|
| 无 token | 重定向 `/login` |
| 有 token，`/users/me` 401 | 清除状态，重定向 `/login` |
| 已登录，无页面权限 | 渲染 403 页面 |
| 已登录，有权限 | 正常渲染 |

- 路由必须逐条声明权限，禁止仅按前缀放行；完整映射见附录 C。
- 页面内写操作同时受按钮权限与后端接口权限约束。

### 8.4 菜单与按钮

- 侧边栏按权限过滤；"系统管理"分组无可见子项时整体隐藏。
- 模型管理菜单在 `model:list` 或 `provider:list` 任一存在时显示。
- 创建/编辑/删除/分配/上传/发布/测试/启停按钮按对应权限码隐藏。
- 403 页面：展示当前账号、返回工作台、刷新权限。

### 8.5 页面清单

前端页面覆盖：登录、工作台、个人中心/设置、Agent（列表/创建/详情/编辑/测试/版本/监控）、模型（列表/创建/编辑/测试/供应商）、Prompt（列表/创建/编辑/版本）、知识库（列表/创建/详情/文档/分段/测试）、工具（列表/创建/详情）、对话日志、数据统计、系统管理（用户/角色/权限/API密钥/审计/告警/设置）。

---

## 9. 非功能需求

| 类别 | 要求 |
|---|---|
| 安全 | 服务端鉴权为唯一安全边界；401/403 不泄露资源存在性；密码 bcrypt；token 30 分钟 |
| 性能 | 鉴权额外开销 P95 < 10ms；列表接口分页；知识库异步处理不阻塞请求 |
| 可靠性 | MinIO/Redis 不可用时降级或快速失败，不阻塞应用启动 |
| 兼容性 | 本地 SQLite/fakeredis；可选 MySQL/Redis/MinIO |
| 可维护性 | 分层架构（api/service/repository/model/schema）；权限码与接口一一对应 |
| 可观测性 | Loguru 记录请求、鉴权失败、权限变更；审计持久化列入后续 |
| 前端体验 | 加载/空态/错误态；403 页面；Mock 模式可独立演示 |

---

## 10. 验收标准

### 10.1 RBAC 验收

| 编号 | 场景 | 预期 |
|---|---|---|
| AC-RBAC-01 | 匿名调用 `GET /users/search` | 401，code 40100，统一响应体 |
| AC-RBAC-02 | 匿名调用 `DELETE /users/{id}` | 401，用户仍存在 |
| AC-RBAC-03 | 匿名调用 `POST /roles` | 401，角色未创建 |
| AC-RBAC-04 | visitor 调用 `POST /users` | 403，code 40300，用户未创建 |
| AC-RBAC-05 | visitor 调用 `PUT /users/{id}/roles` | 403，角色未变更 |
| AC-RBAC-06 | visitor 调用全部业务 GET 列表接口 | 200 |
| AC-RBAC-07 | visitor 调用 `DELETE /knowledge-bases/{id}` | 403，知识库仍存在 |
| AC-RBAC-08 | operator 创建/修改业务资源 | 200 |
| AC-RBAC-09 | operator 删除业务资源 | 403 |
| AC-RBAC-10 | 创建用户不指定角色 | 自动获得 visitor |
| AC-RBAC-11 | 创建用户指定 operator | 获得 operator，不继承 visitor |
| AC-RBAC-12 | 修改角色权限后目标用户下一次请求 | 按新权限判定，无需重新登录 |
| AC-RBAC-13 | 禁用用户后用旧 token 请求 | 401，code 40101 |
| AC-RBAC-14 | 删除仍被引用的角色 | 失败 |
| AC-RBAC-15 | 删除仍被引用的权限 | 失败 |
| AC-RBAC-16 | 删除/禁用最后一个超级管理员，或移除最后 admin 角色 | 拒绝 |
| AC-RBAC-17 | 删除或禁用当前登录用户自身 | 拒绝 |
| AC-RBAC-18 | visitor 前端登录 | 不显示系统管理分组；直达 `/system/users` 显示 403 |
| AC-RBAC-19 | operator 前端登录 | 可见创建/编辑按钮，不可见删除；系统管理仅 3 个查看入口 |
| AC-RBAC-20 | 前端收到 401 | 清除 token 与用户信息，跳转登录 |
| AC-RBAC-21 | 权限变更后刷新页面 | 菜单与按钮按最新权限渲染 |
| AC-RBAC-22 | Mock 模式启动前端 | 全部页面可演示 |
| AC-RBAC-23 | 仅有 `agent:list` 访问 `/agents/create` | 403 页面，不请求数据 |
| AC-RBAC-24 | `POST /users` 传 `role_ids: []` | 拒绝，用户未创建 |
| AC-RBAC-25 | 仅 `user:list` 访问用户详情/角色 | 仅角色摘要，无权限明细 |
| AC-RBAC-26 | 非超级管理员授予含受保护权限的角色 | 403 |
| AC-RBAC-27 | 非超级管理员修改角色加入 `permission:delete` | 403 |
| AC-RBAC-28 | 匿名请求受保护接口 | 统一响应体，无框架默认 `detail` |

### 10.2 存量功能回归

| 编号 | 场景 | 预期 |
|---|---|---|
| AC-REG-01 | 登录/验证码全流程 | 正常签发 token |
| AC-REG-02 | 用户/角色/权限 CRUD | 功能不变 |
| AC-REG-03 | 供应商/模型/Prompt/知识库/工具/Agent 基础 CRUD | 功能不变，仅新增鉴权 |
| AC-REG-04 | 知识库文档上传与检索测试 | MinIO 可用时正常 |
| AC-REG-05 | Agent/Prompt 发布与回滚 | 正常 |
| AC-REG-06 | 前端 Mock 模式 | 页面行为不变 |
| AC-REG-07 | 种子数据重复执行 | 不产生重复项 |

### 10.3 测试矩阵

- 身份：匿名 / visitor / operator / admin 角色（非 superuser）/ superuser。
- 维度：查询、创建、修改、删除、分配、发布、上传、测试、启停。
- 同时断言 HTTP 状态、业务 code、数据是否变化。
- 通配码与预留码使用专项用例。

---

## 11. 发布与回滚

1. **数据迁移**：新增 `system_settings`、`is_system` 字段；补齐角色/权限/默认配置；存量零角色用户补 visitor。
2. **后端发布**：鉴权依赖、401/403 异常处理、系统配置接口、用户启停接口。
3. **前端发布**：权限上下文、菜单/路由/按钮控制、403 页面、401/403 处理。
4. **回归验证**：按 10.2 执行存量功能回归。
5. **回滚**：保留新增表与字段（向后兼容），回滚应用版本即可恢复旧行为；迁移脚本支持幂等重跑。

---

## 12. 风险与待确认

### 12.1 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 绝大多数接口首次要求登录 | 匿名调用方失败 | 前后端同批发布；白名单明确 |
| 存量零角色用户补 visitor | 预期外只读权限 | 记录迁移日志；管理员可调整 |
| 配置失误导致无管理员 | 平台失控 | 最后管理员保护 + 迁移校验 |
| 认证/授权改为 401/403 | 旧前端判断失效 | 客户端同步改造；统一异常响应 |
| SQLite 外键级联未生效 | 关联数据残留 | 应用层事务清理 + 回归用例 |
| 每次请求查权限 | 接口变慢 | 实测；后续可加短 TTL 缓存 |
| 业务模块高级能力尚未完备 | 验收预期偏差 | 本期以存量能力回归为准，不扩大承诺 |

### 12.2 待确认项

| 编号 | 问题 | 当前建议 |
|---|---|---|
| Q-01 | operator 是否允许删除业务资源 | 不允许 |
| Q-02 | 存量零角色用户是否统一补 visitor | 补 |
| Q-03 | 对话/统计等未实现模块是否纳入菜单过滤 | 纳入，按预留权限码 |
| Q-04 | 是否仅超级管理员可授予 admin 角色 | 是 |
| Q-05 | 默认角色初始值是否为 visitor | 是 |

### 12.3 本期已定决策

| 编号 | 决策 |
|---|---|
| D-01 | 不引入角色启用/禁用状态；默认角色只校验存在 |
| D-02 | 新增 `PUT /users/{id}/status`，权限 `user:update` |
| D-03 | 裸 `*` 不落库，仅作超级管理员展示标记 |
| D-04 | 精确码与资源通配码并存；admin 持有全部记录 |
| D-05 | 前端路由逐条声明权限，不按前缀放行 |
| D-06 | `role_ids: []` 创建拒绝、更新清空（受最后管理员保护） |
| D-07 | 用户接口只返回角色摘要，不嵌套权限明细 |
| D-08 | 登录失败沿用 10002/10003/10004；40100/40101 仅用于 token 校验 |

---

## 附录 A：接口—权限对照总表

| 模块 | 方法 | 路径 | 权限码 |
|---|---|---|---|
| 用户 | POST | `/users` | `user:create`（携带 role_ids 时加 `user:assign`） |
| 用户 | GET | `/users/search` | `user:list` |
| 用户 | GET | `/users` | `user:list` |
| 用户 | GET | `/users/{id}` | `user:list` |
| 用户 | GET | `/users/{id}/roles` | `user:list` |
| 用户 | PUT | `/users/{id}/roles` | `user:assign` |
| 用户 | PUT | `/users/{id}/status` | `user:update` |
| 用户 | DELETE | `/users/{id}` | `user:delete` |
| 用户 | GET | `/users/me` | 仅登录 |
| 角色 | GET | `/roles/`、`/roles/search`、`/roles/{id}` | `role:list` |
| 角色 | POST | `/roles` | `role:create` |
| 角色 | PUT | `/roles/{id}` | `role:update` |
| 角色 | DELETE | `/roles/{id}` | `role:delete` |
| 角色 | PUT | `/roles/{id}/permissions` | `role:assign` |
| 权限 | GET | `/permissions/`、`/permissions/search`、`/permissions/{id}` | `permission:list` |
| 权限 | POST | `/permissions` | `permission:create` |
| 权限 | PUT | `/permissions/{id}` | `permission:update` |
| 权限 | DELETE | `/permissions/{id}` | `permission:delete` |
| 供应商 | POST | `/providers` | `provider:create` |
| 供应商 | GET | `/providers`、`/providers/{id}` | `provider:list` |
| 供应商 | PUT | `/providers/{id}` | `provider:update` |
| 供应商 | DELETE | `/providers/{id}` | `provider:delete` |
| 供应商 | POST | `/providers/{id}/test` | `provider:test` |
| 模型 | POST | `/models` | `model:create` |
| 模型 | GET | `/models`、`/models/{id}` | `model:list` |
| 模型 | PUT | `/models/{id}` | `model:update` |
| 模型 | DELETE | `/models/{id}` | `model:delete` |
| 模型 | POST | `/models/{id}/test` | `model:test`（预留） |
| Prompt | POST | `/prompts` | `prompt:create` |
| Prompt | GET | `/prompts`、`/prompts/{id}`、`/prompts/{id}/versions` | `prompt:list` |
| Prompt | PUT | `/prompts/{id}` | `prompt:update` |
| Prompt | DELETE | `/prompts/{id}` | `prompt:delete` |
| Prompt | POST | `/prompts/{id}/publish`、`/prompts/{id}/rollback` | `prompt:publish` |
| 知识库 | POST | `/knowledge-bases` | `knowledge:create` |
| 知识库 | GET | `/knowledge-bases`、`/{id}`、`/{id}/documents`、`/{id}/segments`、`/{id}/documents/{doc_id}/segments` | `knowledge:list` |
| 知识库 | PUT | `/knowledge-bases/{id}`、`/{id}/config`、`/{id}/segments/{seg_id}` | `knowledge:update` |
| 知识库 | POST | `/knowledge-bases/{id}/documents/{doc_id}/retry` | `knowledge:update` |
| 知识库 | DELETE | `/knowledge-bases/{id}`、`/{id}/documents/{doc_id}`、`/{id}/segments/{seg_id}` | `knowledge:delete` |
| 知识库 | POST | `/knowledge-bases/{id}/documents` | `knowledge:upload` |
| 知识库 | POST | `/knowledge-bases/{id}/retrieval-test` | `knowledge:test` |
| 工具 | POST | `/tools` | `tool:create` |
| 工具 | GET | `/tools`、`/tools/{id}` | `tool:list` |
| 工具 | PUT | `/tools/{id}` | `tool:update` |
| 工具 | DELETE | `/tools/{id}` | `tool:delete` |
| 工具 | POST | `/tools/{id}/enable`、`/tools/{id}/disable` | `tool:toggle` |
| 工具 | POST | `/tools/{id}/test` | `tool:test` |
| Agent | POST | `/agents` | `agent:create` |
| Agent | GET | `/agents`、`/agents/{id}`、`/agents/{id}/versions` | `agent:list` |
| Agent | PUT | `/agents/{id}` | `agent:update` |
| Agent | DELETE | `/agents/{id}` | `agent:delete` |
| Agent | POST | `/agents/{id}/start`、`/agents/{id}/stop` | `agent:execute` |
| Agent | POST | `/agents/{id}/publish`、`/agents/{id}/rollback` | `agent:publish` |
| 系统 | GET/PUT | `/system/settings` | `system:config` |
| 认证 | GET | `/captcha` | 匿名 |
| 认证 | POST | `/captcha` | 匿名 |
| 认证 | POST | `/auth/login` | 匿名 |
| 系统 | GET | `/health` | 匿名 |

> 1. 路由前缀统一为 `/api/v1`。
> 2. `GET /users/{id}` 与 `/users/{id}/roles` 只返回角色摘要，不嵌套权限明细。
> 3. `model:test`、`conversation:list`、`analytics:view`、`apikey:list`、`audit:list`、`alert:list` 为预留权限码，对应后端接口本期未实现。

---

## 附录 B：权限码汇总

系统管理（15）：`user:list`、`user:create`、`user:update`、`user:assign`、`user:delete`、`role:list`、`role:create`、`role:update`、`role:delete`、`role:assign`、`permission:list`、`permission:create`、`permission:update`、`permission:delete`、`system:config`

业务模块（33）：

```
provider:list/create/update/delete/test
model:list/create/update/delete/test
prompt:list/create/update/delete/publish
knowledge:list/create/update/delete/upload/test
tool:list/create/update/delete/toggle/test
agent:list/create/update/delete/execute/publish
```

预留（5）：`conversation:list`、`analytics:view`、`apikey:list`、`audit:list`、`alert:list`

通配：`agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` 作为数据库记录保留；全局 `*` 不落库，仅作 `/users/me` 展示标记。

---

## 附录 C：前端路由—权限映射

| 路由 | 页面 | 所需权限 |
|---|---|---|
| `/` | 工作台 | 登录 |
| `/profile`、`/settings` | 个人中心/设置 | 登录 |
| `/agents`、`/agents/:id`、`/agents/:id/versions`、`/agents/:id/monitor` | 列表/详情/版本/监控 | `agent:list` |
| `/agents/create` | 创建 Agent | `agent:create` |
| `/agents/:id/edit` | 编辑 Agent | `agent:update` |
| `/agents/:id/test` | 测试 Agent | `agent:execute` |
| `/models` | 模型列表 | `model:list` |
| `/models/create` | 添加模型 | `model:create` |
| `/models/:id/edit` | 编辑模型 | `model:update` |
| `/models/:id/test` | 测试模型 | `model:test`（预留） |
| `/models/providers` | 供应商管理 | `provider:list` |
| `/prompts`、`/prompts/:id/versions` | 列表/版本 | `prompt:list` |
| `/prompts/create` | 创建 Prompt | `prompt:create` |
| `/prompts/:id/edit` | 编辑 Prompt | `prompt:update` |
| `/knowledge`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments` | 列表/详情/文档/分段 | `knowledge:list` |
| `/knowledge/create` | 创建知识库 | `knowledge:create` |
| `/knowledge/:id/test` | 检索测试 | `knowledge:test` |
| `/tools`、`/tools/:id` | 列表/详情 | `tool:list` |
| `/tools/create` | 注册工具 | `tool:create` |
| `/conversations/**` | 对话日志 | `conversation:list`（预留） |
| `/analytics/**` | 数据统计 | `analytics:view`（预留） |
| `/system/users` | 用户管理 | `user:list` |
| `/system/roles` | 角色管理 | `role:list` |
| `/system/permissions` | 权限管理 | `permission:list` |
| `/system/settings` | 系统配置 | `system:config` |
| `/system/api-keys` | API 密钥 | `apikey:list`（预留） |
| `/system/audit` | 审计日志 | `audit:list`（预留） |
| `/system/alerts` | 告警规则 | `alert:list`（预留） |
| 未列出的其他路由 | —— | 登录 |

---

## 附录 D：前端设计文档索引

| 文件 | 内容 |
|---|---|
| `app/docs/00-架构总览.md` | 系统架构、路由、技术栈、数据服务层 |
| `app/docs/01-工作台.md` | Dashboard 数据大盘 |
| `app/docs/02-Agent管理.md` | Agent 全生命周期 |
| `app/docs/03-模型管理.md` | 模型与供应商 |
| `app/docs/04-Prompt管理.md` | Prompt 工程化 |
| `app/docs/05-知识库管理.md` | RAG 全流程 |
| `app/docs/06-工具管理.md` | 工具注册与编排 |
| `app/docs/07-对话日志.md` | 对话与链路追踪 |
| `app/docs/08-数据统计.md` | 用量、费用、评估 |
| `app/docs/09-系统管理.md` | 用户、角色、安全、审计 |
| `app/docs/10-API接口规范.md` | 完整接口定义与 Mock 方案 |

---

## 附录 E：开发约定与常用命令

### E.1 分层与命名

- 后端每个模块五件套：`model.py`、`schema.py`、`repository.py`、`service.py`、`api.py`。
- Repository 继承 `BaseRepository[T]`；Service 负责业务与 ORM→Schema 转换；API 通过 `Depends` 注入。
- 前端组件 PascalCase、服务文件 camelCase、路径别名 `@/` → `app/src/`。
- 提交信息：单行中文摘要；分支 `Feat_xxx`。

### E.2 常用命令

| 任务 | 命令 |
|---|---|
| 一键启动 | `start.bat` |
| 后端开发 | `uvicorn src.main:app --port 8080 --reload` |
| 前端开发 | `cd app && npm run dev`（必要时 `npm.cmd`） |
| 前端构建 | `cd app && npm run build` |
| 前端检查 | `cd app && npm run lint` |
| 后端测试 | `pytest` |
| 生成迁移 | `alembic revision --autogenerate -m "msg"` |
| 应用迁移 | `alembic upgrade head` |
| 可选基础设施 | `docker compose -f docker/docker-compose.yaml up -d` |

### E.3 关键依赖

后端：fastapi、uvicorn、sqlalchemy（async）、aiosqlite/asyncmy、alembic、pydantic/pydantic-settings、redis、fakeredis、PyJWT、bcrypt、captcha、pillow、minio、loguru。

前端：react、react-dom、react-router-dom、tailwindcss、radix-ui、lucide-react、vite、typescript。

---

## 附录 F：变更记录（V1 → V2 → V3）

| 维度 | V1 | V2 / V3 |
|---|---|---|
| 文档范围 | 架构 + 已实现模块说明 | 完整 PRD + RBAC 交付需求 |
| 权限定位 | 权限只是可维护的数据 | 权限参与接口鉴权与前端呈现 |
| 接口保护 | 仅 `/users/me` 与知识库上传校验登录 | 白名单外全部接口需登录 + 权限 |
| 新建用户 | 无角色 | 自动获得默认角色（visitor） |
| 前端菜单 | 写死全量 | 按权限过滤，含路由与按钮级 |
| 错误处理 | 业务异常 HTTP 200；未认证为框架默认 401 | 业务异常仍 200；认证/授权统一 401/403 |
| 内置数据 | 无保护 | 内置角色/权限受保护 |
| 安全边界 | 无 | 最后管理员、防提权、引用完整性 |
| 运行时 | 描述为 MySQL/Redis | 本地默认 SQLite/fakeredis；可选 Docker 服务 |
| 业务模块状态 | 标注为待实现 | 接口与基础 CRUD 已具备，高级能力待完善 |

---

*本文档为需求对齐产物，不包含实现代码。审核通过后方可进入技术方案与开发计划阶段。*
