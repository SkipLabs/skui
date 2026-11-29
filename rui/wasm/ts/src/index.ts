import type { EnvInit, ModuleInit } from "../skipwasm-std/index.js";
import { run } from "../skipwasm-std/index.js";
import { init as runtimeInit } from "../skipwasm-std/sk_runtime.js";
import { init as posixInit } from "../skipwasm-std/sk_posix.js";
import { init as baseInit } from "../skui-base/skui_base.js";
import { init as regexpInit } from "../skui-common/skui_regexp.js";
import { init as commonInit } from "../skui-common/skui_common.js";
import { init as openglInit } from "../skui-opengl/skui_webgl.js";
import { complete as openglComplete } from "../skui-opengl/skui_glenv.js";
import { environment as createEnvironment } from "../skipwasm-std/sk_browser.js";
import { init as ruiWasmInit } from "./bridge.js";

export * from "./types.js";
export * from "./bridge.js";

const coreModules: ModuleInit[] = [
  runtimeInit,
  posixInit,
  baseInit,
  regexpInit,
  commonInit,
  openglInit,
  ruiWasmInit,
];

const coreExtensions: EnvInit[] = [openglComplete];

// Launches a `skui_rui_wasm` WebAssembly module in the browser using WebGL
// and RUi's incremental reactive runtime.
export async function launchRUi(
  name: string,
  wasmUrl: URL,
  additional: ModuleInit[] = [],
) {
  return run(
    wasmUrl,
    coreModules.concat(additional),
    coreExtensions,
    createEnvironment,
    name,
  );
}
