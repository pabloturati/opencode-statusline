import { transformAsync } from "@babel/core"
import typescript from "@babel/preset-typescript"
import solid from "babel-preset-solid"
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises"

const pkg = JSON.parse(await readFile("package.json", "utf8"))
const host = name => `opentui:runtime-module:${encodeURIComponent(name)}`
const shared = new Set(["solid-js", "@opencode/plugin/tui", "@opentui/solid"])

// Installed JSX needs compilation. Always share the host's reactive runtime.
function imports() {
  return {
    visitor: {
      ImportDeclaration(path) {
        const source = path.node.source
        if (shared.has(source.value)) source.value = host(source.value)
        if (source.value === "./activity" || source.value === "./codex") source.value += ".js"
      },
    },
  }
}

const sources = ["tui.tsx", "activity.ts", "codex.ts"]
const files = sources.map(source => source.replace(/\.tsx?$/, ".js"))
await mkdir("dist", { recursive: true })
for (const [i, filename] of sources.entries()) {
  const result = await transformAsync(await readFile(filename, "utf8"), {
    filename, babelrc: false, configFile: false,
    plugins: [imports],
    presets: [
      [solid, { generate: "universal", moduleName: host("@opentui/solid") }],
      [typescript, { onlyRemoveTypeImports: true }],
    ],
  })
  await writeFile(`dist/${files[i]}`, result.code + "\n")
}
const readme = (await readFile("README.md", "utf8"))
  .replace(/### From source[\s\S]*?## Show Codex limits/, `Add the package to the \`plugins\` array in \`~/.config/opencode/cli.json\` and run \`/reload\`:

\`\`\`json
{
  "plugins": ["${pkg.name}@${pkg.version}"]
}
\`\`\`

This replaces the default prompt footer. Enable only one footer replacement at a time.

## Show Codex limits`)
  .replaceAll('"./opencode-statusline"', `"${pkg.name}@${pkg.version}"`)
  .replace(/## Update or remove[\s\S]*?## Feedback/, `## Update or remove

Change the pinned version in \`cli.json\` to update, or remove the entry to restore the default footer. Run \`/reload\`.

## Feedback`)
  .replace("](LICENSE)", `](${pkg.homepage.split("#")[0]}/blob/main/LICENSE)`)
  .replaceAll("](docs/", `](${pkg.homepage.split("#")[0]}/blob/main/docs/`)
  .replaceAll("/blob/main/docs/images/", "/raw/main/docs/images/")
await writeFile("dist/README.md", readme)
await copyFile("LICENSE", "dist/LICENSE")

// Deliberately allowlist metadata. The source checkout stays private to npm.
const { name, version, description, author, license, repository, homepage, bugs, keywords, type } = pkg
const manifest = {
  name, version, description, author, license, repository, homepage, bugs, keywords, type,
  exports: { "./tui": "./tui.js" },
  files,
  publishConfig: { access: "public", registry: "https://registry.npmjs.org/" },
}
await writeFile("dist/package.json", JSON.stringify(manifest, null, 2) + "\n")
