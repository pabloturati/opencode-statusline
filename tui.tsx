import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { readLimits, type Limit } from "./codex"
import { useTerminalDimensions } from "@opentui/solid"
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js"

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumSignificantDigits: 3 })
const tokens = (n: number) => compact.format(n).replace("K", "k")
const muted = "#A1A6AC"
const subtle = "#676D75"
const gold = "#E6B64E"
const red = "#FF737B"
const resetTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" })
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" })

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
    return variant && variant !== "default" ? variant : ""
  }
  const location = () => session()?.location ?? ctx.location ?? ctx.data.location.default()
  const folder = () => location().directory.split("/").pop() || "/"
  const vcs = ctx.data.location.vcs
  createEffect(() => { void vcs.sync(location()).catch(() => {}) })
  const branch = () => vcs.info(location())?.branch?.current
  const Divider = () => <text fg={subtle}>{narrow() ? " │ " : "  │  "}</text>
  const [now, setNow] = createSignal(Date.now())
  const timer = setInterval(() => setNow(Date.now()), 30000)
  onCleanup(() => clearInterval(timer))
  const [limits, setLimits] = createSignal<Limit[]>([])
  const [status, setStatus] = createSignal("")
  const visible = () => limits().filter(limit => limit.reset > now())
  const provider = createMemo(() => model()?.providerID)
  createEffect(() => {
    const path = ctx.options?.codex
    if (typeof path !== "string" || provider() !== "openai") return
    let cancel = () => {}
    let retry: ReturnType<typeof setTimeout> | undefined
    setStatus("Codex · checking limits…")
    const refresh = () => {
      cancel()
      cancel = readLimits(path, result => {
        const time = Date.now()
        const active = result.filter(limit => limit.reset > time)
        setLimits(active)
        setStatus(active.length ? "" : "Codex · limits unavailable · retrying")
        const next = active.length
          ? Math.min(300000, ...active.map(limit => limit.reset - time + 1000))
          : 30000
        retry = setTimeout(refresh, next)
      })
    }
    refresh()
    onCleanup(() => { clearTimeout(retry); cancel(); setLimits([]); setStatus("") })
  })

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
  const accent = () => percent() >= 85 ? red : percent() >= 70 ? gold : "#83C991"
  const width = () => dimensions().width < 40 ? 0 : narrow() ? 8 : 12
  const filled = () => Math.min(width(), Math.round(percent() * width() / 100))
  const cost = () => session()?.cost ?? 0
  return (
    <box flexDirection="column" width="100%" paddingLeft={3}>
      <box flexDirection="row" height={1}>
        <text fg="#62BED8" truncate wrapMode="none">{`📁 ${folder()}`}</text>
        <Show when={branch()}><Divider /><text fg={muted} truncate wrapMode="none">{branch()}</text></Show>
        <Show when={effort()}><Divider /><text fg={muted}>{effort()}</text></Show>
      </box>
      <Show when={session()}>
        <box flexDirection="row" height={1}>
          <Show when={window()}>{w => <>
            <text fg={accent()}>{"━".repeat(filled())}</text>
            <text fg={subtle}>{"─".repeat(width() - filled()) + (width() ? "  " : "")}</text>
            <text fg={accent()}>{`ctx ${percent()}%`}</text>
            <Show when={!narrow()}><text fg={muted}>{`  (${tokens(w().measured)}/${tokens(w().limit)})`}</text></Show>
            <Divider />
          </>}</Show>
          <text fg={muted}>{elapsed(now() - session()!.time.created)}</text>
          <Show when={cost() > 0 && !visible().length}>
            <Divider /><text fg={gold}>{cost() < 0.01 ? "<$0.01" : `$${cost().toFixed(2)}`}</text>
          </Show>
        </box>
      </Show>
      <Show when={status()}><text fg={muted} wrapMode="none" truncate>{status()}</text></Show>
      <Show when={visible().length > 0}>
        <box flexDirection="row" height={1}>
          <text fg={muted}>{dimensions().width < 40 ? "Left  " : "Codex left  "}</text>
          <For each={visible()}>{(limit, index) => <>
            <Show when={index() > 0}><Divider /></Show>
            <text fg={muted}>{`${limit.label} `}</text>
            <text fg={limit.left <= 10 ? red : limit.left <= 25 ? gold : "#83C991"}>{`${limit.left}%`}</text>
            <Show when={dimensions().width >= 70}>
              <text fg={muted}>{` ↻ ${limit.label === "7d" ? weekday.format(limit.reset) + " " : ""}${resetTime.format(limit.reset)}`}</text>
            </Show>
          </>}</For>
        </box>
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
