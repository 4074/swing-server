import type { FC } from 'hono/jsx'
import { Layout } from './Layout'

const DEFAULT_VERSION = '1.0.1'
const LOGO_URL = 'https://poetry-1251334503.cos.ap-guangzhou.myqcloud.com/avatar/default.png'

export interface AboutPageProps {
  version?: string
}

export const AboutPage: FC<AboutPageProps> = ({ version }) => {
  const displayVersion = version || DEFAULT_VERSION

  return (
    <Layout title="关于诗芸">
      <main class="container" style="font-size: 14px;">
        <section class="about-logo">
          <img src={LOGO_URL} alt="诗芸" width={72} height={72} />
          <p class="name">诗芸</p>
          <p class="version">Version {displayVersion}</p>
        </section>

        <section style="margin-top: 24px;">
          <p class="contact-item">用户交流群：R_4074(微信)</p>
          <p class="contact-item">商业合作：admin@poetryun.com</p>
          <p class="contact-item">技术支持：admin@poetryun.com</p>
        </section>
      </main>
    </Layout>
  )
}
