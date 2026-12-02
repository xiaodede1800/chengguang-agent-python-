# 计划书索引

本目录保存辰光 Agent 平台各模块的实施计划。计划以 V3 PRD 为需求基线，按模块拆分；每份计划包含文件结构、接口约定、任务拆解与验收映射，不包含实现代码。

- **需求基线：** `docs/prd/PROJECT_PRD_V3.md`
- **命名规范：** `<module>-plan.md`
- **状态：** 待用户审核

## 计划清单

| 计划 | 模块 | 说明 |
|---|---|---|
| `rbac-core-plan.md` | RBAC 鉴权核心 | 权限目录、匹配规则、登录/权限依赖、401/403 契约 |
| `auth-plan.md` | 认证与验证码 | 登录、验证码、匿名白名单、登录失败业务码 |
| `user-plan.md` | 用户管理 | 默认角色、用户启停、最后管理员、`/users/me` |
| `role-plan.md` | 角色管理 | 内置角色保护、删除引用校验、分配权限防提权 |
| `permission-plan.md` | 权限管理 | 权限码规范、内置权限保护、引用校验 |
| `system-plan.md` | 系统配置 | `system_settings`、默认角色配置 |
| `provider-plan.md` | 供应商管理 | 供应商 CRUD、连接测试、删除引用校验 |
| `model-plan.md` | 模型管理 | 模型 CRUD、`model:test` 预留权限 |
| `prompt-plan.md` | Prompt 管理 | Prompt CRUD、发布/回滚权限 |
| `knowledge-plan.md` | 知识库管理 | 知识库、文档上传、分段、检索测试权限 |
| `tool-plan.md` | 工具管理 | 工具注册、启停、测试权限 |
| `agent-plan.md` | Agent 管理 | Agent CRUD、启停、发布/回滚权限 |
| `frontend-rbac-plan.md` | 前端权限呈现 | 权限上下文、菜单/路由/按钮、403 页面 |
| `migration-plan.md` | 数据迁移与种子 | 幂等种子、默认角色回填、迁移入口 |
| `acceptance-plan.md` | 验收计划 | 跨模块验收矩阵、五身份测试、手工验收 |

## 建议实施顺序

1. `rbac-core-plan.md`
2. `migration-plan.md`、`system-plan.md`
3. `auth-plan.md`、`user-plan.md`、`role-plan.md`、`permission-plan.md`
4. `provider-plan.md`、`model-plan.md`、`prompt-plan.md`、`knowledge-plan.md`、`tool-plan.md`、`agent-plan.md`
5. `frontend-rbac-plan.md`
6. `acceptance-plan.md`

## 说明

- 参考命名清单中的 `acceptance-plan.md` 与 `README.md` 已补齐。
- `system-plan.md` 为 V3 系统配置模块的独立计划，参考清单中没有对应项，保留为额外计划。
- 各计划之间的交叉引用已同步为本目录中的英文短名。
