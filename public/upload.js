const params = new URLSearchParams(window.location.search)
const sessionId = params.get('session')

const form = document.getElementById('uploadForm')
const imageInput = document.getElementById('imageInput')
const submitButton = document.getElementById('submitButton')
const preview = document.getElementById('preview')
const previewImage = document.getElementById('previewImage')
const fileName = document.getElementById('fileName')
const fileSize = document.getElementById('fileSize')
const statusBox = document.getElementById('statusBox')
const statusText = document.getElementById('statusText')
let previewObjectUrl = ''
let selectedFileMetaPromise = Promise.resolve([])

function setStatus(text, variant = '') {
  statusBox.className = `status ${variant}`.trim()
  statusText.textContent = text
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function getSelectedFiles() {
  return Array.from(imageInput.files || [])
}

async function loadImageMeta(file) {
  const objectUrl = URL.createObjectURL(file)

  try {
    const image = new Image()

    const meta = await new Promise((resolve) => {
      image.onload = () => {
        resolve({
          width: image.naturalWidth || undefined,
          height: image.naturalHeight || undefined,
        })
      }

      image.onerror = () => {
        resolve({})
      }

      image.src = objectUrl
    })

    return {
      ...meta,
      name: file.name,
      size: file.size,
      lastModified: file.lastModified,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function resetPreview() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl)
    previewObjectUrl = ''
  }

  preview.hidden = true
  previewImage.removeAttribute('src')
  fileName.textContent = ''
  fileSize.textContent = ''
}

async function checkSession() {
  if (!sessionId) {
    setStatus('链接缺少 session 参数，请从 Figma 插件重新扫码。', 'error')
    return
  }

  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`)

  if (!res.ok) {
    setStatus('这个上传会话不存在或已经过期，请回到 Figma 重新生成二维码。', 'error')
    return
  }

  const session = await res.json()
  const expiresAt = new Date(session.expiresAt)
  setStatus(`会话已连接，有效期到 ${expiresAt.toLocaleTimeString()}。`, 'ok')
  submitButton.disabled = getSelectedFiles().length === 0
}

imageInput.addEventListener('change', () => {
  const files = getSelectedFiles()
  const file = files[0]
  selectedFileMetaPromise = Promise.all(files.map((item) => loadImageMeta(item)))

  if (!file) {
    resetPreview()
    submitButton.disabled = true
    return
  }

  preview.hidden = false
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl)
  }
  previewObjectUrl = URL.createObjectURL(file)
  previewImage.src = previewObjectUrl
  fileName.textContent =
    files.length === 1 ? file.name : `${file.name} 等 ${files.length} 张图片`
  fileSize.textContent = `${files.length} 张，共 ${formatSize(
    files.reduce((total, item) => total + item.size, 0),
  )}`
  submitButton.disabled = false
})

form.addEventListener('submit', async (event) => {
  event.preventDefault()

  const files = getSelectedFiles()

  if (!sessionId || files.length === 0) {
    return
  }

  const formData = new FormData()
  const imageMeta = await selectedFileMetaPromise.catch(() => [])
  files.forEach((file) => {
    formData.append('image', file)
  })
  imageMeta.forEach((meta) => {
    formData.append('imageMeta', JSON.stringify(meta))
  })

  submitButton.disabled = true
  submitButton.textContent = '上传中...'
  setStatus(`正在上传 ${files.length} 张截图，请保持页面打开。`)

  try {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/images`, {
      method: 'POST',
      body: formData,
    })

    if (!res.ok) {
      const payload = await res.json().catch(() => null)
      throw new Error(payload?.error || `上传失败（${res.status}）`)
    }

    const payload = await res.json()
    setStatus(
      `上传成功，已提交 ${payload.count || files.length} 张图片，可以回到 Figma 查看。`,
      'ok',
    )
    imageInput.value = ''
    resetPreview()
    submitButton.textContent = '上传到 Figma'
  } catch (error) {
    setStatus(error instanceof Error ? error.message : '上传失败，请重试。', 'error')
    submitButton.textContent = '重新上传'
  } finally {
    submitButton.disabled = getSelectedFiles().length === 0
  }
})

checkSession().catch(() => {
  setStatus('无法连接服务，请确认 Figma 插件里的服务地址可访问。', 'error')
})

resetPreview()
