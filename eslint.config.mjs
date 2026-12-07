import next from 'eslint-config-next'

const config = [
  ...next,
  {
    ignores: ['.next/**', 'node_modules/**', '.pnpm-store/**', '.smoke/**', '.tmp-src/**', 'next-env.d.ts'],
  },
  {
    rules: {
      // The project intentionally links to externally served assets and uses
      // anchor tags in server components for a few static pages.
      '@next/next/no-img-element': 'off',
    },
  },
]

export default config
