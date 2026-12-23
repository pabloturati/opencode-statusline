// OpenCode reports final token counts at step end. During streaming, estimate
// from character counts only, without storing message or tool contents.
export function streamMeter() {
  let message = ""
  let start = 0
  let last = 0
  let chars = 0
  let rate = 0
  return {
    add(id: string, length: number, time: number) {
      if (message !== id || time - last > 1500) {
        message = id
        start = last = time
        chars = rate = 0
        return undefined
      }
      last = time
      chars += length
      const span = time - start
      if (span < 500) return undefined
      const sample = chars * 1000 / (4 * span)
      rate = rate ? rate * 0.6 + sample * 0.4 : sample
      chars = 0
      start = time
      return Math.max(1, Math.round(rate))
    },
    reset() { message = "" },
  }
}

export function changes(files: { additions: number; deletions: number }[]) {
  let added = 0, removed = 0
  for (const file of files) {
    if (file.additions > 0) added += file.additions
    if (file.deletions > 0) removed += file.deletions
  }
  return added || removed ? { added, removed } : undefined
}
