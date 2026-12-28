const fs = require("node:fs"),
  crypto = require("node:crypto");
process.chdir(__dirname);
const read = (f) => fs.readFileSync(f, "utf8").trim();
const font = (name, file, weight) =>
  `@font-face{font-family:'${name}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync("assets/" + file + ".woff2").toString("base64")}) format('woff2')}`;
const escape = (t) => t.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const licenses = [
  "LICENSE",
  "assets/LICENSE-Instrument-Sans.txt",
  "assets/LICENSE-IBM-Plex-Mono.txt",
]
  .map(read)
  .join("\n\n");
const script = `(()=>{\n'use strict';\n${read("src/model.js")}\n${read("src/ui.js")}\n})();`;
const hash = crypto.createHash("sha256").update(script).digest("base64");
const output = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'"><title>App Cost Calculator · Emilio Johann</title>
<style>${font("Instrument Sans Variable", "sans", "400 700")}${font("IBM Plex Mono", "mono", "400")}
body{margin:auto;max-width:640px;background:#090e18;color:#eef2f7;padding:24px 16px;font:16px/1.5 'Instrument Sans Variable',Arial,sans-serif}footer{margin-top:32px;color:#afbbce;font-size:13px}a{color:#b9ccff}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>
<style id="calculator-css">${read("src/style.css")}</style></head><body>
<main id="app-cost">${read("src/panel.html")}</main>
<footer>Made by <a href="https://x.com/emeeliojohann">Emilio Johann</a> · Offline edition<details><summary>Disclaimer and licenses</summary><pre>${escape(read("DISCLAIMER.md") + "\n\n" + licenses)}</pre></details></footer>
<script id="calculator-js">${script}</script></body></html>\n`;
if (process.argv.includes("--check")) {
  if (fs.readFileSync("index.html", "utf8") !== output)
    throw Error("Regenerate index.html with node build.cjs");
} else fs.writeFileSync("index.html", output);
