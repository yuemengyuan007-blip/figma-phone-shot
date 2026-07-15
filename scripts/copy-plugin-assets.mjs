import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const root = path.resolve(__dirname, '..')
const pluginDir = path.join(root, 'plugin')
const distDir = path.join(root, 'dist', 'plugin')
const pluginDefaultBaseUrl = (process.env.PLUGIN_DEFAULT_BASE_URL || '').trim().replace(/\/$/, '')
const pluginAllowedDomain = pluginDefaultBaseUrl ? new URL(pluginDefaultBaseUrl).origin : '*'

await mkdir(distDir, { recursive: true })

const manifestTemplate = await readFile(path.join(pluginDir, 'manifest.json'), 'utf8')
const manifestContent = manifestTemplate.replaceAll(
  '__PLUGIN_ALLOWED_DOMAIN__',
  pluginAllowedDomain,
)

await writeFile(path.join(distDir, 'manifest.json'), manifestContent, 'utf8')

const uiTemplate = await readFile(path.join(pluginDir, 'ui.html'), 'utf8')
const uiContent = uiTemplate.replaceAll('__PLUGIN_DEFAULT_BASE_URL__', pluginDefaultBaseUrl)

await writeFile(path.join(distDir, 'ui.html'), uiContent, 'utf8')
