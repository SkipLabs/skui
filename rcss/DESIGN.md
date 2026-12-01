# RCss — Deterministic Incremental CSS Engine on SKStore

`skui_rcss` (`rcss/`) is a standalone, strictly deterministic, SKStore-backed CSS engine designed for both human developers and AI agents.

Traditional CSS cascade semantics are fragile (import-order sensitivity, specificity wars, `!important` escalation, deep ancestor/sibling selectors that defeat incremental invalidation). `RCss` replaces them with an explicit, verifiable contract where **every ambiguity is a hard error** and **every recomputation is strictly scoped to affected SKStore keys**.

---

## 1. Determinism Contract (Zero Ambiguity)

1. **`!important` is forbidden.** Encountering `!important` during parsing or validation is a `CssError` (`ForbiddenImportant`).
2. **Import / declaration order never resolves conflicts.**
   - Within a single rule block, setting the same atomic property twice (even via two shorthands such as `padding` + `padding-left` in the same block) is a `DuplicatePropertyInRule` error unless explicitly intended as a different layer or selector.
   - When resolving an element, if two matching rules have the **exact same precedence tuple** `(layer, scopeRank, specificity, stateRank)` and set the same atomic property to different values (or even the same property twice across conflicting rules), `RCss` produces a hard `PropertyConflict` diagnostic error (never "last file wins").
3. **Fixed 6-Layer Precedence Hierarchy (Total Order):**
   ```
   0. Defaults        — Engine/reset defaults
   1. Theme           — Global/scoped theme rules & `--token` definitions
   2. Component       — Scoped component base rules
   3. ComponentState  — Scoped component rules with pseudo-states / variants
   4. Caller          — Instance overrides passed by the parent
   5. CallerState     — Instance overrides with pseudo-states
   ```
   - A higher layer **always** beats a lower layer without needing `!important` or longer selectors.
   - Explicit `@layer` blocks (`@layer defaults`, `@layer theme`, `@layer component`, `@layer override`) map directly onto these fixed layers.
4. **Canonical State Precedence:**
   - States form a finite bitmask: `hover < focus < focus-visible < active < selected < checked < indeterminate < read-only < invalid < disabled`.
   - When a rule combines states (e.g. `:hover:focus`), its state count (`2`) beats a single-state rule (`1`), which beats base (`0`).
   - Between two single-state rules active simultaneously (e.g. `:hover` and `:disabled`, or `:focus` and `:focus-visible`), canonical priority applies.
   - Two distinct rules with the **same** layer, same specificity, and same state rank targeting the same atomic property always raise a `PropertyConflict` error.
5. **Local-Only Selectors (Guaranteed O(1) SKStore Isolation):**
   - Allowed: universal `*`, element type/role (`button`, `input`), class (`.card`), attribute/variant (`[variant="primary"]`), pseudo-states (`:hover`, `:focus`, `:active`, `:disabled`, `:checked`, `:indeterminate`, `:invalid`), named sub-part (`::part(thumb)`), and `@container (min-width: ...)` / `@media (...)` queries.
   - Forbidden (parse error `UnsupportedSelector`): deep descendant combinators (`.a .b`), child/sibling combinators (`>`, `+`, `~`), ID selectors (`#id`), `:has()`, `:nth-child()`.
   - Component customization across boundaries happens strictly through **CSS custom properties (`--*` tokens)** or **explicit `::part(...)`**.
6. **Strict Style vs. Layout Separation & No `z-index`:**
   - **Forbidden (`ForbiddenLayoutProperty`)**: structural layout and external placement (`display`, `flex-*`, `grid-*`, `width`/`height`/`min-*`/`max-*`, `margin*`, `gap`, `position`, `top`/`right`/`bottom`/`left`/`inset`, `float`, `overflow`). Layout belongs to explicit UI containers (`Flex`, `Wrap`, `Grid`, `Stack`, `Split`, `Scroll`, `Constrained`); spacing/sizing scales can be shared via `--tokens`.
   - **Forbidden (`ForbiddenZIndex`)**: arbitrary `z-index` integers and implicit stacking contexts. Stacking belongs to explicit `Stack` containers and finite semantic `Layer`s (`Content < Sticky < Overlay < Modal < Tooltip`).
   - **Allowed Skin Metrics (`LayoutPlane`)**: only internal component box metrics (`padding-*`, `border-*-width`) and inherited typography (`font-family`, `font-size`, `font-weight`, `font-style`, `line-height`, `letter-spacing`, `text-align`, `text-transform`), plus pure visual appearance (`PaintPlane`: `color`, `background-color`, `background-image`, `border-*-color`, `border-*-style`, `border-*-radius`, `outline-*`, `opacity`, `box-shadow` multi + `inset`, `transform`, `transform-origin`, `cursor`, `text-decoration`, `text-overflow`, `transition`, `animation`).
- **Modern Values & Units**: `hsl()`/`hsla()`, `oklch()`/`oklab()`, `color-mix(in srgb|oklab, ...)`, `currentColor`, `linear-gradient()`, `radial-gradient()`, `calc()`/`min()`/`max()`/`clamp()`, lazy `em`/`rem` and `vw`/`vh` resolution, `@keyframes` + pure clock-parameterized `TransitionController` / `sampleKeyframes` outside SKStore, and `@media (prefers-reduced-motion: reduce)`.
- **Strict Post-`var()` Typing & Provenance**: every resolved value is type-checked against its property (`TypeMismatch`), and `engine.explain(ctx, nodeId, prop)` returns full winning/overridden/conflicting rules, ancestor inheritance origin, and `var(--*)` expansion trace.
- **Dedicated Layout Sheet (`LayoutTypes.sk`, `LayoutParser.sk`, `LayoutEngine.sk`)**: symmetric CSS-like layout sheets (`.rlayout`) for structural layout (`layout: flex|wrap|grid|stack|scroll|none`, Flex/Wrap, Grid `fr`/`minmax()`/`repeat()`/`grid-template-areas`/spans, `stack-layer` + local `inset`/`top`/`right`/`bottom`/`left`, dimensions, `aspect-ratio`, `margin`, `overflow`, and shared `padding` with cross-sheet conflict detection via `checkCrossSheetPadding`). Strictly rejects visual properties (`ForbiddenStyleProperty`), `z-index` (`ForbiddenZIndex`), legacy `position`/`float` (`ForbiddenLayoutProperty`), and transient `:hover`/`:focus`/`:focus-visible`/`:active` states (`ForbiddenTransientLayoutState`), projecting out transient state bits via `getArrayFilter` so pointer/focus transitions wake zero layout keys in SKStore.
7. **Atomic Desugaring at Parse Time:**
   - Shorthands (`padding`, `border`, `border-width`, `border-color`, `border-radius`) desugar immediately into typed atomic properties (`padding-top`, `padding-right`, `padding-bottom`, `padding-left`, etc.).
   - Every property belongs to exactly one of 3 reactive planes: `TokenPlane`, `LayoutPlane` (skin metrics), or `PaintPlane`.

---

## 2. Three-Plane Incremental SKStore Architecture

```
Inputs (outside reactive computations):
  rulesHdl      : RuleId        -> StyleRule          (from CSS parser or typed Skip API)
  nodesHdl      : NodeId        -> StyledNode         (tag, scope, classes, variant, part, parentId, inlineOverrides)
  statesHdl     : NodeId        -> StateMask          (hover/focus/active/disabled/checked/invalid)
  containersHdl : NodeId        -> ContainerMetrics   (width, height, darkMode, scale)
  rootTokensHdl : TokenName     -> CssValue           (root theme `--*` tokens)

Derived SKStore Stages (all strictly per-key incremental, zero `pre/` dirs):
  1. ruleIndexHdl     : SelectorBucket -> Array<RuleId>
                        (indexes rules by `(scope, tag/class)` so node matching never scans unrelated rules)
  2. rawTokensHdl     : (NodeId, TokenName) -> CssValue
                        (node-local `--*` overrides)
  3. resolvedTokensHdl: Lazy (NodeId, TokenName) -> CssValue
                        (inherits lazily along `parentId` chain; editing `--accent` wakes ONLY readers of `--accent`)
  4. matchedRulesHdl  : NodeId -> MatchedRuleSet
                        (matches rules against node metadata + container metrics, independent of transient `:hover`!)
  5. localLayoutHdl / localPaintHdl : NodeId -> ResolvedPlaneStyle
                        (local declarations + conflict checks before ancestor inheritance)
  6. inheritedPropHdl : Lazy (NodeId, CssProperty) -> OptCssValueFile
                        (uses `EHandle.getArrayFilter` projecting ONLY that property so changing `background-color` on a parent NEVER invalidates a child's inherited `color`, and changing `padding` NEVER invalidates inherited `font-size`!)
  7. layoutStyleHdl   : NodeId -> ResolvedLayoutStyle
                        (local + inherited `font-family`/`font-size`/`font-weight`/`line-height`/`text-align` + `inherit`/`initial`)
  8. paintStyleHdl    : NodeId -> ResolvedPaintStyle
                        (local + inherited `color`/`cursor` + `inherit`/`initial`; `:hover` on non-inherited bg wakes ONLY hovered node + explicit `inherit` children!)
```

### Why This Splitting Matters
- **Hover / focus color change:** writes `statesHdl[nodeId]`. If no matched rule alters a layout property under `:hover`, `layoutStyleHdl[nodeId]` produces the exact same `ResolvedLayoutStyle` file (SKStore equality short-circuit → **0 relayout**); only `paintStyleHdl[nodeId]` updates.
- **Theme token change (`--accent`):** writes `rootTokensHdl["--accent"]`. `resolvedTokensHdl` invalidates **only** `(nodeId, "--accent")` for nodes that read `var(--accent)`, never waking unrelated nodes or unrelated tokens.
- **Editing a rule for `.badge`:** updates `rulesHdl[ruleId]` → `ruleIndexHdl[ClassBucket("badge")]` → wakes **only** nodes carrying `.badge`.

---

## 3. Dual Authoring Surfaces

1. **Textual CSS Parser (`RCss.parseStyleSheet(source, scope)`):**
   - Full tokenizer & recursive-descent parser for deterministic CSS:
     - `@layer <defaults|theme|component|override> { ... }`
     - `@container (min-width: 400px) and (max-width: 800px) { ... }`
     - `@media (prefers-color-scheme: dark) { ... }`
     - Selectors: `button.primary[size="lg"]::part(label):hover:focus`
     - Declarations: `--accent: #2563eb;`, `color: var(--accent, #000);`, `padding: 8px 16px;`, `border: 1px solid var(--border);`, `box-shadow: 0 4px 12px rgba(0,0,0,0.15);`
     - Strict diagnostics with line & column numbers (`CssDiagnostic`).
2. **Typed Skip Builder API (`StyleBuilder` / `RuleSpec`):**
   - Ergonomic, compile-time typed Skip builders (`RCss.rule(...)`, `RCss.decl(...)`, `CssProp::backgroundColor`, `CssVal::px(12.0)`, `CssVal::varRef("--accent")`) producing the exact same `StyleRule` IR as the CSS parser.

---

## 4. Strict Conflict Diagnostics (AI-Friendly)

Every diagnostic carries structured, actionable context so an AI agent or developer can fix conflicts immediately:
- Error code (`ForbiddenImportant`, `UnsupportedSelector`, `DuplicatePropertyInRule`, `PropertyConflict`, `UnknownProperty`, `InvalidValue`, `CyclicVariable`, `UnresolvedVariable`)
- Exact rule IDs / source locations (`line:col`) of **both** conflicting rules
- Exact atomic property name and precedence tuple `(layer, specificity, stateRank)`
- Suggested fix (e.g. move override to `@layer override`, use a `--token`, or remove duplicate class).
