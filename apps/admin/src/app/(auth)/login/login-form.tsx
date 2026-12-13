'use client'

import { useActionState } from 'react'
import { Loader2, LogIn } from 'lucide-react'
import { loginAction, type LoginActionState } from '@/actions/auth'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const initialState: LoginActionState = {}

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, isPending] = useActionState(loginAction, initialState)

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={nextPath} />

      {state.error ? <Alert variant="destructive">{state.error}</Alert> : null}

      <div className="space-y-2">
        <Label htmlFor="identifier">管理员邮箱或用户名</Label>
        <Input
          id="identifier"
          name="identifier"
          type="text"
          autoComplete="username"
          placeholder="例如 admin@example.com"
          required
          disabled={isPending}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">密码</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="请输入密码"
          required
          disabled={isPending}
        />
      </div>

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="animate-spin" />
            正在登录...
          </>
        ) : (
          <>
            <LogIn />
            进入管理后台
          </>
        )}
      </Button>
    </form>
  )
}
