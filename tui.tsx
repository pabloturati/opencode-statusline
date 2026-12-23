import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { useTerminalDimensions } from "@opentui/solid"
import { createEffect, createSignal, onCleanup, Show } from "solid-js"

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumSignificantDigits: 3 })

function elapsed(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60000))
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : m ? `${m}m` : "<1m"
}

function Status() {
  const ctx = usePlugin()
  const dimensions = useTerminalDimensions()
  const narrow = () => dimensions().width < 62
  const id = () => {
    const route = ctx.ui.router.current()
    return route.type === "session" ? route.sessionID : undefined
  }
  const session = () => {
    const key = id()
    return key ? ctx.data.session.get(key) : undefined
  }
  const model = () => ctx.ui.model.current() ?? session()?.model
  const effort = () => {
    const variant = model()?.variant
    return variant && variant !== "default" ? ` · ${variant}` : ""
  }
  const folder = () => (session()?.location?.directory ?? ctx.location?.directory ?? "").split("/").pop() || "/"
  const [now, setNow] = createSignal(Date.now())
  const timer = setInterval(() => setNow(Date.now()), 30000)
  onCleanup(() => clearInterval(timer))

  // Session token totals include previous turns. Only the current window belongs here.
  const [window, setWindow] = createSignal<{ measured: number; limit: number }>()
  createEffect(() => {
    const sessionID = id()
    setWindow(undefined)
    if (!sessionID) return
    let disposed = false
    let pending = false
    let dirty = false
    async function refresh() {
      if (pending) {
        dirty = true
        return
      }
      pending = true
      try {
        const result = await ctx.client.experimental.session.contextUsage({ sessionID, topItems: "1" })
        const w = ("data" in result ? result.data : result)?.window
        if (!disposed) setWindow(w && w.limit > 0 && Number.isFinite(w.measured) && w.measured >= 0
          ? { measured: w.measured, limit: w.limit } : undefined)
      } catch {
        if (!disposed) setWindow(undefined)
      } finally {
        pending = false
        if (dirty && !disposed) {
          dirty = false
          void refresh()
        }
      }
    }
    const stop = ctx.data.on("session.usage.updated", event => {
      if (event.data.sessionID === sessionID) void refresh()
    })
    onCleanup(() => { disposed = true; stop() })
    void refresh()
  })
  const percent = () => {
    const w = window()
    return w ? Math.round(100 * w.measured / w.limit) : 0
  }
  const bar = () => {
    const n = Math.min(10, Math.round(percent() / 10))
    return "█".repeat(n) + "░".repeat(10 - n)
  }
  const cost = () => session()?.cost ?? 0
  const muted = "#949494"
  return (
    <box flexDirection="column" width="100%">
      <text wrapMode="none" truncate>
        <span fg="#56B6D9">{folder()}</span>
        <span fg={muted}>{effort()}</span>
        <span fg={muted}>{!narrow() && session()?.title ? `  │  ${session()?.title}` : ""}</span>
      </text>
      <Show when={session()} keyed={false}>
        <text wrapMode="none" truncate>
          <span fg={percent() >= 85 ? "#FF737B" : percent() >= 70 ? "#E6B64E" : "#83C991"}>
            {window() ? `${dimensions().width < 40 ? "" : bar() + " "}ctx ${percent()}%` : ""}
          </span>
          <span fg={muted}>{window() ? narrow() ? "  │  " :
            `  ${compact.format(window()!.measured)}/${compact.format(window()!.limit)}  │  ` : ""}</span>
          <span fg={muted}>{elapsed(now() - session()!.time.created)}</span>
          <span fg="#E6B64E">{cost() > 0 ? `  │  ${cost() < 0.01 ? "<$0.01" : "$" + cost().toFixed(2)}` : ""}</span>
        </text>
      </Show>
    </box>
  )
}

export default Plugin.define({
  id: "opencode-statusline",
  setup(ctx) {
    return ctx.ui.slot({ replace: "prompt.footer", render: () => <Status /> })
  },
})
