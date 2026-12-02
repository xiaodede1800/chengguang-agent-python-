import { Link } from 'react-router-dom'
import { ShieldX, RotateCw, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { usePermissions } from '@/contexts/usePermissions'

interface ForbiddenProps {
  required?: string
}

export default function Forbidden({ required }: ForbiddenProps) {
  const { me, permissions, refresh } = usePermissions()
  const roleNames = me?.roles?.map((role) => role.name).join('、') || '未加载'

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldX className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">没有访问权限</CardTitle>
          <p className="text-sm text-muted-foreground">
            当前账号缺少完成该操作所需的权限。
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid grid-cols-[88px_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">当前账号</dt>
            <dd className="font-medium">{me?.username || '未登录'}</dd>
            <dt className="text-muted-foreground">当前角色</dt>
            <dd>{roleNames}</dd>
            <dt className="text-muted-foreground">所需权限</dt>
            <dd>
              {required ? (
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{required}</code>
              ) : (
                '由目标页面决定'
              )}
            </dd>
            <dt className="text-muted-foreground">已授予</dt>
            <dd className="text-muted-foreground">
              {permissions.length > 0 ? `${permissions.length} 项` : '无'}
            </dd>
          </dl>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button asChild>
              <Link to="/">
                <ArrowLeft className="mr-2 h-4 w-4" />
                返回工作台
              </Link>
            </Button>
            <Button variant="outline" onClick={() => void refresh()}>
              <RotateCw className="mr-2 h-4 w-4" />
              刷新权限
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
