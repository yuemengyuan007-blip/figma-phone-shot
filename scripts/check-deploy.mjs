const rawUrl = process.argv[2]

if (!rawUrl) {
  console.error('用法: npm run deploy:check -- https://figma-shot.yourdomain.com')
  process.exit(1)
}

let baseUrl = ''

try {
  baseUrl = new URL(rawUrl).toString().replace(/\/$/, '')
} catch (error) {
  console.error(`无效地址: ${rawUrl}`)
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}

async function check(url, expectedStatus) {
  const res = await fetch(url, {
    redirect: 'follow',
  })

  return {
    url,
    ok: res.status === expectedStatus,
    status: res.status,
    contentType: res.headers.get('content-type') || '',
  }
}

const checks = await Promise.all([
  check(`${baseUrl}/health`, 200),
  check(`${baseUrl}/upload`, 200),
  check(`${baseUrl}/api/sessions`, 404).catch(async () => check(`${baseUrl}/api/sessions`, 405)),
])

for (const item of checks) {
  const status = item.ok ? 'PASS' : 'FAIL'
  console.log(`${status} ${item.url} -> ${item.status} ${item.contentType}`)
}

const failed = checks.find((item) => !item.ok)

if (failed) {
  process.exit(1)
}
