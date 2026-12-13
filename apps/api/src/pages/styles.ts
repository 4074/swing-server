export const PAGE_STYLES = `:root {
  --background: #f7f5f0;
  --foreground: #2f2b26;
  --muted: #7a746b;
  --accent: #8a6d3b;
  --card: #ffffff;
  --border: #e6e0d6;
}

* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  padding: 0;
}

body {
  background: var(--background);
  color: var(--foreground);
  font-family:
    -apple-system, BlinkMacSystemFont, 'Helvetica Neue', 'PingFang SC', 'Hiragino Sans GB',
    'Microsoft YaHei', sans-serif;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

a {
  color: var(--accent);
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

.container {
  max-width: 720px;
  margin: 0 auto;
  padding: 48px 20px 80px;
}

.card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px;
}

.muted {
  color: var(--muted);
}

code {
  background: rgba(138, 109, 59, 0.08);
  border-radius: 6px;
  padding: 2px 6px;
  font-size: 0.9em;
}

pre {
  overflow-x: auto;
  background: #f0ece4;
  border-radius: 12px;
  padding: 16px;
  font-size: 13px;
  line-height: 1.5;
}

.legal {
  font-size: 14px;
}

.legal h1 {
  font-size: 22px;
  margin-bottom: 8px;
}

.legal h2 {
  font-size: 17px;
  margin: 24px 0 8px;
}

.legal p {
  margin: 8px 0;
}

.legal .meta {
  color: var(--muted);
  font-size: 13px;
  margin-bottom: 24px;
}

.about-logo {
  text-align: center;
  margin: 32px 0 24px;
}

.about-logo img {
  width: 72px;
  height: 72px;
  border-radius: 16px;
}

.about-logo .name {
  font-size: 24px;
  margin: 16px 0 0;
}

.about-logo .version {
  font-size: 15px;
  color: var(--muted);
  margin: 4px 0 0;
}

.contact-item {
  margin-bottom: 12px;
}
`
