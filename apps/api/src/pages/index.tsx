import { Hono } from 'hono'
import { AboutPage } from './AboutPage'
import { AgreementPage } from './AgreementPage'
import { HomePage } from './HomePage'
import { PrivacyPage } from './PrivacyPage'

export function createPagesApp(): Hono {
  const pages = new Hono()

  pages.get('/', (c) => c.html(<HomePage />))
  pages.get('/page/about', (c) => c.html(<AboutPage version={c.req.query('version')} />))
  pages.get('/page/privacy', (c) => c.html(<PrivacyPage />))
  pages.get('/page/agreement', (c) => c.html(<AgreementPage />))

  return pages
}
