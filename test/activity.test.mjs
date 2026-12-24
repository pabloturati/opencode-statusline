import assert from "node:assert/strict"
import test from "node:test"
import { changes, streamMeter } from "../activity.ts"

test("clean and binary-only changes do not create a counter", () => {
  assert.equal(changes([]), undefined)
  assert.equal(changes([{ additions: 0, deletions: 0 }]), undefined)
  assert.deepEqual(changes([{ additions: 2, deletions: 3 }, { additions: 5, deletions: 0 }]),
    { added: 7, removed: 3 })
})

test("stream samples never span messages, pauses, or cancelled generations", () => {
  const meter = streamMeter()
  assert.equal(meter.add("a", 1, 0), undefined)
  assert.equal(meter.add("a", 120, 500), 60)
  assert.equal(meter.add("b", 100, 1000), undefined)
  assert.equal(meter.add("b", 100, 3000), undefined)
  assert.equal(meter.add("b", 40, 3500), 20)
  meter.reset()
  assert.equal(meter.add("b", 120, 4000), undefined)
})
