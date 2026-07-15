import { Figma, QrCode, Server, Smartphone } from 'lucide-react'

const steps = [
  {
    icon: Figma,
    title: '打开插件',
    text: '构建后在 Figma 里导入 dist/plugin/manifest.json。',
  },
  {
    icon: QrCode,
    title: '创建二维码',
    text: '插件调用后端创建临时会话，并展示手机上传链接。',
  },
  {
    icon: Smartphone,
    title: '手机上传',
    text: '扫码打开上传页，选择相册截图并提交。',
  },
  {
    icon: Server,
    title: '自动插入',
    text: '插件轮询到最新图片后插入当前 Figma 画布。',
  },
]

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#efede4] text-[#111111]">
      <section className="mx-auto grid min-h-screen w-full max-w-6xl content-center gap-10 px-6 py-14">
        <div className="max-w-3xl">
          <div className="mb-5 inline-flex rounded-full bg-[#111111] px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-[#b6ff4d]">
            Figma Phone Shot
          </div>
          <h1 className="text-5xl font-black leading-[0.95] tracking-[-0.08em] md:text-7xl">
            手机截图，直接落到 Figma 画布。
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-zinc-600">
            这个工程包含 Figma 插件、手机上传页和 Express 后端。第一版不做账号系统，
            通过扫码会话把手机截图临时传给插件，再插入当前 Figma 文件。
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          {steps.map((step) => {
            const Icon = step.icon

            return (
              <article
                key={step.title}
                className="rounded-[28px] border border-black/10 bg-white/70 p-5 shadow-[0_24px_70px_rgba(17,17,17,0.10)] backdrop-blur"
              >
                <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-[#111111] text-[#b6ff4d]">
                  <Icon size={22} strokeWidth={2.5} />
                </div>
                <h2 className="text-lg font-black tracking-[-0.04em]">{step.title}</h2>
                <p className="mt-2 text-sm leading-6 text-zinc-600">{step.text}</p>
              </article>
            )
          })}
        </div>

        <div className="grid gap-4 rounded-[32px] bg-[#111111] p-5 text-white md:grid-cols-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#b6ff4d]">
              服务
            </div>
            <code className="mt-3 block rounded-2xl bg-white/10 p-4 text-sm">
              npm run server:dev
            </code>
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#b6ff4d]">
              插件构建
            </div>
            <code className="mt-3 block rounded-2xl bg-white/10 p-4 text-sm">
              npm run plugin:build
            </code>
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#b6ff4d]">
              手机页
            </div>
            <code className="mt-3 block rounded-2xl bg-white/10 p-4 text-sm">
              /upload?session=...
            </code>
          </div>
        </div>
      </section>
    </main>
  )
}
