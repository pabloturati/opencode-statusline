# opencode-statusline

A two-line footer for the [OpenCode](https://opencode.ai/) terminal. See how much context is in use without opening the sidebar.

```text
release-tools · high  │  Fix the release workflow
██░░░░░░░░ ctx 19%  51.9K/272K  │  42m  │  $0.18
```

The model stays in OpenCode's prompt. The footer shows the working folder, non-default effort, session title, current context and time since the session began. Estimated cost appears only when OpenCode reports a positive amount.

The context bar turns amber at 70% and red at 85%. It measures the current window, not cumulative tokens or subscription limits. Narrow terminals drop the title and token counts first.

## Use it

Tested with OpenCode 2.5.1. Clone the plugin next to your CLI configuration:

```sh
git clone https://github.com/pabloturati/opencode-statusline.git \
  "${XDG_CONFIG_HOME:-$HOME/.config}/opencode/opencode-statusline"
```

Add `./opencode-statusline` to `plugins` in `~/.config/opencode/cli.json` (or the equivalent under `$XDG_CONFIG_HOME`). If the file is new:

```json
{
  "plugins": ["./opencode-statusline"]
}
```

OpenCode supplies the runtime. No build or package install is needed. Use `/reload` if the footer hasn't appeared. Remove the entry to restore the default footer.

## How it works

The plugin replaces `prompt.footer`, so it takes the place of the usual footer hints. It reads session data from OpenCode and refreshes the experimental context usage endpoint when usage changes. If that endpoint is unavailable, it hides the context meter. The plugin makes no separate provider requests.
