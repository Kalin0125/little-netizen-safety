// 一次构建生成可直接双击的 index.html，也适用于 GitHub Pages 的仓库子路径。
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path, encoding = "utf8") =>
  readFile(resolve(root, path), encoding);
const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ["src/main.jsx"],
  outdir: "build",
  write: false,
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  bundle: true,
  minify: true,
  target: "es2021",
  define: { "process.env.NODE_ENV": '"production"' },
  // sql.js 的 Node 分支使用这些内置模块，浏览器只执行其独立的 JS 实现。
  external: ["fs", "path", "crypto"],
  loader: { ".webp": "dataurl", ".svg": "dataurl", ".sql": "text" },
});
const js = outputFiles.find((file) => file.path.endsWith(".js")).text;
const css = outputFiles.find((file) => file.path.endsWith(".css")).text;
const icon = await read("assets/favicon.svg", "base64");
const html = (await read("src/template.html"))
  .replace("{{ICON}}", "data:image/svg+xml;base64," + icon)
  .replace("{{STYLE}}", () => css)
  .replace("{{SCRIPT}}", () => js.replace(/<\/script/gi, "<\\/script"));
const notices = await read("THIRD_PARTY_NOTICES.txt");
await writeFile(
  resolve(root, "index.html"),
  html + "\n<!--\n" + notices.replaceAll("--", "—") + "\n-->\n",
);
console.log("已生成 index.html，双击即可离线练习。");
