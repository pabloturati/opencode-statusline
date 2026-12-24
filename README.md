# OpenCode Statusline

A compact footer for [OpenCode](https://opencode.ai/) that shows how much context you’ve used and, optionally, how much of your Codex subscription is left.

![OpenCode footer showing 48% context used, 82% of the five-hour Codex allowance left and 49% of the weekly allowance left](docs/images/statusline.png)

[Install](#install) · [Show Codex limits](#show-codex-limits) · [How it works](docs/how-it-works.md) · [Troubleshooting](docs/how-it-works.md#troubleshooting)

## What you’ll see

The footer sits just below the prompt. The model stays in OpenCode’s own row.

![OpenCode’s Build prompt and model selector above the three-row statusline](docs/images/prompt.png)

| Row | Always visible in a session | When relevant |
| --- | --- | --- |
| Project | Working folder | Git branch, non-default reasoning effort and uncommitted changes like `+42 −8` |
| Session | Elapsed time | Context gauge and token counts, estimated generation speed while streaming, reported cost |
| Codex *(optional)* | Five-hour and weekly allowances when available | Local reset times when space permits |

**`ctx` counts up. `Codex left` counts down.** In the screenshot, the conversation has filled 48% of the model’s context window. The five-hour Codex window still has 82% available.

Narrow panes drop the reset times and token counts first. Clean repositories show no change counts. When generation stops, the speed indicator disappears.

### Inside a Git repository

The same working tree at two widths. In the narrower pane, the project and branch names shorten to keep the line counts visible.

**100 columns · Flint**

![Flint selected in OpenCode, with opencode-statusline on feat/npm-package and 22 added lines and 8 removed](docs/images/git-wide.png)

**52 columns · DeepSeek**

![DeepSeek selected in a narrow OpenCode pane, with shortened names and both change counts visible](docs/images/git-compact.png)

These images were rendered from terminal captures of the installed package. The project and session rows work independently of Codex. The subscription row is specific to the OpenAI provider.

## Install

Tested on macOS with **OpenCode 2.5.1**. This community [TUI plugin](https://opencode.ai/docs/build/plugins/cli/) is not built by or affiliated with the OpenCode team.

### From source

OpenCode loads a local checkout directly. No build step or `npm install` required.

**1. Clone the plugin** into your OpenCode configuration directory:

```sh
config="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
git clone https://github.com/pabloturati/opencode-statusline.git "$config/opencode-statusline"
```

**2. Enable it** in `~/.config/opencode/cli.json` (or `$XDG_CONFIG_HOME/opencode/cli.json`). If you already have a `plugins` array, append the entry.

```json
{
  "plugins": ["./opencode-statusline"]
}
```

**3. Run `/reload`** in OpenCode and open a session. The statusline replaces the default prompt footer, so enable only one footer replacement at a time.

## Show Codex limits

This optional row uses the [Codex CLI](https://developers.openai.com/codex/cli/) signed in with ChatGPT. Check your executable path and login:

```sh
command -v codex
codex login status
```

Replace the string entry in `cli.json` with the object below. Set `codex` to the path of your installed executable. The example uses `~/.local/bin/codex`.

```json
{
  "plugins": [
    {
      "package": "./opencode-statusline",
      "options": { "codex": "~/.local/bin/codex" }
    }
  ]
}
```

Run `/reload` and select an OpenAI model. The allowances belong to **the account signed in to the local Codex CLI**, which can differ from the account used by OpenCode.

The plugin doesn’t read credential files, call GitHub or start a model turn. [See what runs and when →](docs/how-it-works.md)

## Update or remove

To update a cloned installation:

```sh
git -C "${XDG_CONFIG_HOME:-$HOME/.config}/opencode/opencode-statusline" pull --ff-only
```

To restore OpenCode’s default footer, remove the plugin entry from `cli.json`. Run `/reload` after either change.

## Feedback

[Open an issue](https://github.com/pabloturati/opencode-statusline/issues) with your OpenCode version, operating system, terminal width and what you expected to see. For layout issues, a screenshot cropped to the footer helps.

## Development

See the [package and verification guide](docs/releasing.md) for an isolated build and release checklist.

[MIT](LICENSE) © Pablo Turati
