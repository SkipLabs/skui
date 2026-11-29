# RUi Feature Parity Checklist (`framework/` & `engine/` → `rui/`)

> Do **not** remove `framework/` or `engine/` until every item below is either implemented in `RUi` or explicitly marked dropped/deferred.
>
> Status legend:
> - `[ ]` Missing or partial in `RUi`
> - `[~]` Partial in `RUi` (see note)
> - `[x]` Parity reached in `RUi`
> - `[-]` Explicitly dropped / out of scope

---

## 0. Architecture: Invalidation Boundaries & Performance

In `framework/`, viewports intentionally acted as **SKStore dependency boundaries** so state or geometry changes inside a bounded subtree did not cascade relayout/repaint to unrelated subtrees. In `RUi`, shader clipping replaces GL viewports for clipping, so dependency boundaries must be reintroduced as an explicit, independent mechanism:

- [x] **Layout & paint invalidation boundaries**: explicit `Boundary` node plus automatic boundaries on tight-constrained containers (`Constrained`, `Padding`, `Clip`, `Flex` tight, `Stack` tight, `TextEditor` tight) and bounded `Scroll`, plus per-boundary `ElementTree` expansion (`Component`/`Scroll`/`Overlay`/`Boundary`), per-element `SubtreeGeometry` / `geometryHdl`, structural projection for `depthHdl`, and sparse per-id `hoveredByIdHdl` / `focusedByIdHdl` (verified in `BoundaryTest.sk`).
- [x] **Local redraw / incremental draw updates**: unaffected subtrees/siblings skip element expansion, layout, geometry, interaction, semantics, and paint (and `GLRender.ReactiveRenderer` caches GPU handles/textures per `ElementId` in SKStore).

---

## 1. Text Input & Code Editor

### 1.1 `Input` (single-line)
- [x] **Input kinds (`InputKind` in `rui/src/InputSupport.sk`)**:
  - [x] `PasswordInputKind` (masking with `passwordMaskChar` `'•'`, show/hide visibility toggle, `Ctrl+H`)
  - [x] `AsciiInputKind`
  - [x] `IntegerInputKind(optMin, optMax)` (char filter + range validation messages)
  - [x] `RealInputKind` (char filter + float validation)
  - [x] `HexInputKind`, `OctalInputKind`, `BinaryInputKind`
  - [x] `PatternInputKind(regex)` (anchored `RegExp.test` validation)
  - [x] `CustomInputKind(optCharFilter, optValidator)`
- [x] **Limits & validation status**:
  - [x] `maxChars` truncation + `visibleChars` preferred width sizing
  - [x] `InputStatus` (`StatusOK`, `StatusValid`, `StatusRunning`, `StatusKO(msg, StatusInfo|StatusWarning|StatusError)`) combining built-in validator and external `statusProp`, resetting external status on edit
- [x] **Visual anatomy & responsive degradation (`DefaultInputSkin`)**:
  - [x] Top `label` + `placeholderAsLabel` (promotes placeholder to top label when focused and non-empty)
  - [x] Leading `icon`, `prefix`, `suffix`, `withClear` button, trailing `actionIcon` button
  - [x] Bottom annex row: status message + character counter (`count / max`)
  - [x] Bottom underline accent (focused/unfocused/disabled/error color & thickness)
  - [x] Responsive hiding of icons/prefix/suffix/label/status when space is too small
- [x] **Alignment & internal scrolling**:
  - [x] `alignRight`
  - [x] Horizontal scroll (`scrollChars`), mouse wheel horizontal scroll (`±2` chars), auto-scroll while dragging selection past bounds
- [x] **Keyboard editing & composition**:
  - [x] Word/group movement & deletion (`Ctrl+Left/Right`, `Ctrl+Shift+Left/Right`, `Ctrl+Backspace/Delete`, `Ctrl+Shift+Backspace/Delete`)
  - [x] Case conversion (`Ctrl+U` uppercase, `Ctrl+Shift+U` lowercase)
  - [x] `Undo` / `Redo` history (`InputSnapshot`)
  - [x] Clipboard `Copy` / `Cut` / `Paste` (copy/cut with empty selection operates on full text; paste filters chars by `InputKind`)
  - [x] Key repeat timing constants (`500ms`/`50ms`) & repeatable key handling
  - [x] Dead-key diacritic composition (`DeadKey` + `composeDeadKey`) & `Alt+digits` Unicode entry
- [x] **Mouse & Drag-and-Drop**:
  - [x] Double-click (word/group), triple-click (line), `Shift+Click` (extend selection), click+drag selection
  - [x] Drag & Drop of selected text (`BeginDrag`/`DragOverEvent`/`DropEvent`/`DragEndEvent` with `TransferModes::copyOrMove`, target validation, and `optDropCaret` indicator)
- [x] **Lifecycle & states**:
  - [x] Caret blink timer (`500ms` via `ScheduleTimer` / `TimerEvent`, resets visible on movement)
  - [x] `readOnly` vs `enabled`, `tooltip`
  - [x] `onSubmit` (`Enter` / `actionIcon`, blocked on error status) & `onFocusLost` callbacks (fired on blur)

### 1.2 `TextDocument`, `CodeEditor` (monospace) & `MarkdownView`
Architecture decision:
- Shared **`TextDocument`** SKStore core (per-line `IID` storage, patch-based undo/redo, selection/caret/editing ops, folding projection, line-ID annotations, incremental syntax engine).
- **`CodeEditor`**: monospace O(1) grid view for large code/text files.
- **`MarkdownView`**: proportional/block Markdown reader with fold & embedded highlighted code blocks (can share the same `TextDocument` in a live split view). *(WYSIWYG / hybrid editor deferred as a separate project built on `RUi`.)*

- [x] **Gutter, folding & scrollbar markers (`rui/src/TextDocument.sk`, `rui/src/CodeEditor.sk`)**:
  - [x] Line numbers gutter (auto width ≥ 3 digits, active line highlighted, toggleable)
  - [x] Dedicated annotation gutter (`LineAnnotation`: error/warning/info/breakpoint/git diff markers — keyed by stable line `IID`)
  - [x] Overview scrollbar markers (`OverviewMarker` colored ticks along overview scrollbar track mapped from `annotationsHdl`)
  - [x] Block fold / unfold (`FoldingProjection` with logical-line ↔ visible-row projection, fold chevrons in gutter, collapsed `…+N` placeholder pill)
  - [x] Column limit vertical ruler (`columnsLimit`)
  - [x] Active line highlight & hovered line highlight
  - [x] Visible whitespace (`renderMonospaceLine`: `·` for spaces, `―→` for tab expansion, toggleable)
- [x] **Syntax highlighting & Skip / Markdown languages (`rui/src/Syntax.sk`)**:
  - [x] Incremental per-line tokenizer/lexer (`TokKeyword`, `TokType`, `TokNumber` hex/bin/float, `TokBracket`, `TokWhitespace`, `TokOperator`, `TokString`, `TokComment`, Markdown tokens)
  - [x] Incremental multi-line block/bracket state propagation (`LexState` + `TextDocument.rescanSyntaxFrom`, stopping immediately when exit state is unchanged)
  - [x] Built-in Skip highlighter (`tokenizeSkipLine`: keywords, built-in types, `//` and `/* */` comments, `'...'`/`"..."` strings, `` `...${...}` `` nested template strings)
  - [x] Built-in Markdown syntax highlighting (`tokenizeMarkdownLine`) & section/fenced-block folding (`detectFoldRegions`)
- [x] **`MarkdownView` (`rui/src/MarkdownView.sk`, read / preview + fold)**:
  - [x] Headings (H1–H6) with collapsible section fold buttons, paragraphs with word wrap, inline bold/italic/code/links (`parseMarkdownInlines`), bullet & numbered lists, blockquotes, horizontal rules, fenced code blocks with syntax highlighting
  - [x] Shared `TextDocument` binding (live preview side-by-side with `CodeEditor` in a `Split`)
- [x] **Indentation & line endings**:
  - [x] `Indentation` (`IndentSpaces(n)` / `IndentTabs(n)`) with display-column ↔ char-index tab-stop mapping (`textColToDisplay` / `displayColToText`)
  - [x] `EndLine` (`EndLineCR`, `EndLineLF`, `EndLineCRLF`) auto-detected & preserved on serialization
  - [x] `Tab` / `Shift+Tab` indent & outdent (single line and multi-line selection)
  - [x] Focus traversal via `F2` / `Shift+F2` when editable (`Tab` reserved for indentation in `Pipeline.sk`)
- [x] **Advanced editing & persistence**:
  - [x] Patch-based `Undo` / `Redo` (`DocPatch` + `DocHistoryFile`)
  - [x] `Copy` / `Cut` / `Paste` (copy with empty selection copies current line)
  - [x] Line operations: `Ctrl+D` (duplicate selection/line), `Ctrl+T` (swap with previous line), `Ctrl+Shift+Up/Down` (move line), `Ctrl+U` / `Ctrl+Shift+U` (case)
  - [x] `Ctrl+G` Go-to-line callback (`onGoToLineRequest`) & viewport centering (`codeEditorGoToLine`)
  - [x] `StorePolicy` (`StoreOnChange`, `StoreOnSave` with `Ctrl+S`, `StoreOnFocusLost`)
  - [x] Line-level prefix/suffix diffing on external text updates (`applyExternalText`, preserving unchanged line IDs & annotations)
- [x] **Mouse, scrolling, DnD & loading**:
  - [x] Double-click (word), triple-click (line), quadruple-click (all), multi-line drag selection
  - [x] Drag & Drop of selected text (`TransferModes::copyOrMove` + `optDropPos` target caret)
  - [x] Overview scrollbar + wheel (`±5` lines) + `Shift+wheel` (`±5` cols) + `PageUp` / `PageDown`
  - [x] Loading indicator while monospace font is loading (`CodeEditor.fontLoading`)

---

## 2. Text Layout, Shaping & Styling (`Text`, `TextSupport`, `VText`)

- [x] **Wrapping**: `TextNoWrap`, `TextCharWrap`, `TextWordWrap(TextSeparators)` with kerning-aware advances (`rui/src/TextLayout.sk`)
- [x] **Overrun / Ellipsis**: `TextOverrunVisible`, `Leading` / `Center` / `Ending` reduction by character or by word, configurable `optEllipsis` (`'…'` or hard clip)
- [x] **Alignment & spacing**: horizontal (`TextAlignLeft`, `TextAlignCenter`, `TextAlignRight`, `TextAlignJustify`), vertical (`TextVAlignTop`, `TextVAlignMiddle`, `TextVAlignBottom`), `LineHeightScale`, `ScaledLineSpacing` & `ConstLineSpacing`
- [x] **Text transforms**: `TextUppercase`, `TextLowercase`, `TextUppercaseFirst`, `TextCapitalize`
- [x] **MSDF text effects (`TextEffects`)**: `TextOutline(color, width)` and `TextShadow(color, offset, blur)` with automatic `pxRange` expansion + multi-layer color glyphs (effects applied once on layer 0)
- [x] **Text decorations**: `underline`, `overline`, `lineThrough` (`DecorationSolid`, `DecorationDouble`, `DecorationDashed`, `DecorationDotted`, `DecorationWavy`)
- [x] **CSS color parser & lightness helpers**: 148 CSS named colors, `#RGB`/`#RGBA`/`#RRGGBB`/`#RRGGBBAA`, `0x…`, `rgb()`/`rgba()`, `hsl()`/`hsla()`, `calculateLightness` & `deriveColor`

---

## 3. Composite Controls (`Tabs`, `Tree`, `Table`, `Dropdown`)

### 3.1 `Tabs` / `Tab` / `TabsSc` / `TabPane`
- [x] **Modes & placement**: `BasicTabMode` and `FlatTabMode`; tab strip on all 4 sides (`TabSideTop`, `TabSideBottom`, `TabSideLeft`, `TabSideRight`); `iconOnTop`
- [x] **Discriminant**: secondary disambiguation sub-label (`TabSpec.discriminant` + `duplicateTabLabels`) displayed automatically only when multiple tabs share the same label
- [x] **Badge**: pill/dot badge (`BadgeSpec`, `badgeView`, `formatBadgeText`) with `optMaxChars` truncation + `"+"` suffix
- [x] **Close & Pin**: per-tab close `x` button, `pinned` state (8×8 dot + separate `Splitted` pinned pane in scrollable mode), MRU active-tab history on close (`TabsState.closeTabs`), auto-activate newly added tab (`TabsState.addTab`)
- [x] **Progress & Placeholder**: per-tab `ItemProgress` bar (determinate or indeterminate), `TabPane` `placeholder` text & `loading` spinner
- [x] **Scrollable tab bar (`ScrollableTabs`)**: prev/next scroll arrow buttons (`TabsState.scrollBy`) with `Splitted` pinned/unpinned layout
- [x] **Actions & context menu**: trailing `TabAction` buttons on the tab bar; `TabContextAction` (`TabTogglePin`, `TabClose`, `TabCloseOthers`, `TabCloseRight`, `TabCloseLeft`, `TabCloseAll`)
- [x] **Drag & Drop**: `TabsState.moveTab` reordering with drop indicator and auto-pin/unpin across the pinned boundary

### 3.2 `Tree` / `TreeItem`
- [x] **Lazy child loading (`TreeItem.lazyChildren`)**: load children on demand per expanded node
- [x] **Selection**: `Single` and `Multiple` selection (`TreeState` with `optMain`, `selectRange` Shift-range, `toggleSelection` Ctrl-toggle, `selectAll` Ctrl+A, `pruneSelection` auto-prune)
- [x] **Full keyboard navigation**: `TreeState.moveFocus` (Arrows / Home / End and `keepSelection` for Ctrl+Arrows) + Space/Enter activation
- [x] **Item anatomy**: chevron, `icon`, `badge` (`BadgeSpec`), left-edge `progress` bar, `tooltip`, double-click `onActivate`
- [x] **Drag & Drop**: `TreeDropPlacement` (`Before`/`After`/`In`) + cycle detection (`treeDropWouldCycle`)
- [x] **Virtualization & scrollbar**: uniform-height `LazyList` virtualization + `Scroll` (`scrollUnit = 2 * rowHeight`)

### 3.3 `Table`
- [x] **Columns & cells**: `FixedColWidth` / `FlexColWidth` / `PercentColWidth`, `showOddEven` zebra striping, `showSeparators`, rich `TableCellSpec` (leading icon, aligned text, trailing action button, dual tooltips)
- [x] **Engine Table model**: sortable column headers (`sortProp` / `TableSort`), row selection, row checkboxes (`checkedRowsProp`), `TablePager` (paged data provider), `placeholder`

### 3.4 `Dropdown` & Context Menus
- [x] **Nested submenus (`MenuState` + `menuOverlay`)**: drill-down `SubMenu` navigation with `< Back` header and per-path selection memory (`selectedByPath`)
- [x] **Aligned columns**: icon + label + keyboard `shortcut` column (auto-hidden below `showShortcutsMinWidth`)
- [x] **Polish & positioning**: deduplicated separators (`deduplicateMenuEntries`), drop shadow, scrollable overflow, smart screen-edge flip (`computeOverlayOffset`), focus restore on close (`onRestoreFocus`)
- [x] **Triggers**: secondary mouse button / `ContextMenuEvent` + `MenuState.openMenu` / `closeMenu`

---

## 4. Basic Controls & Overlays

- [x] **`Button`**: 6 modes (`BasicButtonMode`, `RaisedButtonMode` with shadow, `StrokedButtonMode`, `FlatButtonMode`, `IconButtonMode(mini)`, `FabButtonMode(mini)`), 5 semantic kinds (`Standard`, `Primary`, `Accent`, `Warn`, `Subtle`), `onClickCount` multi-click callback, `tooltip`, `HandCursor` on hover, `Enter`/`Space`/`Esc`
- [x] **`Toggle`**: 3 kinds (`SwitchToggle`, `CheckboxToggle`, `RadioToggle` which cannot uncheck itself), **tri-state `indeterminate`** (`indeterminate` / `indeterminateProp`), `icon`/`label`/`tooltip`
- [x] **`Slider`**: **range mode (2 thumbs via `rangeEnd`/`rangeEndProp`)**, horizontal & vertical orientation, `small` variant, `step` + `stepFirst`, `ticks`, value callout bubble (`labeled`) on hover/focus/press, wheel & `Shift+wheel`, accelerating key repeat
- [x] **`Split` / `Splitted`**: horizontal & vertical resizable split pane, `Separation` (`FromStart` / `FromEnd` / `Percent`, preserving mode on drag), resize cursor (`HorizontalResizeCursor`/`VerticalResizeCursor`), static `Splitted` with `maxFirstRatio`
- [x] **`ScrollPane` / `ScrollBar`**: H/V policies (`ScrollAlways`, `ScrollAsNeeded`, `ScrollNever`, `ScrollHidden`), dual overlay pill scrollbars shortening at corner (`computeScrollThumbRects` / `paintScrollBars`), `negative` mode for dark surfaces, track jump + thumb drag, `Shift+wheel`, keyboard navigation (`Arrows`/`PgUp`/`PgDn`/`Home`/`End`)
- [x] **`Dialogs` / `Dialog` (`DialogStore` + `dialogHost`)**: modal dialog stack (ID, visibility, focus save/restore), opaque veil + shadowed card (`400..600px`), presets `AlertDialog`, `QuestionDialog` (`YesNoQuestion`, `AcceptDeclineQuestion`, `AgreeDisagreeQuestion`, `ConfirmDismissQuestion`, `CustomQuestion` with optional neutral button), `InputDialogSpec` (live validator disabling confirm), `CustomDialogSpec`, layouts (`DialogLeftRight`/`DialogRows`/`DialogStacked`/`DialogFullScreen`)
- [x] **`Tooltip` (`tooltip` + `computeTooltipOffset` + smart flip in `computeOverlayOffset`)**: `tooltipHoverDelayMs` (`500ms`), `tooltipVerticalGapPx` (`24px`), smart screen-edge flip, word wrap, `TooltipLayer`
- [x] **`Indicator`**: determinate progress (`progress` 0..100) + 8-step animated spinner (`loading` step)
- [x] **`ImageView`**: reactive `Ui.Picture` rendering with `ImageContain` / `ImageCover` / `ImageFill` / `ImageNone` scaling

---

## 5. Layouts, Decorations, Units & Geometry

- [x] **Layouts**:
  - [x] `Wrap` (multi-run horizontal/vertical flow with `spacing`, `runSpacing`, `mainAxisAlignment`, `crossAxisAlignment`, `runAlignment`, `mainReversed`, `crossReversed`)
  - [x] `AspectRatio` (explicit or intrinsic ratio when `<= 0`, optional centering)
  - [x] `Constrained` (min/max width & height with `enforced` flag)
  - [x] `Stack` (`StackData.opaque` blocking hit-test, hover, and focus traversal underneath; `StackLoose`/`StackExpand`/`StackPassthrough` fit modes)
  - [x] `Flex` (`mainReversed`, `crossReversed`, `ignoreCross`)
- [x] **Composable decorations (`Decorated` + `Decoration.sk`)**: `PaddingDec`, `BackgroundDec` (with `Dim` radius), `BorderLineDec` (per-side widths & color), `ShadowDec` (gaussian blur, `Dim` corner radius, offset, spread, `clip` cutout, optional `optFill`), `NestedDec` composition
- [x] **Dimension units (`Dim` & `DimSize`)**: `px`, `pt`, `in`, `pc`, `cm`, `mm` (96 DPI) and relative `%w`, `%h`, `%min`, `%max` + `Dim::parse`
- [x] **2D affine transforms (`Transform2D`)**: translate, scale, skew, rotation around pivot, 2-point similarity (`fromPolyToPoly`), fast-path `concat`, `invert`, and `mapPoint` / `mapper`

---

## 6. Icons, System Services, Input Engine & JS Bridge

- [x] **Icon system (`rui/src/Icons.sk` + opt-in pack `rui/icons` / `skui_rui_icons`)**:
  - [x] Embedded icon fonts + lazy MSDF cache: **Material Icons (2,235 icons)** and **Themify (128 icons)** + 108 typed `SemanticIcon` variants + `CustomIcon(name)` + `IconRegistry`
  - [x] Built-in vector/primitive icons (`ArrowIcon`, `CheckIcon`, `UncheckIcon`, `IndeterminateIcon`, `RadioSelectedIcon`, `RadioUnselectedIcon`, `DotIcon`, `FillIcon`), composite `CompositeIcon`, serializable `IconDescriptor`
  - [x] Semantic `IconToken` theme icons (`Theme.icon` / `Theme.withIcon`)
- [x] **Native cursor manager (`rui/src/System.sk`, `Pipeline`)**: 28 `Cursor` variants with code round-trip, `CursorFact` `store`/`reset` stack, `SetCursor`/`StoreCursor`/`ResetCursor`/`ApplyCursor` effects
- [x] **Advanced pointer & keyboard engine (`rui/src/System.sk`, `Events.sk`, `Pipeline.sk`)**:
  - [x] Multi-click detection (double/triple/quadruple within `200ms`, reset on move/wheel)
  - [x] Drag initiation threshold (`5px`), wheel forwarding during drag, modal pointer capture, full **Drag & Drop transfer negotiation** (`TransferModes` bitmask `copy`/`move`/`link`, Ctrl/Shift modifiers, `DropTargetPosition` `In`/`OnTop`/`OnBottom`/`OnLeft`/`OnRight`, live DnD cursor feedback, `DragStartEvent`/`DragOverEvent`/`DropEvent`/`DragEndEvent`)
  - [x] Standard shortcuts (`matchStandardShortcut`: `SelectAll`, `Save`, `SaveAll`, `Find`, `FindAll`, `Replace`, `ReplaceAll`, `Copy`, `Cut`, `Paste`, `Undo`, `Redo`), repeat timing constants (`500/50ms`), `KeyLocks` (`CapsLock`/`NumLock`/`ScrollLock`/`Insert`), AZERTY/AltGr (`resolveAltGrChar`) & dead-key composition (`composeDeadKey`)
  - [x] Global shortcuts (`Alt+F4` → `RequestQuit`, `ContextMenu` → `ContextMenuEvent`, programmatic `SetFocus` / `Pipeline.setFocus`)
- [x] **Clipboard (`ClipboardContent`, `ClipboardType`)**: multi-MIME (`Plain`, `Html`, `Rtf`, `Files`, `Url`, `Mime`) copy & paste + `CopyToClipboard`/`RequestPaste`/`PasteEvent`
- [x] **Localization / i18n (`LocaleStore`)**: reactive SKStore catalog translating `Raw`, `LocaleText` (including `[[cat]]key` shorthand), and `Format(pattern, params)`
- [x] **Theme tokens (`ThemeTokens`)**: complete `Font` / `Color` / `Float` / `Insets` / `Icon` token coverage (`warnColor`, `errorColor`, `warningColor`, `infoColor`, `highlightFocused`/`Unfocused`, `targetColor`, `veilColor`, `tooltipBg`/`Text`, `whitespaceColor`, `monospaceFont`, thicknesses, and built-in semantic icons)
- [x] **JS / WASM Bridge (`rui/wasm/`, replacing `engine/` + `framework_js/`)**:
  - [x] Typed JSON codec & declarative node/prop/decoration/layout/control decoding (`rui/wasm/src/Codec.sk`)
  - [x] Scoped reactive `Prop` store (`ScopeStore`: `createProp`/`get`/`set`/`createCombine` with lazy SKStore cache), JS callback handle registry (`HandleStore` with per-scope teardown & `SKStore.ExternalPointer`), & reactive `RenderableFn` components (`rui/wasm/src/Store.sk`)
  - [x] Reactive `PictureStore` with power-of-2 downscaled texture cache (`nextPow2`, `pow2DownscaleSize`, `resolvedCacheHdl`)
  - [x] Browser/WASM platform bridge (`rui/wasm/src/Bridge.sk`, `rui/wasm/extra/src/WasmHost.sk` `SKIP_RUiWasm_*` exports + TypeScript package `rui/wasm/ts/` `@skui/rui-wasm` driving `RUi.Pipeline` & `GLRender.ReactiveRenderer` on WebGL with cursor/timer/clipboard effects)
