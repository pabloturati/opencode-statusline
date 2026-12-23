# opencode-statusline

A two-line footer for the [OpenCode](https://opencode.ai/) terminal. See how much context is in use without opening the sidebar.

```text
📁 release-tools  │  main  │  high  │  +42 −8
━━──────────  ctx 19%  (51.9k/272k)  │  42m  │  ~57 t/s
```

The model stays in OpenCode's prompt. The footer shows the working folder, Git branch when available, non-default effort, current context and time since the session began. Estimated cost appears only when OpenCode reports a positive amount.

The context bar turns amber at 70% and red at 85%. It measures the current window, not cumulative tokens or subscription limits. Narrow terminals shorten the bar and hide token counts.

`+42 −8` counts uncommitted added and removed lines from OpenCode's working-tree status, across the project. No GitHub requests are made. `~57 t/s` estimates streaming speed from arriving text, reasoning and tool-input chunks (roughly four characters per token). It disappears between generations and can vary by language and model.

## Use it

Tested with OpenCode 2.5.1. From the plugin directory, link it next to your CLI configuration:

```sh
ln -s "$PWD" "${XDG_CONFIG_HOME:-$HOME/.config}/opencode/opencode-statusline"
```

Add `./opencode-statusline` to `plugins` in `~/.config/opencode/cli.json` (or the equivalent under `$XDG_CONFIG_HOME`). If the file is new:

```json
{
  "plugins": ["./opencode-statusline"]
}
```

OpenCode supplies the runtime. No build or package install is needed. Use `/reload` if the footer hasn't appeared. Remove the entry to restore the default footer.

## Optional: Codex subscription

If the Codex CLI is signed in with ChatGPT, replace the plugin string with an object pointing to your Codex executable:

```json
{
  "plugins": [
    { "package": "./opencode-statusline", "options": { "codex": "~/.local/bin/codex" } }
  ]
}
```

```text
Codex left  5h 19% ↻ 11:17 AM  │  7d 59% ↻ Sat 5:04 PM
```

These percentages are **remaining** allowances for the local Codex login, which may differ from OpenCode's account. Times are local. With an OpenAI model selected, the plugin asks `codex app-server` for `account/rateLimits/read` on load, at resets and every five minutes. It starts no model turn. If limits are unavailable, the footer shows a notice and retries after 30 seconds. While limits are visible, they replace the cost estimate.

## How it works

The plugin replaces `prompt.footer`, so it takes the place of the usual footer hints. It reads session data from OpenCode and refreshes the experimental context usage endpoint when usage changes. If that endpoint is unavailable, it hides the context meter.
