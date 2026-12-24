# Package and verification guide

The repository loads TypeScript directly for local development. The root manifest is marked `private` so it cannot be published accidentally. Only the generated package in `dist/` is intended for npm.

## Build a candidate

Use a clean checkout with Node.js 24 or later and npm 11. The tests use Node’s TypeScript support.

```sh
npm ci --ignore-scripts
npm audit
npm test
npm run build
npm pack ./dist --ignore-scripts
```

`scripts/build.mjs` compiles Solid JSX for OpenTUI and links to OpenCode’s runtime. The tarball contains `tui.js`, `activity.js`, `codex.js`, `package.json`, `README.md` and `LICENSE`. There are no install scripts or bundled credentials. The build-only `parse5` override selects a patched version for the JSX transform.

## Verify the tarball

1. Check the archive contents and the npm README’s pinned package name, image URLs and configuration examples.
2. Install the tarball in an empty temporary directory with `npm install --offline --ignore-scripts --no-save /absolute/path/to/package.tgz`.
3. Use a disposable OpenCode profile. Set its `cli.json` plugin entry to the absolute path of the installed `node_modules/@pabloturati/opencode-statusline` directory. Run `opencode --standalone` in a clean repository, then repeat with a tracked file changed.
4. Compare counts with Git, resize the terminal, and check model selection with Codex disabled. In an authorized test profile, check optional limits separately. Do not include account details in screenshots.
5. Run `npm publish ./pabloturati-opencode-statusline-0.1.0.tgz --access public --ignore-scripts --dry-run` with the exact filename from `npm pack`. A dry run does not establish npm account or scope ownership.

## Release

Verify that the npm account controls the package scope, the version is unused and the reviewed Git commit matches the tarball. For the first release use a maintainer account with two-factor authentication. Publish the exact verified archive, not a rebuilt copy. Once public, verify installation by pinned name in a clean OpenCode profile, update the repository README and tag the matching source commit.

For subsequent releases prefer [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) with a protected GitHub environment and provenance rather than a stored npm access token.
