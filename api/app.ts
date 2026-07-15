import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import crypto from 'crypto'
import multer from 'multer'
import QRCode from 'qrcode'

// for esm mode
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const publicDir = path.resolve(__dirname, '../public')

// load env
dotenv.config()

const app: express.Application = express()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024,
  },
})

const SESSION_TTL_MS = Number(process.env.SESSION_TTL_MS || 30 * 60 * 1000)
const SSE_HEARTBEAT_MS = 15 * 1000
const sessions = new Map<string, StoredSession>()
const sessionClients = new Map<string, Set<Response>>()

type StoredSession = {
  id: string
  createdAt: number
  expiresAt: number
  images: StoredImage[]
}

type StoredImage = {
  id: string
  name: string
  mimeType: string
  size: number
  uploadedAt: number
  buffer: Buffer
  width?: number
  height?: number
}

function serializeImage(image: StoredImage) {
  return {
    id: image.id,
    name: image.name,
    mimeType: image.mimeType,
    size: image.size,
    uploadedAt: new Date(image.uploadedAt).toISOString(),
    width: image.width,
    height: image.height,
  }
}

function normalizeImageDimension(value: unknown): number | undefined {
  const size = Number(value)

  if (!Number.isFinite(size) || size <= 0) {
    return undefined
  }

  return Math.round(size)
}

function parseImageUploadMeta(rawValue: unknown): { width?: number; height?: number } {
  if (typeof rawValue !== 'string' || rawValue.trim() === '') {
    return {}
  }

  try {
    const parsed = JSON.parse(rawValue)

    return {
      width: normalizeImageDimension(parsed?.width),
      height: normalizeImageDimension(parsed?.height),
    }
  } catch {
    return {}
  }
}

function getPublicBaseUrl(req: Request): string {
  const configured = process.env.PUBLIC_BASE_URL

  if (configured) {
    return configured.replace(/\/$/, '')
  }

  const forwardedProto = req.headers['x-forwarded-proto']
  const proto = Array.isArray(forwardedProto)
    ? forwardedProto[0]
    : forwardedProto || req.protocol

  return `${proto}://${req.get('host')}`
}

function serializeSession(session: StoredSession) {
  const latestImage = session.images[session.images.length - 1]

  return {
    id: session.id,
    hasImage: session.images.length > 0,
    image: latestImage
      ? serializeImage(latestImage)
      : undefined,
    images: session.images.map((image) => serializeImage(image)),
    latestImage: latestImage ? serializeImage(latestImage) : undefined,
    expiresAt: new Date(session.expiresAt).toISOString(),
  }
}

function getSessionOrSend404(req: Request, res: Response): StoredSession | null {
  const session = sessions.get(req.params.id)

  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(req.params.id)
    res.status(404).json({
      success: false,
      error: 'Session not found or expired',
    })
    return null
  }

  return session
}

function buildSessionUpdatedPayload(sessionId: string, images: StoredImage[]) {
  return `event: images-updated\ndata: ${JSON.stringify({
    sessionId,
    at: Date.now(),
    images: images.map((image) => serializeImage(image)),
  })}\n\n`
}

function notifySessionUpdated(sessionId: string, images: StoredImage[]) {
  const clients = sessionClients.get(sessionId)

  if (!clients || clients.size === 0) {
    return
  }

  const payload = buildSessionUpdatedPayload(sessionId, images)

  for (const client of clients) {
    client.write(payload)
  }
}

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))
app.use(express.static(publicDir))

const cleanupTimer = setInterval(() => {
  const now = Date.now()

  for (const [id, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      const clients = sessionClients.get(id)
      if (clients) {
        for (const client of clients) {
          client.end()
        }
        sessionClients.delete(id)
      }
      sessions.delete(id)
    }
  }
}, 60 * 1000)

const timerRef = cleanupTimer as unknown as { unref?: () => void } | null
timerRef?.unref?.()

/**
 * API Routes
 */
app.post('/api/sessions', (req: Request, res: Response) => {
  const id = crypto.randomUUID()
  const now = Date.now()
  const session: StoredSession = {
    id,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
    images: [],
  }

  sessions.set(id, session)

  const baseUrl = getPublicBaseUrl(req)

  res.status(201).json({
    id,
    uploadUrl: `${baseUrl}/upload?session=${encodeURIComponent(id)}`,
    expiresAt: new Date(session.expiresAt).toISOString(),
  })
})

app.get('/api/sessions/:id', (req: Request, res: Response) => {
  const session = getSessionOrSend404(req, res)
  if (!session) return

  res.json(serializeSession(session))
})

app.post(
  '/api/sessions/:id/images',
  upload.array('image', 20),
  (req: Request, res: Response) => {
    const session = getSessionOrSend404(req, res)
    if (!session) return

    const files = req.files as Express.Multer.File[] | undefined

    if (!files || files.length === 0) {
      res.status(400).json({
        success: false,
        error: 'No images uploaded',
      })
      return
    }

    if (files.some((file) => !file.mimetype.startsWith('image/'))) {
      res.status(415).json({
        success: false,
        error: 'Only image files are supported',
      })
      return
    }

    const rawImageMeta = Array.isArray(req.body?.imageMeta)
      ? req.body.imageMeta
      : req.body?.imageMeta
      ? [req.body.imageMeta]
      : []

    const images = files.map((file, index) => ({
      ...parseImageUploadMeta(rawImageMeta[index]),
      id: crypto.randomUUID(),
      name: file.originalname || 'screenshot',
      mimeType: file.mimetype,
      size: file.size,
      uploadedAt: Date.now(),
      buffer: file.buffer,
    }))

    session.images.push(...images)
    notifySessionUpdated(session.id, images)

    res.status(201).json({
      ok: true,
      count: images.length,
      images: images.map((image) => serializeImage(image)),
    })
  },
)

app.get('/api/sessions/:id/images/latest', (req: Request, res: Response) => {
  const session = getSessionOrSend404(req, res)
  if (!session) return

  const latestImage = session.images[session.images.length - 1]

  if (!latestImage) {
    res.status(404).json({
      success: false,
      error: 'No image uploaded yet',
    })
    return
  }

  res.setHeader('Content-Type', latestImage.mimeType)
  res.setHeader('Content-Length', String(latestImage.size))
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Image-Id', latestImage.id)
  res.send(latestImage.buffer)
})

app.get('/api/sessions/:id/events', (req: Request, res: Response) => {
  const session = getSessionOrSend404(req, res)
  if (!session) return

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()
  res.socket?.setNoDelay?.(true)

  const sessionId = session.id
  const clients = sessionClients.get(sessionId) || new Set<Response>()
  clients.add(res)
  sessionClients.set(sessionId, clients)

  res.write(`event: ready\ndata: ${JSON.stringify({ sessionId })}\n\n`)
  if (session.images.length > 0) {
    res.write(buildSessionUpdatedPayload(sessionId, session.images))
  }

  const heartbeatTimer = setInterval(() => {
    res.write(': ping\n\n')
  }, SSE_HEARTBEAT_MS)

  req.on('close', () => {
    clearInterval(heartbeatTimer)

    const currentClients = sessionClients.get(sessionId)
    if (!currentClients) {
      return
    }

    currentClients.delete(res)
    if (currentClients.size === 0) {
      sessionClients.delete(sessionId)
    }
  })
})

app.get('/api/sessions/:id/images/:imageId', (req: Request, res: Response) => {
  const session = getSessionOrSend404(req, res)
  if (!session) return

  const image = session.images.find((item) => item.id === req.params.imageId)

  if (!image) {
    res.status(404).json({
      success: false,
      error: 'Image not found',
    })
    return
  }

  res.setHeader('Content-Type', image.mimeType)
  res.setHeader('Content-Length', String(image.size))
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Image-Id', image.id)
  res.send(image.buffer)
})

app.get('/api/qr', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const text = String(req.query.text || '')

    if (!text) {
      res.status(400).json({
        success: false,
        error: 'Missing text',
      })
      return
    }

    const svg = await QRCode.toString(text, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 280,
      color: {
        dark: '#111111',
        light: '#ffffff',
      },
    })

    res.setHeader('Content-Type', 'image/svg+xml')
    res.setHeader('Cache-Control', 'no-store')
    res.send(svg)
  } catch (error) {
    next(error)
  }
})

/**
 * health
 */
app.use(
  '/api/health',
  (req: Request, res: Response): void => {
    void req
    res.status(200).json({
      success: true,
      message: 'ok',
    })
  },
)

app.use('/health', (req: Request, res: Response): void => {
  void req
  res.status(200).json({
    success: true,
    message: 'ok',
  })
})

app.get('/upload', (req: Request, res: Response) => {
  res.sendFile(path.join(publicDir, 'upload.html'))
})

app.get('/privacy', (req: Request, res: Response) => {
  void req
  res.sendFile(path.join(publicDir, 'privacy.html'))
})

app.get('/terms', (req: Request, res: Response) => {
  void req
  res.sendFile(path.join(publicDir, 'terms.html'))
})

/**
 * error handler middleware
 */
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  void req
  void next
  console.error(error)

  res.status(500).json({
    success: false,
    error: 'Server internal error',
  })
})

/**
 * 404 handler
 */
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
  })
})

export default app
