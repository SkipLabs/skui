import type {
  int,
  float,
  ptr,
  Environment,
  Links,
  Utils,
  ToWasmManager,
  Nullable,
  Shared,
} from "../skipwasm-std/index.js";
import type * as Internal from "../skiplang-std/internal.js";
import type {
  DialogDesc,
  FnRef,
  HostEffect,
  JsonValue,
  NodeDesc,
  Prop,
  PropRef,
  RenderableRef,
  Scope,
} from "./types.js";

// Raw WASM exports exposed by `rui/wasm/extra/src/WasmHost.sk`.
export interface RUiWasmExports {
  SKIP_RUiWasm_createProp(
    app: ptr<any>,
    scope: ptr<Internal.String>,
    name: ptr<Internal.String>,
    initialJson: ptr<Internal.String>,
  ): ptr<any>;
  SKIP_RUiWasm_createCombine(
    app: ptr<any>,
    scope: ptr<Internal.String>,
    name: ptr<Internal.String>,
    depsJson: ptr<Internal.String>,
    combineScope: ptr<Internal.String>,
    combineId: int,
    writeScope: Nullable<ptr<Internal.String>>,
    writeId: int,
  ): ptr<any>;
  SKIP_RUiWasm_getProp(
    app: ptr<any>,
    scope: ptr<Internal.String>,
    name: ptr<Internal.String>,
  ): ptr<Internal.String>;
  SKIP_RUiWasm_setProp(
    app: ptr<any>,
    scope: ptr<Internal.String>,
    name: ptr<Internal.String>,
    valueJson: ptr<Internal.String>,
  ): ptr<any>;
  SKIP_RUiWasm_registerHandle(
    app: ptr<any>,
    scope: ptr<Internal.String>,
    id: int,
  ): ptr<any>;
  SKIP_RUiWasm_unregisterHandle(
    app: ptr<any>,
    scope: ptr<Internal.String>,
    id: int,
  ): ptr<any>;
  SKIP_RUiWasm_registerPicture(
    app: ptr<any>,
    id: int,
    width: int,
    height: int,
  ): ptr<any>;
  SKIP_RUiWasm_unregisterPicture(app: ptr<any>, id: int): ptr<any>;
  SKIP_RUiWasm_pictureResized(
    app: ptr<any>,
    pictureId: int,
    width: int,
    height: int,
    resultId: int,
    optError: Nullable<ptr<Internal.String>>,
  ): ptr<any>;
  SKIP_RUiWasm_alert(
    app: ptr<any>,
    message: ptr<Internal.String>,
    title: Nullable<ptr<Internal.String>>,
  ): ptr<any>;
  SKIP_RUiWasm_dialog(app: ptr<any>, dialogJson: ptr<Internal.String>): ptr<any>;
  SKIP_RUiWasm_createDocument(
    app: ptr<any>,
    id: ptr<Internal.String>,
    initialText: ptr<Internal.String>,
    language: ptr<Internal.String>,
  ): ptr<any>;
  SKIP_RUiWasm_setDocumentText(
    app: ptr<any>,
    id: ptr<Internal.String>,
    text: ptr<Internal.String>,
  ): ptr<any>;
  SKIP_RUiWasm_getDocumentText(
    app: ptr<any>,
    id: ptr<Internal.String>,
  ): ptr<Internal.String>;
  SKIP_RUiWasm_addDocumentAnnotation(
    app: ptr<any>,
    id: ptr<Internal.String>,
    lineIndex: int,
    kind: ptr<Internal.String>,
    message: ptr<Internal.String>,
  ): ptr<any>;
  SKIP_RUiWasm_createTabs(
    app: ptr<any>,
    id: ptr<Internal.String>,
    idsJson: ptr<Internal.String>,
    activeId: ptr<Internal.String>,
    pinnedJson: ptr<Internal.String>,
  ): ptr<any>;
  SKIP_RUiWasm_activateTab(
    app: ptr<any>,
    id: ptr<Internal.String>,
    tabId: ptr<Internal.String>,
  ): ptr<any>;
  SKIP_RUiWasm_createTree(
    app: ptr<any>,
    id: ptr<Internal.String>,
    expandedJson: ptr<Internal.String>,
    allowMultiple: boolean,
  ): ptr<any>;
  SKIP_RUiWasm_createTable(
    app: ptr<any>,
    id: ptr<Internal.String>,
    optSelected: Nullable<ptr<Internal.String>>,
  ): ptr<any>;
  SKIP_RUiWasm_createDropdown(
    app: ptr<any>,
    id: ptr<Internal.String>,
    initialSelected: ptr<Internal.String>,
  ): ptr<any>;
  SKIP_RUiWasm_resize(app: ptr<any>, width: int, height: int): ptr<any>;
  SKIP_RUiWasm_frame(
    app: ptr<any>,
    cid: int,
    width: int,
    height: int,
    ratio: int,
    frames: int,
  ): ptr<any>;
  SKIP_RUiWasm_hasActiveAnimations?(app: ptr<any>): boolean;
  SKIP_RUiWasm_tickAnimations?(app: ptr<any>, nowMs: float): ptr<any>;
  SKIP_RUiWasm_setReducedMotion?(app: ptr<any>, enabled: boolean): ptr<any>;
  SKIP_RUiWasm_pointerMove(app: ptr<any>, x: float, y: float): ptr<any>;
  SKIP_RUiWasm_pointerButton(
    app: ptr<any>,
    x: float,
    y: float,
    button: int,
    pressed: boolean,
    shift: boolean,
    ctrl: boolean,
    alt: boolean,
    meta: boolean,
    clickCount: int,
  ): ptr<any>;
  SKIP_RUiWasm_pointerWheel(
    app: ptr<any>,
    x: float,
    y: float,
    deltaX: float,
    deltaY: float,
    shift: boolean,
    ctrl: boolean,
    alt: boolean,
    meta: boolean,
  ): ptr<any>;
  SKIP_RUiWasm_keyDown(
    app: ptr<any>,
    code: ptr<Internal.String>,
    key: ptr<Internal.String>,
    shift: boolean,
    ctrl: boolean,
    alt: boolean,
    meta: boolean,
    repeat: boolean,
  ): ptr<any>;
  SKIP_RUiWasm_textInput(app: ptr<any>, text: ptr<Internal.String>): ptr<any>;
  SKIP_RUiWasm_timer(app: ptr<any>, id: ptr<Internal.String>): ptr<any>;
  SKIP_RUiWasm_paste(
    app: ptr<any>,
    mime: ptr<Internal.String>,
    data: ptr<Internal.String>,
  ): ptr<any>;
}

interface ToWasmImports {
  SKIP_RUiWasm_jsApply(
    handleId: int,
    argsJson: ptr<Internal.String>,
  ): Nullable<ptr<Internal.String>>;
  SKIP_RUiWasm_jsDeleteHandle(handleId: int): void;
  SKIP_RUiWasm_jsRequestPictureResize(
    pictureId: int,
    width: int,
    height: int,
  ): void;
  SKIP_RUiWasm_jsDeletePicture(pictureId: int): void;
  SKIP_RUiWasm_jsPictureAsTexture(pictureId: int, ctxId: int): int;
  SKIP_RUiWasm_jsNotifyEffects(effectsJson: ptr<Internal.String>): void;
}

interface BrowserEnv extends Environment {
  window?: () => Window;
  canvas?: () => HTMLCanvasElement;
  clipboard?: () => Clipboard | null | undefined;
  imageAsTexture?: (ctx: int, image: HTMLImageElement) => int;
}

// Maps RUi cursor names to CSS cursor values.
const cssCursorMap: Record<string, string> = {
  default: "default",
  none: "none",
  hand: "pointer",
  text: "text",
  vtext: "vertical-text",
  crosshair: "crosshair",
  move: "move",
  wait: "wait",
  progress: "progress",
  help: "help",
  contextMenu: "context-menu",
  cell: "cell",
  alias: "alias",
  copy: "copy",
  notAllowed: "not-allowed",
  noDrop: "no-drop",
  grab: "grab",
  grabbing: "grabbing",
  hResize: "ew-resize",
  vResize: "ns-resize",
  neswResize: "nesw-resize",
  nwseResize: "nwse-resize",
  colResize: "col-resize",
  rowResize: "row-resize",
  allScroll: "all-scroll",
  zoomIn: "zoom-in",
  zoomOut: "zoom-out",
};

export class RUiWasmShared implements Shared {
  getName = () => "rui-wasm";
  constructor(public readonly bridge: RUiWasmBridge) {}
}

// Manages JS callback handles, HTMLImageElement picture handles, timers,
// and DOM <-> RUi event/effect wiring.
export class RUiWasmBridge implements Links, ToWasmImports {
  private utils!: Utils;
  private exports!: RUiWasmExports;
  private appPtr: ptr<any> | null = null;

  private nextHandleId = 1;
  private handles = new Map<int, (...args: any[]) => any>();

  private nextPictureId = 1;
  private pictures = new Map<int, HTMLImageElement>();

  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private frameIndex = 0;

  constructor(private env?: BrowserEnv) {}

  complete(utils: Utils, exports: object) {
    this.utils = utils;
    this.exports = exports as RUiWasmExports;
    if (this.env) {
      this.env.shared.set("rui-wasm", new RUiWasmShared(this));
    }
  }

  setApp(app: ptr<any>) {
    this.appPtr = app;
  }

  getApp(): ptr<any> | null {
    return this.appPtr;
  }

  getUtils(): Utils {
    return this.utils;
  }

  getExports(): RUiWasmExports & Record<string, any> {
    return this.exports as RUiWasmExports & Record<string, any>;
  }

  setRoot(node: NodeDesc): void {
    if (this.appPtr == null) return;
    this.appPtr = this.exports.SKIP_RUiWasm_setProp(
      this.appPtr,
      this.utils.exportString("root"),
      this.utils.exportString("root"),
      this.utils.exportString(JSON.stringify(node)),
    );
  }

  // ---- JS -> WASM handle & picture registration ----

  registerCallback(scope: string, fn: (...args: any[]) => any): int {
    const id = this.nextHandleId++;
    this.handles.set(id, fn);
    if (this.appPtr != null) {
      this.appPtr = this.exports.SKIP_RUiWasm_registerHandle(
        this.appPtr,
        this.utils.exportString(scope),
        id,
      );
    }
    return id;
  }

  registerPicture(image: HTMLImageElement): int {
    const id = this.nextPictureId++;
    this.pictures.set(id, image);
    if (this.appPtr != null) {
      this.appPtr = this.exports.SKIP_RUiWasm_registerPicture(
        this.appPtr,
        id,
        image.naturalWidth || image.width,
        image.naturalHeight || image.height,
      );
    }
    return id;
  }

  unregisterPicture(id: int): void {
    this.pictures.delete(id);
    if (this.appPtr != null) {
      this.appPtr = this.exports.SKIP_RUiWasm_unregisterPicture(this.appPtr, id);
    }
  }

  // ---- Reactive Scope factory ----

  createScope(scopeName: string): Scope {
    const self = this;
    const makeProp = <T extends JsonValue>(
      name: string,
      combined: boolean,
    ): Prop<T> => ({
      scope: scopeName,
      name,
      combined,
      get(): T {
        if (self.appPtr == null) return null as T;
        const jsonPtr = self.exports.SKIP_RUiWasm_getProp(
          self.appPtr,
          self.utils.exportString(scopeName),
          self.utils.exportString(name),
        );
        return JSON.parse(self.utils.importString(jsonPtr)) as T;
      },
      set(value: T): void {
        if (self.appPtr == null) return;
        self.appPtr = self.exports.SKIP_RUiWasm_setProp(
          self.appPtr,
          self.utils.exportString(scopeName),
          self.utils.exportString(name),
          self.utils.exportString(JSON.stringify(value)),
        );
      },
      toJSON(): PropRef {
        return { type: "prop", fields: { scope: scopeName, name } };
      },
    });

    return {
      name: scopeName,
      create: <T extends JsonValue>(initial: T = null as T): Prop<T> => {
        const name = `p${this.nextHandleId++}`;
        if (this.appPtr != null) {
          this.appPtr = this.exports.SKIP_RUiWasm_createProp(
            this.appPtr,
            this.utils.exportString(scopeName),
            this.utils.exportString(name),
            this.utils.exportString(JSON.stringify(initial)),
          );
        }
        return makeProp<T>(name, false);
      },
      combine: <T extends JsonValue>(
        fn: (values: JsonValue[]) => T,
        deps: Prop<any>[],
        write?: (value: T) => void,
      ): Prop<T> => {
        const cid = this.registerCallback(scopeName, (vals: JsonValue[]) =>
          fn(vals),
        );
        const wid = write
          ? this.registerCallback(scopeName, (v: T) => {
              write(v);
              return null;
            })
          : 0;
        const name = `c${cid}`;
        const depsRefs = deps.map((d) => d.toJSON());
        if (this.appPtr != null) {
          this.appPtr = this.exports.SKIP_RUiWasm_createCombine(
            this.appPtr,
            this.utils.exportString(scopeName),
            this.utils.exportString(name),
            this.utils.exportString(JSON.stringify(depsRefs)),
            this.utils.exportString(scopeName),
            cid,
            wid > 0 ? this.utils.exportString(scopeName) : null,
            wid,
          );
        }
        return makeProp<T>(name, true);
      },
      fn: (callback: (...args: any[]) => any): FnRef => {
        const id = this.registerCallback(scopeName, callback);
        return { type: "function", fields: { scope: scopeName, id } };
      },
      component: (render: (childScope: Scope) => NodeDesc): RenderableRef => {
        const id = this.registerCallback(scopeName, (childScopeName: string) =>
          render(this.createScope(childScopeName)),
        );
        return { type: "renderable", fields: { scope: scopeName, id } };
      },
      alert: (message: string, title?: string) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_alert(
          this.appPtr,
          this.utils.exportString(message),
          title != null ? this.utils.exportString(title) : null,
        );
      },
      dialog: (spec: DialogDesc) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_dialog(
          this.appPtr,
          this.utils.exportString(JSON.stringify(spec)),
        );
      },
      registerPicture: (img: HTMLImageElement) => this.registerPicture(img),
      unregisterPicture: (id: number) => this.unregisterPicture(id),
      createDocument: (
        id: string,
        initialText: string,
        language: "plain" | "skip" | "markdown" = "plain",
      ) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_createDocument(
          this.appPtr,
          this.utils.exportString(id),
          this.utils.exportString(initialText),
          this.utils.exportString(language),
        );
      },
      setDocumentText: (id: string, text: string) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_setDocumentText(
          this.appPtr,
          this.utils.exportString(id),
          this.utils.exportString(text),
        );
      },
      getDocumentText: (id: string): string => {
        if (this.appPtr == null) return "";
        const ptrStr = this.exports.SKIP_RUiWasm_getDocumentText(
          this.appPtr,
          this.utils.exportString(id),
        );
        return this.utils.importString(ptrStr);
      },
      addDocumentAnnotation: (
        id: string,
        lineIndex: number,
        kind: string,
        message: string = "",
      ) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_addDocumentAnnotation(
          this.appPtr,
          this.utils.exportString(id),
          lineIndex,
          this.utils.exportString(kind),
          this.utils.exportString(message),
        );
      },
      createTabs: (
        id: string,
        tabIds: string[],
        activeId: string,
        pinnedIds: string[] = [],
      ) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_createTabs(
          this.appPtr,
          this.utils.exportString(id),
          this.utils.exportString(JSON.stringify(tabIds)),
          this.utils.exportString(activeId),
          this.utils.exportString(JSON.stringify(pinnedIds)),
        );
      },
      activateTab: (id: string, tabId: string) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_activateTab(
          this.appPtr,
          this.utils.exportString(id),
          this.utils.exportString(tabId),
        );
      },
      createTree: (
        id: string,
        initiallyExpanded: string[] = [],
        allowMultiple: boolean = false,
      ) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_createTree(
          this.appPtr,
          this.utils.exportString(id),
          this.utils.exportString(JSON.stringify(initiallyExpanded)),
          allowMultiple,
        );
      },
      createTable: (id: string, initialSelected: string | null = null) => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_createTable(
          this.appPtr,
          this.utils.exportString(id),
          initialSelected != null
            ? this.utils.exportString(initialSelected)
            : null,
        );
      },
      createDropdown: (id: string, initialSelected: string = "") => {
        if (this.appPtr == null) return;
        this.appPtr = this.exports.SKIP_RUiWasm_createDropdown(
          this.appPtr,
          this.utils.exportString(id),
          this.utils.exportString(initialSelected),
        );
      },
    };
  }

  // ---- Browser DOM event & WebGL render loop attachment ----

  attachCanvas(canvas: HTMLCanvasElement, glCtxId: int): () => void {
    const win = this.env?.window?.() ?? window;

    const onMouseMove = (e: MouseEvent) => {
      if (this.appPtr == null) return;
      const r = canvas.getBoundingClientRect();
      this.appPtr = this.exports.SKIP_RUiWasm_pointerMove(
        this.appPtr,
        e.clientX - r.left,
        e.clientY - r.top,
      );
    };

    const onMouseButton = (pressed: boolean) => (e: MouseEvent) => {
      if (this.appPtr == null) return;
      const r = canvas.getBoundingClientRect();
      this.appPtr = this.exports.SKIP_RUiWasm_pointerButton(
        this.appPtr,
        e.clientX - r.left,
        e.clientY - r.top,
        e.button,
        pressed,
        e.shiftKey,
        e.ctrlKey,
        e.altKey,
        e.metaKey,
        Math.max(1, e.detail),
      );
    };

    const onWheel = (e: WheelEvent) => {
      if (this.appPtr == null) return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      this.appPtr = this.exports.SKIP_RUiWasm_pointerWheel(
        this.appPtr,
        e.clientX - r.left,
        e.clientY - r.top,
        e.deltaX,
        e.deltaY,
        e.shiftKey,
        e.ctrlKey,
        e.altKey,
        e.metaKey,
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.appPtr == null) return;
      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        this.appPtr = this.exports.SKIP_RUiWasm_textInput(
          this.appPtr,
          this.utils.exportString(e.key),
        );
        return;
      }
      this.appPtr = this.exports.SKIP_RUiWasm_keyDown(
        this.appPtr,
        this.utils.exportString(e.code),
        this.utils.exportString(e.key),
        e.shiftKey,
        e.ctrlKey,
        e.altKey,
        e.metaKey,
        e.repeat,
      );
    };

    const onResize = () => {
      if (this.appPtr == null) return;
      const w = Math.trunc(win.innerWidth);
      const h = Math.trunc(win.innerHeight);
      const dpr = win.devicePixelRatio || 1;
      canvas.width = Math.trunc(w * dpr);
      canvas.height = Math.trunc(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      this.appPtr = this.exports.SKIP_RUiWasm_resize(this.appPtr, w, h);
    };

    const downHandler = onMouseButton(true);
    const upHandler = onMouseButton(false);

    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mousedown", downHandler);
    win.addEventListener("mouseup", upHandler);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    win.addEventListener("keydown", onKeyDown);
    win.addEventListener("resize", onResize);

    const reducedQuery = win.matchMedia?.("(prefers-reduced-motion: reduce)");
    const applyReducedMotion = () => {
      if (this.appPtr != null && this.exports.SKIP_RUiWasm_setReducedMotion) {
        this.appPtr = this.exports.SKIP_RUiWasm_setReducedMotion(
          this.appPtr,
          Boolean(reducedQuery?.matches),
        );
      }
    };
    applyReducedMotion();
    reducedQuery?.addEventListener?.("change", applyReducedMotion);

    let rafId = 0;
    const renderLoop = (nowMs: number) => {
      if (this.appPtr != null) {
        if (
          this.exports.SKIP_RUiWasm_hasActiveAnimations &&
          this.exports.SKIP_RUiWasm_tickAnimations &&
          this.exports.SKIP_RUiWasm_hasActiveAnimations(this.appPtr)
        ) {
          this.appPtr = this.exports.SKIP_RUiWasm_tickAnimations(
            this.appPtr,
            nowMs,
          );
        }
        const w = Math.trunc(canvas.clientWidth || win.innerWidth);
        const h = Math.trunc(canvas.clientHeight || win.innerHeight);
        const ratio = Math.round((win.devicePixelRatio || 1) * 100);
        this.appPtr = this.exports.SKIP_RUiWasm_frame(
          this.appPtr,
          glCtxId,
          w,
          h,
          ratio,
          this.frameIndex++,
        );
      }
      rafId = win.requestAnimationFrame(renderLoop);
    };
    rafId = win.requestAnimationFrame(renderLoop);

    return () => {
      win.cancelAnimationFrame(rafId);
      reducedQuery?.removeEventListener?.("change", applyReducedMotion);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", downHandler);
      win.removeEventListener("mouseup", upHandler);
      canvas.removeEventListener("wheel", onWheel);
      win.removeEventListener("keydown", onKeyDown);
      win.removeEventListener("resize", onResize);
      for (const t of this.timers.values()) clearTimeout(t);
      this.timers.clear();
    };
  }

  // ---- WASM -> JS imports ----

  SKIP_RUiWasm_jsApply(
    handleId: int,
    argsJsonPtr: ptr<Internal.String>,
  ): Nullable<ptr<Internal.String>> {
    const fn = this.handles.get(handleId);
    if (!fn) return null;
    const args = JSON.parse(this.utils.importString(argsJsonPtr)) as any[];
    const res = fn(...args);
    if (res === undefined) return null;
    return this.utils.exportString(JSON.stringify(res));
  }

  SKIP_RUiWasm_jsDeleteHandle(handleId: int): void {
    this.handles.delete(handleId);
  }

  SKIP_RUiWasm_jsDeletePicture(pictureId: int): void {
    this.pictures.delete(pictureId);
  }

  SKIP_RUiWasm_jsPictureAsTexture(pictureId: int, ctxId: int): int {
    const img = this.pictures.get(pictureId);
    if (img && this.env?.imageAsTexture) {
      return this.env.imageAsTexture(ctxId, img);
    }
    return 0;
  }

  SKIP_RUiWasm_jsRequestPictureResize(
    pictureId: int,
    width: int,
    height: int,
  ): void {
    const img = this.pictures.get(pictureId);
    const doc = this.env?.window?.().document ?? document;
    if (!img) {
      if (this.appPtr != null) {
        this.appPtr = this.exports.SKIP_RUiWasm_pictureResized(
          this.appPtr,
          pictureId,
          width,
          height,
          0,
          this.utils.exportString(`Picture ${pictureId} not found`),
        );
      }
      return;
    }
    const canvas = doc.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return;
    ctx2d.drawImage(img, 0, 0, img.width, img.height, 0, 0, width, height);
    const resized = new Image();
    resized.onload = () => {
      const resizedId = this.registerPicture(resized);
      if (this.appPtr != null) {
        this.appPtr = this.exports.SKIP_RUiWasm_pictureResized(
          this.appPtr,
          pictureId,
          width,
          height,
          resizedId,
          null,
        );
      }
    };
    resized.onerror = () => {
      if (this.appPtr != null) {
        this.appPtr = this.exports.SKIP_RUiWasm_pictureResized(
          this.appPtr,
          pictureId,
          width,
          height,
          0,
          this.utils.exportString("Image resize load failed"),
        );
      }
    };
    resized.src = canvas.toDataURL();
  }

  SKIP_RUiWasm_jsNotifyEffects(effectsJsonPtr: ptr<Internal.String>): void {
    const raw = this.utils.importString(effectsJsonPtr);
    const effects = JSON.parse(raw) as HostEffect[];
    const canvas = this.env?.canvas?.();
    const clipboard = this.env?.clipboard?.() ?? navigator.clipboard;

    for (const eff of effects) {
      if (eff.type === "cursor" && canvas) {
        canvas.style.cursor = cssCursorMap[eff.cursor] ?? "default";
      } else if (eff.type === "timer") {
        const existing = this.timers.get(eff.id);
        if (existing != null) clearTimeout(existing);
        this.timers.set(
          eff.id,
          setTimeout(() => {
            this.timers.delete(eff.id);
            if (this.appPtr != null) {
              this.appPtr = this.exports.SKIP_RUiWasm_timer(
                this.appPtr,
                this.utils.exportString(eff.id),
              );
            }
          }, eff.delayMs),
        );
      } else if (eff.type === "copy" && clipboard) {
        void clipboard.writeText(eff.text);
      } else if (eff.type === "paste" && clipboard) {
        void clipboard.readText().then((text) => {
          if (this.appPtr != null) {
            this.appPtr = this.exports.SKIP_RUiWasm_paste(
              this.appPtr,
              this.utils.exportString(eff.mime || "text/plain"),
              this.utils.exportString(text),
            );
          }
        });
      }
    }
  }
}

class Manager implements ToWasmManager {
  constructor(private env?: BrowserEnv) {}

  prepare = (wasm: object) => {
    const toWasm = wasm as ToWasmImports;
    const bridge = new RUiWasmBridge(this.env);
    toWasm.SKIP_RUiWasm_jsApply = bridge.SKIP_RUiWasm_jsApply.bind(bridge);
    toWasm.SKIP_RUiWasm_jsDeleteHandle =
      bridge.SKIP_RUiWasm_jsDeleteHandle.bind(bridge);
    toWasm.SKIP_RUiWasm_jsRequestPictureResize =
      bridge.SKIP_RUiWasm_jsRequestPictureResize.bind(bridge);
    toWasm.SKIP_RUiWasm_jsDeletePicture =
      bridge.SKIP_RUiWasm_jsDeletePicture.bind(bridge);
    toWasm.SKIP_RUiWasm_jsPictureAsTexture =
      bridge.SKIP_RUiWasm_jsPictureAsTexture.bind(bridge);
    toWasm.SKIP_RUiWasm_jsNotifyEffects =
      bridge.SKIP_RUiWasm_jsNotifyEffects.bind(bridge);
    return bridge;
  };
}

export function init(env?: Environment) {
  return Promise.resolve(new Manager(env as BrowserEnv | undefined));
}
