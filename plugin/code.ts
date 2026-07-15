figma.showUI(__html__, {
  width: 380,
  height: 560,
  themeColors: true,
})

const STORAGE_KEY = 'phone-shot-base-url'
const IMAGE_GAP = 64

type InsertImageMessage = {
  type: 'insert-image'
  imageId: string
  bytes: number[]
  width?: number
  height?: number
  name?: string
}

type InsertImagesMessage = {
  type: 'insert-images'
  requestId: string
  images: Array<{
    imageId: string
    url: string
    width?: number
    height?: number
    name?: string
  }>
}

type NotifyMessage = {
  type: 'notify'
  message: string
  error?: boolean
}

type LoadSettingsMessage = {
  type: 'load-settings'
}

type SaveSettingsMessage = {
  type: 'save-settings'
  baseUrl: string
}

type ImagesInsertedAckMessage = {
  type: 'images-inserted'
  requestId: string
  imageIds: string[]
}

type ImagesInsertFailedAckMessage = {
  type: 'images-insert-failed'
  requestId: string
  error: string
}

type PluginMessage =
  | InsertImageMessage
  | InsertImagesMessage
  | NotifyMessage
  | LoadSettingsMessage
  | SaveSettingsMessage

function notifyImagesInserted(requestId: string, imageIds: string[]) {
  figma.ui.postMessage({
    type: 'images-inserted',
    requestId,
    imageIds,
  } satisfies ImagesInsertedAckMessage)
}

function notifyImagesInsertFailed(requestId: string, error: string) {
  figma.ui.postMessage({
    type: 'images-insert-failed',
    requestId,
    error,
  } satisfies ImagesInsertFailedAckMessage)
}

const insertedImageIds = new Set<string>()
let lastPlacement:
  | {
      pageId: string
      nextX: number
      y: number
      nodes: SceneNode[]
    }
  | null = null

function getNodeSize(width?: number, height?: number) {
  const safeWidth = width && width > 0 ? width : 390
  const safeHeight = height && height > 0 ? height : 844
  const maxWidth = 430
  const scale = safeWidth > maxWidth ? maxWidth / safeWidth : 1

  return {
    width: Math.round(safeWidth * scale),
    height: Math.round(safeHeight * scale),
  }
}

async function loadRemoteImage(
  item: InsertImagesMessage['images'][number],
): Promise<{
  imageId: string
  image: Image
  width: number
  height: number
  name: string
}> {
  const response = await fetch(item.url, {
    method: 'GET',
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new Error(`无法下载截图：${item.name || item.imageId}`)
  }

  const bytes = new Uint8Array(await response.arrayBuffer())
  const image = figma.createImage(bytes)
  const size =
    item.width && item.height
      ? {
          width: item.width,
          height: item.height,
        }
      : typeof image.getSizeAsync === 'function'
      ? await image.getSizeAsync()
      : {
          width: item.width || 390,
          height: item.height || 844,
        }

  return {
    imageId: item.imageId,
    image,
    width: size.width,
    height: size.height,
    name: item.name || 'Phone screenshot',
  }
}

function getPlacement(size: { width: number; height: number }) {
  const currentPageId = figma.currentPage.id

  if (!lastPlacement || lastPlacement.pageId !== currentPageId) {
    const viewportCenter = figma.viewport.center
    const startX = viewportCenter.x - size.width / 2
    const y = viewportCenter.y - size.height / 2

    lastPlacement = {
      pageId: currentPageId,
      nextX: startX + size.width + IMAGE_GAP,
      y,
      nodes: [],
    }

    return {
      x: startX,
      y,
    }
  }

  const x = lastPlacement.nextX
  const y = lastPlacement.y
  lastPlacement.nextX += size.width + IMAGE_GAP

  return { x, y }
}

figma.ui.onmessage = async (message: PluginMessage) => {
  if (message.type === 'notify') {
    figma.notify(message.message, {
      error: Boolean(message.error),
    })
    return
  }

  if (message.type === 'load-settings') {
    const baseUrl = await figma.clientStorage.getAsync(STORAGE_KEY)
    figma.ui.postMessage({
      type: 'settings-loaded',
      baseUrl: typeof baseUrl === 'string' ? baseUrl : '',
    })
    return
  }

  if (message.type === 'save-settings') {
    await figma.clientStorage.setAsync(STORAGE_KEY, message.baseUrl)
    figma.ui.postMessage({
      type: 'settings-saved',
      baseUrl: message.baseUrl,
    })
    return
  }

  if (message.type === 'insert-images') {
    try {
      const insertedNodes: SceneNode[] = []
      const insertedIds: string[] = []
      const pendingItems = message.images.filter((item) => !insertedImageIds.has(item.imageId))
      const loadedImages = await Promise.all(pendingItems.map((item) => loadRemoteImage(item)))

      for (const item of loadedImages) {
        if (insertedImageIds.has(item.imageId)) {
          continue
        }

        insertedImageIds.add(item.imageId)

        const node = figma.createRectangle()
        const size = getNodeSize(item.width, item.height)

        node.name = item.name
        node.resize(size.width, size.height)
        node.fills = [
          {
            type: 'IMAGE',
            scaleMode: 'FIT',
            imageHash: item.image.hash,
          },
        ]

        const placement = getPlacement(size)
        node.x = placement.x
        node.y = placement.y

        figma.currentPage.appendChild(node)
        lastPlacement?.nodes.push(node)
        insertedNodes.push(node)
        insertedIds.push(item.imageId)
      }

      if (insertedNodes.length > 0) {
        figma.currentPage.selection = lastPlacement?.nodes || insertedNodes
        figma.viewport.scrollAndZoomIntoView(lastPlacement?.nodes || insertedNodes)
        figma.notify(`已插入 ${insertedNodes.length} 张截图`)
      }

      notifyImagesInserted(message.requestId, insertedIds)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '插入截图失败'
      notifyImagesInsertFailed(message.requestId, errorMessage)
      figma.notify(errorMessage, { error: true })
    }

    return
  }

  if (message.type !== 'insert-image') {
    return
  }

  if (insertedImageIds.has(message.imageId)) {
    return
  }

  insertedImageIds.add(message.imageId)

  const imageBytes = new Uint8Array(message.bytes)
  const image = figma.createImage(imageBytes)
  const node = figma.createRectangle()
  const size = getNodeSize(message.width, message.height)

  node.name = message.name || 'Phone screenshot'
  node.resize(size.width, size.height)
  node.fills = [
    {
      type: 'IMAGE',
      scaleMode: 'FIT',
      imageHash: image.hash,
    },
  ]

  const placement = getPlacement(size)
  node.x = placement.x
  node.y = placement.y

  figma.currentPage.appendChild(node)
  lastPlacement?.nodes.push(node)
  figma.currentPage.selection = lastPlacement?.nodes || [node]
  figma.viewport.scrollAndZoomIntoView(lastPlacement?.nodes || [node])
  figma.notify('截图已插入当前画布')
  notifyImagesInserted('legacy-single', [message.imageId])
}
