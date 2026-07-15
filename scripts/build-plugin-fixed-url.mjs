import { spawn } from 'node:child_process'

const rawUrl = process.argv[2]

if (!rawUrl) {
  console.error('用法: npm run plugin:build:fixed -- https://figma-shot.yourdomain.com')
  process.exit(1)
}

let normalizedUrl = ''

try {
  const parsed = new URL(rawUrl)

  if (!/^https?:$/.test(parsed.protocol)) {
    throw new Error('只支持 http 或 https 地址')
  }

  normalizedUrl = parsed.toString().replace(/\/$/, '')
} catch (error) {
  console.error(`无效地址: ${rawUrl}`)
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}

const child = spawn(
  'npm',
  ['run', 'plugin:build'],
  {
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      PLUGIN_DEFAULT_BASE_URL: normalizedUrl,
    },
  },
)

child.on('exit', (code) => {
  process.exit(code ?? 0)
})
