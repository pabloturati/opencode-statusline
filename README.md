# OpenCode Statusline

A compact [OpenCode](https://opencode.ai/) footer for context usage, Git changes and live generation speed. Add a third row for Codex limits and reset times.

![OpenCode footer showing 48% context used, 82% of the five-hour Codex allowance left and 49% of the weekly allowance left](docs/images/statusline.png)

**`ctx` is how much of this conversation’s context window you’ve used. `Codex left` is how much of your subscription allowance remains.** Here the conversation uses 48% of the window, and 82% of the five-hour allowance is still available.

[Install](#install) · [Git screenshots](#inside-a-git-repository) · [Codex limits](#show-codex-limits) · [How it works](docs/how-it-works.md) · [Troubleshooting](docs/how-it-works.md#troubleshooting)

## Reading the footer

| Reading | What it tells you |
| --- | --- |
| `feat/npm-package` · `+22 −8` | The current branch and uncommitted lines added and removed across the working tree. Counts disappear when the tree is clean. |
| `ctx 48%` · `131k/272k` | Current context, including the effect of compaction. The gauge turns amber at 70% and red at 85%. |
| `11h 44m` | Time since you opened the session, including idle time. |
| `~57 t/s` | Estimated tokens per second. Only visible while the model is generating. |
| `5h 82%` · `7d 49%` | Optional Codex allowances. `↻` marks the next reset in your local time. |

The project and session rows work without Codex. They also show non-default reasoning effort and, when available, a session cost estimate in place of subscription limits.

## Inside a Git repository

These terminal captures show the same working tree at two widths. The narrow view shortens the folder and branch names to keep `+22 −8` visible. Git data comes from OpenCode, with no GitHub polling.

**100 columns · Flint**

![Flint selected in OpenCode, with opencode-statusline on feat/npm-package and 22 added lines and 8 removed](docs/images/git-wide.png)

**52 columns · DeepSeek**

![DeepSeek selected in a narrow OpenCode pane, with shortened names and both change counts visible](docs/images/git-compact.png)

## Install

Tested on macOS with **OpenCode 2.5.1**. This community [TUI plugin](https://opencode.ai/docs/build/plugins/cli/) is not built by or affiliated with the OpenCode team.

### From npm

Add [@pabloturati/opencode-statusline](https://www.npmjs.com/package/@pabloturati/opencode-statusline) to `~/.config/opencode/cli.json` (or `$XDG_CONFIG_HOME/opencode/cli.json`). If you already have a `plugins` array, append just the package entry.

```json
{
  "plugins": ["@pabloturati/opencode-statusline@0.1.0"]
}
```

Run `/reload` in OpenCode and open a session. OpenCode installs the pinned package for you. This replaces the default prompt footer, so use only one footer plugin at a time.

### From source

OpenCode loads a local checkout directly. No build step or `npm install` required.

**1. Clone the plugin** into your OpenCode configuration directory:

```sh
config="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
git clone https://github.com/pabloturati/opencode-statusline.git "$config/opencode-statusline"
```

**2. Use the local path** instead of the npm entry in `cli.json`:

```json
{
  "plugins": ["./opencode-statusline"]
}
```

**3. Run `/reload`** in OpenCode and open a session.

## Show Codex limits

![OpenCode’s Build prompt and model selector above the three-row statusline](docs/images/prompt.png)

The optional row shows five-hour and weekly limits. It hides reset times in narrow panes. To enable it, check that the [Codex CLI](https://developers.openai.com/codex/cli/) is signed in with ChatGPT:

```sh
command -v codex
codex login status
```

Replace the string entry in `cli.json` with the object below. Set `codex` to the path of your installed executable. The example uses `~/.local/bin/codex`.

```json
{
  "plugins": [
    {
      "package": "@pabloturati/opencode-statusline@0.1.0",
      "options": { "codex": "~/.local/bin/codex" }
    }
  ]
}
```

For a source installation, use `"package": "./opencode-statusline"` instead. Run `/reload` and select an OpenAI model. The allowances belong to **the account signed in to the local Codex CLI**, which can differ from the account used by OpenCode.

The footer asks the CLI for limits every five minutes or at the next reset, whichever comes first. It doesn’t read credential files or start a model turn. [See what runs and when →](docs/how-it-works.md)

## Update or remove

For npm, change the pinned version in `cli.json` and run `/reload`. For a cloned installation:

```sh
git -C "${XDG_CONFIG_HOME:-$HOME/.config}/opencode/opencode-statusline" pull --ff-only
```

To restore OpenCode’s default footer, remove the plugin entry from `cli.json`. Run `/reload` after either change.

## Feedback

[Open an issue](https://github.com/pabloturati/opencode-statusline/issues) with your OpenCode version, operating system, terminal width and what you expected to see. For layout issues, a screenshot cropped to the footer helps.

## Development

See the [package and verification guide](docs/releasing.md) for an isolated build and release checklist.

[MIT](LICENSE) © Pablo Turati
