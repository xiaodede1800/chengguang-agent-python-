# 辰光 Agent 平台 PRD V2 — RBAC 权限体系补齐

| 项目 | 内容 |
|---|---|
| 文档类型 | 产品需求文档（需求对齐阶段） |
| 版本 | V2.0-draft |
| 日期 | 2026-12-01 |
| 状态 | 待审核（用户审核通过后方可提交） |
| 关联文档 | [PROJECT_SPEC.md](../PROJECT_SPEC.md)（V1 项目说明书） |
| 范围声明 | 本文档只定义需求与验收口径，不包含任何实现代码；技术方案与开发计划由后续文档承接 |

---

## 0. 修订记录

| 版本 | 日期 | 说明 |
|---|---|---|
| V2.0-draft | 2026-12-01 | 基于 V1 SPEC 与当前代码现状，补齐 RBAC 权限体系需求 |

---

## 1. 背景与问题

### 1.1 产品背景

V1 阶段已完成用户、角色、权限三张表及其关联关系的 CRUD，登录、验证码、JWT 链路可用。但"权限"目前**只是数据库里的数据，没有参与任何访问决策**：绝大多数接口不校验登录身份（仅 `GET /users/me` 与知识库文档上传例外），新建用户没有角色，前端也不知道当前用户拥有什么权限。平台实际处于"只要知道接口地址就能增删改"的状态。

本期目标是在不推翻现有模型的前提下，把「用户 → 角色 → 权限码」真正接入接口鉴权与前端呈现，形成完整、可验证的 RBAC 闭环。

### 1.2 代码现状核实

以下结论均已对照当前代码核实，是本期需求的直接依据：

| 编号 | 现状 | 证据 |
|---|---|---|
| S-01 | 仅 `GET /users/me` 与 `POST /knowledge-bases/{id}/documents` 校验登录，其余接口匿名可访问 | `user/api.py`；`knowledge/api.py:85`；全仓库仅这两处使用 `get_current_user` |
| S-02 | 不存在"校验权限码"的依赖或中间件 | 全仓库无 `require_permission` / 权限校验逻辑 |
| S-03 | JWT 只包含 `sub/username/email`，不含角色或权限 | `src/modules/auth/service.py:login` |
| S-04 | `/users/me` 返回 `UserRead`，不含角色与权限 | `src/modules/user/schema.py` |
| S-05 | 创建用户不分配任何角色，`UserCreate` 无角色字段 | `src/modules/user/service.py:create_user` |
| S-06 | 角色/权限数据已具备：admin 拥有全部权限，operator 仅 3 个查看权限 | `init_data.py:ROLE_DEFS/PERM_DEFS` |
| S-07 | 权限码包含 `user:list` 精确码与 `agent:*` 通配码，但没有通配匹配逻辑 | `init_data.py`；无匹配实现 |
| S-08 | `User.is_superuser` 字段存在但从未参与鉴权 | `src/modules/user/model.py` |
| S-09 | 前端守卫只判断"有没有 token"，侧边栏为写死全量菜单 | `app/src/components/AuthGuard.tsx`、`DashboardLayout.tsx` |
| S-10 | 后端业务异常统一返回 HTTP 200，前端无 403 处理 | `src/core/exceptions.py`、`app/src/services/api/client.ts` |
| S-11 | SQLite 未开启外键约束，关联表声明的级联删除在运行时不生效 | `role/model.py` 声明 `ondelete="CASCADE"`；全仓库无 `PRAGMA foreign_keys=ON` |

### 1.3 问题清单

| 优先级 | 编号 | 问题 |
|---|---|---|
| P0 | P-01 | 接口未鉴权：匿名用户可以创建、修改、删除用户/角色/权限 |
| P0 | P-02 | 无权限判定机制：即使登录也无法区分"能做什么" |
| P0 | P-03 | 新建用户无角色、无默认策略，登录后既无权限也无引导 |
| P0 | P-04 | 前端无权限感知：所有人都能看到并进入全部菜单 |
| P1 | P-05 | 通配权限码（`agent:*`）无匹配规则，权限语义不统一 |
| P1 | P-06 | 错误契约不区分"未登录"与"无权限"，前端无法正确处理 |
| P1 | P-07 | 内置角色/权限无保护，可被误删导致系统失控 |
| P1 | P-08 | 缺少最后管理员保护、防自我提权等安全边界 |

### 1.4 为什么现在做

- **安全**：当前任何能访问服务的人都能删除全部用户，属于阻断级缺陷。
- **成本**：业务模块（Agent/模型/Prompt/知识库/工具）接口已全部就绪，越晚接入鉴权，改造面越大。
- **体验**：前端已具备完整菜单与按钮，只差权限数据即可实现按角色呈现。

---

## 2. 目标与非目标

### 2.1 目标

| 编号 | 目标 | 衡量方式 |
|---|---|---|
| G-01 | 所有已注册业务接口具备登录保护 | 匿名请求 100% 返回 401 |
| G-02 | 所有受保护接口具备权限码判定 | 越权请求 100% 返回 403 |
| G-03 | 新建用户自动继承系统配置的默认角色 | 新建用户可立即按默认角色访问 |
| G-04 | 前端按权限过滤菜单、路由与操作按钮 | 无权限入口不可见、不可达 |
| G-05 | 统一 401/403 错误契约 | 前后端行为一致，可自动化验证 |
| G-06 | 建立管理员与内置数据的安全边界 | 最后管理员、内置角色不可被破坏 |
| G-07 | 需求可验收 | 本文档第九章用例全部通过 |

### 2.2 非目标（本期不做）

- 数据行级权限（如"只能查看自己创建的 Agent"）。
- 组织/部门/租户隔离、多租户。
- ABAC、策略引擎、条件权限（时间、IP、审批流）。
- SSO / OAuth2 / 第三方登录。
- API Key 鉴权与限流。
- 审计日志的持久化与可视化界面（本期仅记录应用日志）。
- 权限缓存与性能专项优化。
- 密码复杂度、登录失败锁定等账户安全策略。

### 2.3 成功标准

1. 用匿名身份遍历全部接口，除登录/验证码/健康检查/API 文档外全部 401。
2. 用"默认角色用户"遍历系统管理接口，全部 403 且无任何副作用。
3. 前端用不同角色登录，菜单、路由、按钮呈现与权限码一致。
4. 第九章验收用例全部通过，第十章测试矩阵无遗漏。

---

## 3. 角色与权限模型

### 3.1 核心概念

| 概念 | 定义 |
|---|---|
| 用户（User） | 平台账号，可拥有多个角色 |
| 角色（Role） | 权限的集合，用户通过角色获得权限；有唯一 `code` |
| 权限（Permission） | 一个可执行动作的授权点，有唯一 `code`，形如 `资源:动作` |
| 超级管理员 | `User.is_superuser = true` 的用户，绕过所有权限判定 |
| 内置角色/权限 | 随系统初始化写入、用于保障基础可用的角色/权限，受保护不可删除 |
| 默认角色 | 系统配置中指定的角色，新建用户未显式指定角色时自动获得 |

### 3.2 模型关系

```
Users ──M:N──> Roles ──M:N──> Permissions
        user_roles       role_permissions
```

沿用现有表结构，不改变关联方式。

### 3.3 权限判定规则（服务端）

对每个受保护接口，按以下顺序判定：

1. 无法解析 token、token 过期、用户不存在或已被禁用 → **401**。
2. `user.is_superuser = true` → 放行（不查权限码）。
3. 汇总该用户所有角色的权限码，执行匹配：
   - 精确匹配：存在 `资源:动作` → 放行；
   - 资源通配：存在 `资源:*` → 放行。
4. 均不匹配 → **403**。
5. 判定必须在服务端完成；前端的隐藏与禁用只影响体验，不构成安全边界。

> `*` 不作为数据库权限记录存在，只是 `/users/me` 返回给超级管理员的展示标记；服务端放行以第 2 步的 `is_superuser` 为准。

### 3.4 权限码规范

| 规则 | 说明 |
|---|---|
| 格式 | `资源:动作`，全小写，冒号分隔，如 `user:create` |
| 资源与动作 | 资源为模块名（user/role/permission/provider/model/prompt/knowledge/tool/agent/system）；动作为标准动词 |
| 标准动作 | `list`（查询）、`create`（创建）、`update`（修改）、`delete`（删除）、`assign`（分配关系）、`publish`（发布/回滚）、`execute`（启停/执行）、`test`（连接/检索/工具测试）、`upload`（上传文档）、`toggle`（启用/禁用）、`config`（系统配置） |
| 通配 | 仅允许动作位通配：`资源:*`。不支持 `ag*`、`*:list` 等部分通配。裸 `*` 不得创建为权限码，仅是超级管理员的接口返回标记 |
| 唯一性 | 权限码全局唯一 |
| 不可变 | 权限码创建后不可修改；只能修改名称与描述 |
| 预留码 | 为尚未实现的模块（对话、统计）预留的权限码可先建后用 |

### 3.5 权限清单（本期全量）

#### 3.5.1 系统管理

| 权限码 | 名称 | 覆盖接口 |
|---|---|---|
| `user:list` | 查看用户 | `GET /users/search`、`GET /users`、`GET /users/{id}`、`GET /users/{id}/roles` |
| `user:create` | 创建用户 | `POST /users` |
| `user:update` | 修改用户/状态 | `PUT /users/{id}/status`（启用/禁用，本期新增） |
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
| `system:config` | 系统配置 | `GET/PUT /system/settings`（本期新增，含默认角色配置） |

#### 3.5.2 业务模块

| 权限码 | 名称 | 覆盖接口 |
|---|---|---|
| `provider:list` | 查看供应商 | `GET /providers`、`GET /providers/{id}` |
| `provider:create` | 创建供应商 | `POST /providers` |
| `provider:update` | 修改供应商 | `PUT /providers/{id}` |
| `provider:delete` | 删除供应商 | `DELETE /providers/{id}` |
| `provider:test` | 测试供应商连接 | `POST /providers/{id}/test` |
| `model:list` | 查看模型 | `GET /models`、`GET /models/{id}` |
| `model:create` | 添加模型 | `POST /models` |
| `model:update` | 修改模型 | `PUT /models/{id}` |
| `model:delete` | 删除模型 | `DELETE /models/{id}` |
| `model:test` | 测试模型连接 | 预留（前端已有测试页，后端接口待实现） |
| `prompt:list` | 查看 Prompt | `GET /prompts`、`GET /prompts/{id}`、`GET /prompts/{id}/versions` |
| `prompt:create` | 创建 Prompt | `POST /prompts` |
| `prompt:update` | 修改 Prompt | `PUT /prompts/{id}` |
| `prompt:delete` | 删除 Prompt | `DELETE /prompts/{id}` |
| `prompt:publish` | 发布/回滚 Prompt | `POST /prompts/{id}/publish`、`POST /prompts/{id}/rollback` |
| `knowledge:list` | 查看知识库 | 知识库/文档/分段的全部 GET |
| `knowledge:create` | 创建知识库 | `POST /knowledge-bases` |
| `knowledge:update` | 修改知识库 | `PUT /knowledge-bases/{id}`、`PUT .../config`、`PUT .../segments/{id}`、`POST .../documents/{id}/retry` |
| `knowledge:delete` | 删除知识库内容 | `DELETE /knowledge-bases/{id}`、`DELETE .../documents/{id}`、`DELETE .../segments/{id}` |
| `knowledge:upload` | 上传文档 | `POST /knowledge-bases/{id}/documents` |
| `knowledge:test` | 检索测试 | `POST /knowledge-bases/{id}/retrieval-test` |
| `tool:list` | 查看工具 | `GET /tools`、`GET /tools/{id}` |
| `tool:create` | 注册工具 | `POST /tools` |
| `tool:update` | 修改工具 | `PUT /tools/{id}` |
| `tool:delete` | 删除工具 | `DELETE /tools/{id}` |
| `tool:toggle` | 启用/禁用工具 | `POST /tools/{id}/enable`、`POST /tools/{id}/disable` |
| `tool:test` | 测试工具 | `POST /tools/{id}/test` |
| `agent:list` | 查看 Agent | `GET /agents`、`GET /agents/{id}`、`GET /agents/{id}/versions` |
| `agent:create` | 创建 Agent | `POST /agents` |
| `agent:update` | 修改 Agent | `PUT /agents/{id}` |
| `agent:delete` | 删除 Agent | `DELETE /agents/{id}` |
| `agent:execute` | 启动/停止 Agent | `POST /agents/{id}/start`、`POST /agents/{id}/stop` |
| `agent:publish` | 发布/回滚 Agent | `POST /agents/{id}/publish`、`POST /agents/{id}/rollback` |

#### 3.5.3 预留权限码

| 权限码 | 名称 | 用途 |
|---|---|---|
| `conversation:list` | 查看对话日志 | 对话日志模块后端实现后启用 |
| `analytics:view` | 查看数据统计 | 数据统计模块后端实现后启用 |
| `apikey:list` | 查看 API 密钥 | 系统管理扩展页 |
| `audit:list` | 查看审计日志 | 系统管理扩展页 |
| `alert:list` | 查看告警规则 | 系统管理扩展页 |

> 另有业务侧预留码 `model:test`（列于 3.5.2），计入业务模块权限总数。

> 说明：精确码与资源通配码并存。现有 `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` 通配码继续保留并生效；新种子同时补齐 3.5 的精确码。内置 admin 角色持有权限表中的全部记录（含通配码与精确码），operator/visitor 只持有精确码。

### 3.6 内置角色定义

| 角色 code | 名称 | 权限集合 | 定位 |
|---|---|---|---|
| `admin` | 管理员 | 全部权限码 | 日常系统管理员；`is_superuser` 用户同样视为最高权限 |
| `operator` | 运营人员 | 业务模块的查询/创建/修改/执行/发布/上传/测试权限；系统管理仅 3 个 `*:list` | 不能删除业务资源、不能管理角色与权限 |
| `visitor` | 访客（默认角色） | 业务模块只读（`provider:list`、`model:list`、`prompt:list`、`knowledge:list`、`tool:list`、`agent:list`） | 新建用户的默认角色，只能查看，不能变更 |

operator 的精确权限集合（需求确认项，见 11.3）：

```
agent:list/create/update/execute/publish
model:list/create/update/test
provider:list/create/update/test
prompt:list/create/update/publish
knowledge:list/create/update/upload/test
tool:list/create/update/toggle/test
user:list, role:list, permission:list
```

### 3.7 默认角色（决策：方案 c）

| 需求 | 说明 |
|---|---|
| 配置项 | 系统配置键 `rbac.default_role_code`，默认值 `visitor` |
| 生效范围 | 仅对"配置变更之后新建的用户"生效，不回溯已有用户 |
| 创建用户 | 省略 `role_ids`（null）时自动分配默认角色；显式指定角色时以指定为准 |
| 空数组语义 | `role_ids: []` 在创建用户时视为非法请求并拒绝；在更新用户角色时表示清空角色（受 5.1 保护规则约束） |
| 配置校验 | 保存时必须引用一个存在的角色，否则拒绝保存 |
| 默认角色保护 | 被指定为默认角色时不允许删除，必须先更换默认角色（本期角色无启用/禁用状态） |
| 配置缺失 | 若创建用户时默认角色无效（仅可能由直接改库导致），创建失败并返回明确错误，不产生"裸用户" |

---

## 4. 功能需求

### FR-01 登录与身份识别

| 编号 | 需求 |
|---|---|
| FR-01-1 | 登录、获取验证码、健康检查、API 文档保持匿名可访问 |
| FR-01-2 | 除上述接口外，所有接口必须携带有效 `Authorization: Bearer <token>` |
| FR-01-3 | token 无效、过期、用户不存在或用户被禁用时返回 401 |
| FR-01-4 | 用户被禁用后，其已签发的 token 立即失效（下一次请求即被拒绝） |
| FR-01-5 | token 载荷维持现状（`sub/username/email`），权限由服务端实时查询，不写入 token |

### FR-02 当前用户信息 `/users/me`

| 编号 | 需求 |
|---|---|
| FR-02-1 | `GET /users/me` 返回用户基本信息、`is_superuser`、角色摘要（不含权限明细）、**有效权限码集合** |
| FR-02-2 | 权限码集合为各角色权限的并集；`is_superuser=true` 时返回 `["*"]` 作为展示标记（`*` 不是数据库权限记录，前端据此视为全权限） |
| FR-02-3 | `/users/me` 本身只要求登录，不要求任何权限码 |
| FR-02-4 | 响应结构变更需同步前端类型定义，保持向后兼容（原字段不删除） |

### FR-03 接口鉴权

| 编号 | 需求 |
|---|---|
| FR-03-1 | 每个受保护接口声明所需的权限码，按 3.5 对照表执行 |
| FR-03-2 | 一个接口只对应一个权限码；同一接口存在多个动作时按动作拆分 |
| FR-03-3 | 无权限时返回 403，且**不得产生任何数据副作用**（含数据库写入、文件写入、外部调用） |
| FR-03-4 | 鉴权失败优先于业务校验：越权请求不应泄露"资源是否存在"等业务信息 |
| FR-03-5 | 允许同一接口在不同场景组合权限（如创建用户时携带角色需同时具备 `user:create` 与 `user:assign`） |
| FR-03-6 | 新增接口必须同步声明权限码，未声明权限码的业务接口不得上线 |

### FR-04 用户管理

| 编号 | 需求 |
|---|---|
| FR-04-1 | 创建用户支持可选 `role_ids`：省略（null）时自动分配默认角色；`role_ids: []` 视为非法创建请求并拒绝 |
| FR-04-2 | 携带非空 `role_ids` 需要同时具备 `user:create` 与 `user:assign` |
| FR-04-3 | 用户名、邮箱唯一性校验保持现状 |
| FR-04-4 | 用户列表/详情返回角色摘要（id/code/name），**不得嵌套权限明细**；权限明细通过角色管理接口（`role:list`）查看 |
| FR-04-5 | 分配角色为"整体替换"，需校验角色是否存在；空数组表示清空全部角色，但受 5.1 保护规则约束 |
| FR-04-6 | 不允许删除当前登录用户自身 |
| FR-04-7 | 不允许删除、禁用最后一个启用的超级管理员；不允许通过分配角色移除最后一个 admin 角色持有者（见 5.1） |
| FR-04-8 | 仅超级管理员可以授予或回收 `admin` 角色 |
| FR-04-9 | `is_superuser` 本期不开放修改接口，沿用种子数据 |
| FR-04-10 | 新增启用/禁用接口 `PUT /users/{id}/status`，权限 `user:update`；禁用立即生效，旧 token 下一次请求即失效 |
| FR-04-11 | 仅超级管理员可以删除、禁用或修改其他超级管理员的角色；禁止禁用当前登录用户自身 |
| FR-04-12 | 删除用户时必须在应用层事务内清理 `user_roles` 关联（不依赖 SQLite 外键级联） |

### FR-05 角色管理

| 编号 | 需求 |
|---|---|
| FR-05-1 | 角色 CRUD 权限按 3.5.1 执行 |
| FR-05-2 | 角色 `code` 创建后不可修改；名称、描述可修改 |
| FR-05-3 | 分配权限需校验权限 ID 是否存在；整体替换 |
| FR-05-4 | 删除角色前校验：不得有用户引用、不得是默认角色、不得是内置角色 |
| FR-05-5 | 内置角色（admin/operator/visitor）不可删除；名称与描述可改，`code` 不可改 |
| FR-05-6 | 角色列表返回权限数量或权限明细，供管理页展示 |

### FR-06 权限管理

| 编号 | 需求 |
|---|---|
| FR-06-1 | 权限 CRUD 权限按 3.5.1 执行 |
| FR-06-2 | 权限 `code` 创建后不可修改；名称、描述可修改 |
| FR-06-3 | 权限码格式校验：必须匹配 `^[a-z][a-z0-9_]*:[a-z][a-z0-9_]*$` 或 `^[a-z][a-z0-9_]*:\*$`；裸 `*` 不允许创建 |
| FR-06-4 | 删除权限前校验：不得被任何角色引用、不得是内置权限 |
| FR-06-5 | 权限列表按模块分组展示所需字段（模块名可由 code 前缀推导） |
| FR-06-6 | 内置权限不可删除；名称、描述可修改 |

### FR-07 默认角色配置

| 编号 | 需求 |
|---|---|
| FR-07-1 | 新增系统配置接口：`GET /system/settings`、`PUT /system/settings`，权限码 `system:config` |
| FR-07-2 | 至少支持 `rbac.default_role_code` 的读写；响应返回完整配置项 |
| FR-07-3 | 更新默认角色时校验角色存在 |
| FR-07-4 | 配置变更只影响后续新建用户，不回溯 |
| FR-07-5 | 前端系统管理提供"默认角色"配置入口（可先落在系统配置页） |
| FR-07-6 | 不具备 `system:config` 权限的访问返回 403 |

### FR-08 前端权限呈现

| 编号 | 需求 |
|---|---|
| FR-08-1 | 登录成功后调用 `/users/me` 获取用户、角色、权限，存入全局权限上下文（内存 + 必要的刷新恢复） |
| FR-08-2 | 侧边栏按 8.3 的映射过滤菜单；无任何可见子项的"系统管理"分组整体隐藏 |
| FR-08-3 | 路由守卫在"已登录"基础上校验页面所需权限；无权限访问直接渲染 403 页面，不请求数据 |
| FR-08-4 | 页面内的创建/编辑/删除/分配/上传/发布/测试/启停按钮按 8.4 映射隐藏 |
| FR-08-5 | 收到 403 时展示统一提示，并刷新 `/users/me` 重新计算权限（权限可能已变更） |
| FR-08-6 | 收到 401 时清除本地 token 与用户信息，跳转登录页 |
| FR-08-7 | 刷新页面后权限状态可恢复；`/users/me` 失败时按未登录处理 |
| FR-08-8 | Mock 模式保持可用：Mock 认证服务需返回一套 mock 权限，保证 UI 演示完整 |

### FR-09 错误契约

| 场景 | HTTP 状态 | 业务 code | message |
|---|---|---|---|
| 未登录 / token 无效 / token 过期 | 401 | 40100 | 未登录或登录已过期 |
| token 有效但用户不存在 / 已禁用 | 401 | 40101 | 账号不存在或已被禁用 |
| 已登录但无权限 | 403 | 40300 | 无权限执行该操作 |
| 业务校验失败 | 200（沿用现状） | 现有业务码 | 具体业务提示 |
| 服务端异常 | 500 | 500 | 服务器内部错误 |

要求：

- FR-09-1：上述认证/授权错误与业务错误均保持 `{code, message, data}` 统一结构；不得暴露 FastAPI 默认的 `{"detail": ...}`。
- FR-09-2：前端 `apiClient` 必须同时处理 HTTP 401、HTTP 403 与业务 `code`；收到 401 时同时清除 token 与本地用户信息。
- FR-09-3：403 响应不得泄露所需权限码细节给普通用户（可记录服务端日志）。
- FR-09-4：40100/40101 仅适用于受保护接口的 token 校验；登录流程中的"用户不存在/密码错误/账号禁用"继续沿用现有业务码 10002/10003/10004（HTTP 200），登录页交互不变。
- FR-09-5：缺失 token 时必须转换为统一结构，不得直接返回框架默认响应。

### FR-10 权限变更生效时效

| 编号 | 需求 |
|---|---|
| FR-10-1 | 角色权限、用户角色的变更对**接口调用**在下一次请求立即生效（服务端实时查询） |
| FR-10-2 | 前端菜单/按钮在刷新页面或收到 403 后重新拉取 `/users/me` 生效 |
| FR-10-3 | 本期不要求主动推送权限变更 |

### FR-11 存量数据与迁移

| 编号 | 需求 |
|---|---|
| FR-11-1 | 初始化数据补齐 `visitor` 角色及 3.6 定义的全部内置角色权限 |
| FR-11-2 | 补齐 3.5 中缺失的精确权限码（含 role/permission 的增删改、provider、model、prompt、knowledge、tool、agent 细分码、model:test、system:config 等）；现有资源通配码保留 |
| FR-11-3 | 建立默认配置 `rbac.default_role_code = visitor` |
| FR-11-4 | 对存量"已启用、非超级管理员、且零角色"的用户，一次性分配默认角色，并输出迁移日志 |
| FR-11-5 | 迁移必须幂等，可重复执行不产生重复数据 |
| FR-11-6 | 迁移后必须至少保留一个启用状态的超级管理员 |

### FR-12 内置数据保护

| 编号 | 需求 |
|---|---|
| FR-12-1 | 角色、权限增加"是否内置"标识，内置数据不可删除 |
| FR-12-2 | 内置角色 code：`admin`、`operator`、`visitor` |
| FR-12-3 | 内置权限：3.5 列出的全部 seed 权限码 |
| FR-12-4 | 内置数据允许修改名称与描述，不允许修改 code、不允许删除 |
| FR-12-5 | 若内置数据被直接改库破坏，系统启动时应记录错误日志并给出修复指引 |

---

## 5. 边界与安全规则

### 5.1 管理员与最后防线

| 编号 | 规则 |
|---|---|
| SR-01 | 系统必须始终保留至少一个启用的超级管理员（`is_superuser=true` 且 `is_active=true`）；校验点为删除用户、禁用用户、修改用户角色 |
| SR-02 | 必须始终保留至少一个启用的 admin 角色持有者；通过 `PUT /users/{id}/roles` 清空或移除该角色时同样校验 |
| SR-03 | 禁止删除当前登录用户自身 |
| SR-04 | 禁止禁用当前登录用户自身 |
| SR-05 | 只有超级管理员可以分配/回收 `admin` 角色 |
| SR-06 | 只有超级管理员可以删除、禁用或修改其他超级管理员的角色；`is_superuser` 本期不开放修改接口 |

### 5.2 防提权

- 超级管理员不受以下限制。
- 受保护权限定义为：前缀为 `role:`、`permission:`、`system:` 的任意权限，以及 `user:assign`、`user:delete`。
- 分配用户角色时：目标角色的权限集合若包含任一受保护权限，操作者必须是超级管理员。
- 修改角色权限时（`role:assign`）：新增或移除的权限中若包含任一受保护权限，操作者必须是超级管理员。
- 判断基于权限码的前缀或精确值，**不依赖是否存在字面通配码**（避免 `role:*` 与 `role:assign` 判定不一致）。
- 任何分配动作均记录操作者、目标对象、角色/权限 ID 到应用日志。

### 5.3 引用完整性

| 操作 | 规则 |
|---|---|
| 删除角色 | 被任何用户引用 → 拒绝；是默认角色 → 拒绝；内置 → 拒绝；应用层事务内清理 `role_permissions` |
| 删除权限 | 被任何角色引用 → 拒绝；内置 → 拒绝 |
| 删除用户 | 应用层事务内清理 `user_roles`（SQLite 未启用外键级联），并先通过 SR-01/02/03 |
| 删除默认角色 | 拒绝；必须先更换默认角色 |

### 5.4 其他

- 鉴权判定在数据库事务之外完成，失败不得开启写事务。
- 403 与 401 的响应时间不得暴露资源是否存在（先鉴权后查业务）。
- 本期权限查询采用实时数据库查询，单次请求额外开销目标 P95 < 10ms。

---

## 6. 接口需求

### 6.1 新增接口

| 方法 | 路径 | 所需权限 | 说明 |
|---|---|---|---|
| GET | `/api/v1/system/settings` | `system:config` | 获取系统配置（含默认角色） |
| PUT | `/api/v1/system/settings` | `system:config` | 更新系统配置 |
| PUT | `/api/v1/users/{id}/status` | `user:update` | 启用/禁用用户，请求体含 `is_active` |

### 6.2 变更接口

| 方法 | 路径 | 变更 |
|---|---|---|
| GET | `/api/v1/users/me` | 响应新增 `is_superuser`、`roles`、`permissions` |
| POST | `/api/v1/users` | 请求新增可选 `role_ids`；省略时分配默认角色，空数组拒绝 |
| PUT | `/api/v1/users/{id}/status` | 新增启用/禁用状态变更（见 6.1） |
| 全部受保护接口 | —— | 新增登录校验与权限校验，对照 3.5 |

### 6.3 匿名接口白名单

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 健康检查 |
| GET | `/api/v1/captcha` | 获取验证码 |
| POST | `/api/v1/captcha` | 校验验证码（登录流程内部使用） |
| POST | `/api/v1/auth/login` | 登录 |
| GET | `/docs`、`/openapi.json`、`/redoc` | API 文档 |

> 白名单之外的所有 `/api/v1/**` 接口必须登录；除仅需登录的 `GET /users/me` 外，还须通过对应权限校验。

---

## 7. 数据模型需求

### 7.1 现有模型（沿用）

- `users`：沿用现有字段（含 `is_active`、`is_superuser`），本期不新增字段。
- `roles`：`code` 唯一；新增 `is_system` 标识；本期**不新增**启用/禁用状态。
- `permissions`：`code` 唯一；新增 `is_system` 标识。
- `user_roles`、`role_permissions`：沿用复合主键；SQLite 运行库未开启 `PRAGMA foreign_keys`，关联删除必须在应用层事务内显式完成，不能依赖数据库级联。

### 7.2 新增模型

| 模型 | 字段 | 说明 |
|---|---|---|
| `system_settings` | `key`（主键，varchar）、`value`（text）、`updated_at` | 通用系统配置；首个键为 `rbac.default_role_code` |

### 7.3 索引与约束

- 已有：`users.username`、`users.email`、`roles.code`、`permissions.code` 唯一索引。
- 权限判定查询需覆盖：用户 → 用户角色 → 角色权限 → 权限码，建议在关联表外键列上建立索引。

### 7.4 种子数据变更

| 数据 | 变更 |
|---|---|
| 角色 | 新增 `visitor`；`admin`、`operator` 保持 |
| 权限 | 按 3.5 补齐全部精确码；现有资源通配码保留，两类记录并存 |
| 角色-权限 | admin 持有全部记录（含通配与精确）；operator 按 3.6；visitor 只读精确码 |
| 系统配置 | `rbac.default_role_code = visitor` |
| 用户 | 现有 admin 用户保持 `is_superuser=true` 且持有 admin 角色 |

---

## 8. 前端需求

### 8.1 权限数据流

```
登录成功 → 保存 token → 请求 /users/me → 获得 { user, roles, permissions }
        → 写入全局权限上下文 → 菜单/路由/按钮按权限渲染
```

- 刷新页面：存在 token 时重新请求 `/users/me` 恢复上下文。
- 权限上下文需提供统一的判断方法，例如"是否拥有某权限码"（需求，不限定实现形式）。
- 前端判断必须与服务端语义一致：支持精确匹配、`资源:*`，以及超级管理员的 `*` 展示标记。
- Mock 模式：`VITE_USE_MOCK=true` 时由 mock 认证服务返回演示用权限集合，保证页面完整可用。

### 8.2 路由守卫

| 状态 | 行为 |
|---|---|
| 无 token | 重定向 `/login`，携带原路径 |
| 有 token，`/users/me` 401 | 清除本地状态，重定向 `/login` |
| 已登录，访问无权限页面 | 渲染 403 页面，不发起业务请求 |
| 已登录，访问有权限页面 | 正常渲染 |

### 8.3 菜单与权限映射

| 菜单 | 路径 | 所需权限 |
|---|---|---|
| 工作台 | `/` | 登录即可 |
| Agent 管理 | `/agents/**` | `agent:list` |
| 模型管理 | `/models/**` | `model:list` 或 `provider:list` |
| Prompt 管理 | `/prompts/**` | `prompt:list` |
| 知识库 | `/knowledge/**` | `knowledge:list` |
| 工具管理 | `/tools/**` | `tool:list` |
| 对话日志 | `/conversations/**` | `conversation:list`（预留） |
| 数据统计 | `/analytics/**` | `analytics:view`（预留） |
| 系统管理 › 用户管理 | `/system/users` | `user:list` |
| 系统管理 › 角色管理 | `/system/roles` | `role:list` |
| 系统管理 › 权限管理 | `/system/permissions` | `permission:list` |
| 系统管理 › 系统配置 | `/system/settings` | `system:config` |
| 系统管理 › API密钥 | `/system/api-keys` | `apikey:list`（预留） |
| 系统管理 › 审计日志 | `/system/audit` | `audit:list`（预留） |
| 系统管理 › 告警规则 | `/system/alerts` | `alert:list`（预留） |

> "系统管理"分组仅当至少有一个可见子项时显示；模型管理菜单在 `model:list` 或 `provider:list` 任一存在时显示。预留权限码需先写入种子数据，管理角色默认拥有，visitor/operator 默认不拥有。

### 8.3.1 路由与权限映射（逐路由声明）

路由守卫必须为每个路由显式声明权限码，禁止仅按路径前缀放行：

| 路由 | 页面 | 所需权限 |
|---|---|---|
| `/` | 工作台 | 登录 |
| `/profile`、`/settings` | 个人中心/设置 | 登录 |
| `/agents`、`/agents/:id`、`/agents/:id/versions`、`/agents/:id/monitor` | Agent 列表/详情/版本/监控 | `agent:list` |
| `/agents/create` | 创建 Agent | `agent:create` |
| `/agents/:id/edit` | 编辑 Agent | `agent:update` |
| `/agents/:id/test` | 测试 Agent | `agent:execute` |
| `/models` | 模型列表 | `model:list` |
| `/models/create` | 添加模型 | `model:create` |
| `/models/:id/edit` | 编辑模型 | `model:update` |
| `/models/:id/test` | 测试模型 | `model:test`（预留） |
| `/models/providers` | 供应商管理 | `provider:list` |
| `/prompts`、`/prompts/:id/versions` | Prompt 列表/版本 | `prompt:list` |
| `/prompts/create` | 创建 Prompt | `prompt:create` |
| `/prompts/:id/edit` | 编辑 Prompt | `prompt:update` |
| `/knowledge`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments` | 知识库列表/详情/文档/分段 | `knowledge:list` |
| `/knowledge/create` | 创建知识库 | `knowledge:create` |
| `/knowledge/:id/test` | 检索测试 | `knowledge:test` |
| `/tools`、`/tools/:id` | 工具列表/详情 | `tool:list` |
| `/tools/create` | 注册工具 | `tool:create` |
| `/conversations/**` | 对话日志 | `conversation:list`（预留） |
| `/analytics/**` | 数据统计 | `analytics:view`（预留） |
| `/system/users` | 用户管理 | `user:list` |
| `/system/roles` | 角色管理 | `role:list` |
| `/system/permissions` | 权限管理 | `permission:list` |
| `/system/settings` | 系统配置 | `system:config` |
| `/system/api-keys` | API密钥 | `apikey:list`（预留） |
| `/system/audit` | 审计日志 | `audit:list`（预留） |
| `/system/alerts` | 告警规则 | `alert:list`（预留） |
| 未列出的其他路由 | —— | 登录 |

> 页面内的写操作仍由 8.4 的按钮权限与后端接口权限双重约束；路由权限只决定能否进入页面。

### 8.4 按钮级控制

| 页面 | 操作 | 所需权限 |
|---|---|---|
| 用户管理 | 新建用户 | `user:create` |
| 用户管理 | 分配角色 | `user:assign` |
| 用户管理 | 启用/禁用 | `user:update` |
| 用户管理 | 删除用户 | `user:delete` |
| 角色管理 | 新建角色 | `role:create` |
| 角色管理 | 编辑角色 | `role:update` |
| 角色管理 | 删除角色 | `role:delete` |
| 角色管理 | 分配权限 | `role:assign` |
| 权限管理 | 新建/编辑/删除 | `permission:create/update/delete` |
| Agent 列表/详情 | 创建/编辑/删除/启停/发布 | `agent:create/update/delete/execute/publish` |
| 模型与供应商页 | 创建/编辑/删除/测试 | `model:create/update/delete/test`、`provider:*` |
| Prompt 页 | 创建/编辑/删除/发布/回滚 | `prompt:*` |
| 知识库页 | 创建/编辑/删除/上传/检索测试 | `knowledge:*` |
| 工具页 | 注册/编辑/删除/启停/测试 | `tool:*` |

### 8.5 403 页面

- 展示"无权限访问"、当前账号、可返回工作台。
- 不得渲染目标页面的任何数据或组件。
- 提供"刷新权限"操作（重新拉取 `/users/me`）。

---

## 9. 验收标准

| 编号 | 场景 | 预期 |
|---|---|---|
| AC-01 | 匿名调用 `GET /users/search` | HTTP 401，响应体为统一结构，code 40100，无数据返回 |
| AC-02 | 匿名调用 `DELETE /users/{id}` | HTTP 401，用户仍存在 |
| AC-03 | 匿名调用 `POST /roles` | HTTP 401，角色未创建 |
| AC-04 | visitor 用户调用 `POST /users` | HTTP 403，code 40300，用户未创建 |
| AC-05 | visitor 用户调用 `PUT /users/{id}/roles` | HTTP 403，角色未变更 |
| AC-06 | visitor 用户调用全部 `GET` 业务列表接口 | 200，正常返回 |
| AC-07 | visitor 用户调用 `DELETE /knowledge-bases/{id}` | 403，知识库仍存在 |
| AC-08 | operator 用户创建/修改业务资源 | 200，成功 |
| AC-09 | operator 用户删除业务资源 | 403 |
| AC-10 | 管理员创建新用户，不指定角色 | 新用户自动获得 `visitor` 角色，登录后只能查看业务模块 |
| AC-11 | 管理员创建新用户并指定 `operator` 角色 | 新用户获得 operator，不继承 visitor |
| AC-12 | 超级管理员修改角色权限后，目标用户下一次请求即按新权限判定 | 无需重新登录 |
| AC-13 | 通过 `PUT /users/{id}/status` 禁用用户后，使用其旧 token 请求 `/users/me` | 401，code 40101 |
| AC-14 | 删除角色但其仍被用户引用 | 业务错误，删除失败 |
| AC-15 | 删除被角色引用的权限 | 业务错误，删除失败 |
| AC-16 | 删除、禁用最后一个超级管理员，或移除最后一个 admin 角色持有者的 admin 角色 | 操作被拒绝 |
| AC-17 | 删除或禁用当前登录用户自身 | 操作被拒绝 |
| AC-18 | 前端以 visitor 登录 | 侧边栏不显示系统管理分组；直接访问 `/system/users` 显示 403 页面 |
| AC-19 | 前端以 operator 登录 | 业务页面可见创建/编辑按钮，不可见删除按钮；系统管理仅"用户/角色/权限"查看入口 |
| AC-20 | 前端收到 401 | 清除 token 与本地用户信息，跳转登录页 |
| AC-21 | 令牌/权限变更后刷新页面 | 菜单与按钮按最新权限渲染 |
| AC-22 | Mock 模式启动前端 | 全部页面可正常演示，无权限报错 |
| AC-23 | 仅有 `agent:list` 的用户直接访问 `/agents/create` | 渲染 403 页面，不发起业务请求 |
| AC-24 | 通过 `POST /users` 传入 `role_ids: []` | 请求被拒绝，用户未创建 |
| AC-25 | 仅有 `user:list` 的用户调用 `GET /users/{id}` 或 `GET /users/{id}/roles` | 仅返回角色摘要，不含权限明细 |
| AC-26 | 非超级管理员通过 `user:assign` 授予含 `role:`/`permission:`/`system:` 权限的角色 | 403 |
| AC-27 | 非超级管理员通过 `role:assign` 为目标角色添加 `permission:delete` | 403 |
| AC-28 | 匿名请求任意受保护接口 | 响应体为统一结构，不出现 FastAPI 默认 `detail` |

---

## 10. 测试与安全用例

### 10.1 接口鉴权矩阵

- 以"匿名 / visitor / operator / admin 角色（非 superuser）/ superuser"五种身份，遍历 3.5 的全部精确权限码对应接口；通配码以专项用例验证。
- 每条用例断言：HTTP 状态、业务 code、数据是否发生变化。
- 矩阵覆盖：查询、创建、修改、删除、分配、发布、上传、测试、启停。

### 10.2 越权与提权

| 用例 | 预期 |
|---|---|
| visitor 直接调用系统管理写接口 | 403 |
| operator 调用角色分配接口 | 403 |
| 普通管理员给他人授予 admin 角色 | 403 |
| 非超级管理员删除、禁用或修改其他超级管理员的角色 | 拒绝 |
| 非超级管理员通过 `user:assign` 授予含 `role:`/`permission:`/`system:` 权限的角色 | 403 |
| 非超级管理员通过 `role:assign` 为目标角色添加 `permission:delete` | 403 |
| 非超级管理员删除非最后的 admin 角色持有者（具备 `user:delete`） | 允许 |
| 通过 `PUT /users/{id}/roles` 清空最后一个 admin 角色持有者的角色 | 拒绝 |
| 通过构造不存在的资源 ID 触发 403 与 404 的差异 | 先返回 403，不泄露资源存在性 |

### 10.3 回归

- 登录、验证码、用户/角色/权限现有 CRUD 功能不受影响。
- 已有前端页面在 Mock 模式下行为不变。
- 种子数据重复执行不产生重复项。

---

## 11. 风险与待确认

### 11.1 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 绝大多数接口首次要求登录（知识库上传原本已要求），已有匿名调用方失败 | 前端页面 401 | 前后端同批发布；白名单明确 |
| 迁移时给存量零角色用户批量分配 visitor | 可能赋予预期外权限 | 仅只读；记录迁移日志；管理员可调整 |
| 管理员配置失误导致无人可管理系统 | 平台失控 | 最后管理员保护 + 迁移校验 |
| 认证/授权改为 401/403（业务异常仍 200）；未带 token 当前为框架默认 `detail` 响应 | 现有前端判断失效 | 前端客户端同步改造；异常处理器统一响应体 |
| SQLite 外键级联未生效 | 删除用户/角色后关联表残留 | 应用层事务内显式清理，并纳入回归用例 |
| 每次请求查询权限带来性能开销 | 接口变慢 | 先实测；后续可加短 TTL 缓存（非本期） |

### 11.2 发布与回滚

1. 先执行数据迁移与种子补齐（角色、权限、默认配置、存量用户补角色）。
2. 后端发布鉴权与系统配置接口。
3. 前端发布权限上下文、菜单/路由/按钮控制。
4. 回滚：保留数据库新增表与字段（向后兼容），回滚应用版本即可恢复旧行为；迁移脚本提供幂等重跑能力。

### 11.3 待用户确认项

| 编号 | 问题 | 当前建议 |
|---|---|---|
| Q-01 | operator 是否允许删除业务资源（当前建议不允许） | 不允许 |
| Q-02 | 存量零角色用户是否统一补 visitor（当前建议补） | 补 |
| Q-03 | 对话日志、数据统计等后端未实现模块是否纳入本期菜单过滤 | 纳入：按预留权限码过滤（见 8.3.1） |
| Q-04 | 是否仅超级管理员可授予 admin 角色 | 是 |
| Q-05 | 默认角色初始值是否为 visitor | 是 |

### 11.4 本期已定决策（评审阶段作出，审核时可调整）

| 编号 | 决策 |
|---|---|
| D-01 | 本期不引入角色启用/禁用状态；默认角色只校验"存在" |
| D-02 | 新增 `PUT /users/{id}/status`（权限 `user:update`），禁用即时生效 |
| D-03 | 裸 `*` 不落库，仅作为 `/users/me` 对超级管理员的展示标记 |
| D-04 | 精确码与资源通配码并存；admin 角色持有全部权限记录 |
| D-05 | 前端路由守卫逐路由声明权限，不按路径前缀放行 |
| D-06 | `role_ids: []` 创建时拒绝；更新时表示清空，受最后管理员保护约束 |
| D-07 | 用户接口只返回角色摘要，不嵌套权限明细 |
| D-08 | 登录失败沿用业务码 10002/10003/10004；40100/40101 仅用于 token 校验 |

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
| 模型 | POST | `/models/{id}/test` | `model:test`（预留，后端接口待实现） |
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

> 路由前缀统一为 `/api/v1`。
>
> 1. `GET /users/{id}` 与 `GET /users/{id}/roles` 仅返回角色摘要（id/code/name），不得嵌套权限明细；权限明细通过角色管理接口查看。
> 2. `model:test`、`conversation:list`、`analytics:view`、`apikey:list`、`audit:list`、`alert:list` 为预留权限码，对应后端接口本期未实现，菜单/路由先按权限码控制。

---

## 附录 B：权限码汇总

系统管理（15）：`user:list`、`user:create`、`user:update`、`user:assign`、`user:delete`、`role:list`、`role:create`、`role:update`、`role:delete`、`role:assign`、`permission:list`、`permission:create`、`permission:update`、`permission:delete`、`system:config`

业务模块（33）：
`provider:list/create/update/delete/test`、
`model:list/create/update/delete/test`、
`prompt:list/create/update/delete/publish`、
`knowledge:list/create/update/delete/upload/test`、
`tool:list/create/update/delete/toggle/test`、
`agent:list/create/update/delete/execute/publish`

预留（5）：`conversation:list`、`analytics:view`、`apikey:list`、`audit:list`、`alert:list`

通配：资源级 5 个（`agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*`）作为数据库记录保留；全局 `*` **不落库**，仅作为 `/users/me` 对超级管理员的展示标记。

---

## 附录 C：与 V1 的差异

| 维度 | V1（PROJECT_SPEC.md） | V2（本文档） |
|---|---|---|
| 权限定位 | 权限只是可维护的数据 | 权限参与接口鉴权与前端呈现 |
| 接口保护 | 仅 `/users/me` 与知识库文档上传校验登录 | 白名单外全部接口需登录 + 权限 |
| 新建用户 | 无角色 | 自动获得默认角色（visitor），可显式指定 |
| 前端菜单 | 写死全量 | 按权限过滤，含路由与按钮级 |
| 错误处理 | 业务异常 HTTP 200；未认证为框架默认 401 | 业务异常仍 200；认证/授权统一为 401/403 |
| 内置数据 | 无保护 | 内置角色/权限受保护 |
| 安全边界 | 无 | 最后管理员、防提权、引用完整性 |

---

*本 PRD 为需求对齐产物，不包含实现代码。审核通过后方可进入技术方案与开发计划阶段。*
