import { html, raw } from 'hono/html'
import type { Child, FC } from 'hono/jsx'
import { PAGE_STYLES } from './styles'

export interface LayoutProps {
  title: string
  description?: string
  styles?: string
  colorScheme?: 'light' | 'light dark'
  ogImage?: string
  children?: Child
}

export const Layout: FC<LayoutProps> = ({
  title,
  description = '诗芸 — 中国古典诗词阅读与交流社区',
  styles = PAGE_STYLES,
  colorScheme,
  ogImage,
  children,
}) => {
  return html`<!DOCTYPE html>${(
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta name="description" content={description} />
        {colorScheme ? <meta name="color-scheme" content={colorScheme} /> : null}
        {colorScheme === 'light dark' ? (
          <>
            <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
            <meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)" />
          </>
        ) : (
          <meta name="theme-color" content="#ffffff" />
        )}
        <link rel="icon" type="image/png" href="/images/icon.png" />
        <link rel="apple-touch-icon" href="/images/icon.png" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        {ogImage ? <meta property="og:image" content={ogImage} /> : null}
        <style>{raw(styles)}</style>
      </head>
      <body>{children}</body>
    </html>
  )}`
}
