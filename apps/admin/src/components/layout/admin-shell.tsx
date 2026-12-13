'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  BookOpen,
  FileEdit,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  MessageSquareText,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import type { AdminSessionUser } from '@swing/shared'
import { logoutAction } from '@/actions/auth'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { href: '/', label: '数据概览', icon: LayoutDashboard },
  { href: '/home-cards', label: '五时一刻与卡片', icon: Sparkles },
  { href: '/poetry-modifies', label: '诗词勘误审核', icon: FileEdit },
  { href: '/poetry', label: '诗词库管理', icon: Library },
  { href: '/posts', label: '社区内容审核', icon: MessageSquareText },
  { href: '/users', label: '用户管理', icon: Users },
] as const

export function AdminShell({
  admin,
  children,
}: {
  admin: AdminSessionUser
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-card">
      <div className="flex h-15 items-center gap-2.5 px-5 border-b">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <BookOpen className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="font-serif text-base font-semibold leading-tight tracking-wide truncate">
            诗芸管理台
          </p>
          <p className="text-[11px] text-muted-foreground truncate">Swing Server Admin</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = isActive(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <Separator />

      <div className="p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-foreground overflow-hidden">
            {admin.avatar ? (
              <img src={admin.avatar} alt={admin.username} className="size-full object-cover" />
            ) : (
              admin.username.slice(0, 1)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{admin.username}</p>
            <p className="truncate text-xs text-muted-foreground">UID #{admin.id}</p>
          </div>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="icon" title="退出登录">
              <LogOut className="size-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-60 shrink-0 border-r sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-64 border-r bg-card shadow-xl z-50">
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-3"
              onClick={() => setMobileOpen(false)}
            >
              <X className="size-4" />
            </Button>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-15 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur md:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
            <Menu className="size-5" />
          </Button>
          <span className="font-serif font-semibold">诗芸管理台</span>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}
