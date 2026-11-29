// Public TypeScript types & declarative builders for `@skui/rui-wasm`.

export type JsonPrimitive = boolean | number | string | null;
export type JsonValue = JsonPrimitive | JsonArray | JsonObject | PropRef | FnRef | RenderableRef;
export type JsonArray = JsonValue[];
export type JsonObject = { [key: string]: JsonValue | undefined };

export interface PropRef {
  type: "prop";
  fields: { scope: string; name: string };
}

export interface FnRef {
  type: "function";
  fields: { scope: string; id: number };
}

export interface RenderableRef {
  type: "renderable";
  fields: { scope: string; id: number };
}

export interface Prop<T extends JsonValue = JsonValue> {
  readonly scope: string;
  readonly name: string;
  readonly combined: boolean;
  get(): T;
  set(value: T): void;
  toJSON(): PropRef;
}

export type MaybeProp<T extends JsonValue> = T | Prop<T>;

export interface Scope {
  readonly name: string;
  create<T extends JsonValue>(initial?: T): Prop<T>;
  combine<T extends JsonValue>(
    fn: (values: JsonValue[]) => T,
    deps: Prop<any>[],
    write?: (value: T) => void,
  ): Prop<T>;
  fn(callback: (...args: any[]) => any): FnRef;
  component(render: (childScope: Scope) => NodeDesc): RenderableRef;
  alert(message: string, title?: string): void;
  dialog(spec: DialogDesc): void;
  registerPicture(image: HTMLImageElement): number;
  unregisterPicture(id: number): void;
}

export interface LayoutConfig {
  flex?: number;
  fitloose?: boolean;
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
  opaque?: boolean;
}

export type NodeDesc =
  | { type: string; fields: Record<string, any> }
  | PropRef
  | RenderableRef
  | Prop<any>
  | string;

export type DialogDesc =
  | {
      type: "alert";
      id?: string;
      title?: string;
      message: string;
      okLabel?: string;
      onDismiss?: FnRef;
    }
  | {
      type: "question";
      id?: string;
      title?: string;
      message: string;
      onAnswer?: FnRef;
    }
  | {
      type: "input";
      id?: string;
      title?: string;
      label: string;
      initialText?: string;
      placeholder?: string;
      onSubmit?: FnRef;
    };

export type HostEffect =
  | { type: "cursor"; cursor: string; cursorCode: number }
  | { type: "timer"; id: string; delayMs: number }
  | { type: "copy"; text: string }
  | { type: "paste"; mime: string; target: string }
  | { type: "quit" };

export const rui = {
  text: (fields: Record<string, any>): NodeDesc => ({ type: "text", fields }),
  label: (fields: Record<string, any>): NodeDesc => ({ type: "label", fields }),
  shape: (fields: Record<string, any>): NodeDesc => ({ type: "shape", fields }),
  padding: (fields: Record<string, any>): NodeDesc => ({ type: "padding", fields }),
  decorated: (fields: Record<string, any>): NodeDesc => ({ type: "decorated", fields }),
  constrained: (fields: Record<string, any>): NodeDesc => ({ type: "constrained", fields }),
  center: (child: NodeDesc, configuration?: LayoutConfig): NodeDesc => ({
    type: "center",
    fields: { child, configuration },
  }),
  aspectRatio: (fields: Record<string, any>): NodeDesc => ({ type: "aspect-ratio", fields }),
  flex: (fields: Record<string, any>): NodeDesc => ({ type: "flex", fields }),
  wrap: (fields: Record<string, any>): NodeDesc => ({ type: "wrap", fields }),
  stack: (fields: Record<string, any>): NodeDesc => ({ type: "stack", fields }),
  scroll: (fields: Record<string, any>): NodeDesc => ({ type: "scroll", fields }),
  clip: (fields: Record<string, any>): NodeDesc => ({ type: "clip", fields }),
  boundary: (child: NodeDesc, key?: string): NodeDesc => ({
    type: "boundary",
    fields: { key, child },
  }),
  split: (fields: Record<string, any>): NodeDesc => ({ type: "split", fields }),
  button: (fields: Record<string, any>): NodeDesc => ({ type: "button", fields }),
  toggle: (fields: Record<string, any>): NodeDesc => ({ type: "toggle", fields }),
  slider: (fields: Record<string, any>): NodeDesc => ({ type: "slider", fields }),
  input: (fields: Record<string, any>): NodeDesc => ({ type: "input", fields }),
  indicator: (fields: Record<string, any>): NodeDesc => ({ type: "indicator", fields }),
  image: (fields: Record<string, any>): NodeDesc => ({ type: "image", fields }),
};
