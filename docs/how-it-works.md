# How the statusline works

[← Installation and configuration](../README.md)

## Project and session

| Reading | Source | When it updates |
| --- | --- | --- |
| Folder, branch and effort | OpenCode’s current location, version control state and selected model variant | As the selected location, branch or model changes |
| `+42 −8` | Added and removed lines reported by OpenCode for the working tree, including edits made outside the session | On opening a project and after file, branch or step events, grouped into 800 ms intervals |
| `ctx 48%` | Measured tokens divided by the model’s context limit | On opening a session and when OpenCode reports usage changes |
| `11h 44m` | Wall-clock time since session creation, including idle time | Every 30 seconds |
| `~57 t/s` | Estimated streaming speed | During generation, at most twice per second |
| `$0.18` | OpenCode’s positive session cost estimate | When available and no Codex allowances are shown |

The [TUI plugin](../tui.tsx) uses OpenCode’s VCS client. It doesn’t run `gh` or poll a remote repository. If the first status snapshot is empty, the plugin checks once more while the repository opens.

### Context and compaction

The gauge turns amber at 70% and red at 85%. It uses the experimental `session.contextUsage` reading rather than adding up tokens from every turn. The percentage can fall after compaction. OpenCode may compact before the gauge reaches 100%.

### Why speed has a tilde

OpenCode streams chunks before final token counts are available. The [meter](../activity.ts) counts characters in text, reasoning and tool input, estimates four characters per token and smooths successive samples. It retains counts and timestamps, not the text itself. Language, model and network buffering all affect the estimate. Short responses may finish before the meter appears.

## Codex allowances

Only enabled when a Codex executable is configured and the selected provider is `openai`. The [reader](../codex.ts) starts `codex app-server`, requests [`account/rateLimits/read`](https://developers.openai.com/codex/app-server/) over standard input and output, then closes the process. The CLI handles authentication and contacts its service.

- **Remaining:** `100 − usedPercent` for the five-hour and weekly windows. Amber means 25% or less remaining; red means 10% or less.
- **Reset:** `↻` shows local time, with the weekday for the weekly window.
- **Refresh:** On activation, every five minutes, or shortly after the next reset if that comes first. Requests time out after ten seconds. Missing readings trigger a retry after 30 seconds.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Default footer still visible | Check the `plugins` entry in **`cli.json`**, the directory name and other plugins replacing `prompt.footer`. Run `/reload`. |
| No Codex row | Select an OpenAI model and check the `codex` option. Use an absolute executable path or a path starting with `~/`. |
| `Codex · limits unavailable` | Check `codex login status`. The CLI needs a ChatGPT login that reports a supported rate-limit window. An unavailable reading doesn’t mean zero remaining. |
| Missing reset times or token counts | Widen the prompt pane. The plugin uses the space left after the sidebar. |
| No context gauge | Send a message and check whether your OpenCode version reports a measured context window. |
| Git counts differ from a single file’s diff | Counts cover the working tree. Binary-only changes can have no added or removed lines. |
