import { spawn } from "node:child_process"
import { homedir } from "node:os"
import { isAbsolute, join } from "node:path"
import { createInterface } from "node:readline"

export type Limit = { label: string; left: number; reset: number }

// Read the signed-in CLI's limits over stdio without opening any auth files.
export function readLimits(path: string, update: (limits: Limit[]) => void) {
  const executable = path.startsWith("~/") ? join(homedir(), path.slice(2)) : path
  if (!isAbsolute(executable)) {
    update([])
    return () => {}
  }
  const child = spawn(executable, ["app-server"], {
    cwd: homedir(), stdio: ["pipe", "pipe", "ignore"],
  })
  const lines = createInterface({ input: child.stdout })
  let done = false
  const timeout = setTimeout(() => finish([]), 10000)
  function finish(limits?: Limit[]) {
    if (done) return
    done = true
    clearTimeout(timeout)
    lines.close()
    child.kill()
    if (limits) update(limits)
  }
  child.on("error", () => finish([]))
  child.stdin.on("error", () => finish([]))
  child.on("close", () => finish([]))
  const send = (message: object) => child.stdin.write(JSON.stringify(message) + "\n")
  lines.on("line", line => {
    try {
      const reply = JSON.parse(line)
      if (reply.id === 1 && reply.result) {
        send({ method: "initialized" })
        send({ id: 2, method: "account/rateLimits/read" })
      } else if (reply.id === 2) {
        const data = reply.result?.rateLimitsByLimitId?.codex ?? reply.result?.rateLimits
        const limits: Limit[] = []
        for (const w of [data?.primary, data?.secondary]) {
          if (!Number.isFinite(w?.usedPercent) || !Number.isFinite(w.resetsAt)) continue
          const label = w.windowDurationMins === 300 ? "5h" : w.windowDurationMins === 10080 ? "7d" : ""
          if (label) limits.push({
            label, left: Math.max(0, Math.min(100, 100 - w.usedPercent)), reset: w.resetsAt * 1000,
          })
        }
        finish(limits)
      } else if (reply.error) finish([])
    } catch { finish([]) }
  })
  send({ id: 1, method: "initialize", params: {
    clientInfo: { name: "opencode_statusline", version: "0.1.0" },
  } })
  return () => finish()
}
