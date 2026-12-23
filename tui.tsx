import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { readLimits, type Limit } from "./codex"
import { changes, streamMeter } from "./activity"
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
  const [fitted, setFitted] = createSignal(0)
  const columns = () => (fitted() || dimensions().width - 4) - 3
  const narrow = () => columns() < 56
  const id = createMemo(() => {
    const route = ctx.ui.router.current()
    return route.type === "session" ? route.sessionID : undefined
  })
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
  const directory = createMemo(() => location().directory)
  const [diff, setDiff] = createSignal<ReturnType<typeof changes>>()
  createEffect(() => {
    const target = { directory: directory() }
    setDiff(undefined)
    let disposed = false, pending = false, dirty = false, initial = true
    let timer: ReturnType<typeof setTimeout> | undefined
    async function refresh() {
      if (pending) { dirty = true; return }
      pending = true
      try {
        await vcs.sync(target)
        if (disposed) return
        if (!vcs.info(target)?.branch?.current) { setDiff(undefined); return }
        const result = await ctx.client.vcs.status({ location: target })
        const files = Array.isArray(result) ? result : result.data
        if (!disposed) {
          setDiff(Array.isArray(files) ? changes(files) : undefined)
          // The VCS service can return an empty snapshot while opening a repo.
          if (initial && !files?.length) schedule()
          initial = false
        }
      } catch {
        if (!disposed) setDiff(undefined)
      } finally {
        pending = false
        if (dirty && !disposed) { dirty = false; schedule() }
      }
    }
    function schedule() {
      if (timer) return
      timer = setTimeout(() => { timer = undefined; void refresh() }, 800)
    }
    const stops = [
      ctx.data.on("filesystem.changed", e => {
        if (e.location?.directory === target.directory) schedule()
      }),
      ctx.data.on("vcs.branch.updated", e => {
        if (e.location?.directory === target.directory) schedule()
      }),
      ctx.data.on("session.step.ended", e => {
        if (e.data.sessionID === id() && e.data.files?.length) schedule()
      }),
    ]
    void refresh()
    onCleanup(() => { disposed = true; clearTimeout(timer); stops.forEach(stop => stop()) })
  })
  const [speed, setSpeed] = createSignal(0)
  createEffect(() => {
    const current = id()
    if (!current) return
    const meter = streamMeter()
    let idle: ReturnType<typeof setTimeout> | undefined
    let lastChunk = 0
    function reset() {
      clearTimeout(idle)
      idle = undefined
      meter.reset()
      setSpeed(0)
    }
    function delta({ data }: { data: { sessionID: string; assistantMessageID: string; delta: string } }) {
      if (data.sessionID !== current || !data.delta) return
      lastChunk = performance.now()
      const rate = meter.add(data.assistantMessageID, data.delta.length, lastChunk)
      if (rate === undefined) return
      setSpeed(rate)
      if (!idle) idle = setTimeout(checkIdle, 1500)
    }
    function checkIdle() {
      const left = 1500 - (performance.now() - lastChunk)
      if (left > 0) idle = setTimeout(checkIdle, left)
      else reset()
    }
    const stops = [
      ctx.data.on("session.text.delta", delta),
      ctx.data.on("session.reasoning.delta", delta),
      ctx.data.on("session.tool.input.delta", delta),
      ...(["session.step.ended", "session.step.failed", "session.execution.interrupted",
        "session.execution.failed", "session.execution.succeeded"] as const).map(type =>
        ctx.data.on(type, e => { if (e.data.sessionID === current) reset() })),
    ]
    onCleanup(() => { reset(); stops.forEach(stop => stop()) })
  })
  const branch = () => vcs.info(location())?.branch?.current
  const project = createMemo(() => {
    const d = diff()
    const gap = narrow() ? 3 : 5
    const stat = d ? [d.added, d.removed].filter(Boolean).map(n => `+${n}`).join(" ") : ""
    let space = columns() - 3 - (stat ? stat.length + gap : 0)
    const variant = effort()
    const ref = branch() || ""
    const showEffort = variant && space >= variant.length + gap + (ref ? 25 : 12)
    if (showEffort) space -= variant.length + gap
    const branchSize = ref && space >= 12 + gap
      ? Math.min(ref.length, Math.max(5, Math.floor((space - gap) / 2))) : 0
    const folderSize = Math.max(2, space - (branchSize ? branchSize + gap : 0))
    const clip = (s: string, size: number) => s.length <= size ? s : `${s.slice(0, size - 1)}…`
    return {
      folder: clip(folder(), folderSize),
      branch: branchSize ? clip(ref, branchSize) : "",
      effort: showEffort ? variant : "",
    }
  })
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
  const showSpeed = () => speed() > 0 && columns() >= 31
  const showCost = () => cost() > 0 && !visible().length && columns() >= (showSpeed() ? 43 : 31)
  const room = () => columns() - (showSpeed() ? 15 : 0) - (showCost() ? 12 : 0)
  const counts = () => room() >= 52
  const width = () => room() >= 36 ? 12 : room() >= 28 ? 8 : 0
  const filled = () => Math.min(width(), Math.round(percent() * width() / 100))
  const cost = () => session()?.cost ?? 0
  return (
    <box flexDirection="column" width="100%" paddingLeft={3}
      onSizeChange={function (this: { width: number }) {
        const size = this.width
        queueMicrotask(() => setFitted(size))
      }}>
      <box flexDirection="row" height={1}>
        <text fg="#62BED8" truncate wrapMode="none">{`📁 ${project().folder}`}</text>
        <Show when={project().branch}><Divider /><text fg={muted} flexShrink={0}>{project().branch}</text></Show>
        <Show when={project().effort}><Divider /><text fg={muted}>{project().effort}</text></Show>
        <Show when={diff()}>{d => <>
          <Divider />
          <Show when={d().added}><text flexShrink={0} fg="#83C991">{`+${d().added}`}</text></Show>
          <Show when={d().removed}><text flexShrink={0} fg={red}>{`${d().added ? " " : ""}−${d().removed}`}</text></Show>
        </>}</Show>
      </box>
      <Show when={session()}>
        <box flexDirection="row" height={1}>
          <Show when={window()}>{w => <>
            <Show when={filled() > 0}><text fg={accent()}>{"━".repeat(filled())}</text></Show>
            <Show when={width() > 0}><text fg={subtle}>{"─".repeat(width() - filled()) + "  "}</text></Show>
            <text fg={accent()}>{`ctx ${percent()}%`}</text>
            <Show when={counts()}><text fg={muted}>{`  (${tokens(w().measured)}/${tokens(w().limit)})`}</text></Show>
            <Divider />
          </>}</Show>
          <text fg={muted}>{elapsed(now() - session()!.time.created)}</text>
          <Show when={showSpeed()}>
            <Divider /><text fg="#82B9E8">{`~${speed()} t/s`}</text>
          </Show>
          <Show when={showCost()}>
            <Divider /><text fg={gold}>{cost() < 0.01 ? "<$0.01" : `$${cost().toFixed(2)}`}</text>
          </Show>
        </box>
      </Show>
      <Show when={status()}><text fg={muted} wrapMode="none" truncate>{status()}</text></Show>
      <Show when={visible().length > 0}>
        <box flexDirection="row" height={1}>
          <text fg={muted}>{columns() < 33 ? "Left  " : "Codex left  "}</text>
          <For each={visible()}>{(limit, index) => <>
            <Show when={index() > 0}><Divider /></Show>
            <text fg={muted}>{`${limit.label} `}</text>
            <text fg={limit.left <= 10 ? red : limit.left <= 25 ? gold : "#83C991"}>{`${limit.left}%`}</text>
            <Show when={columns() >= 59}>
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
