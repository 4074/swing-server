import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '诗芸 · 管理后台',
  description: '诗芸（Swing）内容运营与社区管理后台',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-background text-foreground">{children}</body>
    </html>
  )
}
