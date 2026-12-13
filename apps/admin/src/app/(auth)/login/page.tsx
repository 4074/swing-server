import { BookOpen } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LoginForm } from './login-form'

export const dynamic = 'force-dynamic'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const params = await searchParams
  const nextPath = params.next || '/'

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-stone-100/80 to-stone-200/40 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <BookOpen className="size-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold tracking-wide text-foreground">
            诗芸 · 管理后台
          </h1>
          <p className="text-sm text-muted-foreground">
            使用具备管理员权限（role = 1）的账号登录
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">管理员登录</CardTitle>
            <CardDescription>账号与密码复用现有 Swing 数据库中的 users 集合</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm nextPath={nextPath} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
