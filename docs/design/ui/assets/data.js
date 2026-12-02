/* Mock data + permission model for the user-management prototype. */
window.CG_DATA = {
  currentUserId: "u-001",

  roles: {
    admin: {
      code: "admin",
      name: "管理员",
      color: "amber",
      permissions: 53,
      description: "拥有平台全部权限，负责账号、角色与系统配置。内置角色，不可删除。"
    },
    operator: {
      code: "operator",
      name: "运营人员",
      color: "mint",
      permissions: 30,
      description: "可创建和维护业务资源，不能删除资源，也不能管理角色与权限。"
    },
    visitor: {
      code: "visitor",
      name: "访客",
      color: "slate",
      permissions: 6,
      description: "仅可查看业务模块，不能做任何变更。新账号的默认角色。"
    }
  },

  viewRoles: {
    superuser: { name: "超级管理员", permissions: ["*"] },
    admin: {
      name: "管理员",
      permissions: [
        "user:list", "user:create", "user:update", "user:assign", "user:delete",
        "role:list", "permission:list", "system:config"
      ]
    },
    operator: { name: "运营人员", permissions: ["user:list", "role:list", "permission:list"] },
    visitor: {
      name: "访客",
      permissions: ["model:list", "prompt:list", "knowledge:list", "tool:list", "agent:list"]
    }
  },

  seedUsers: [
    {
      id: "u-001", name: "陈砚舟", username: "chenyanzhou", email: "chenyanzhou@chenguang.ai",
      roles: ["admin"], status: "active", lastLogin: "今天 09:42", createdAt: "2026-03-18"
    },
    {
      id: "u-002", name: "林晚晴", username: "linwanqing", email: "linwanqing@chenguang.ai",
      roles: ["operator"], status: "active", lastLogin: "今天 08:16", createdAt: "2026-04-02"
    },
    {
      id: "u-003", name: "周予安", username: "zhouyuan", email: "zhouyuan@chenguang.ai",
      roles: ["visitor"], status: "active", lastLogin: "昨天 18:20", createdAt: "2026-05-11"
    },
    {
      id: "u-004", name: "顾清和", username: "guqinghe", email: "guqinghe@chenguang.ai",
      roles: ["operator"], status: "inactive", lastLogin: "2026-11-26 14:08", createdAt: "2026-05-19"
    },
    {
      id: "u-005", name: "苏叶", username: "suye", email: "suye@chenguang.ai",
      roles: ["visitor"], status: "active", lastLogin: "昨天 11:32", createdAt: "2026-06-03"
    },
    {
      id: "u-006", name: "陆知行", username: "luzhixing", email: "luzhixing@chenguang.ai",
      roles: ["admin"], status: "active", lastLogin: "今天 07:55", createdAt: "2026-03-21"
    },
    {
      id: "u-007", name: "许听澜", username: "xutinglan", email: "xutinglan@chenguang.ai",
      roles: ["operator"], status: "active", lastLogin: "2026-12-01 17:41", createdAt: "2026-06-15"
    },
    {
      id: "u-008", name: "沈照", username: "shenzhao", email: "shenzhao@chenguang.ai",
      roles: ["visitor"], status: "active", lastLogin: "2026-12-01 15:09", createdAt: "2026-07-01"
    },
    {
      id: "u-009", name: "江屿", username: "jiangyu", email: "jiangyu@chenguang.ai",
      roles: ["visitor"], status: "inactive", lastLogin: "2026-11-18 10:22", createdAt: "2026-07-12"
    },
    {
      id: "u-010", name: "温以宁", username: "wenyining", email: "wenyining@chenguang.ai",
      roles: ["operator"], status: "active", lastLogin: "2026-12-01 09:14", createdAt: "2026-08-04"
    },
    {
      id: "u-011", name: "程见微", username: "chengjianwei", email: "chengjianwei@chenguang.ai",
      roles: ["visitor"], status: "active", lastLogin: "2026-11-30 16:55", createdAt: "2026-08-22"
    },
    {
      id: "u-012", name: "宋知遥", username: "songzhiyao", email: "songzhiyao@chenguang.ai",
      roles: ["visitor"], status: "active", lastLogin: "2026-11-29 13:07", createdAt: "2026-09-06"
    },
    {
      id: "u-013", name: "唐樾", username: "tangyue", email: "tangyue@chenguang.ai",
      roles: ["operator"], status: "active", lastLogin: "2026-11-28 19:33", createdAt: "2026-09-18"
    },
    {
      id: "u-014", name: "白露", username: "bailu", email: "bailu@chenguang.ai",
      roles: ["visitor"], status: "active", lastLogin: "2026-11-27 09:48", createdAt: "2026-10-02"
    }
  ],

  permissionMatrix: [
    { code: "user:list", name: "查看用户", admin: true, operator: true, visitor: false },
    { code: "user:create", name: "创建用户", admin: true, operator: false, visitor: false },
    { code: "user:assign", name: "分配角色", admin: true, operator: false, visitor: false },
    { code: "user:update", name: "启用 / 停用", admin: true, operator: false, visitor: false },
    { code: "user:delete", name: "删除用户", admin: true, operator: false, visitor: false },
    { code: "role:list", name: "查看角色", admin: true, operator: true, visitor: false },
    { code: "role:assign", name: "分配角色权限", admin: true, operator: false, visitor: false },
    { code: "permission:delete", name: "删除权限", admin: true, operator: false, visitor: false },
    { code: "agent:list", name: "查看 Agent", admin: true, operator: true, visitor: true },
    { code: "agent:create", name: "创建 Agent", admin: true, operator: true, visitor: false },
    { code: "agent:delete", name: "删除 Agent", admin: true, operator: false, visitor: false },
    { code: "knowledge:upload", name: "上传知识库文档", admin: true, operator: true, visitor: false },
    { code: "knowledge:test", name: "知识库检索测试", admin: true, operator: true, visitor: false },
    { code: "tool:toggle", name: "启停工具", admin: true, operator: true, visitor: false },
    { code: "system:config", name: "系统配置", admin: true, operator: false, visitor: false }
  ],

  roleSamples: {
    admin: ["user:assign", "role:assign", "permission:delete", "system:config", "agent:publish"],
    operator: ["agent:create", "knowledge:upload", "prompt:publish", "tool:test"],
    visitor: ["agent:list", "knowledge:list", "model:list", "tool:list"]
  },

  reasonMessages: {
    "user:list": "当前视角没有 user:list 权限，无法进入用户管理。访客只能浏览业务模块。",
    "user:create": "当前视角没有 user:create 权限，无法新建用户。运营人员可以查看用户，但不能创建账号。",
    "role:list": "当前视角没有 role:list 权限，无法查看角色与权限。",
    default: "当前视角没有访问该页面所需的权限。"
  }
};
