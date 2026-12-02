import type { ReactElement } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout'
import AuthGuard from './components/AuthGuard'
import RequirePermission from './components/RequirePermission'
import PermissionProvider from './contexts/PermissionProvider'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import { AgentList, AgentCreate, AgentDetail, AgentTest, AgentVersions, AgentMonitor } from './pages/agent'
import { ModelList, ModelProviders, ModelCreate, ModelTest } from './pages/model'
import { PromptList, PromptCreate, PromptVersions } from './pages/prompt'
import { KnowledgeList, KnowledgeCreate, KnowledgeDetail, KnowledgeDocuments, KnowledgeSegments, KnowledgeTest } from './pages/knowledge'
import { ToolList, ToolCreate, ToolDetail } from './pages/tool'
import { ConversationList, ConversationDetail } from './pages/conversation'
import { AnalyticsUsage, AnalyticsCosts, AnalyticsEvaluation } from './pages/analytics'
import { SystemUsers, SystemRoles, SystemPermissions, SystemApiKeys, SystemAudit, SystemAlerts, SystemSettings } from './pages/system'

function guarded(code: string, element: ReactElement) {
  return <RequirePermission code={code}>{element}</RequirePermission>
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Login Route - Outside DashboardLayout */}
        <Route path="/login" element={<Login />} />

        {/* Main App Routes - Inside DashboardLayout, protected by AuthGuard */}
        <Route
          path="/"
          element={
            <AuthGuard>
              <PermissionProvider>
                <DashboardLayout />
              </PermissionProvider>
            </AuthGuard>
          }
        >
          <Route index element={<Dashboard />} />

          {/* User Routes */}
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />

          {/* Agent Routes */}
          <Route path="agents" element={guarded('agent:list', <AgentList />)} />
          <Route path="agents/create" element={guarded('agent:create', <AgentCreate />)} />
          <Route path="agents/:id" element={guarded('agent:list', <AgentDetail />)} />
          <Route path="agents/:id/edit" element={guarded('agent:update', <AgentCreate />)} />
          <Route path="agents/:id/test" element={guarded('agent:execute', <AgentTest />)} />
          <Route path="agents/:id/versions" element={guarded('agent:list', <AgentVersions />)} />
          <Route path="agents/:id/monitor" element={guarded('agent:list', <AgentMonitor />)} />

          {/* Model Routes */}
          <Route path="models" element={guarded('model:list', <ModelList />)} />
          <Route path="models/create" element={guarded('model:create', <ModelCreate />)} />
          <Route path="models/:id/edit" element={guarded('model:update', <ModelCreate />)} />
          <Route path="models/:id/test" element={guarded('model:test', <ModelTest />)} />
          <Route path="models/providers" element={guarded('provider:list', <ModelProviders />)} />

          {/* Prompt Routes */}
          <Route path="prompts" element={guarded('prompt:list', <PromptList />)} />
          <Route path="prompts/create" element={guarded('prompt:create', <PromptCreate />)} />
          <Route path="prompts/:id/edit" element={guarded('prompt:update', <PromptCreate />)} />
          <Route path="prompts/:id/versions" element={guarded('prompt:list', <PromptVersions />)} />

          {/* Knowledge Routes */}
          <Route path="knowledge" element={guarded('knowledge:list', <KnowledgeList />)} />
          <Route path="knowledge/create" element={guarded('knowledge:create', <KnowledgeCreate />)} />
          <Route path="knowledge/:id" element={guarded('knowledge:list', <KnowledgeDetail />)} />
          <Route path="knowledge/:id/documents" element={guarded('knowledge:list', <KnowledgeDocuments />)} />
          <Route path="knowledge/:id/segments" element={guarded('knowledge:list', <KnowledgeSegments />)} />
          <Route path="knowledge/:id/test" element={guarded('knowledge:test', <KnowledgeTest />)} />

          {/* Tool Routes */}
          <Route path="tools" element={guarded('tool:list', <ToolList />)} />
          <Route path="tools/create" element={guarded('tool:create', <ToolCreate />)} />
          <Route path="tools/:id" element={guarded('tool:list', <ToolDetail />)} />

          {/* Conversation Routes */}
          <Route path="conversations" element={guarded('conversation:list', <ConversationList />)} />
          <Route path="conversations/:id" element={guarded('conversation:list', <ConversationDetail />)} />

          {/* Analytics Routes */}
          <Route path="analytics" element={guarded('analytics:view', <AnalyticsUsage />)} />
          <Route path="analytics/costs" element={guarded('analytics:view', <AnalyticsCosts />)} />
          <Route path="analytics/evaluation" element={guarded('analytics:view', <AnalyticsEvaluation />)} />

          {/* System Routes */}
          <Route path="system/users" element={guarded('user:list', <SystemUsers />)} />
          <Route path="system/roles" element={guarded('role:list', <SystemRoles />)} />
          <Route path="system/permissions" element={guarded('permission:list', <SystemPermissions />)} />
          <Route path="system/api-keys" element={guarded('apikey:list', <SystemApiKeys />)} />
          <Route path="system/audit" element={guarded('audit:list', <SystemAudit />)} />
          <Route path="system/alerts" element={guarded('alert:list', <SystemAlerts />)} />
          <Route path="system/settings" element={guarded('system:config', <SystemSettings />)} />
          <Route path="*" element={<div className="p-6 text-center text-muted-foreground">页面开发中...</div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
