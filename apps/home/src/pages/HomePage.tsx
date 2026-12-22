import type { FC } from 'hono/jsx'
import { Layout } from './Layout'
import { HOME_STYLES } from './homeStyles'

const APP_STORE_URL = 'https://apps.apple.com/cn/app/%E8%AF%97%E8%8A%B8/id1424887123'
const SUPPORT_EMAIL = 'admin@poetryun.com'

const AppleIcon: FC = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.78-.96 2.84 1.04.08 2.09-.52 2.72-1.3z" />
  </svg>
)

const features = [
  {
    tag: '今日 · 五时一刻',
    title: '朝夕各一帖，诗画伴流年。',
    desc: '每日清晨与傍晚准时奉上「五时一刻」诗词卡片，配以国风意境插画与农历节令；同步呈现社区阅读排行与精选热帖，打开即见好诗。',
    image: '/images/home.webp',
    alt: '诗芸今日五时一刻诗词卡片界面',
  },
  {
    tag: '文库 · 浩瀚诗海',
    title: '按流派、情感与节令，寻心头好诗。',
    desc: '涵盖流派、情感、季节、节日、典籍与历代名家。支持全文检索、详尽译注赏析与一键收藏，亦可参与诗词勘误，与同好共修善本。',
    image: '/images/wiki.webp',
    alt: '诗芸文库分类与检索界面',
  },
  {
    tag: '发现 · 诗友雅集',
    title: '以诗会友，玩转趣味诗游。',
    desc: '在诗友动态中分享读书心得与生活见闻，点赞评论自由交流。内置「藏头诗」创作与「诗词消消看」趣味游戏，让读诗更添雅趣。',
    image: '/images/discover.webp',
    alt: '诗芸发现社区与诗词小游戏界面',
  },
  {
    tag: '我 · 专属书斋',
    title: '珍藏所爱，记录每一次品读。',
    desc: '自由整理个人诗单、回溯最近阅读足迹，随时查看关注动态、勘误记录与诗友私信，打造安静从容的个人诗词空间。',
    image: '/images/mine.webp',
    alt: '诗芸个人书斋与诗单管理界面',
  },
] as const

export const HomePage: FC = () => (
  <Layout
    title="诗芸 — 中国古典诗词阅读与交流社区"
    description="诗芸是一款中国古典诗词阅读与交流社区 App。每日朝夕「五时一刻」精选诗画，汇集经典诗词文库与雅致诗友社区，让古典诗词自然融入日常。"
    styles={HOME_STYLES}
    colorScheme="light dark"
    ogImage="/images/icon.png"
  >
    <header class="nav">
      <div class="wrap nav-inner">
        <a href="/" class="brand" aria-label="诗芸首页">
          <img src="/images/icon.png" alt="诗芸" width={28} height={28} class="brand-icon" />
          <span>诗芸</span>
        </a>

        <div class="nav-right">
          <nav class="nav-links" aria-label="主导航">
            <a href="#features">核心体验</a>
            <a href="#details">产品细节</a>
            <a href="/page/about">关于诗芸</a>
          </nav>
          <a
            href={APP_STORE_URL}
            class="nav-cta"
            target="_blank"
            rel="noopener noreferrer"
          >
            下载 App
          </a>
        </div>
      </div>
    </header>

    <main>
      <section class="hero">
        <div class="wrap">
          <div class="hero-icon-wrap">
            <img src="/images/icon.png" alt="诗芸 App 图标" width={76} height={76} class="hero-icon" />
          </div>
          <p class="eyebrow">诗芸 · 古典诗词社区</p>
          <h1 class="hero-title">与千年诗意，日常相逢</h1>
          <p class="hero-subtitle">
            每日朝夕「五时一刻」精选诗画，汇集经典诗词文库与雅致诗友社区，让中国古典诗词之美自然流淌于现代日常。
          </p>

          <div class="hero-actions">
            <a
              href={APP_STORE_URL}
              class="btn-primary"
              target="_blank"
              rel="noopener noreferrer"
            >
              <AppleIcon />
              <span>前往 App Store 下载</span>
            </a>
            <a href="#features" class="btn-link">
              <span>探索核心体验</span>
              <span class="chevron" aria-hidden="true">›</span>
            </a>
          </div>

          <p class="hero-meta">适用于 iPhone · 需要 iOS 13.0 或更高版本 · 免费下载</p>

          <div class="stage" aria-label="应用界面预览">
            <figure class="device device-side device-left" style="margin: 0;">
              <img
                src="/images/wiki.webp"
                alt="诗芸文库界面预览"
                width={420}
                height={910}
                loading="eager"
              />
            </figure>
            <figure class="device device-center" style="margin: 0;">
              <img
                src="/images/home.webp"
                alt="诗芸今日五时一刻界面预览"
                width={420}
                height={910}
                loading="eager"
              />
            </figure>
            <figure class="device device-side device-right" style="margin: 0;">
              <img
                src="/images/discover.webp"
                alt="诗芸发现社区界面预览"
                width={420}
                height={910}
                loading="eager"
              />
            </figure>
          </div>
        </div>
      </section>

      <section id="features" class="section section-alt">
        <div class="wrap">
          <header class="section-header">
            <p class="eyebrow">四大核心模块</p>
            <h2 class="section-title">简于形，雅于心</h2>
            <p class="section-lead">
              从每日一帖的阅读仪式，到浩瀚典籍的深度品读，每一处体验皆为爱诗之人细心打磨。
            </p>
          </header>

          <div class="bento">
            {features.map((item) => (
              <article class="bento-card">
                <div>
                  <p class="bento-tag">{item.tag}</p>
                  <h3 class="bento-title">{item.title}</h3>
                  <p class="bento-desc">{item.desc}</p>
                </div>
                <div class="bento-media">
                  <div class="bento-phone">
                    <img
                      src={item.image}
                      alt={item.alt}
                      width={420}
                      height={910}
                      loading="lazy"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="details" class="section">
        <div class="wrap">
          <header class="section-header">
            <p class="eyebrow">细腻打磨</p>
            <h2 class="section-title">为静心读诗而生</h2>
          </header>

          <div class="highlights">
            <article class="highlight-card">
              <div class="highlight-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2" />
                  <path d="M12 20v2" />
                  <path d="m4.93 4.93 1.41 1.41" />
                  <path d="m17.66 17.66 1.41 1.41" />
                  <path d="M2 12h2" />
                  <path d="M20 12h2" />
                  <path d="m6.34 17.66-1.41 1.41" />
                  <path d="m19.07 4.93-1.41 1.41" />
                </svg>
              </div>
              <h3 class="highlight-title">朝夕节令，不负光阴</h3>
              <p class="highlight-desc">
                每日晨昏两度「五时一刻」更新，结合农历节令与典雅插画，随时打开都能收获一幅赏心悦目的诗画。
              </p>
            </article>

            <article class="highlight-card">
              <div class="highlight-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              </div>
              <h3 class="highlight-title">浅深随心，昼夜相宜</h3>
              <p class="highlight-desc">
                原生支持 iOS 浅色与深色模式，留白克制、字距疏朗，无论晨光微熹或灯下夜读，皆感温和舒适。
              </p>
            </article>

            <article class="highlight-card">
              <div class="highlight-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                  <path d="M8 7h8" />
                  <path d="M8 11h6" />
                </svg>
              </div>
              <h3 class="highlight-title">雅玩共修，以诗会友</h3>
              <p class="highlight-desc">
                内置「藏头诗」与「诗词消消看」趣味互动，支持自由建单收藏、详尽译注赏析与社区诗词勘误。
              </p>
            </article>
          </div>
        </div>
      </section>

      <section class="cta-section">
        <div class="wrap">
          <div class="cta-card">
            <img src="/images/icon.png" alt="诗芸" width={64} height={64} class="cta-icon" />
            <h2 class="cta-title">在 iPhone 上，遇见诗芸</h2>
            <p class="cta-subtitle">
              即刻前往 App Store 免费下载，让古典诗词成为日常中的一方清欢。
            </p>
            <a
              href={APP_STORE_URL}
              class="btn-primary"
              target="_blank"
              rel="noopener noreferrer"
            >
              <AppleIcon />
              <span>前往 App Store 下载</span>
            </a>
            <p class="cta-contact">
              用户交流群：R_4074（微信） · 商业合作与技术支持：
              <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            </p>
          </div>
        </div>
      </section>
    </main>

    <footer class="footer">
      <div class="wrap footer-inner">
        <div>Copyright © 2026 诗芸. 保留所有权利。粤ICP备2022005198号</div>
        <nav class="footer-links" aria-label="页脚链接">
          <a href="/page/about">关于诗芸</a>
          <a href="/page/privacy">隐私政策</a>
          <a href="/page/agreement">用户协议</a>
          <a href={`mailto:${SUPPORT_EMAIL}`}>联系我们</a>
        </nav>
      </div>
    </footer>
  </Layout>
)
