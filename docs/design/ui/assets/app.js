/* 辰光 · 用户与权限原型交互层
   纯静态页面：Mock 数据 + localStorage 持久化 + 页面跳转。 */
(function () {
  "use strict";

  const D = window.CG_DATA;
  const STORAGE_USERS = "cg_users_v1";
  const STORAGE_VIEW = "cg_view_role";
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const qs = new URLSearchParams(location.search);
  const page = document.body.dataset.page || "";

  /* ---------- storage ---------- */
  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* file:// may block */ }
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }
  function loadUsers() {
    const raw = safeGet(STORAGE_USERS);
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) { /* fall through to seed */ }
    }
    return D.seedUsers.map((u) => Object.assign({}, u, { roles: u.roles.slice() }));
  }
  function saveUsers(next) { safeSet(STORAGE_USERS, JSON.stringify(next)); }

  let users = loadUsers();

  /* ---------- session view role ---------- */
  function getViewRole() {
    const fromUrl = qs.get("view");
    if (fromUrl && D.viewRoles[fromUrl]) {
      safeSet(STORAGE_VIEW, fromUrl);
      return fromUrl;
    }
    const saved = safeGet(STORAGE_VIEW);
    if (saved && D.viewRoles[saved]) return saved;
    return "superuser";
  }
  function setViewRole(role) {
    if (D.viewRoles[role]) safeSet(STORAGE_VIEW, role);
  }
  function viewMeta() { return D.viewRoles[getViewRole()]; }
  function can(permission) {
    const perms = viewMeta().permissions;
    if (perms.indexOf("*") !== -1) return true;
    const resource = permission.split(":")[0] + ":*";
    return perms.indexOf(permission) !== -1 || perms.indexOf(resource) !== -1;
  }
  function requirePermission(permission) {
    if (can(permission)) return true;
    location.replace("forbidden.html?reason=" + encodeURIComponent(permission) + "&view=" + encodeURIComponent(getViewRole()));
    return false;
  }

  /* ---------- helpers ---------- */
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function withView(href) {
    if (!href || /^(https?:|mailto:|#)/.test(href)) return href || "";
    const parts = href.split("#");
    const base = parts[0];
    const hash = parts.length > 1 ? "#" + parts.slice(1).join("#") : "";
    if (base.indexOf("view=") !== -1) return href;
    const sep = base.indexOf("?") === -1 ? "?" : "&";
    return base + sep + "view=" + encodeURIComponent(getViewRole()) + hash;
  }
  function roleMeta(code) {
    return D.roles[code] || { code: code, name: code, color: "slate", permissions: 0, description: "" };
  }
  function primaryRole(user) {
    return (user.roles && user.roles[0]) || "visitor";
  }
  function roleChip(code) {
    const r = roleMeta(code);
    return '<span class="chip" data-role="' + r.code + '"><span class="dot"></span>' + escapeHtml(r.name) + "</span>";
  }
  function roleChips(codes) {
    if (!codes || !codes.length) return '<span class="chip-code">无角色</span>';
    return codes.map(roleChip).join("");
  }
  function statusHtml(status) {
    const active = status === "active";
    return '<span class="status"><span class="status-dot ' + (active ? "is-active" : "") + '"></span>' +
      (active ? "启用" : "已停用") + "</span>";
  }
  function avatarHtml(user, cls) {
    const first = (user.name || user.username || "?").slice(0, 1);
    return '<span class="avatar ' + (cls || "avatar-sm") + '" data-role="' + primaryRole(user) + '" aria-hidden="true">' +
      escapeHtml(first) + "</span>";
  }
  function initials(value) { return (value || "?").slice(0, 1); }
  function icon(name) {
    const paths = {
      grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      bot: '<rect x="5" y="7" width="14" height="12" rx="3"/><path d="M12 3v4"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M9 17h6"/>',
      shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
      shieldCheck: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
      key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.5 12.5 8-8"/><path d="m16 7 2 2"/><path d="m18.5 4.5 2 2"/>',
      activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
      settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-4v-.1A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14.9H3v-4h.1A1.7 1.7 0 0 0 4.6 9.9a1.7 1.7 0 0 0-.3-1.9l-.1-.1 2.8-2.8.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3.1V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1H21v4h-.1a1.7 1.7 0 0 0-1.5.9z"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
      plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
      menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
      x: '<path d="m6 6 12 12"/><path d="m18 6-12 12"/>',
      arrowLeft: '<path d="m15 18-6-6 6-6"/>',
      lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
      refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
      check: '<path d="m5 12 4 4L19 6"/>',
      trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
      pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
      play: '<path d="m7 4 13 8-13 8V4z"/>',
      eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
      alert: '<path d="M12 3 2 21h20L12 3z"/><path d="M12 9v5"/><path d="M12 18h.01"/>'
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (paths[name] || paths.info) + "</svg>";
  }
  function toast(title, message, type) {
    let region = $(".toast-region");
    if (!region) {
      region = document.createElement("div");
      region.className = "toast-region";
      region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    const el = document.createElement("div");
    el.className = "toast" + (type === "error" ? " is-error" : "");
    el.innerHTML = icon(type === "error" ? "alert" : "check") +
      '<div><strong>' + escapeHtml(title) + "</strong>" +
      (message ? "<span>" + escapeHtml(message) + "</span>" : "") + "</div>";
    region.appendChild(el);
    window.setTimeout(function () {
      el.style.opacity = "0";
      el.style.transform = "translateY(6px)";
      window.setTimeout(function () { el.remove(); }, 240);
    }, 3400);
  }
  function showDialog(html) {
    const dlg = document.createElement("dialog");
    dlg.innerHTML = html;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", function () { dlg.remove(); });
    dlg.addEventListener("click", function (event) {
      if (event.target === dlg) dlg.close();
    });
    dlg.showModal();
    return dlg;
  }
  function closeOnEsc(dlg) {
    dlg.addEventListener("keydown", function (event) {
      if (event.key === "Escape") { event.preventDefault(); dlg.close(); }
    });
  }

  /* ---------- shell ---------- */
  function navLink(item, active) {
    const current = active === item.key ? ' aria-current="page"' : "";
    return '<a class="nav-link" href="' + escapeHtml(withView(item.href)) + '"' + current + ">" +
      icon(item.icon) + "<span>" + escapeHtml(item.label) + "</span>" +
      (item.count != null ? '<span class="nav-count">' + item.count + "</span>" : "") + "</a>";
  }
  function renderShell(active, crumbs) {
    const role = getViewRole();
    const q = qs.get("q") || "";
    const rail = $("#rail-root");
    const top = $("#topbar-root");
    if (rail) {
      const groups = [
        { title: "平台", links: [
          { href: "placeholder.html?module=工作台", icon: "grid", label: "概览" },
          { href: "placeholder.html?module=Agent 管理", icon: "bot", label: "Agent 管理" },
          { href: "index.html", icon: "users", label: "用户与权限", key: "users", count: users.length }
        ]},
        { title: "系统", links: [
          { href: "roles.html", icon: "shield", label: "角色与权限", key: "roles", count: Object.keys(D.roles).length },
          { href: "roles.html#permissions", icon: "key", label: "权限目录" },
          { href: "placeholder.html?module=审计日志", icon: "activity", label: "审计日志" },
          { href: "placeholder.html?module=系统配置", icon: "settings", label: "系统配置" }
        ]}
      ];
      rail.innerHTML =
        '<a class="brand" href="' + escapeHtml(withView("index.html")) + '">' +
          '<span class="brand-mark" aria-hidden="true"><span></span></span>' +
          '<span class="brand-text"><strong>辰光</strong><small>access control</small></span>' +
        "</a>" +
        '<nav class="rail-nav" aria-label="主导航">' +
          groups.map(function (group) {
            return '<div class="nav-group"><p class="nav-title">' + group.title + "</p>" +
              group.links.map(function (item) { return navLink(item, active); }).join("") + "</div>";
          }).join("") +
        "</nav>" +
        '<div class="rail-foot">' +
          '<div class="rail-note"><span class="status-dot is-active"></span><span>原型环境，Mock 数据</span></div>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-reset title="清除本地改动并恢复演示数据">重置演示数据</button>' +
        "</div>";
    }
    if (top) {
      const crumbHtml = crumbs.map(function (item, index) {
        const last = index === crumbs.length - 1;
        if (item.href) return '<a href="' + escapeHtml(withView(item.href)) + '">' + escapeHtml(item.label) + "</a>";
        return '<span class="' + (last ? "current" : "") + '">' + escapeHtml(item.label) + "</span>";
      }).join('<span class="sep">/</span>');
      top.innerHTML =
        '<button class="icon-btn mobile-menu" type="button" aria-label="打开导航" aria-expanded="false">' + icon("menu") + "</button>" +
        '<nav class="breadcrumb" aria-label="面包屑">' + crumbHtml + "</nav>" +
        (page === "forbidden" ? "" :
          '<form class="search" role="search"><span aria-hidden="true">' + icon("search") + "</span>" +
          '<label class="sr-only" for="global-search">搜索用户</label>' +
          '<input id="global-search" name="q" type="search" placeholder="搜索姓名、用户名或邮箱" value="' + escapeHtml(q) + '" autocomplete="off">' +
          "</form>") +
        '<label class="view-switch"><span>视角</span>' +
          '<select id="view-role" aria-label="切换权限视角">' +
            Object.keys(D.viewRoles).map(function (key) {
              return '<option value="' + key + '"' + (key === role ? " selected" : "") + ">" + escapeHtml(D.viewRoles[key].name) + "</option>";
            }).join("") +
          "</select></label>" +
        '<span class="avatar" title="当前账号：陈砚舟" aria-label="当前账号：陈砚舟">陈</span>';
    }

    const select = $("#view-role");
    if (select) {
      select.addEventListener("change", function () {
        setViewRole(select.value);
        if (page === "forbidden") {
          location.href = "index.html?view=" + encodeURIComponent(select.value);
        } else {
          const url = new URL(location.href);
          url.searchParams.set("view", select.value);
          location.href = url.toString();
        }
      });
    }
    const searchForm = $(".search");
    const searchInput = $("#global-search");
    if (searchForm && searchInput) {
      searchForm.addEventListener("submit", function (event) {
        event.preventDefault();
        const value = searchInput.value.trim();
        if (page === "index") {
          const url = new URL(location.href);
          if (value) url.searchParams.set("q", value); else url.searchParams.delete("q");
          url.searchParams.set("page", "1");
          history.replaceState(null, "", url.toString());
          window.dispatchEvent(new CustomEvent("cg:search", { detail: value }));
        } else {
          location.href = "index.html?q=" + encodeURIComponent(value) + "&view=" + encodeURIComponent(getViewRole());
        }
      });
      searchInput.addEventListener("input", function () {
        if (page === "index") {
          window.dispatchEvent(new CustomEvent("cg:search", { detail: searchInput.value }));
        }
      });
    }
    const menuBtn = $(".mobile-menu");
    if (menuBtn) {
      menuBtn.addEventListener("click", function () {
        document.body.classList.toggle("nav-open");
        menuBtn.setAttribute("aria-expanded", document.body.classList.contains("nav-open") ? "true" : "false");
      });
    }
    if (!$(".scrim")) {
      const scrim = document.createElement("div");
      scrim.className = "scrim";
      scrim.addEventListener("click", function () {
        document.body.classList.remove("nav-open");
        const btn = $(".mobile-menu");
        if (btn) btn.setAttribute("aria-expanded", "false");
      });
      document.body.appendChild(scrim);
    }
    const reset = $("[data-reset]");
    if (reset) {
      reset.addEventListener("click", function () {
        safeRemove(STORAGE_USERS);
        safeRemove(STORAGE_VIEW);
        location.href = "index.html";
      });
    }
    requestAnimationFrame(function () { document.body.classList.add("is-ready"); });
  }

  /* ---------- users ---------- */
  function getUser(id) { return users.filter(function (u) { return u.id === id; })[0] || null; }
  function updateUser(id, patch) {
    users = users.map(function (u) { return u.id === id ? Object.assign({}, u, patch) : u; });
    saveUsers(users);
  }
  function removeUser(id) {
    users = users.filter(function (u) { return u.id !== id; });
    saveUsers(users);
  }
  function addUser(user) {
    users = [user].concat(users);
    saveUsers(users);
  }
  function enabledAdmins(excludeId) {
    return users.filter(function (u) {
      return u.status === "active" && u.roles.indexOf("admin") !== -1 && u.id !== excludeId;
    }).length;
  }
  function isSelf(user) { return user.id === D.currentUserId; }

  function guardManagedUser(user, action) {
    if (isSelf(user)) {
      toast("不能操作当前登录账号", "请使用另一个管理员账号完成该操作。", "error");
      return false;
    }
    if (user.roles.indexOf("admin") !== -1 && user.status === "active" && enabledAdmins(user.id) === 0) {
      toast("至少保留一个启用的管理员账号", "最后一名管理员不能被停用、删除或移除 admin 角色。", "error");
      return false;
    }
    return true;
  }

  function toggleStatus(user) {
    if (!guardManagedUser(user, "toggle")) return;
    const wasActive = user.status === "active";
    updateUser(user.id, { status: wasActive ? "inactive" : "active" });
    toast(wasActive ? "账号已停用" : "账号已启用", user.name + " 的登录状态已更新。");
    if (page === "detail") renderDetail(); else renderIndex();
  }

  function openDeleteDialog(user) {
    if (!guardManagedUser(user, "delete")) return;
    const dlg = showDialog(
      '<div class="dialog-head"><div><h2>删除用户</h2>' +
      "<p>删除后，该账号的角色关联会一并清理，操作不可撤销。</p></div>" +
      '<button class="icon-btn" type="button" data-close aria-label="关闭">' + icon("x") + "</button></div>" +
      '<div class="dialog-body"><p style="margin:0;color:var(--muted);font-size:13px">' +
      "即将删除 <strong style=\"color:var(--text)\">" + escapeHtml(user.name) + "</strong>（" + escapeHtml(user.email) + "）。</p></div>" +
      '<div class="dialog-foot"><button class="btn btn-ghost" type="button" data-close>取消</button>' +
      '<button class="btn btn-danger" type="button" data-confirm>删除用户</button></div>'
    );
    closeOnEsc(dlg);
    $$("[data-close]", dlg).forEach(function (btn) { btn.addEventListener("click", function () { dlg.close(); }); });
    $("[data-confirm]", dlg).addEventListener("click", function () {
      removeUser(user.id);
      dlg.close();
      toast("用户已删除", user.name + " 已从账号列表移除。");
      if (page === "detail") location.href = withView("index.html");
      else renderIndex();
    });
  }

  /* ---------- index ---------- */
  const state = {
    q: qs.get("q") || "",
    role: ["admin", "operator", "visitor"].indexOf(qs.get("role")) !== -1 ? qs.get("role") : "all",
    status: ["active", "inactive"].indexOf(qs.get("status")) !== -1 ? qs.get("status") : "all",
    page: Math.max(1, parseInt(qs.get("page") || "1", 10) || 1),
    perPage: 8
  };
  let searchTimer = null;

  function filteredUsers() {
    const q = state.q.trim().toLowerCase();
    return users.filter(function (u) {
      const matchesQ = !q || [u.name, u.username, u.email].some(function (value) {
        return String(value || "").toLowerCase().indexOf(q) !== -1;
      });
      const matchesRole = state.role === "all" || u.roles.indexOf(state.role) !== -1;
      const matchesStatus = state.status === "all" || u.status === state.status;
      return matchesQ && matchesRole && matchesStatus;
    });
  }
  function syncUrl() {
    const url = new URL(location.href);
    if (state.q) url.searchParams.set("q", state.q); else url.searchParams.delete("q");
    if (state.role !== "all") url.searchParams.set("role", state.role); else url.searchParams.delete("role");
    if (state.status !== "all") url.searchParams.set("status", state.status); else url.searchParams.delete("status");
    if (state.page > 1) url.searchParams.set("page", String(state.page)); else url.searchParams.delete("page");
    history.replaceState(null, "", url.toString());
  }

  function renderStrata() {
    const bar = $("#strata-bar");
    const legend = $("#strata-legend");
    const totalEl = $("#strata-total");
    if (!bar || !legend) return;
    const counts = { admin: 0, operator: 0, visitor: 0 };
    users.forEach(function (u) { u.roles.forEach(function (r) { if (counts[r] != null) counts[r] += 1; }); });
    const total = users.length || 1;
    const colors = { admin: "var(--amber)", operator: "var(--mint)", visitor: "var(--slate)" };
    bar.innerHTML = ["admin", "operator", "visitor"].map(function (code) {
      const pct = (counts[code] / total) * 100;
      return '<button class="strata-seg" type="button" data-role="' + code + '" style="--seg-color:' + colors[code] +
        ";--w:" + pct.toFixed(2) + '%" aria-pressed="' + (state.role === code ? "true" : "false") +
        '" aria-label="' + roleMeta(code).name + " " + counts[code] + ' 人"></button>';
    }).join("");
    legend.innerHTML = ["admin", "operator", "visitor"].map(function (code) {
      return '<button class="strata-key" type="button" data-role="' + code + '" style="--seg-color:' + colors[code] +
        '" aria-pressed="' + (state.role === code ? "true" : "false") + '">' +
        '<span class="dot"></span><span>' + roleMeta(code).name + "</span>" +
        '<span class="count">' + counts[code] + "</span></button>";
    }).join("");
    if (totalEl) totalEl.textContent = users.length + " 个账号";
    $$("[data-role]", bar).concat($$("[data-role]", legend)).forEach(function (btn) {
      btn.addEventListener("click", function () {
        const code = btn.getAttribute("data-role");
        state.role = state.role === code ? "all" : code;
        state.page = 1;
        const select = $("#role-filter");
        if (select) select.value = state.role;
        syncUrl();
        renderIndex();
      });
    });
    window.setTimeout(function () { bar.classList.add("is-drawn"); }, 90);
  }

  function renderTable() {
    const body = $("#user-rows");
    const countEl = $("#result-count");
    const pageInfo = $("#page-info");
    const pageBtns = $("#page-btns");
    if (!body) return;
    const filtered = filteredUsers();
    const pages = Math.max(1, Math.ceil(filtered.length / state.perPage));
    if (state.page > pages) state.page = pages;
    const start = (state.page - 1) * state.perPage;
    const slice = filtered.slice(start, start + state.perPage);
    if (countEl) {
      countEl.textContent = filtered.length
        ? "显示 " + (start + 1) + "–" + (start + slice.length) + " / " + filtered.length + " 个账号"
        : "0 个账号";
    }
    if (!slice.length) {
      body.innerHTML = '<tr><td colspan="6"><div class="empty"><strong>没有匹配的用户</strong>' +
        "清除筛选条件后再试。<div><button class=\"btn btn-ghost btn-sm\" type=\"button\" data-clear>清除筛选</button></div></div></td></tr>";
      const clear = $("[data-clear]", body);
      if (clear) clear.addEventListener("click", resetFilters);
    } else {
      body.innerHTML = slice.map(function (u, index) {
        return '<tr data-id="' + escapeHtml(u.id) + '" style="--row-role:' + roleColor(primaryRole(u)) + ";--i:" + index + '">' +
          '<td><div class="user-cell">' + avatarHtml(u) +
            '<div><a class="user-name" href="' + escapeHtml(withView("user-detail.html?id=" + encodeURIComponent(u.id))) + '">' + escapeHtml(u.name) + "</a>" +
            '<span class="user-email">' + escapeHtml(u.email) + "</span></div></div></td>" +
          "<td>" + roleChips(u.roles) + "</td>" +
          "<td>" + statusHtml(u.status) + "</td>" +
          '<td class="col-last mono">' + escapeHtml(u.lastLogin) + "</td>" +
          '<td class="col-created mono">' + escapeHtml(u.createdAt) + "</td>" +
          '<td><div class="row-actions">' +
            '<a class="icon-btn" href="' + escapeHtml(withView("user-detail.html?id=" + encodeURIComponent(u.id))) + '" aria-label="查看 ' + escapeHtml(u.name) + '">' + icon("eye") + "</a>" +
            (can("user:assign") ? '<a class="icon-btn" href="' + escapeHtml(withView("user-detail.html?id=" + encodeURIComponent(u.id) + "#roles")) + '" aria-label="分配角色">' + icon("shield") + "</a>" : "") +
            (can("user:update") ? '<button class="icon-btn" type="button" data-action="toggle" aria-label="' + (u.status === "active" ? "停用" : "启用") + '">' + icon(u.status === "active" ? "pause" : "play") + "</button>" : "") +
            (can("user:delete") ? '<button class="icon-btn danger" type="button" data-action="delete" aria-label="删除">' + icon("trash") + "</button>" : "") +
          "</div></td></tr>";
      }).join("");
    }
    if (pageInfo) pageInfo.textContent = filtered.length ? "第 " + state.page + " / " + pages + " 页" : "没有结果";
    if (pageBtns) {
      let html = '<button class="page-btn" type="button" data-page-go="prev"' + (state.page <= 1 ? " disabled" : "") + ">上一页</button>";
      for (let i = 1; i <= pages; i += 1) {
        html += '<button class="page-btn" type="button" data-page-go="' + i + '"' + (i === state.page ? ' aria-current="page"' : "") + ">" + i + "</button>";
      }
      html += '<button class="page-btn" type="button" data-page-go="next"' + (state.page >= pages ? " disabled" : "") + ">下一页</button>";
      pageBtns.innerHTML = html;
    }
  }
  function roleColor(code) {
    if (code === "admin") return "var(--amber)";
    if (code === "operator") return "var(--mint)";
    return "var(--slate)";
  }
  function resetFilters() {
    state.q = ""; state.role = "all"; state.status = "all"; state.page = 1;
    const input = $("#global-search"); if (input) input.value = "";
    const role = $("#role-filter"); if (role) role.value = "all";
    const status = $("#status-filter"); if (status) status.value = "all";
    syncUrl(); renderIndex();
  }
  function renderIndex() {
    renderStrata();
    renderTable();
    const banner = $("#view-banner");
    if (banner) {
      if (!can("user:create")) {
        banner.innerHTML = '<div class="banner">' + icon("info") +
          "<span><strong>" + escapeHtml(viewMeta().name) + "视角：</strong>可查看用户，但不能新建、分配角色或停用账号。</span></div>";
      } else {
        banner.innerHTML = "";
      }
    }
    const create = $("[data-permission='user:create']");
    if (create) {
      if (!can("user:create")) create.style.display = "none";
      else create.setAttribute("href", withView("user-create.html"));
    }
    const rolesLink = $("[data-roles-link]");
    if (rolesLink) rolesLink.setAttribute("href", withView("roles.html"));
    const roleSelect = $("#role-filter");
    if (roleSelect) roleSelect.value = state.role;
    const statusSelect = $("#status-filter");
    if (statusSelect) statusSelect.value = state.status;
    const bar = $("#strata-bar"); if (bar) bar.classList.add("is-drawn");
    window.requestAnimationFrame(function () { document.body.classList.add("is-ready"); });
  }
  function initIndex() {
    if (!requirePermission("user:list")) return;
    renderShell("users", [{ label: "首页", href: "index.html" }, { label: "系统管理" }, { label: "用户与权限" }]);
    renderIndex();
    const roleSelect = $("#role-filter");
    if (roleSelect) roleSelect.addEventListener("change", function () {
      state.role = roleSelect.value; state.page = 1; syncUrl(); renderIndex();
    });
    const statusSelect = $("#status-filter");
    if (statusSelect) statusSelect.addEventListener("change", function () {
      state.status = statusSelect.value; state.page = 1; syncUrl(); renderIndex();
    });
    const clear = $("#clear-filters");
    if (clear) clear.addEventListener("click", resetFilters);
    const rows = $("#user-rows");
    if (rows) {
      rows.addEventListener("click", function (event) {
        const action = event.target.closest("[data-action]");
        const row = event.target.closest("tr[data-id]");
        if (!row) return;
        const user = getUser(row.getAttribute("data-id"));
        if (!user) return;
        if (action) {
          event.preventDefault();
          event.stopPropagation();
          if (action.getAttribute("data-action") === "toggle") toggleStatus(user);
          if (action.getAttribute("data-action") === "delete") openDeleteDialog(user);
          return;
        }
        if (event.target.closest("a")) return;
        location.href = withView("user-detail.html?id=" + encodeURIComponent(user.id));
      });
    }
    const pageBtns = $("#page-btns");
    if (pageBtns) pageBtns.addEventListener("click", function (event) {
      const btn = event.target.closest("[data-page-go]");
      if (!btn || btn.disabled) return;
      const value = btn.getAttribute("data-page-go");
      if (value === "prev") state.page -= 1;
      else if (value === "next") state.page += 1;
      else state.page = parseInt(value, 10);
      syncUrl(); renderIndex();
    });
    window.addEventListener("cg:search", function (event) {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () {
        state.q = String(event.detail || "");
        state.page = 1;
        syncUrl(); renderIndex();
      }, 140);
    });
    handleQueryToast();
  }
  function handleQueryToast() {
    const type = qs.get("toast");
    if (!type) return;
    const name = qs.get("name") || "";
    window.setTimeout(function () {
      if (type === "created") toast("用户已创建", (name || "新用户") + " 已获得默认角色 visitor。");
      if (type === "deleted") toast("用户已删除", "账号已从列表移除。");
      if (type === "updated") toast("用户已更新", "变更已保存。");
    }, 260);
    const url = new URL(location.href);
    url.searchParams.delete("toast");
    url.searchParams.delete("name");
    history.replaceState(null, "", url.toString());
  }

  /* ---------- detail ---------- */
  function activityFor(user) {
    const items = [];
    if (user.status === "inactive") {
      items.push({ title: "账号被停用", meta: "2026-11-28 14:20，操作人 陈砚舟" });
    }
    if (user.lastLogin && user.lastLogin !== "尚未登录") {
      items.push({ title: "登录成功", meta: user.lastLogin + "，IP 10.24.8." + (20 + (parseInt(user.id.replace(/\D/g, ""), 10) % 70)) });
    } else {
      items.push({ title: "尚未登录", meta: "创建后没有登录记录" });
    }
    items.push({ title: "账号创建并分配 " + roleMeta(primaryRole(user)).name, meta: user.createdAt + "，系统初始化" });
    return items;
  }
  function renderDetail() {
    const id = qs.get("id");
    const root = $("#detail-root");
    if (!root) return;
    const user = getUser(id);
    if (!user) {
      root.innerHTML = '<div class="page-head"><div><h1 class="page-title">用户不存在</h1>' +
        '<p class="page-sub">该账号可能已被删除。返回用户列表继续浏览。</p></div></div>' +
        '<div class="panel empty"><strong>找不到这个账号</strong>' +
        '<a class="btn btn-primary" href="' + escapeHtml(withView("index.html")) + '">返回用户列表</a></div>';
      return;
    }
    const actions = [];
    actions.push('<a class="btn btn-ghost" href="' + escapeHtml(withView("index.html")) + '">' + icon("arrowLeft") + "返回列表</a>");
    if (can("user:assign")) actions.push('<button class="btn btn-ghost" type="button" data-action="assign">' + icon("shield") + "分配角色</button>");
    if (can("user:update")) actions.push('<button class="btn btn-ghost" type="button" data-action="toggle">' + icon(user.status === "active" ? "pause" : "play") + (user.status === "active" ? "停用账号" : "启用账号") + "</button>");
    if (can("user:delete")) actions.push('<button class="btn btn-danger" type="button" data-action="delete">' + icon("trash") + "删除</button>");
    const roleCards = (user.roles.length ? user.roles : ["visitor"]).map(function (code) {
      const meta = roleMeta(code);
      const samples = (D.roleSamples[code] || []).slice(0, 5);
      return '<div class="role-card"><div class="role-card-head"><div class="role-card-title">' + roleChip(code) +
        '</div><span class="role-card-meta">' + meta.permissions + " 项权限</span></div>" +
        "<p>" + escapeHtml(meta.description) + "</p><div class=\"chip-row\">" +
        samples.map(function (p) { return '<span class="chip-code">' + escapeHtml(p) + "</span>"; }).join("") +
        "</div></div>";
    }).join("");
    const activity = activityFor(user).map(function (item, index) {
      return '<li class="' + (index === 0 ? "is-recent" : "") + '"><div class="event">' + escapeHtml(item.title) +
        '</div><div class="event-meta">' + escapeHtml(item.meta) + "</div></li>";
    }).join("");
    root.innerHTML =
      '<div class="page-head reveal"><div><h1 class="page-title">用户详情</h1>' +
        '<p class="page-sub">' + escapeHtml(user.email) + "，用户 ID " + escapeHtml(user.id) + "</p></div>" +
        '<div class="page-actions">' + actions.join("") + "</div></div>" +
      '<div class="detail-grid">' +
        "<div>" +
          '<section class="panel profile reveal"><span class="avatar avatar-lg" data-role="' + primaryRole(user) + '" aria-hidden="true">' + escapeHtml(initials(user.name)) + "</span>" +
            '<div class="profile-main"><h2 class="profile-name">' + escapeHtml(user.name) + '</h2><p class="profile-email">' + escapeHtml(user.username) + "，" + escapeHtml(user.email) + "</p>" +
              '<div class="role-chips">' + roleChips(user.roles) + "</div></div>" +
            '<div class="profile-actions">' + statusHtml(user.status) + "</div></section>" +
          '<section class="panel section reveal"><div class="section-head"><h2 class="section-title">账号信息</h2><span class="section-note">只读</span></div>' +
            '<dl class="meta-grid"><div><dt>用户名</dt><dd class="mono">' + escapeHtml(user.username) + "</dd></div>" +
            "<div><dt>用户 ID</dt><dd class=\"mono\">" + escapeHtml(user.id) + "</dd></div>" +
            "<div><dt>邮箱</dt><dd>" + escapeHtml(user.email) + "</dd></div>" +
            "<div><dt>创建时间</dt><dd class=\"mono\">" + escapeHtml(user.createdAt) + "</dd></div>" +
            "<div><dt>最后登录</dt><dd class=\"mono\">" + escapeHtml(user.lastLogin) + "</dd></div>" +
            "<div><dt>状态</dt><dd>" + statusHtml(user.status) + "</dd></div></dl></section>" +
          '<section class="panel section reveal" id="roles"><div class="section-head"><h2 class="section-title">角色与权限</h2><span class="section-note">' + (can("user:assign") ? "可调整" : "只读") + "</span></div>" +
            (user.roles.length ? roleCards : '<div class="note-panel">该账号当前没有角色。根据规则，零角色用户无法访问任何受保护接口。</div>') + "</section>" +
        "</div>" +
        "<div>" +
          '<section class="panel section reveal"><div class="section-head"><h2 class="section-title">最近活动</h2></div><ol class="timeline">' + activity + "</ol></section>" +
          '<div class="note-panel reveal"><strong>安全边界</strong><br>管理员不能停用或删除自己；最后一名启用的管理员不能被移除。分配 admin 角色仅限超级管理员。</div>' +
        "</div>" +
      "</div>";
    const rootActions = root.querySelectorAll("[data-action]");
    rootActions.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const action = btn.getAttribute("data-action");
        if (action === "assign") openAssignDialog(user);
        if (action === "toggle") toggleStatus(user);
        if (action === "delete") openDeleteDialog(user);
      });
    });
    if (location.hash === "#roles" && can("user:assign")) {
      window.setTimeout(function () { openAssignDialog(user); }, 260);
    }
  }
  function openAssignDialog(user) {
    const isSuper = getViewRole() === "superuser";
    const options = Object.keys(D.roles).map(function (code) {
      const meta = D.roles[code];
      const checked = user.roles.indexOf(code) !== -1;
      const locked = code === "admin" && !isSuper;
      return '<label class="check-row' + (locked ? " is-locked" : "") + '">' +
        '<input type="checkbox" name="roles" value="' + code + '"' + (checked ? " checked" : "") + (locked ? " disabled" : "") + ">" +
        '<span class="check-main"><strong>' + escapeHtml(meta.name) + (code === "admin" && !isSuper ? "，仅超级管理员可调整" : "") + "</strong>" +
        "<span>" + escapeHtml(code) + "，" + meta.permissions + " 项权限</span></span></label>";
    }).join("");
    const dlg = showDialog(
      '<div class="dialog-head"><div><h2>分配角色</h2><p>角色变更会在下一次请求立即生效。清空全部角色会让账号失去所有受保护接口的访问权。</p></div>' +
      '<button class="icon-btn" type="button" data-close aria-label="关闭">' + icon("x") + "</button></div>" +
      '<div class="dialog-body"><div class="check-list">' + options + "</div>" +
      '<p id="roles-error" class="error-text" style="margin-top:10px"></p></div>' +
      '<div class="dialog-foot"><button class="btn btn-ghost" type="button" data-close>取消</button>' +
      '<button class="btn btn-primary" type="button" data-save>保存角色</button></div>'
    );
    closeOnEsc(dlg);
    $$("[data-close]", dlg).forEach(function (btn) { btn.addEventListener("click", function () { dlg.close(); }); });
    $("[data-save]", dlg).addEventListener("click", function () {
      const selected = $$('input[name="roles"]:checked', dlg).map(function (input) { return input.value; });
      const error = $("#roles-error", dlg);
      if (!isSuper && selected.indexOf("admin") !== -1 && user.roles.indexOf("admin") === -1) {
        if (error) error.textContent = "仅超级管理员可以分配 admin 角色。";
        return;
      }
      if (!isSuper && selected.indexOf("admin") === -1 && user.roles.indexOf("admin") !== -1) {
        if (error) error.textContent = "仅超级管理员可以回收 admin 角色。";
        return;
      }
      if (user.roles.indexOf("admin") !== -1 && selected.indexOf("admin") === -1 && enabledAdmins(user.id) === 0) {
        if (error) error.textContent = "至少保留一个启用的管理员账号。";
        return;
      }
      updateUser(user.id, { roles: selected });
      dlg.close();
      toast("角色已更新", user.name + " 当前角色：" + (selected.length ? selected.map(function (c) { return roleMeta(c).name; }).join("、") : "无角色") + "。");
      renderDetail();
    });
  }
  function initDetail() {
    if (!requirePermission("user:list")) return;
    const id = qs.get("id");
    const user = getUser(id);
    renderShell("users", [{ label: "首页", href: "index.html" }, { label: "系统管理" }, { label: "用户与权限", href: "index.html" }, { label: user ? user.name : "用户不存在" }]);
    renderDetail();
    handleQueryToast();
    requestAnimationFrame(function () { document.body.classList.add("is-ready"); });
  }

  /* ---------- create ---------- */
  function setError(id, message) {
    const el = document.getElementById(id);
    if (el) el.textContent = message || "";
  }
  function clearErrors() {
    ["username-error", "email-error", "password-error", "roles-error"].forEach(function (id) { setError(id, ""); });
    $$(".input").forEach(function (input) { input.removeAttribute("aria-invalid"); });
  }
  function initCreate() {
    if (!requirePermission("user:create")) return;
    renderShell("users", [{ label: "首页", href: "index.html" }, { label: "系统管理" }, { label: "用户与权限", href: "index.html" }, { label: "新建用户" }]);
    const form = $("#create-form");
    const pickerWrap = $("#role-picker-wrap");
    const strategyInputs = $$('input[name="role-strategy"]');
    const roleInputs = $$('input[name="roles"]');
    const isSuper = getViewRole() === "superuser";
    if (!isSuper) {
      const adminInput = $('input[name="roles"][value="admin"]');
      if (adminInput) {
        adminInput.disabled = true;
        adminInput.checked = false;
        const row = adminInput.closest(".role-option");
        if (row) { row.classList.add("is-locked"); row.title = "仅超级管理员可以分配 admin 角色"; }
      }
    }
    function syncStrategy() {
      const strategy = ($('input[name="role-strategy"]:checked') || {}).value || "default";
      if (pickerWrap) pickerWrap.hidden = strategy !== "specified";
      if (strategy === "default") {
        roleInputs.forEach(function (input) { input.checked = false; });
        const visitor = $('input[name="roles"][value="visitor"]');
        if (visitor) visitor.checked = true;
      }
      setError("roles-error", "");
    }
    strategyInputs.forEach(function (input) { input.addEventListener("change", syncStrategy); });
    syncStrategy();
    if (qs.get("strategy") === "specified") {
      const specified = $('input[name="role-strategy"][value="specified"]');
      if (specified) specified.checked = true;
      syncStrategy();
    }
    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        clearErrors();
        const username = $("#username").value.trim();
        const email = $("#email").value.trim();
        const password = $("#password").value;
        const strategy = ($('input[name="role-strategy"]:checked') || {}).value || "default";
        let valid = true;
        if (!/^[a-zA-Z0-9._-]{3,24}$/.test(username)) {
          setError("username-error", "用户名需为 3–24 位字母、数字、点、下划线或短横线。");
          $("#username").setAttribute("aria-invalid", "true"); valid = false;
        } else if (users.some(function (u) { return u.username.toLowerCase() === username.toLowerCase(); })) {
          setError("username-error", "该用户名已存在，请换一个。");
          $("#username").setAttribute("aria-invalid", "true"); valid = false;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setError("email-error", "请输入有效的邮箱地址。");
          $("#email").setAttribute("aria-invalid", "true"); valid = false;
        } else if (users.some(function (u) { return u.email.toLowerCase() === email.toLowerCase(); })) {
          setError("email-error", "该邮箱已被使用。");
          $("#email").setAttribute("aria-invalid", "true"); valid = false;
        }
        if (!password || password.length < 6) {
          setError("password-error", "初始密码至少 6 位。");
          $("#password").setAttribute("aria-invalid", "true"); valid = false;
        }
        let roles = ["visitor"];
        if (strategy === "specified") {
          roles = $$('input[name="roles"]:checked').filter(function (input) { return !input.disabled; }).map(function (input) { return input.value; });
          if (!roles.length) { setError("roles-error", "选择“指定角色”时至少选择一个角色。"); valid = false; }
          if (roles.indexOf("admin") !== -1 && !isSuper) { setError("roles-error", "仅超级管理员可以分配 admin 角色。"); valid = false; }
        }
        if (!valid) return;
        const button = $("[data-submit]", form);
        if (button) { button.disabled = true; button.textContent = "正在创建…"; }
        const user = {
          id: "u-" + Date.now(),
          name: username,
          username: username,
          email: email,
          roles: roles,
          status: "active",
          lastLogin: "尚未登录",
          createdAt: "2026-12-02"
        };
        window.setTimeout(function () {
          addUser(user);
          location.href = "index.html?view=" + encodeURIComponent(getViewRole()) +
            "&toast=created&name=" + encodeURIComponent(username);
        }, 420);
      });
    }
    requestAnimationFrame(function () { document.body.classList.add("is-ready"); });
  }

  /* ---------- roles ---------- */
  function initRoles() {
    if (!requirePermission("role:list")) return;
    renderShell("roles", [{ label: "首页", href: "index.html" }, { label: "系统管理" }, { label: "角色与权限" }]);
    const tiles = $("#role-tiles");
    if (tiles) {
      const colors = { admin: "var(--amber)", operator: "var(--mint)", visitor: "var(--slate)" };
      tiles.innerHTML = Object.keys(D.roles).map(function (code) {
        const r = D.roles[code];
        return '<article class="role-tile" style="--tile-color:' + colors[code] + '"><h3>' + escapeHtml(r.name) + "</h3>" +
          '<span class="code">' + escapeHtml(r.code) + "</span><p>" + escapeHtml(r.description) + "</p>" +
          '<div class="count">' + r.permissions + "<small>项权限</small></div></article>";
      }).join("");
    }
    const matrix = $("#permission-matrix");
    if (matrix) {
      matrix.innerHTML = D.permissionMatrix.map(function (row) {
        function cell(value) {
          return value ? '<td class="yes" aria-label="有权限">' + icon("check") + "</td>" : '<td class="no" aria-label="无权限">—</td>';
        }
        return "<tr><td><strong>" + escapeHtml(row.name) + "</strong><br><code>" + escapeHtml(row.code) + "</code></td>" +
          cell(row.admin) + cell(row.operator) + cell(row.visitor) + "</tr>";
      }).join("");
    }
    const back = $("#roles-back");
    if (back) back.setAttribute("href", withView("index.html"));
    requestAnimationFrame(function () { document.body.classList.add("is-ready"); });
  }

  /* ---------- forbidden ---------- */
  function initForbidden() {
    renderShell("", [{ label: "首页", href: "index.html" }, { label: "访问受限" }]);
    const reason = qs.get("reason") || "";
    const message = D.reasonMessages[reason] || D.reasonMessages.default;
    const msgEl = $("#forbidden-message");
    if (msgEl) msgEl.textContent = message;
    const codeEl = $("#reason-code");
    if (codeEl) {
      if (reason) codeEl.textContent = reason; else codeEl.parentElement.style.display = "none";
    }
    const note = $("#view-note");
    if (note) note.textContent = "当前视角：" + viewMeta().name + "（" + getViewRole() + "）";
    const switchAdmin = $("#switch-admin");
    if (switchAdmin) switchAdmin.addEventListener("click", function () {
      setViewRole("admin");
      location.href = "index.html?view=admin";
    });
    const back = $("#back-workspace");
    if (back) back.setAttribute("href", withView("placeholder.html?module=工作台"));
    requestAnimationFrame(function () { document.body.classList.add("is-ready"); });
  }

  /* ---------- placeholder ---------- */
  function initPlaceholder() {
    renderShell("", [{ label: "首页", href: "index.html" }, { label: qs.get("module") || "页面" }]);
    const module = qs.get("module") || "该页面";
    const title = $("#placeholder-title");
    const message = $("#placeholder-message");
    if (title) title.textContent = "「" + module + "」不在本次原型范围";
    if (message) message.textContent = "本次原型聚焦用户与权限管理。完整产品中，该模块会沿用相同的导航与权限上下文。";
    const back = $("#placeholder-back");
    if (back) back.setAttribute("href", withView("index.html"));
    requestAnimationFrame(function () { document.body.classList.add("is-ready"); });
  }

  /* ---------- boot ---------- */
  function boot() {
    if (qs.get("snap") === "1") document.body.classList.add("snap");
    if (page === "index") initIndex();
    else if (page === "detail") initDetail();
    else if (page === "create") initCreate();
    else if (page === "roles") initRoles();
    else if (page === "forbidden") initForbidden();
    else initPlaceholder();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
