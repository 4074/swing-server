export const HOME_STYLES = `:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --bg-alt: #f5f5f7;
  --surface: #ffffff;
  --surface-alt: #f5f5f7;
  --text: #1d1d1f;
  --text-secondary: #6e6e73;
  --text-tertiary: #86868b;
  --border: rgba(0, 0, 0, 0.08);
  --border-subtle: rgba(0, 0, 0, 0.06);
  --accent: #c9362b;
  --accent-hover: #ae2c22;
  --accent-soft: rgba(201, 54, 43, 0.09);
  --btn-primary-bg: #1d1d1f;
  --btn-primary-text: #ffffff;
  --btn-primary-hover: #333336;
  --nav-bg: rgba(255, 255, 255, 0.78);
  --device-bezel: #1d1d1f;
  --device-rim: rgba(255, 255, 255, 0.16);
  --device-outer: rgba(0, 0, 0, 0.12);
  --hero-glow: radial-gradient(
    ellipse 72% 48% at 50% 6%,
    rgba(212, 56, 44, 0.09) 0%,
    rgba(240, 184, 160, 0.05) 45%,
    transparent 74%
  );
  --shadow-device:
    0 32px 72px -18px rgba(0, 0, 0, 0.24),
    0 12px 28px -10px rgba(0, 0, 0, 0.12);
  --shadow-device-side:
    0 24px 56px -18px rgba(0, 0, 0, 0.16),
    0 8px 20px -8px rgba(0, 0, 0, 0.08);
  --shadow-bento-device:
    0 20px 44px -12px rgba(0, 0, 0, 0.18),
    0 6px 16px -6px rgba(0, 0, 0, 0.08);
  --shadow-icon:
    0 14px 32px -8px rgba(201, 54, 43, 0.34),
    0 4px 10px -2px rgba(0, 0, 0, 0.1);
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #000000;
    --bg-alt: #111113;
    --surface: #161618;
    --surface-alt: #1c1c1e;
    --text: #f5f5f7;
    --text-secondary: #a1a1a6;
    --text-tertiary: #86868b;
    --border: rgba(255, 255, 255, 0.11);
    --border-subtle: rgba(255, 255, 255, 0.07);
    --accent: #ff6255;
    --accent-hover: #ff7c71;
    --accent-soft: rgba(255, 98, 85, 0.15);
    --btn-primary-bg: #f5f5f7;
    --btn-primary-text: #1d1d1f;
    --btn-primary-hover: #ffffff;
    --nav-bg: rgba(18, 18, 20, 0.78);
    --device-bezel: #27272a;
    --device-rim: rgba(255, 255, 255, 0.2);
    --device-outer: rgba(255, 255, 255, 0.08);
    --hero-glow: radial-gradient(
      ellipse 72% 48% at 50% 4%,
      rgba(224, 67, 55, 0.18) 0%,
      rgba(201, 54, 43, 0.06) 44%,
      transparent 74%
    );
    --shadow-device:
      0 36px 84px -16px rgba(0, 0, 0, 0.8),
      0 12px 30px -8px rgba(0, 0, 0, 0.6);
    --shadow-device-side:
      0 28px 64px -16px rgba(0, 0, 0, 0.7),
      0 8px 20px -8px rgba(0, 0, 0, 0.5);
    --shadow-bento-device:
      0 24px 52px -12px rgba(0, 0, 0, 0.72),
      0 8px 18px -6px rgba(0, 0, 0, 0.5);
    --shadow-icon:
      0 16px 36px -8px rgba(255, 98, 85, 0.3),
      0 4px 12px -2px rgba(0, 0, 0, 0.5);
  }
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
  -webkit-text-size-adjust: 100%;
}

html,
body {
  margin: 0;
  padding: 0;
}

body {
  background: var(--bg);
  color: var(--text);
  font-family:
    -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'PingFang SC',
    'Hiragino Sans GB', 'Noto Sans SC', 'Helvetica Neue', sans-serif;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  overflow-x: hidden;
}

a {
  color: inherit;
  text-decoration: none;
}

img {
  max-width: 100%;
  display: block;
}

.wrap {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 24px;
}

/* Sticky Glass Navigation */
.nav {
  position: sticky;
  top: 0;
  z-index: 50;
  height: 52px;
  background: var(--nav-bg);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  border-bottom: 1px solid var(--border);
}

.nav-inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.brand-icon {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.14);
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 24px;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 24px;
  font-size: 13px;
  color: var(--text-secondary);
}

.nav-links a {
  transition: color 0.2s ease;
}

.nav-links a:hover {
  color: var(--text);
}

.nav-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 14px;
  border-radius: 980px;
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  font-size: 12px;
  font-weight: 500;
  transition: background-color 0.2s ease, transform 0.2s ease;
}

.nav-cta:hover {
  background: var(--btn-primary-hover);
}

/* Hero Section */
.hero {
  position: relative;
  background: var(--bg);
  background-image: var(--hero-glow);
  padding: 72px 0 96px;
  text-align: center;
  overflow: hidden;
}

.hero-icon-wrap {
  display: inline-flex;
  margin-bottom: 24px;
}

.hero-icon {
  width: 76px;
  height: 76px;
  border-radius: 18px;
  box-shadow: var(--shadow-icon);
}

.eyebrow {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--accent);
}

.hero-title {
  margin: 0 auto;
  max-width: 780px;
  font-size: clamp(36px, 6vw, 64px);
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: -0.028em;
  color: var(--text);
}

.hero-subtitle {
  margin: 20px auto 0;
  max-width: 600px;
  font-size: clamp(16px, 2.1vw, 20px);
  line-height: 1.65;
  font-weight: 400;
  color: var(--text-secondary);
}

.hero-actions {
  margin-top: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 16px 24px;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  height: 48px;
  padding: 0 26px;
  border-radius: 980px;
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  font-size: 16px;
  font-weight: 500;
  letter-spacing: -0.01em;
  transition: background-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
}

.btn-primary:hover {
  background: var(--btn-primary-hover);
  transform: translateY(-1px);
}

.btn-primary svg {
  width: 17px;
  height: 17px;
  flex-shrink: 0;
  transform: translateY(-1px);
}

.btn-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 16px;
  font-weight: 500;
  color: var(--accent);
  transition: color 0.2s ease;
}

.btn-link:hover {
  color: var(--accent-hover);
}

.btn-link .chevron {
  display: inline-block;
  transition: transform 0.2s ease;
}

.btn-link:hover .chevron {
  transform: translateX(3px);
}

.hero-meta {
  margin: 18px 0 0;
  font-size: 13px;
  color: var(--text-tertiary);
}

/* 3-Phone Hero Showcase */
.stage {
  margin: 56px auto 0;
  max-width: 820px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 24px;
}

.device {
  position: relative;
  flex-shrink: 0;
  background: var(--device-bezel);
  padding: 7px;
  box-shadow:
    0 0 0 1px var(--device-outer),
    inset 0 0 0 1px var(--device-rim),
    var(--shadow-device);
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.device img {
  width: 100%;
  height: auto;
  display: block;
}

.device-center {
  width: 276px;
  border-radius: 40px;
  z-index: 2;
}

.device-center img {
  border-radius: 33px;
}

.device-side {
  width: 226px;
  border-radius: 34px;
  box-shadow:
    0 0 0 1px var(--device-outer),
    inset 0 0 0 1px var(--device-rim),
    var(--shadow-device-side);
  opacity: 0.96;
}

.device-side img {
  border-radius: 27px;
}

.device-left {
  transform: translate(12px, 16px);
}

.device-right {
  transform: translate(-12px, 16px);
}

.device-center:hover {
  transform: translateY(-6px);
}

.device-left:hover {
  transform: translate(12px, 8px);
}

.device-right:hover {
  transform: translate(-12px, 8px);
}

/* Sections */
.section {
  padding: 96px 0;
}

.section-alt {
  background: var(--bg-alt);
}

.section-header {
  text-align: center;
  max-width: 660px;
  margin: 0 auto 56px;
}

.section-title {
  margin: 0;
  font-size: clamp(28px, 4.2vw, 44px);
  font-weight: 700;
  line-height: 1.16;
  letter-spacing: -0.025em;
  color: var(--text);
}

.section-lead {
  margin: 16px 0 0;
  font-size: 17px;
  line-height: 1.65;
  color: var(--text-secondary);
}

/* Apple Bento Feature Grid */
.bento {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.bento-card {
  background: var(--surface);
  border: 1px solid var(--border-subtle);
  border-radius: 28px;
  padding: 36px 36px 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.bento-tag {
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--accent);
}

.bento-title {
  margin: 0;
  font-size: clamp(21px, 2.2vw, 25px);
  font-weight: 700;
  line-height: 1.28;
  letter-spacing: -0.02em;
  color: var(--text);
}

.bento-desc {
  margin: 12px 0 0;
  font-size: 15px;
  line-height: 1.68;
  color: var(--text-secondary);
}

.bento-media {
  margin-top: 32px;
  padding-top: 6px;
  display: flex;
  justify-content: center;
  height: 356px;
  overflow: hidden;
}

.bento-phone {
  width: 248px;
  height: fit-content;
  background: var(--device-bezel);
  padding: 6px;
  border-radius: 36px;
  box-shadow:
    0 0 0 1px var(--device-outer),
    inset 0 0 0 1px var(--device-rim),
    var(--shadow-bento-device);
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.bento-phone img {
  width: 100%;
  height: auto;
  border-radius: 30px;
}

.bento-card:hover .bento-phone {
  transform: translateY(-6px);
}

/* Craft Highlights */
.highlights {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.highlight-card {
  background: var(--surface-alt);
  border: 1px solid var(--border-subtle);
  border-radius: 24px;
  padding: 30px 28px;
}

.highlight-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20px;
}

.highlight-icon svg {
  width: 22px;
  height: 22px;
}

.highlight-title {
  margin: 0 0 10px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--text);
}

.highlight-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-secondary);
}

/* Bottom Download Banner */
.cta-section {
  padding: 80px 0 64px;
  background: var(--bg-alt);
}

.cta-card {
  background: var(--surface);
  border: 1px solid var(--border-subtle);
  border-radius: 32px;
  padding: 64px 32px;
  text-align: center;
}

.cta-icon {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  margin: 0 auto 20px;
  box-shadow: var(--shadow-icon);
}

.cta-title {
  margin: 0;
  font-size: clamp(26px, 3.6vw, 38px);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.025em;
  color: var(--text);
}

.cta-subtitle {
  margin: 14px auto 28px;
  max-width: 520px;
  font-size: 16px;
  line-height: 1.65;
  color: var(--text-secondary);
}

.cta-contact {
  margin: 24px 0 0;
  font-size: 13px;
  color: var(--text-tertiary);
}

.cta-contact a {
  color: var(--text-secondary);
  transition: color 0.2s ease;
}

.cta-contact a:hover {
  color: var(--text);
  text-decoration: underline;
}

/* Footer */
.footer {
  background: var(--bg-alt);
  padding: 0 0 40px;
  font-size: 13px;
  color: var(--text-tertiary);
}

.footer-inner {
  padding-top: 24px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 24px;
}

.footer-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 20px;
}

.footer-links a {
  color: var(--text-secondary);
  transition: color 0.2s ease;
}

.footer-links a:hover {
  color: var(--text);
}

/* Responsive */
@media (max-width: 860px) {
  .bento {
    grid-template-columns: 1fr;
  }

  .highlights {
    grid-template-columns: 1fr;
  }

  .device-center {
    width: 246px;
  }

  .device-side {
    width: 196px;
  }
}

@media (max-width: 680px) {
  .nav-links {
    display: none;
  }

  .hero {
    padding: 52px 0 72px;
  }

  .stage {
    margin-top: 40px;
  }

  .device-side {
    display: none;
  }

  .device-center {
    width: 268px;
  }

  .section {
    padding: 68px 0;
  }

  .section-header {
    margin-bottom: 36px;
  }

  .bento-card {
    padding: 28px 24px 0;
    border-radius: 24px;
  }

  .bento-media {
    height: 316px;
  }

  .bento-phone {
    width: 224px;
  }

  .cta-card {
    padding: 48px 24px;
    border-radius: 24px;
  }

  .footer-inner {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }

  *,
  *::before,
  *::after {
    transition: none !important;
  }
}
`
