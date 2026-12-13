import { html, raw } from 'hono/html'
import type { Child, FC } from 'hono/jsx'
import { PAGE_STYLES } from './styles'

export interface LayoutProps {
  title: string
  description?: string
  children?: Child
}

export const Layout: FC<LayoutProps> = ({
  title,
  description = 'Swing Server (诗芸服务端) — Hono + TypeScript',
  children,
}) => {
  return html`<!DOCTYPE html>${(
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
        />
        <title>{title}</title>
        <meta name="description" content={description} />
        <style>{raw(PAGE_STYLES)}</style>
      </head>
      <body>{children}</body>
    </html>
  )}`
}
