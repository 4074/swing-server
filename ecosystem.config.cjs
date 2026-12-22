for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile?.(`${__dirname}/${file}`)
  } catch {
    // Ignore missing env files; defaults and explicit environment variables still apply.
  }
}

const apiPort = process.env.PORT || '4080'
const homePort = process.env.HOME_PORT || '3001'
const adminPort = process.env.ADMIN_PORT || '3000'

module.exports = {
  apps: [
    {
      name: 'swing-api',
      namespace: `port:${apiPort}`,
      cwd: `${__dirname}/apps/api`,
      script: 'dist/server.js',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 5000,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
      },
    },
    {
      name: 'swing-home',
      namespace: `port:${homePort}`,
      cwd: `${__dirname}/apps/home`,
      script: 'dist/server.js',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 5000,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
      },
    },
    {
      name: 'swing-admin',
      namespace: `port:${adminPort}`,
      cwd: `${__dirname}/apps/admin`,
      script: './node_modules/next/dist/bin/next',
      args: `start -p ${adminPort}`,
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 5000,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
}
