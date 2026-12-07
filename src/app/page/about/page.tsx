import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '关于诗芸',
}

const DEFAULT_VERSION = '1.0.1'
const LOGO_URL = 'https://poetry-1251334503.cos.ap-guangzhou.myqcloud.com/avatar/default.png'

type AboutPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function AboutPage({ searchParams }: AboutPageProps) {
  const params = await searchParams
  const rawVersion = params.version
  const version = (Array.isArray(rawVersion) ? rawVersion[0] : rawVersion) || DEFAULT_VERSION

  return (
    <main className="container" style={{ fontSize: 14 }}>
      <section className="about-logo">
        { }
        <img src={LOGO_URL} alt="诗芸" width={72} height={72} />
        <p className="name">诗芸</p>
        <p className="version">Version {version}</p>
      </section>

      <section style={{ marginTop: 24 }}>
        <p className="contact-item">用户交流群：R_4074(微信)</p>
        <p className="contact-item">商业合作：admin@poetryun.com</p>
        <p className="contact-item">技术支持：admin@poetryun.com</p>
      </section>
    </main>
  )
}
