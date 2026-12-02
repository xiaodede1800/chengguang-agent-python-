# 用户与权限 UI 原型

深色「晨光台账」控制台，服务于 V3 PRD 的 RBAC 用户管理流程。纯静态 HTML + CSS + JavaScript，无构建步骤、无后端依赖。

## 运行

在本目录启动任意静态服务器：

`python -m http.server 8765 --bind 127.0.0.1`

访问 `http://127.0.0.1:8765/index.html`。建议使用 HTTP 方式打开，以确保 `localStorage` 在页面间正常保存 Mock 修改。

## 页面

| 页面 | 文件 | 内容 |
|---|---|---|
| 用户与权限 | `index.html` | 用户列表、角色构成筛选、搜索、分页、启停与删除 |
| 用户详情 | `user-detail.html?id=u-001` | 账号信息、角色与权限、最近活动、分配角色 |
| 新建用户 | `user-create.html` | 默认角色 / 指定角色、表单校验、创建后回到列表 |
| 角色与权限 | `roles.html` | 三个内置角色与代表性权限矩阵 |
| 访问受限 | `forbidden.html` | 403 页面与视角切换 |
| 原型范围 | `placeholder.html` | 未实现模块的占位说明，保证导航无死链 |

## 权限视角

右上角「视角」可切换四种身份，用于演示 RBAC 呈现：

| 视角 | 用户管理表现 |
|---|---|
| 超级管理员 | 全部操作可用，可分配 admin 角色 |
| 管理员 | 可查看、创建、分配角色、启停、删除；admin 角色不可调整 |
| 运营人员 | 仅可查看用户与角色；新建、分配、启停、删除全部隐藏 |
| 访客 | 没有 `user:list`，访问用户管理会跳转 403 |

视角会写入 `localStorage`，也可通过 URL 参数指定，例如 `?view=operator`。

## Mock 数据

- 种子数据在 `assets/data.js`：14 个用户、3 个内置角色、权限矩阵与权限样例。
- 页面修改写入 `localStorage`：`cg_users_v1`（用户）与 `cg_view_role`（视角）。
- 侧边栏底部「重置演示数据」清空本地改动并恢复种子数据。
- 新建用户会追加到列表；删除、启停、分配角色在页面间保留。

## 交互

- 列表：角色构成带点击筛选、搜索、角色/状态筛选、分页、行点击进入详情。
- 详情：分配角色弹窗、启停、删除；禁止操作当前登录账号；最后一名启用管理员不能被停用/删除。
- 新建：默认角色 visitor；指定角色至少选择一个；用户名/邮箱唯一性与格式校验；admin 角色仅超级管理员可分配。
- 403：展示缺失权限码、当前视角，可直接切换为管理员视角。
- 导航：侧边栏、面包屑、返回按钮、占位页之间均可跳转。

## 截图

| 截图 | 内容 |
|---|---|
| `screenshots/01-user-list.png` | 用户列表（管理员视角） |
| `screenshots/02-user-detail.png` | 用户详情 |
| `screenshots/03-user-create.png` | 新建用户（默认角色） |
| `screenshots/04-roles.png` | 角色与权限矩阵 |
| `screenshots/05-forbidden.png` | 403 页面（访客视角） |
| `screenshots/06-operator-view.png` | 运营视角只读列表 |
| `screenshots/07-mobile.png` | 移动端列表 |
| `screenshots/08-create-specified.png` | 新建用户（指定角色） |
| `screenshots/09-role-dialog.png` | 分配角色弹窗 |

![用户列表](screenshots/01-user-list.png)

## 设计说明

- **主题**：深色「晨光台账」。墨色底、暖琥珀主强调、薄荷绿辅助、灰蓝访客色。
- **字体**：Bahnschrift（标题/数字）、Segoe UI Variable（正文）、Cascadia Code（权限码与时间）。
- **标志性元素**：角色构成带（role strata）既是角色分布，也是筛选入口；表格行使用角色色脊线与状态脉冲。
- **动效**：页面加载的单一入场序列、角色带绘制、状态脉冲与弹窗/Toast 过渡；`prefers-reduced-motion` 下关闭。
- **响应式**：980px 以下侧边栏转为抽屉；600px 以下表格转为卡片式行布局。
- **可访问性**：跳过链接、语义化表格、可见焦点、`aria-live` Toast、原生 `dialog`、减少动效支持。
- **截图模式**：URL 加 `snap=1` 关闭过渡与动画，避免无头浏览器截到中间态。

## 范围

本原型只覆盖用户与权限管理，所有操作均为前端 Mock；不包含真实接口、鉴权校验或生产级错误处理。页面与交互依据 `docs/prd/PROJECT_PRD_V3.md` 与 `docs/design/plans/user-plan.md`。
