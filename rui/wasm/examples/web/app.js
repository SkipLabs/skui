// Browser demo showcasing `@skui/rui-wasm`:
// - Reactive props + lazy SKStore `combine`
// - JS `RenderableFn` component
// - Tabs with automatic discriminants & badges
// - Live `Split` with `CodeEditor` + `MarkdownView` sharing one `TextDocument`
// - Dropdown, Tree, Table, and modal `alert` / `dialog`

import { launchRUi, rui } from "/rui-wasm/index.js";

async function boot() {
  const wasmUrl = new URL("/skui_rui_wasm_demo.wasm", window.location.href);
  const runData = await launchRUi("skui_rui_wasm_demo", wasmUrl);
  const env = runData.environment;
  const shared = env.shared.get("rui-wasm");
  const bridge = shared.bridge;
  const exports = bridge.getExports();
  const utils = bridge.getUtils();

  const width = Math.trunc(window.innerWidth);
  const height = Math.trunc(window.innerHeight);

  // Create initial WASM app with an empty placeholder root, then mount our
  // reactive JS component once props & composite widget states are registered.
  const emptyRoot = JSON.stringify({ type: "shape", fields: { color: "#f1f5f9" } });
  const app = exports.SKIP_RUiWasmDemo_create(
    utils.exportString(emptyRoot),
    width,
    height,
  );
  bridge.setApp(app);

  const scope = bridge.createScope("root");

  // 1. Reactive properties & lazy combine
  const countProp = scope.create(0);
  const summaryProp = scope.combine(
    ([n]) => `Counter: ${n} (double = ${Number(n) * 2})`,
    [countProp],
  );
  const showWsProp = scope.create(false);

  // 2. Shared incremental TextDocument (Markdown + embedded Skip)
  scope.createDocument(
    "readme",
    [
      "# RUi WASM Live Editor",
      "",
      "Edit **Markdown** on the left and watch the *live preview* update **incrementally** on the right.",
      "",
      "## Strict SKStore Incrementality",
      "- Every property & document line has its own SKStore key",
      "- JS `combine` runs lazily in `combinedCacheHdl`",
      "",
      "```skip",
      "fun greet(name: String): String {",
      "  `Hello, ${name}!`",
      "}",
      "```",
    ].join("\n"),
    "markdown",
  );
  scope.addDocumentAnnotation("readme", 5, "git-add", "Incremental line storage");

  // 3. Composite widget states (Tabs, Dropdown, Tree, Table)
  scope.createTabs("main-tabs", ["editor", "controls"], "editor", ["editor"]);
  scope.createDropdown("demo-dd", "opt-a");
  scope.createTree("demo-tree", ["src"]);
  scope.createTable("demo-tbl", "r1");

  // 4. Declarative UI tree built from JS and decoded into native RUi nodes
  const rootTree = rui.padding({
    insets: { all: 16 },
    child: rui.flex({
      vertical: true,
      crossAlignment: "stretch",
      gap: 12,
      children: [
        rui.flex({
          gap: 12,
          crossAlignment: "center",
          children: [
            rui.text({
              key: "title",
              text: "RUi JS/WASM Reactive Demo",
              font: { family: "bold", size: 20, msdfSize: 32 },
            }),
            rui.text({
              key: "summary",
              text: summaryProp.toJSON(),
            }),
            rui.button({
              key: "inc-btn",
              text: "+1",
              kind: "primary",
              onPress: scope.fn(() => {
                countProp.set(Number(countProp.get()) + 1);
              }),
            }),
            rui.toggle({
              key: "ws-toggle",
              label: "Whitespace",
              kind: "checkbox",
              checked: showWsProp.toJSON(),
            }),
            rui.button({
              key: "alert-btn",
              text: "Alert",
              kind: "subtle",
              onPress: scope.fn(() => {
                scope.alert(
                  `Current count is ${countProp.get()}.`,
                  "RUi WASM Modal",
                );
              }),
            }),
          ],
        }),
        rui.tabs({
          key: "main-tabs",
          stateId: "main-tabs",
          configuration: { flex: 1 },
          tabs: [
            {
              id: "editor",
              label: "README.md",
              pinned: true,
              badge: { text: "LIVE", color: "#16a34a" },
              content: rui.split({
                separation: 0.5,
                first: rui.codeEditor({
                  documentId: "readme",
                  showWhitespace: showWsProp.toJSON(),
                }),
                second: rui.decorated({
                  decoration: {
                    type: "nested",
                    decorations: [
                      { type: "border", insets: 1, color: "#cbd5e1" },
                      { type: "background", color: "#ffffff", radius: "8px" },
                    ],
                  },
                  child: rui.markdownView({ documentId: "readme" }),
                }),
              }),
            },
            {
              id: "controls",
              label: "Data & Controls",
              content: rui.flex({
                vertical: true,
                crossAlignment: "stretch",
                gap: 10,
                children: [
                  rui.dropdown({
                    stateId: "demo-dd",
                    options: [
                      { id: "opt-a", label: "Option Alpha", shortcut: "Ctrl+1" },
                      { id: "opt-b", label: "Option Beta", shortcut: "Ctrl+2" },
                    ],
                  }),
                  rui.tree({
                    stateId: "demo-tree",
                    roots: [
                      {
                        id: "src",
                        label: "rui",
                        children: [
                          { id: "pipeline", label: "Pipeline.sk" },
                          { id: "wasm", label: "wasm/src/Bridge.sk" },
                        ],
                      },
                    ],
                  }),
                  rui.table({
                    stateId: "demo-tbl",
                    showCheckboxes: true,
                    columns: [
                      { title: "Module", width: 180, sortable: true },
                      { title: "Role", flex: 1 },
                    ],
                    rows: [
                      { id: "r1", cells: ["ScopeStore", "Per-key JSON props & lazy combines"] },
                      { id: "r2", cells: ["Codec", "JSON -> native RUi.Node tree"] },
                      { id: "r3", cells: ["PictureStore", "Power-of-2 downscale texture cache"] },
                    ],
                  }),
                ],
              }),
            },
          ],
        }),
      ],
    }),
  });

  // Push root tree into SKStore's root prop & attach WebGL canvas loop!
  bridge.setRoot(rootTree);

  const glCtxId = await env.start(0);
  bridge.attachCanvas(env.canvas(), glCtxId);
}

boot().catch((err) => {
  console.error("RUi WASM demo failed to start:", err);
});
