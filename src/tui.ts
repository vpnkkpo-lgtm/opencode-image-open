import { Plugin } from "@opencode/plugin/tui"
import { createElement, insert, setProp } from "@opentui/solid"
import { createSignal } from "solid-js"

type Img = {
  /** file:// URI, or a data: URI with the image bytes inline */
  uri: string
  /** absolute path on disk, when a tool tells us where the image came from */
  path: string | null
  name: string
  mime: string
  tool: string
  at: number
}

const [count, setCount] = createSignal(0)
const [images, setImages] = createSignal<Img[]>([])

/** Material "image" icon (U+F02E9) from the Nerd Font; override with OPENCODE_IMG_ICON. */
const ICON =
  ((globalThis as any).process?.env?.OPENCODE_IMG_ICON as string | undefined) || "\u{F02E9}"

function element(tag: string, props: Record<string, any>, children: any[] = []) {
  const node: any = createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value !== undefined && value !== null) setProp(node, key, value)
  }
  for (const child of children) {
    if (child !== undefined && child !== null && child !== false) insert(node, child)
  }
  return node
}

function basename(path: string) {
  const parts = path.split("/")
  return parts[parts.length - 1] || path
}

/** file:///storage/emulated/0/a.png -> /storage/emulated/0/a.png (data: -> null) */
function pathFromUri(uri: unknown): string | null {
  if (typeof uri !== "string" || !uri.startsWith("file://")) return null
  let raw = uri.slice("file://".length)
  if (!raw.startsWith("/")) {
    const slash = raw.indexOf("/")
    if (slash < 0) return null
    raw = raw.slice(slash)
  }
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/** The read/write tools echo the original file path in their input. */
function pathFromInput(state: any): string | null {
  const input = state?.input
  if (!input || typeof input !== "object") return null
  for (const key of ["path", "filePath", "file", "target", "filename"]) {
    const value = input[key]
    if (typeof value === "string" && value.startsWith("/")) return value
  }
  return null
}

/**
 * Every image a tool returned in this session (read of a PNG/JPEG/GIF/WebP, or
 * any tool that emits an image file part), newest first.
 */
function collectImages(messages: any): Img[] {
  const found = new Map<string, Img>()
  for (const message of messages ?? []) {
    if (!message || message.type !== "assistant" || !Array.isArray(message.content)) continue
    for (const part of message.content) {
      if (!part || part.type !== "tool") continue
      const state = part.state
      if (!state || state.status !== "completed" || !Array.isArray(state.content)) continue
      const at = Number(state.time?.completed ?? message.time?.completed ?? message.time?.created ?? 0)
      for (const content of state.content) {
        if (!content || content.type !== "file") continue
        const mime = typeof content.mime === "string" ? content.mime : ""
        if (!mime.startsWith("image/")) continue
        if (typeof content.uri !== "string") continue
        const path = pathFromUri(content.uri) ?? pathFromInput(state)
        const key = path ?? content.uri.slice(0, 160)
        const previous = found.get(key)
        if (previous && previous.at >= at) continue
        const rawName = typeof content.name === "string" && content.name ? content.name : (path ?? "")
        found.set(key, {
          uri: content.uri,
          path,
          name: rawName ? basename(rawName) : `imagem.${mime.split("/")[1] || "png"}`,
          mime,
          tool: part.name || "tool",
          at,
        })
      }
    }
  }
  return Array.from(found.values()).sort((left, right) => right.at - left.at)
}

function extensionFor(img: Img) {
  const fromName = /\.[a-z0-9]{2,5}$/i.exec(img.name)
  if (fromName) return fromName[0].toLowerCase()
  const known: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/gif": ".gif",
    "image/webp": ".webp",
  }
  return known[img.mime] ?? ".img"
}

async function writeTemp(img: Img): Promise<string> {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(img.uri)
  if (!match) throw new Error("origem da imagem não suportada")
  const binary = match[2]
    ? (globalThis as any).atob(match[3])
    : decodeURIComponent(match[3])
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
  const os = await import("node:os")
  const directory = (globalThis as any).process?.env?.TMPDIR || os.tmpdir()
  const file = `${directory}/image-open-${Date.now()}${extensionFor(img)}`
  const fs = await import("node:fs/promises")
  await fs.writeFile(file, bytes)
  return file
}

type SpawnResult = { code: number | null; output: string }

/** Runs a command and reports how it ended, so failures become visible. */
async function run(argv: string[]): Promise<SpawnResult> {
  const bun: any = (globalThis as any).Bun
  if (bun && typeof bun.spawn === "function") {
    const proc = bun.spawn(argv, { stdin: "ignore", stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(proc.stdout).text().catch(() => ""),
      new Response(proc.stderr).text().catch(() => ""),
      proc.exited,
    ])
    return { code: typeof code === "number" ? code : null, output: `${out}${err}`.trim() }
  }
  const child: any = await import("node:child_process")
  return await new Promise<SpawnResult>((resolve) => {
    const proc = child.spawn(argv[0], argv.slice(1), { stdio: ["ignore", "pipe", "pipe"] })
    let output = ""
    proc.stdout?.on("data", (chunk: any) => (output += String(chunk)))
    proc.stderr?.on("data", (chunk: any) => (output += String(chunk)))
    proc.on("error", (error: any) => resolve({ code: -1, output: `${error?.message ?? error}` }))
    proc.on("close", (code: number | null) => resolve({ code, output: output.trim() }))
  })
}

/** Opens a file on Android, without touching the TUI's terminal. */
async function openExternally(path: string, mime: string): Promise<SpawnResult> {
  const first = await run(["termux-open", path])
  if (first.code === 0) return first
  const second = await run([
    "am",
    "start",
    "-a",
    "android.intent.action.VIEW",
    "-d",
    `file://${path}`,
    "-t",
    mime || "image/*",
  ])
  return { code: second.code, output: `termux-open(${first.code}): ${first.output} | am(${second.code}): ${second.output}`.slice(0, 300) }
}

export default Plugin.define({
  id: "image-open",
  setup(context: any) {
    const accent = () => {
      const text = context.theme?.text
      return text?.feedback?.info?.base ?? text?.link?.base ?? text?.muted ?? undefined
    }

    const toast = (message: string, variant: "info" | "success" | "error" = "info") => {
      try {
        context.ui.toast.show({ title: "Imagem", message, variant, duration: 3000 })
      } catch {}
    }

    function sessionID(): string | null {
      try {
        const route = context.ui.router.current?.()
        if (route && route.type === "session") return route.sessionID
      } catch {}
      return null
    }

    function refresh(target?: string | null) {
      const id = target ?? sessionID()
      if (!id) {
        setImages([])
        setCount(0)
        return [] as Img[]
      }
      let messages: any[] = []
      try {
        messages = (context.data.session.message.list(id) ?? []) as any[]
      } catch {}
      const list = collectImages(messages)
      setImages(list)
      setCount(list.length)
      return list
    }

    async function open(img: Img) {
      try {
        const target = img.path ?? (await writeTemp(img))
        const result = await openExternally(target, img.mime)
        if (result.code === 0) toast(`abrindo ${img.name}`, "success")
        else toast(`${img.name} · exit=${result.code} · ${result.output || "sem saída"}`, "error")
      } catch (error: any) {
        toast(`falha ao abrir: ${error?.message ?? error}`, "error")
      }
    }

    async function collect(): Promise<Img[]> {
      const id = sessionID()
      if (!id) {
        toast("abra uma sessão primeiro", "error")
        return []
      }
      try {
        await context.data.session.message.sync(id)
      } catch {}
      const list = refresh(id)
      if (list.length === 0) toast("nenhuma imagem lida nesta sessão", "info")
      return list
    }

    async function openLast() {
      const list = await collect()
      if (list.length > 0) await open(list[0])
    }

    async function pick() {
      const list = await collect()
      if (list.length === 0) return
      if (list.length === 1) {
        await open(list[0])
        return
      }
      let choice: unknown
      try {
        choice = await context.ui.dialog.select({
          title: "Abrir imagem (termux-open)",
          current: list[0].path ?? undefined,
          options: list.map((img) => ({
            title: img.name,
            value: img.path ?? img.uri.slice(0, 160),
            description: `${img.tool} · ${img.path ?? "imagem embutida"}`,
          })),
        })
      } catch (error: any) {
        toast(`seletor indisponível: ${error?.message ?? error}`, "error")
        return
      }
      if (!choice) return
      const selected =
        list.find((img) => img.path === choice) ??
        list.find((img) => !img.path && img.uri.slice(0, 160) === choice)
      if (selected) await open(selected)
    }

    // The transcript the agent writes to is the source of truth; poll it so the
    // badge appears as soon as a tool returns an image.
    const timer = setInterval(() => {
      refresh()
    }, 1500)
    refresh()

    let offFooter: (() => void) | undefined
    let offBadge: (() => void) | undefined
    let footerMounted = false

    const label = () => {
      const total = count()
      return total ? `${ICON} ${total}` : null
    }

    try {
      offFooter = context.ui.slot({
        append: "prompt.footer.status",
        render: () => {
          footerMounted = true
          const text = label()
          if (!text) return null
          return element(
            "text",
            {
              fg: accent(),
              content: ` ${text} `,
              onMouseUp: () => {
                void pick()
              },
            },
            [],
          )
        },
      })
    } catch {}

    // Older builds may not publish prompt.footer.status; fall back to a badge.
    const fallback = setTimeout(() => {
      if (footerMounted) return
      try {
        offBadge = context.ui.slot({
          append: "app",
          render: () => {
            const text = label()
            if (!text) return null
            return element(
              "box",
              { position: "absolute", bottom: 3, right: 13, zIndex: 100 },
              [
                element(
                  "text",
                  {
                    fg: accent(),
                    content: text,
                    onMouseUp: () => {
                      void pick()
                    },
                  },
                  [],
                ),
              ],
            )
          },
        })
      } catch {}
    }, 4000)

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "image.open",
          title: "Abrir imagem lida (termux-open)",
          description: "Lista as imagens devolvidas pelas tools nesta sessão e abre a escolhida no Android.",
          palette: true,
          slash: { name: "imagem", aliases: ["img", "imagens"] },
          run: async () => {
            await pick()
          },
        },
        {
          id: "image.last",
          title: "Abrir última imagem lida (termux-open)",
          description: "Abre direto a imagem mais recente devolvida por uma tool.",
          palette: true,
          slash: { name: "imagem-ultima", aliases: ["img-last"] },
          run: async () => {
            await openLast()
          },
        },
      ],
    }))

    return () => {
      clearInterval(timer)
      clearTimeout(fallback)
      try {
        offFooter?.()
      } catch {}
      try {
        offBadge?.()
      } catch {}
    }
  },
})
