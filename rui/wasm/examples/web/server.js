// Minimal zero-dependency static dev server for the RUi JS/WASM browser demo.
// Usage:
//   1. Build WASM: env -u LD_LIBRARY_PATH skargo build --manifest-path rui/wasm/examples/Skargo.toml --target wasm32-unknown-unknown
//   2. Build TS:   cd rui/wasm/ts && npm run build
//   3. Run server: node rui/wasm/examples/web/server.js

import * as http from "node:http";
import * as fs from "node:fs";
import * as path from "node:path";

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3335);

const webDir = import.meta.dirname;
const repoRoot = path.resolve(webDir, "../../../..");
const tsDistDir = path.join(repoRoot, "rui/wasm/ts/dist");
const wasmPath = path.join(
  repoRoot,
  "rui/wasm/examples/target/wasm32-unknown-unknown/dev/libskui_rui_wasm_demo.wasm",
);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

function sendFile(res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const ext = path.extname(filePath);
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    "Content-Type": mimeTypes[ext] || "application/octet-stream",
    "Content-Length": stat.size,
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${host}:${port}`);
  const p = url.pathname;
  if (p === "/" || p === "/index.html") {
    return sendFile(res, path.join(webDir, "index.html"));
  }
  if (p === "/app.js") {
    return sendFile(res, path.join(webDir, "app.js"));
  }
  if (p === "/skui_rui_wasm_demo.wasm") {
    return sendFile(res, wasmPath);
  }
  if (p.startsWith("/rui-wasm/")) {
    const rel = p.slice("/rui-wasm/".length);
    return sendFile(res, path.join(tsDistDir, "src", rel));
  }
  // Resolve sibling symlinked TS dependencies compiled into `ts/dist/`
  const distCandidate = path.join(tsDistDir, p.slice(1));
  if (fs.existsSync(distCandidate)) {
    return sendFile(res, distCandidate);
  }
  res.writeHead(404);
  res.end("Not found");
});

server.listen(port, host, () => {
  console.log(`RUi WASM demo listening at http://${host}:${port}`);
});
