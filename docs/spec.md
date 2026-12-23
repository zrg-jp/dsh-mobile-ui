# dsh-mobile-ui 仕様

対象: `lib/client.js`（2026-12-23 時点）。DSH `0.2.2-rc.1` 以降（本体がスマホ幅のドロワーと入力 16px を標準で提供する版）の web プロファイル。
DOM・CSS の構造は DSH `0.3.0-rc.4` の配布物（`dsh-client-ui-layout`・`dsh-client-ui-sidebar`・`dsh-client-ui-workspace`・`dsh-client-ui-sidebar-terminal`）で確認した。`data-sidebar-drawer` の出力、セッションを開くときの閉じ（§4 の表）、ターミナルの helper textarea に font-size が無いことは、配布物が手元にある `0.2.2-rc.5`・`0.3.0-rc.1`・`0.3.0-rc.2` でも同じソースを確認した。`0.2.2-rc.1` 自体の配布物は未入手で、その版での属性・挙動は未確認（上記の版で確認したことから推定している）。実ブラウザ・実機での確認は未実施（§8）。
DSH `0.2.1` 以前（0.2.0-rc.2 を含む）は対象外で、本体のドロワーが無いため、サイドバーを開閉する操作（スワイプ）は何もしない。
本書は現在の仕様の正本である。決定の経緯は [ADR](adr/README.md) にあり、本書には書き写さない。
実装と ADR から確認した内容だけを載せる。未確定の挙動は「未確定」と明記し、[§9](#9-未確定事項確認質問) に確認質問として挙げる。

## 1. スコープ

DSH Web GUI をスマホ・タブレットで使うためのローカル client プラグインで、本体が提供しない部分の補完に絞る（ADR-20261223-1900）。DSH 本体のコードは変更しない。
本体が標準で提供するもの（ドロワー化・開閉ボタン・バックドロップ・Escape での閉じ・セッションを開くときの閉じ・入力 16px・狭幅の列）は本プラグインでは持たない（§4）。例外として、本体の入力 16px の対象外であるターミナルの helper textarea だけは本プラグインが 16px を保証する（§6）。
次の系統の介入を行う。

| 系統 | 有効条件 | 節 |
|---|---|---|
| （本体が提供）ドロワー・開閉ボタン・バックドロップ・Escape・セッションを開くときの閉じ・入力 16px（ターミナルの helper textarea を除く） | 本プラグインは介入しない | §4 |
| セッション行の 1 タップ化 | `COARSE`（行の表示・dblclick） | §4.4 |
| ターミナルの helper textarea の 16px（自動ズームの防止） | `COARSE` | §6 |
| スワイプジェスチャ | `COARSE`（§2）。サイドバーの開閉は本体のドロワーがあるときだけ | §5 |
| 右パネルのターミナルのタップ・縦ドラッグ | `COARSE` | §5.3 |
| キーボード追従・入力欄の自動フォーカス抑止・Enter で改行 | `COARSE` | §6 |
| viewport meta の書換 | 常時（幅・ポインタで分けない） | §6 |
| セーフエリア padding・実測 | 幅 ≤1023px かつ `display-mode` が standalone / fullscreen（`SAFE_AREA`） | §6 |
| ホストで開く操作（Open In・ファイルの場所を表示）の非表示 | ページのホスト名がループバック以外（§2 `REMOTE`） | §6.3 |

## 2. 用語と判定条件

| 名前 | 定義 | 根拠 |
|---|---|---|
| `COARSE` | `(max-width:1023px) and (pointer:coarse)` | client.js `COARSE_QUERY` |
| `SAFE_AREA` | `(max-width:1023px) and (display-mode:standalone)` または `(max-width:1023px) and (display-mode:fullscreen)` | client.js `SAFE_AREA_QUERY` |
| frame | `[data-rightbar-col]` 要素の親（DSH AppFrame の grid 要素） | client.js `findFrame` |
| ドロワー状態（`drawerState`） | frame に `data-sidebar-drawer` が無ければ（frame 自体が無い場合を含む）`none`。あれば `data-sidebar-collapsed` が無いとき `open`、あるとき `closed`。DSH 本体は <768px（`SIDEBAR_DRAWER_BREAKPOINT`）でサイドバーをドロワーにするときだけこの属性を付ける | client.js `drawerState` |
| 右パネル展開 | `ctx.sidebarRight.isExpanded()` が true | client.js の `onTouchEnd`（スワイプの判定） |
| `REMOTE` | `location.hostname`（末尾ドットを除く）が `localhost`・`127.x.x.x`・`::1` のどれでもない（起動時に 1 回判定） | client.js `isLoopbackHost` |
| オーバーレイ | `document.body` の子要素で、computed `position` が `fixed` のもの（DSH のメニュー・モーダル・トースト） | client.js `tagOverlays` |

768–1023px は DSH 本体の狭幅挙動（<1024px でレール化し、トグルでオーバーレイ展開）に任せ、本プラグインはレイアウトを変えない。<768px のドロワーも本体の実装に任せる（§4）。

## 3. 依存する外部契約

本プラグインは、DSH の次の契約だけに依存する。ハッシュ化クラス名や内部ストアには依存しない（ADR-20261023-1720）。

| 契約 | 提供元（0.2.0-rc.2 で確認） | 用途 |
|---|---|---|
| `data-rightbar-col` 属性。親が frame であること | ui-layout `RightbarColumn` | frame の特定 |
| `data-sidebar-drawer`（<768px でサイドバーをドロワーにするとき frame に付く。DSH 0.2.2-rc.1 以降）と `data-sidebar-collapsed`（閉時のみ付く） | ui-layout `AppFrame`（0.3.0-rc.4 で確認） | ドロワーの有無と開閉の観測（読むだけ。§4） |
| `data-composer-input`（チャット入力欄の contenteditable）、`data-composer-card`（入力カード） | conversation `ComposerInput` / `InputBar`（同パッケージの `lib/client.js` 16563–16573 行、17444 行） | 自動フォーカス抑止の対象と「近辺」（§6.1）、Enter を改行にする対象（§6.2） |
| `data-composer-composing`（IME 変換中に入力欄へ付く）、Lexical が `beforeinput` の `insertLineBreak` で改行を挿入すること（`InputEvent` が `getTargetRanges` を持つ環境のみ登録） | conversation（同 `lib/client.js` 16660 行、5332–5339 行、5515–5516 行） | §6.2 |
| 入力補完の候補リストが `[role=listbox]` で、項目の強調中は `aria-activedescendant` を持つこと | ui-input-trigger `MenuView`（`lib/client.js` 1108–1110 行） | §6.2（候補の確定に Enter を譲る） |
| `ctx.layout.toggleSidebar()` | ui-layout `LayoutController`。<1024px では `narrowExpanded` を反転する | サイドバーの開閉の唯一の操作経路（スワイプ） |
| `ctx.sidebarRight.isExpanded()` / `toggleExpanded()` | ui-sidebar-right。`isExpanded` は画面上のサーフェスが無ければ false | 右パネルを畳む |
| `[data-row-key^="session:"][role=treeitem]`（セッション行）と、その子の順序 slot → title → time? → pin（`role=img`）? → rowActions?（「…」ボタンを含む最後の子） | ui-workspace `SessionNodeItem`（同パッケージの `lib/client.js` 1571–1684 行）。time と rowActions は blank 行に無い | §4.4 の行 CSS と dblclick 抑止。**子の順序は構造依存（○）**で、ハッシュ化クラス名は使わない |
| `section[data-sidebar-terminal]` | ui-sidebar-terminal（`client.terminal.js` 13288, 13334） | ターミナルの特定（§5.3）と、helper textarea の 16px の範囲（§6） |
| xterm.js 6.0.0 の公開 DOM クラス `.xterm` / `.xterm-helper-textarea` / `.xterm-scrollable-element`、helper textarea に font-size の指定が無いこと（`xterm.css` の規則は opacity・width・height など。`.root` の `font-size:13px` を継承する。本体の入力 16px の規則の対象外）、helper textarea の `readOnly`（`disableStdin`）、ピクセル単位の `wheel` でスクロールすること、`composed` でない `insertText` の `input` を keydown の有無に依らず送ること（`_inputEvent`、`client.terminal.js:532`） | ui-sidebar-terminal が同梱する xterm（ハッシュ化されないサードパーティのクラス。版の更新で変わりうる） | タップで focus、合成 wheel、iOS の文字入力の送り直し（§5.3） |
| `data-open-target`（ui-open-in-app の `OpenTargetButton` の外枠） | ui-open-in-app。セッションヘッダ・ファイルタブ・文書プレビュー・成果物カード・変更レビューで共通 | 非表示の対象（§6.3） |
| ショートカット処理が window の keydown（bubble）で走ること、`workspace.openLocal` の Web 既定が ⌘/Ctrl+Shift+O | dsh-client-shortcuts / ui-open-in-app | キーの遮断（§6.3） |
| frame（`.frame`）が `position:relative` で、ドロワー・マスクがその内側の絶対配置であること | ui-layout `AppFrame.module.css` の `.frame`・`.frame[data-sidebar-drawer] .sidebarCol`・`.drawerMask`（0.3.0-rc.4 で確認） | セーフエリアの padding（`#root`）の内側にドロワー・マスクが収まる前提（§6） |
| セッションを開く・作るときに本体がドロワーを閉じること | ui-workspace `navigation.ts` の `openSession` / `openWorkspace` → `replaceMain(…, 'reveal')` → `ctx.layout.selectPanel(null)`、ui-layout `stores.ts` の `selectPanel`（幅 <768px で `narrowExpanded = false`）。0.2.2-rc.5 から同じ | 本プラグインが閉じを持たない根拠（§4.4 `DelegatedSessionClose`） |
| `document.body` へ portal される固定オーバーレイ | ui-primitives `MenuSurface`、model-selection `ModelSelect`（`createPortal(..., document.body)`）、Modal、Toast（0.2.0-rc.2 で確認） | 座標系の補正対象（§6） |

不変条件 `SafeDegrade`（範囲限定）: `data-rightbar-col` が無くなって frame を特定できない場合、または frame に `data-sidebar-drawer` が付かない場合（0.2.1 以前・768px 以上）、`drawerState` は `none` となり、サイドバーを開閉する操作（スワイプ）は何もしない。
frame を特定できなくても、次の介入は残る。
- `#root` の高さ、セーフエリア（実測を含む）、viewport meta（frame に依存しない）
- ターミナルのタッチ（`[data-sidebar-terminal] .xterm` が無ければ何もしない）
- スワイプのうち右パネルを畳む操作（`isExpanded()` から判定）。frame 外起点を除外するガード（§5.1 `SwipeOnlyInsideFrame`）は、境界を決められないため掛けない

範囲（`data-sidebar-collapsed` 単独の変更）: `data-sidebar-drawer` が消えれば無動作へ劣化するが、`data-sidebar-drawer` が残ったまま `data-sidebar-collapsed` だけが改名・廃止された場合は、`drawerState` は常に `open` を返す。このとき閉時の左スワイプが `toggleSidebar()` を呼んで意図せずドロワーを開き、`DrawerShadowsRightPanel`（行 5a）により右パネルを左端起点の右スワイプで畳めなくなる（レイアウト自体は壊さない）。この 2 属性は本体の CSS が 1 組で使う（`.frame[data-sidebar-drawer]:not([data-sidebar-collapsed])`、`AppFrame.module.css`）ため、本体の更新ごとに組で確認する（§8）。補助条件（`aria-modal` など）は契約が増えるため足さない。

本プラグインは frame の子の順序・先頭要素に依存しない（0.3.0-rc.4 では drawer 時の先頭の子は本体のマスク `[data-sidebar-mask]` で、旧版の「先頭の子 = sidebarCol」は成り立たない。ADR-20261223-1900）。

セッション行の子の順序（§4.4）が変わった場合も同様に、別の子の `display` を固定しうる（誤作動）。属性 `data-row-key` / `role=treeitem` が無くなれば一致しなくなり、DSH 既定の hover 表示へ戻る（劣化）。

xterm がクラス名やスクロールの実装を変えた場合は、タップ・縦ドラッグが効かなくなる（xterm 6.1 以降で touch のスクロールが入ると二重にスクロールしうる）。

## 4. ドロワー（本体が提供する。本プラグインは持たない）

DSH 0.2.2-rc.1 以降は、本体がスマホ幅（<768px）のサイドバーを標準でドロワーにする（ADR-20261223-1900）。0.3.0-rc.4 の配布物で確認した本体の挙動:

| 機能 | 本体の実装 |
|---|---|
| ドロワー化・開閉アニメーション・reduced-motion | frame の `data-sidebar-drawer`、sidebarCol を `position:absolute`・`z-index:71`（ui-layout `AppFrame.module.css`）。閉時は `translateX(-100%)`・`visibility:hidden` |
| バックドロップ・外側タップで閉じる | frame の先頭の子 `[data-sidebar-mask]`（`z-index:70`、`aria-hidden`、開時だけ `pointer-events:auto`）の `onClick` |
| 開閉ボタン・見出しの席 | `shell.leading` スロット（`HeaderLeadingControls`）。`--dsh-frame-leading-clearance` も本体が定める |
| 背面の無効化 | 開時は centerCol・rightbarCol・bottomRow・leading を、閉時は sidebarCol を `inert` にする |
| Escape・フォーカス | sidebarCol が `role=dialog`（開時 `aria-modal=true`）で、`useModalLayer` が Escape で閉じ、フォーカスを戻す（ui-sidebar `SidebarRoot`） |
| 狭幅の列 | `computeColumns`: 幅 −400px が 300px 未満なら右の列を 0 にする。ドロワー時は frame が `overflow:clip` |
| セッションを開く・作るときの閉じ | ui-workspace `replaceMain(…, 'reveal')`（`openSession` / `openWorkspace`）が `ctx.layout.selectPanel(null)` を呼び、ui-layout の `selectPanel` が幅 <768px で `narrowExpanded` を false にする |
| 入力 16px | `@media (pointer:coarse)` で InputBar・Input・SearchField・ModelSelect 等が 16px を指定する。xterm の helper textarea は対象外（§6） |

本プラグインはこれらに CSS も DOM も書かない。次を廃止した（ADR-20261223-1900）: sidebarCol への `position:fixed` 等の規則、frame の列の上書き、`::after` のバックドロップ、FAB、`[data-side]` の非表示、`--dsh-frame-leading-clearance` の付与、sidebarCol の `inert`、Escape での閉じ、pointerdown での閉じ、セッション切替時の閉じ（`ctx.sessions` の購読）、`body[data-dsh-mobile-sidebar]` / `[data-dsh-mobile-right]`、汎用の入力 16px（ターミナルの helper textarea 1 要素だけは残す。§6）。

### 4.1 干渉しない（`NoInterferenceWithCore`）
frame の先頭の子（ドロワー時は本体のマスク）、sidebarCol、frame に、位置・サイズ・`z-index`・`transform`・`inert` などの規則・属性を書かない。旧版は frame の先頭の子要素を sidebarCol とみなして `position:fixed`・幅・`z-index:60` を当てたため、0.2.2-rc.1 以降ではその対象が本体のマスクになり、マスクの全面クリック受けが崩れていた。
本プラグインの注入 CSS は `#root` の追従（§6）、セーフエリア（§6）、セッション行（§4.4）、リモート接続（§6.3）、ターミナルの helper textarea の 16px（§6）だけを含む。

### 4.2 ドロワー状態の読み取り（`drawerState`）
ドロワーの有無と開閉は frame の属性を読むだけで判定する（§2）。MutationObserver は持たない。判定は呼ばれた時点（スワイプの確定時）の DOM による。

### 4.3 操作
サイドバーの開閉は `ctx.layout.toggleSidebar()` だけで行い、開閉状態は本プラグインが持たない。本プラグインが呼ぶのは、次の 2 系統（スワイプ 2 種）だけ。

| 入力 | 条件 | 結果 |
|---|---|---|
| 右スワイプ（§5.2 行 7） | `drawerState` が `closed` | トグル（開く） |
| 左スワイプ（§5.2 行 9） | `drawerState` が `open` | トグル（閉じる） |

マスクのタップ・Escape・開閉ボタンは本体が処理し、本プラグインは `pointerdown`・`keydown` を奪わない。

### 4.4 セッション行（T309）
DSH 0.2.0-rc.2 の行 CSS は `:hover` で「…」（rowActions）を表示し、時刻とピンを隠す（`@media (hover:hover)` で囲まれていない）。iOS WebKit は、タップで合成した `:hover` で表示が変わるとその回の click を配送しないとされ、行を開くのに 2 タップ要る原因と推定している（実機未確認。ADR-20261026-1745）。

| 介入 | 条件 | 内容 | 根拠 |
|---|---|---|---|
| 行の表示固定（CSS） | `COARSE` | 行の最後の子でボタンを含むもの（rowActions）を `display:inline-flex !important`、3 番目以降で最後でも `role=img` でもない子（time）を `display:inline !important`、`role=img` の子（ピン）を `display:inline-flex !important` にする | client.js の注入 CSS（`css`）の `COARSE_QUERY` の行ブロック |
| dblclick の抑止 | `COARSE`、target がセッション行内 | document の capture 段階で `preventDefault` と `stopPropagation`。DSH のタイトル `onDoubleClick`（改名ダイアログ）に届かない。改名は「…」メニューから行う | client.js `onDblClick` |

不変条件:
- `RowStableUnderHover`: `COARSE` では、セッション行の子の表示（「…」・時刻・ピン）が `:hover` の有無で変わらない。
- `NoRenameOnDoubleTap`: `COARSE` では、セッション行内の dblclick を DSH 本体へ届けない。fine pointer では従来どおり。
- `DelegatedSessionClose`（T856 R1）: セッションを開く・作るときのドロワーの閉じは本体が行う（§4 の表）。本プラグインは `ctx.sessions` を購読せず、切替のために `toggleSidebar()` を呼ばない。
  旧版（T309-C）は `ctx.sessions.list` の通知で閉じていたが、本体の `replaceMain` は新参照の retain（一覧の通知）の直後に `selectPanel(null)` を呼ぶため、通知の時点では frame の属性がまだ開のままで、本プラグインの `toggleSidebar()` と本体の閉じが二重になり、閉じたドロワーを開き直しうる。

### 4.5 右パネルからの戻り（issue #12、ADR-20261026-1800）
<768px の右パネルは 100vw の全画面になる（sidebar-right の `autoFullscreen`）。このとき本体の開閉ボタンは右パネルの背後にあるため、右パネルを畳む操作で戻る。
戻る手段は、右パネルの閉じるボタンと、左端（x ≤ 28）起点の右スワイプ（§5.2 行 5。`ctx.sidebarRight.toggleExpanded()`）。
旧版の FAB（`FabClearsHeader`・`FabHiddenWhileRightPanel`）と `body[data-dsh-mobile-right]` は廃止した（本体の開閉ボタンが見出しの席を持つため。§4）。
- 未確定: 全画面ルート（Plugins / Schedules など、`activePanelId !== null`）での本体の開閉ボタンと見出しの重なりは扱っていない。

## 5. スワイプ（`COARSE` のとき）

document 上の passive な `touchstart` / `touchend` / `touchcancel` で判定する。`preventDefault` は呼ばないため、ネイティブのスクロールを妨げない（ADR-20261023-1750）。

### 5.1 候補の確定（touchstart、client.js `onTouchStart`）
- 候補になるのは、`COARSE` かつ単指で、ピンチズーム中（`|visualViewport.scale − 1| > 0.01`、§6）でなく、`textarea,input,[contenteditable=true]` の外から始まり、`SwipeOnlyInsideFrame` を満たすタッチだけ。
- 不変条件 `SwipeOnlyInsideFrame`（KI-5）: frame があるとき、起点が frame 外（`document.body` へ portal されたモーダル・メニュー・トーストなど）のタッチは候補にしない。
  本体のマスク（ドロワー時の frame の子）は frame 内なので候補になる。frame が無いとき（§3 SafeDegrade）はこのガードを掛けない。
- 開始時に、起点座標、`edge = x ≤ 28`、横スクロール祖先の有無、全祖先が左端にあるか（`scrollLeft ≤ 0`）を記録する。
  横スクロール祖先とは、`scrollWidth > clientWidth+1` かつ `overflow-x` が `auto` / `scroll` の祖先要素を指す（body は含まない）。
- `touchcancel` が来たら候補を破棄する。
- 不変条件 `DropSwipeOnViewportChange`（T345）: 候補の確定後、`COARSE` の change、または幅が変わる `window` の `resize`（回転など。ドロワーの境界をまたぐ幅の変化を含む）が来たら候補を破棄する。
  開始時の座標・`edge`・横スクロール祖先は変化前のレイアウトで測ったものだから。幅の変わらない `resize`（§6 で本プラグインがキーボードの出入りごとに再送するもの）では破棄しない。
  （Idea from kuraneko1/dsh-mobile-maxxing 24e2e49, MIT。実装は独自）

### 5.2 判定（touchend、client.js `onTouchEnd`）
`dx`、`dy` は終了点と開始点の差で、途中の軌跡は見ない。上から順に評価し、最初に該当した行で決まる。

| # | 条件 | 結果 |
|---|---|---|
| 1 | 候補なし、または `changedTouches` が 1 本でない | 何もしない |
| 1a | 終了時にピンチズーム中 | 何もしない（ADR-20261026-1450） |
| 2 | 空でないテキスト選択がある | 何もしない |
| 3 | `|dx| < 60` または `|dx| < 2|dy|` | 何もしない |
| 4 | `dx > 0`、横スクロール祖先あり、かつ一部が左端にない | 何もしない |
| 5a | `dx > 0`、`drawerState` が `open` | 何もしない（ドロワーの背後は見えないため。ADR-20261024-0420） |
| 5 | `dx > 0`、右パネル展開中 | `edge` なら `toggleExpanded()`（チャットへ戻る）。`edge` でなければ何もしない |
| 6 | （欠番。旧「`x > innerWidth/2` なら何もしない」は ADR-20261026-1416 で廃止） | — |
| 7 | `dx > 0` | `drawerState` が `closed` ならトグル（開く）。それ以外は何もしない |
| 8 | `dx < 0`、横スクロール祖先あり | 何もしない |
| 9 | `dx < 0` | `drawerState` が `open` ならトグル（閉じる）。それ以外は何もしない |

名前付き不変条件（§8 のテストで検査する）:
- `OpenOnlyWhenClosedPhone`（名前は旧称）: サイドバーを開くのは、本体のドロワーがあり閉のとき（`drawerState` が `closed`）だけ。起点の x は問わない（ADR-20261026-1416）。
- `CollapseOnlyFromEdge`: 右パネルを畳むのは起点 `x ≤ 28` のときだけ。
- `RightPanelFirst`: 右パネル展開中の右スワイプは、サイドバーを開かない（表の行 5 で終わる。ADR-20261023-1750 の優先順位）。
- `DrawerShadowsRightPanel`: 本体のドロワーが開いている間、右スワイプは右パネルを畳まない（行 5a。ADR-20261024-0420）。
- `NoSwipeWhileZoomed`: 開始時か終了時のどちらかでピンチズーム中なら、スワイプとして扱わない（拡大画面の単指パンは閲覧操作であり、visual viewport のパンは横スクロール祖先ガードで検出できないため。§5.1・行 1a。ADR-20261026-1450）。

帰結として、768–1023px の coarse 端末（iPad 縦など）で有効なスワイプは、右パネルを畳む操作（行 5）だけになる。1024px 以上から始めたタッチはスワイプにならない（[KI-4](known-issues.md)）。`COARSE` は touchstart 時に、`drawerState` は touchend 時に検査する。その間に `COARSE` が変化するか、幅が変わったら（ドロワーの境界をまたぐ回転を含む）候補を破棄する（§5.1 `DropSwipeOnViewportChange`）。

起点の要素は frame 内に限る（§5.1 `SwipeOnlyInsideFrame`。KI-5 で変更）。

### 5.3 右パネルのターミナル（T311 / T343、ADR-20261026-1800・ADR-20261027-1400・ADR-20261027-1700・ADR-20261028-0330、client.js の「右パネルのターミナル」の 2 節。`TERMINAL_SELECTOR` 以降）
対象は `[data-sidebar-terminal] .xterm` 内から始まるタッチ。document の capture 段階の passive な `touchstart` / `touchend` / `touchcancel` で追跡する。
`touchmove` だけは、初めて触れた `.xterm` 要素に non-passive で付ける（文書全体のスクロールは妨げない。DOM から外れた要素からは次の touchstart（文書のどこでも）で外し、dispose で全部外す）。

- 追跡の開始: `COARSE` かつ単指で、ピンチズーム中でないこと。状態は `pending`（タップ候補）から始まる。
- `pending` で、移動が縦横とも 6px 以内なら何もしない。超えた最初の `touchmove` で、`|dy| ≤ |dx|`（横優位）なら追跡をやめ（§5 のスワイプ判定に任せる）、縦優位なら `scroll` へ移る。
  `scroll` へ移ったとき、§5 のスワイプ候補を捨てる（スクロールに使った操作は、終了時に曲がって横優位でもスワイプにしない）。
- 不変条件 `TerminalDragScrolls`: `scroll` の間の `touchmove` ごとに `preventDefault` し、前回からの縦の移動 Δy（±32px でクランプ）について、
  `deltaY = −Δy × 0.8`、`deltaMode = 0` の素の `Event("wheel")`（bubbles・cancelable）を `.xterm-scrollable-element`（無ければ `.xterm`）へ送る。
  0.8 は、xterm の `SmoothScrollableElement` がピクセル単位の deltaY を 40 で割って 50 倍する（1 wheel px = 1.25px）ため、指と表示の移動をそろえる値。
  2 本目の指が触れたとき、または途中でピンチズーム中になったときは追跡をやめる。
- 不変条件 `TerminalTapFocuses`: `pending` のまま終わり、単指で、開始から 500ms 以内、終了点が開始点から縦横 6px 以内、ズーム中でないタッチを「タップ」とし、
  その `touchend` の中で `textarea.xterm-helper-textarea` に `focus({preventScroll:true})` を同期的に呼ぶ。
  textarea が無い、`readOnly`（DSH が書込権限の無いときに付ける `disableStdin`）または `disabled` なら何もしない。
  すでにフォーカス済み（DSH の表示時 effect による focus で、キーボードが出ていない状態がありうる）なら、キーボード表示中（`visualViewport.height < innerHeight − 100`）は何もせず、それ以外は `blur()` してから focus し直す。
- 不変条件 `TerminalInputUntouched`: helper textarea を対象とする `keypress` / `keyup` / `beforeinput` / `composition*` と、keyCode 229 以外の `keydown` は、
  本プラグインのリスナーで `preventDefault` も伝播停止もしない（xterm 6.0.0 の入力経路。sidebar-terminal 0.2.0-rc.2 の `client.terminal.js:310`）。
  例外は `TerminalInputReachesOnce` の 3 つ（`COARSE` の keyCode 229 の `keydown` の伝播停止、消す文字がある修飾キーなしの keyCode 8 の `keydown` の伝播停止、`input` の送り直し）だけ。
  T344 の Enter 処理と T310 の focusin ガードは `[data-composer-input]` 内だけを対象にし、ターミナルには及ばない。
- 不変条件 `TerminalInputReachesOnce`（KI-12、ADR-20261027-1400・差分の起点は ADR-20261027-1700・Backspace は ADR-20261028-0330。ADR-20261027-0020 を置き換え）: `COARSE` で、`[data-sidebar-terminal] textarea.xterm-helper-textarea` について次のとおり扱う。
  状態は textarea ごとに持つ（変換中にターミナルが作り直されても次へ持ち越さない）。readOnly / disabled のときは何もしない。
  - 値を書き換えない: 本プラグインは textarea の値と選択範囲を変えない（例外は下の Backspace の写しだけで、確定の送信待ちを解く Backspace に限られる）。iOS のキーボード（特に marked text を使わない Gboard などのサードパーティ）は、
    カーソル前の値を変換の文脈に使い、候補の選択で読みを消して漢字を入れる。値を消したり巻き戻したりすると変換できない（2026-10-27 の実機報告。ADR-20261027-0020 版の欠陥）。
    値は xterm が Enter（CR）・Ctrl+C・blur・貼り付けで空にする（xterm 6.0.0 の挙動）。
  - keyCode 229 の `keydown` は document の capture で `stopImmediatePropagation` し、xterm に見せない（`preventDefault` はしない。読み取り専用では止めない）。xterm は 229 では
    差分検出（keydown の時点の値と `setTimeout(0)` 後の値の比較、同 `:1291-1326`）を予約し `_keyDownSeen` を立てる以外に何もしないので、文字はすべて次の `input` で送る。
  - Backspace（ADR-20261028-0330）: 修飾キー（Ctrl・Alt・Meta）なしの keyCode 8 の `keydown` は、まだ `defaultPrevented` でなく、変換中でも確定の送信待ちでもなく、
    先に控えた Backspace の写し（下）を済ませた後で消す文字がある（`selectionEnd > 0` または選択範囲がある）なら、document の capture で `stopImmediatePropagation` し、xterm に見せない（`preventDefault` はしない）。
    UA がネイティブに消し、その `deleteContentBackward` の `input` を下の差分の経路が DEL として送る。キーリピート（keyup の前に keydown が続く）も 1 回ずつ同じ。
    影と待ちの数はこの keydown では捨てない（xterm は値に触れず、何も送らない）。差分の起点の控えとして、この keydown の時点の値を `beforeinput` の時点の値の代わりに置く（`beforeinput` が来れば上書き）。
    それ以外の Backspace（消す文字が無い・変換中・送信待ち・修飾キー付き・読み取り専用・既に取り消し済み）は、従来どおり xterm が `keydown` で送る。
    根拠: 2026-10-28 の実機の記録（Gboard「ごきげん」→「ご機嫌」）で、Gboard は濁点の付け替えと変換の読みの削除に後方削除を使い、連続する削除の 1 回目だけが keyCode 8 の `keydown` になった。
    xterm がそれを `preventDefault` すると、その 1 文字だけ textarea から消えず（変換では「ごき機嫌」）、続くネイティブ削除は「keydown で送り済み」として送られなかった（端末「ごきげ機嫌」）。
  - 変換中（その textarea の `compositionstart` から `compositionend`）と確定の送信待ちは、xterm の CompositionHelper に任せる。
    この間の `insertText` の `input` は止めるだけで送らない（`isComposing:false` で来ても。xterm が値から確定文字と一緒に送る）。それ以外の `input` は通す。
    送信待ちは、`compositionend` から、その配送中に textarea へ足したリスナーが予約する 0ms timer まで（配送が途中で止まったときは次のタスクで解く）。
    そのリスナーは同じ配送のうち xterm のリスナーの後に呼ばれるので、timer は xterm の確定 timer より後に走る。ただし間に他の timer が入れば、その間の文字は落ちうる（近似）。
    待ちの間に 229・Shift・Ctrl・Alt・CapsLock 以外の keydown が来たら、xterm と同じく待ちを解く。古い確定の解除は新しい待ちを解かない（世代で区別）。
  - それ以外で、`inputType` が `insertText` / `insertReplacementText` / `deleteContentBackward` / `deleteWordBackward` / `deleteSoftLineBackward` / `deleteHardLineBackward` の `input` は、
    capture で `stopImmediatePropagation` し、起点の値と今の値の差を送る。差は、今のカーソル（`selectionEnd`）より後ろが前後で同じならそこを除き、
    残りの共通の先頭を除いて「消えた部分のコードポイント数だけ DEL（0x7f）＋ 入った文字列（改行は CR）」とする（サロゲートペアは割らない）。
    起点は「送信済みの影」（本プラグインが直前に差分を送った時点、または Backspace を写した時点の textarea の値）で、影が無ければ直前の `beforeinput`（またはネイティブに消させる Backspace の `keydown`）の時点の値（ADR-20261027-1700）。
    影は、229 以外の keydown・`compositionstart`・blur・`paste`（観察だけで止めない）・対象外の `inputType` の `input` で捨てる（xterm が値を変える・自分で送る）。また、`input` を待っている `beforeinput` が無いときに
    来た `beforeinput` の時点の値が影と違えば捨てる（値が編集の外で変わった）。待ちの数は、取り消された `beforeinput`（配送の後に window の bubble で `defaultPrevented` を見る）を数えず、
    値が空での後方削除（下の DEL を送る場合）も数えない。229 以外の keydown・`compositionstart`・blur・`paste`（xterm が値を空にする）で 0 に戻す。229 と時間では戻さない
    （削除の `beforeinput` と `input` の間に 229 が挟まる列や、`input` が別のタスクに遅れて来る列で、未送信の編集を編集外の変化と誤って DEL を落とすため）。
    制限: 取り消されず `input` も来ない `beforeinput`（上の場合以外）があると、次の 229 以外の keydown などまで編集外の変化を見分けられない（その間に値をスクリプトが変えると、余分な DEL・再送が出うる）。こうして、`beforeinput` と `input` が 1 対 1 に並ばない列（後方削除の `beforeinput` が先にまとめて来る、
    2 回目以降の削除に `beforeinput` が無い、`beforeinput` が 1 つも無い）でも、消えた数を数え落とさない。
    影も `beforeinput` も無いときは、`insertText` の `data` だけを送り（消えた選択範囲は分からない）、それ以外は xterm に任せる。
    送るときは、同じ文字列の `InputEvent("input", { bubbles: true, inputType: "insertText", data })`（`composed` なし）を同じ textarea へ送る。
    xterm は `composed` でない `insertText` を keydown の有無に依らず onData に送る（`_inputEvent`、`client.terminal.js:532`。keypress で送り済みなら捨てる）。
  - 直前の keydown（keyup・blur で失効）を xterm が `preventDefault` していて keyCode が 229 でないなら、その間の編集の `input` は送らない（xterm が keydown で送り済み。UA が preventDefault に従わず挿入も出した場合）。
  - 値が空（カーソルが先頭）の textarea で `deleteContentBackward` の `beforeinput` が来たら DEL を 1 つ送る（Enter の後の Backspace。消す文字が無いと UA が `input` を出さないことがあるため。
    xterm が keydown で送り済みなら送らない）。
  - Backspace の写し: xterm に任せた Backspace について、xterm が keyCode 8 の keydown で DEL を送って `preventDefault` した数（キーリピートを含む）だけ、keyup または別の keydown の時点で
    textarea のカーソル直前の文字（サロゲートペアは 2 単位で 1 文字）を消す。端末の行と textarea（変換の文脈）をそろえるため。
    変換中・送信待ち・修飾キー付き・選択範囲がある・読み取り専用・UA も値を変えた（最初の keydown の時点と値が違う）ときは消さない。
    ADR-20261028-0330 の後、写すのは確定の送信待ちを解いた Backspace（xterm が確定文字を送ってから DEL を送る）だけになる。ネイティブに消させる Backspace の keydown は、先に控えた写しを済ませる。
    （xterm は送った keydown の伝播を止めるので、配送の後に `defaultPrevented` を見る。blur では写さずに捨てる。xterm が blur で値を空にするため。）
  - 前方削除・貼り付け（xterm が `paste` で送る）・`insertCompositionText`・その他の `inputType` は介入しない。fine pointer（デスクトップ）では何もしない。
  - 前提と制限: 端末の行のカーソルは textarea の末尾（カーソル位置）に対応するとみなす。textarea 内でカーソルを動かした編集は、端末の行とずれる（DEL の数・位置が合わない）。
    xterm の 229 経路（差分検出）は使わない。textarea の値は Enter・blur まで伸び続ける（DSH の 1 行より長くなってもよい）。
  - 保証の範囲: 合成したイベント列（`test/terminal-input.test.mjs`。iOS の列は xterm.js issue #5835 の記録、Gboard 型の変換として「後方削除の繰り返し → insertText」と
    「読みの選択 → insertReplacementText」、`beforeinput` と `input` が 1 対 1 に並ばない後方削除の 4 列（2026-10-27 16:36 の実機「ごきげ機嫌」と一致する列を含む）、
    標準キーボード型の marked text、レビューで挙げた反例）で、各文字・DEL が onData に 1 回届くこと。
    実機の記録の再生（2026-10-28、Gboard「ごきげん」→「ご機嫌」、`test/fixtures/20261028-gboard-gokigen.json`）で、keyCode 8 の keydown が取り消されなければ UA がネイティブに 1 文字消す、
    というモデルを加えて、textarea と端末の行が「ご機嫌」でそろうこと（同じモデルを be2a06b に当てると、記録の値の推移を全イベントで再現する）。
    Gboard の内部状態（UITextDocumentProxy・未確定範囲）は再現できない。修正後も Gboard が同じ数を消す前提で、textarea と端末が一致し続けることまでを確かめる。
    iOS 標準キーボードの列と、修正後の Gboard の列は実機で確かめていない（推定は ADR-20261027-1400）。予測候補・自動修正・音声入力・ハードウェアキーボード付き iPad は未検証。
  - 根拠（xterm が捨てる列）: iOS の WebKit は、キーボードの入力メソッドが処理したキーの keydown を keyCode 229 にする。xterm の `_inputEvent` は、keydown から keyup までに来た
    `composed` な `input`（UA の input は常に `composed`）を捨てる。文字は差分検出にしか拾われず、値の更新がその timer より遅れると落ちる（ADR-20261027-0020 の出典）。
- 高さ合わせ（キーボード表示時）は追加しない。`#root` の追従（§6）で右パネルとターミナルのマウント要素が縮み、DSH の `ResizeObserver` → fit が走る前提（2026-11-16 に iPhone PWA で最下行が見えることを確認。ADR-20261026-1800）。
- mouse tracking を使うアプリでは、xterm がこの wheel をアプリへの入力に変える（デスクトップのホイールと同じ扱い）。

## 6. viewport・キーボード・セーフエリア

- **viewport meta**（ADR-20261026-1450、client.js の「viewport meta」の節）: `meta[name=viewport]` があれば、content を項目単位でマージする。meta が無い場合は新規作成しない。この書換は幅にもポインタにも依存しない。
  - 管理項目は `width=device-width`、`initial-scale=1`、`viewport-fit=cover`、`interactive-widget=resizes-content` の 4 つ。
    content を `,` または `;`（混在可）で項目に分け（前後の空白と空の項目は捨てる）、key（`=` の前、大文字小文字を区別しない）で照合する。
    管理項目は最初の出現位置で置き換え、同じ key の 2 つ目以降は消す。無ければ末尾へ足す。それ以外の項目は表記と順序を保つ。区切りは `, ` で書き出す。
  - DSH 0.2.0-rc.2 の既定（`width=device-width, initial-scale=1`、`dsh-web-frontend` の `dist/index.html`）からは
    `width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content` になる。
  - 不変条件 `PinchAllowed`: ズームを制限する項目（`maximum-scale` / `minimum-scale` / `user-scalable`）を足さない（KI-8）。ページ側に元からある場合は触らない。
  - dispose: content が本プラグインの書いた値のままなら、元の文字列をそのまま戻す（元に content 属性が無ければ属性を消す）。
    他者が書き換えていた場合は、その変更を保ち、本プラグインが書いた値のまま 1 つだけ残っている管理項目だけを元の値（元で重複していたら最後の値。元に無ければ削除）へ戻す。
    他者が値を変えた管理項目には触らない。
- **visualViewport 追従**（ADR-20261024-0450）: effect 登録直後に 1 回、その後は `visualViewport` の `resize`（キーボードの出入り）と `scroll`（パン）のたびに、`COARSE` なら次を設定する。
  - `--dsh-mobile-vvh` = `round(visualViewport.height)px`
  - `--dsh-mobile-vvtop` = `round(max(0, visualViewport.offsetTop))px`

  `COARSE` 下では `#root` を `position:fixed; left:0; right:0; top:var(--dsh-mobile-vvtop,0px); height:var(--dsh-mobile-vvh,100%)` とし、`html,body` を `overflow:hidden; overscroll-behavior:none` にする。
  変数が未設定の場合は、上端 0・高さ 100% にフォールバックする。ページ（window）はスクロールさせない。
  不変条件 `PinchFreezesRoot`（ADR-20261026-1450、KI-2）: `|visualViewport.scale − 1| > 0.01`（ピンチズーム中）の間は、変数の設定も下記の `resize` 再送も行わない（直前の値で据え置く。起動時に拡大中なら未設定のまま）。
  等倍へ戻った後の最初の `resize` / `scroll` で、その時点の値へ追従し直す（丸め値が変わっていれば再送する）。`scale` が数値でない実装は等倍として扱う。
  ズーム中にキーボードが出入りしても反映しない。等倍へ戻るまで `#root` は直前の高さ・上端のままになる。
  不変条件 `RootTracksVisualViewport`: `COARSE` かつ等倍の間に更新処理（起動時・resize・scroll）が走った直後は、`#root` が visual viewport の見えている範囲と（丸め誤差を除いて）重なる。遷移中、ピンチズーム中、KI-6 の経路では保証しない。
- **可視範囲の変化の通知**（ADR-20261024-1646）: `visualViewport` の `resize` / `scroll` で `--dsh-mobile-vvh` / `--dsh-mobile-vvtop` の**丸め値が変わったときだけ**、`window` へ `resize` を再送する（`COARSE` のみ。起動時の初期化では送らない）。
  body 直下のメニューは `window` の `scroll` / `resize` を再配置の契機にしているため（DSH 0.2.0-rc.2 の `ModelSelect.place()`）、キーボード表示後にトリガーが動いた分を置き直させる。
- **固定オーバーレイの座標補正**（ADR-20261024-1646）: `COARSE` のときに限り、`document.body` の子要素のうち computed `position` が `fixed` で、layout viewport 全体を覆わないものへ `data-dsh-mobile-overlay` を付ける（起動時・body の childList 変化時・`COARSE` の change 時。`COARSE` を外れたら外し、dispose でも外す）。`COARSE` のとき `[data-dsh-mobile-overlay]{translate:0 var(--dsh-mobile-vvtop,0px)}` を適用し、`#root` と同じ座標系へ寄せる。全画面レイヤ（`inset:0` の Modal 等）は対象外（キーボード時のずれは高さの問題で、平行移動では直らないため触らない）。
  位置プロパティ（`top` / `left`）は書き換えないため、DSH の配置計算（トリガーの rect と `offsetHeight`）には影響しない。対象は `#root` 以外。
  不変条件 `OverlaysShareRootFrame`: `COARSE` の間、オーバーレイは `#root` と同じ `offsetTop` の補正を受ける。offsetLeft（横方向）は補正しない。
  `COARSE` を外れたら `--dsh-mobile-vvh` / `--dsh-mobile-vvtop` を元の値へ戻し（元に無ければ外す。§7.1 `ConditionLossRestores`）、`COARSE` へ戻ったらその時点の値で付け直す（T342。[KI-6](known-issues.md) は解決）。付け直しでも、値が前回の再送時から変わっていれば `resize` を再送する。
- **入力 16px**: 本プラグインは汎用には指定しない。DSH 0.2.2 系以降は本体が `@media (pointer:coarse)` で InputBar・Input・SearchField・ModelSelect 等に指定する（§4）。meta でズームを制限しないため（`PinchAllowed`）、自動ズームの抑止は 16px の指定だけが担う（ADR-20261026-1450、ADR-20261223-1900）。本体の指定が無い入力欄が残る場合は本プラグインの対象外の不具合として扱う（実機未確認）。
- **ターミナルの helper textarea の 16px**（`TerminalHelperTextarea16px`、T856 R1）: `COARSE` のとき `[data-sidebar-terminal] textarea.xterm-helper-textarea{font-size:16px !important}` だけを注入 CSS に持つ。xterm.js 同梱のこの textarea は本体の 16px の規則の対象外で、DSH 0.3.0-rc.4（0.2.2-rc.5 も同じ）の sidebar-terminal は font-size を指定せず（`xterm.css` は opacity・width・height 等だけ、`.root` が `font-size:13px`）、本プラグインがタップで `focus()` する（§5.3）たびに iOS が自動ズームし、`PinchFreezesRoot`・`NoSwipeWhileZoomed` が連鎖するため。旧版は汎用の規則（textarea 全般）がこれを兼ねていた。対象は `[data-sidebar-terminal]` 内のこの 1 要素に限り、ほかの入力欄には触れない。本体が将来この textarea に 16px 以上を当てるなら撤去してよい（実機で自動ズームが起きないことを確認してから。§8）。
- **セーフエリア**（client.js の注入 CSS の `SAFE_AREA_QUERY` の規則）: `SAFE_AREA` のとき、`#root` の上下左右に `env(safe-area-inset-*)` の padding を付ける。0.3.0-rc.4 のドロワー・マスクは frame（`#root` の子）に対する絶対配置なので、この padding の内側に収まり、個別の inset は要らない。本体の `index.html` は `viewport-fit=cover` を持たないため、本プラグインの viewport meta（上記）が前提になる。frame（`.frame`）は `position:relative` なので（ui-layout `AppFrame.module.css`）、絶対配置のドロワー・マスクの基準は frame であり、`position:fixed` の `#root` の padding box ではない。裏返しとして、マスクの暗幕は padding の外側（セーフエリアの帯）には掛からない（見え方は実機未確認。§8）。
- **セーフエリアの実測**（T347、ADR-20261026-1800、client.js の `measureSafeArea`）: `env(safe-area-inset-*)` を padding に持つ不可視の probe 要素（`[data-dsh-mobile-safe-probe]`、0 サイズの fixed、`aria-hidden`）を body 直下に 1 つ置き、
  `SAFE_AREA` のとき computed の padding を `html` の `--dsh-mobile-safe-{top,right,bottom,left}`（px）に出す。`SAFE_AREA` 外では変数と下記の属性を外す。
  起動時と、`window` の `resize` / `orientationchange`、`visualViewport` の `resize`、`SAFE_AREA` の change で測り直す。probe はオーバーレイ補正（KI-10）の対象外。dispose で probe・変数・属性を外す。
  - native gap の判定: 次をすべて満たすとき `html[data-dsh-mobile-native-gap]` を付ける。`navigator.standalone === true`、縦向き（`innerHeight ≥ innerWidth`）、
    キーボードが閉じている（`visualViewport.height ≥ innerHeight − 100`）、`max(screen.width, screen.height) − innerHeight > 8`、実測の下端 inset > 0。
  - 不変条件 `NativeGapOptIn`: 属性の値は、localStorage の `dsh-mobile-ui:native-gap` が `on` のときだけ `on`、それ以外は `detected`。
    `#root` の `padding-bottom` を 0 にする（`!important`）のは `html[data-dsh-mobile-native-gap=on]` のときだけで、既定では表示を変えない。
    帯の位置（上か下か）が資料間で食い違い、実機で未確認のため（ADR-20261026-1800）。localStorage が使えない環境では常に `detected`。

### 6.1 入力欄の自動フォーカス（`COARSE`、T310、ADR-20261026-1745）
DSH 0.2.0-rc.2 の InputBar は、セッションの切替・ロック解除・editor の生成のたびに入力欄へ `focus()` する（conversation `lib/client.js` 17309–17316 行）。
iOS はユーザー操作の処理中の `focus()` でソフトキーボードを出すため、セッション行のタップで開くとキーボードが出る（推定）。

- document の capture 段階で `pointerdown` / `touchstart` / `keydown` を記録する。`pointerdown` / `touchstart` は target が `[data-composer-card]` か `[data-composer-input]` の中なら「近辺の押下中」として時刻を記録し、それ以外なら記録を消す。近辺の押下の終了（`pointerup` / `pointercancel` / `touchend` / `touchcancel`）で時刻を記録し直す。`keydown` は場所を問わず記録する（外付けキーボード）。
- `focusin`（capture）の target が `[data-composer-input]` の中で、`[role=dialog],[role=menu],[role=listbox],[aria-modal=true]` の中になく、近辺の押下中でも記録から 1.5 秒以内でもなければ、次のタスク（`setTimeout 0`）で、まだその入力欄にフォーカスがあり、その間にも記録が無く、撤去されていないときに `blur()` する（client.js `onFocusIn`）。

不変条件:
- `UserTapKeepsFocus`: 入力欄・入力カード（送信などのボタンを含む）で始まった押下の間と、その開始・終了から 1.5 秒以内のフォーカスは外さない（長押しで遅れて来るフォーカスも含む）。記録は focus より前に capture で行われ、本プラグインは focus を遅らせないので、タップした回のキーボードは出る（iOS の挙動は実機未確認）。
- `NoProgrammaticComposerFocus`: それ以外の入力欄へのフォーカス（セッション切替による自動フォーカス）は、次のタスクで外す。同期の `blur` はしない（DSH / Lexical の再フォーカスと再帰しうるため）。fine pointer では何もしない。dispose 後は予約済みの `blur` も実行しない。
- 1.5 秒は推定値。入力欄をタップしてから 1.5 秒以上たって DSH が focus する経路（遅いロック解除など）では外れうる。

### 6.2 Enter で改行（`COARSE`、T344、ADR-20261026-1745）
DSH 0.2.0-rc.2 の composer は修飾なしの Enter で送信し、Shift+Enter を Lexical の改行に任せる（conversation `lib/client.js` 16704–16716 行）。iOS のソフトキーボードでは Shift+Enter を入力できない。

- document の capture 段階の `keydown` で、次をすべて満たすときに `preventDefault` と `stopPropagation` をし、入力欄へ `beforeinput`（`inputType: "insertLineBreak"`、bubbles・cancelable）を送る（client.js `onEnterKeyDown`）。
  - `key === "Enter"`、`defaultPrevented` でない、Shift / Ctrl / Meta / Alt のいずれも押されていない
  - `isComposing` でも `keyCode === 229` でもなく、入力欄に `data-composer-composing` が無く、直前の `compositionend`（document の capture で記録）から 10ms を超えている（IME 変換中と確定直後。Safari は確定 Enter を `isComposing=false`・`keyCode=13` で送ることがあり、DSH 本体も同じ 10ms を変換の確定とみなす）
  - `COARSE`、`localStorage["dsh-mobile-ui:enterNewline"] !== "0"`（読めなければ有効）、`InputEvent` が `getTargetRanges` を持つ
  - target が `[data-composer-input]` の中で、`[role=dialog],[role=menu],[role=listbox],[aria-modal=true]` の中でない
  - 文書に `[role=listbox][aria-activedescendant]`（候補の強調中）が無い
- 送信は送信ボタンで行う。修飾キー付き（Shift+Enter の改行、Cmd/Ctrl+Enter）は DSH のまま。

不変条件:
- `EnterInsertsLineBreak`: 上の条件では、修飾なしの Enter で送信しない。改行の挿入は Lexical 自身が `beforeinput` を処理して行う（本プラグインは DOM を直接編集しない）。
- `EnterNewlineOptOut`: `localStorage["dsh-mobile-ui:enterNewline"] = "0"` で無効になる（次の keydown から反映）。切替 UI は未実装。
- §6 のキーボード追従（KI-9）とは独立する。改行は入力欄の高さを変えるだけで、visual viewport は動かさない（推定。実機未確認）。

### 6.3 リモート接続でホストの画面を使う操作（ADR-20261026-1750）

DSH はアプリ起動・Finder 表示・ネイティブのフォルダ選択を**ホスト（DSH を動かしている Mac）の画面**で実行する。
Tailscale Serve などで別端末から開くと、押しても手元では何も起きない。サーバは Serve の転送先 127.0.0.1 で bind するため、
DSH 側の判定（`dsh-host-directory-picker-auto` の bind 判定、open-in-app の可否）ではリモートと区別できない。

| 機能 | 対応 | 実装の場所 |
|---|---|---|
| Open In…（セッションヘッダ・ファイルタブ）、ファイルを既定アプリで開く・ファイルの場所を表示（文書プレビュー・成果物カード・変更レビュー） | `REMOTE` のとき `html[data-dsh-mobile-remote] [data-open-target]{display:none !important}` で非表示。代替は既存のアプリ内プレビュー（カード本体のタップで右パネルに開く） | 本プラグイン |
| ショートカット「Open locally」（⌘/Ctrl+Shift+O） | `REMOTE` のとき document の keydown（bubble）で `stopPropagation` し、DSH のショートカット処理へ届けない。`preventDefault` はしない | 本プラグイン |
| Workspace 追加（フォルダ選択） | プロファイルの `cordis.patch.yml` で `directory-picker`（auto）を無効化し、`dsh-host-directory-picker-browse` と `dsh-client-ui-directory-picker-browse` を直接載せる。アプリ内のフォルダ一覧ダイアログになり、スマホでも選択・新規作成できる。ローカル接続でも同じダイアログになる。プロファイルの patch は DSH が再起動なしで読み直すので、ページの再読込で反映される（2026-10-30 の観測、dsh-app-boot 0.2.0-rc.2） | プロファイル設定（README「Remote access: folder picker」） |

- 不変条件 `RemoteHidesHostOpeners`: `REMOTE` の間、`[data-open-target]` は表示されない。ループバックでは触らない。
- dispose で `data-dsh-mobile-remote` とキーのリスナーを外す（§7）。
- 制限: 利用者がショートカットの割当てを変えた場合は遮断できない（[KI-13](known-issues.md)）。

## 7. ライフサイクル

- すべての介入は 1 つの `ctx.effect` の中で登録する。dispose 時は登録と逆の順に撤去する（client.js の effect の戻り値）。撤去するのは、style タグ、meta の元値、CSS 変数、safe probe、html の属性、全リスナー、observer。
- `style[data-plugin-css="dsh-mobile-ui/override.css"]` が既にあれば、style タグを重ねて挿入しない。この場合、既存のタグは本 effect の撤去対象にならない。
- 撤去手段は、`cordis.patch.yml` の insert を削除することと、ページを再読込すること（README）。

### 7.1 DSH の要素へ書いた値の記録と復元（T342、ADR-20261105-2030）

DSH の要素（html）へ書く属性・inline style（CSS 変数を含む）は、effect ごとの記録係 `hooks`（client.js `createDomHooks`）を通して書く。
`hooks.set(el, kind, name, value)` は、その項目を初めて書く前の値を記録してから書く（`kind` は `attr` か `style`）。
`hooks.restore(el, kind?, name?)` は記録した項目を元の値（元に無ければ削除）へ戻し、記録から外す。`hooks.restoreAll()` は dispose の最後に残りを全部戻す（個々の disposer の取りこぼしを拾う）。

不変条件:
- `DisposeRestoresDom`: mount → 任意の操作（開閉・右パネル・キーボード・回転）→ dispose の後、html / body / frame / sidebarCol / meta と、mount 前から body 直下にあった要素の属性集合・inline style の宣言・`inert` は mount 前と同じになる（他者がその間に書き換えた項目は除く。下記 `ForeignWriteKept`）。
  mount 前に style 属性が無ければ属性を残さず、空の `style=""` があれば残す。frame の `data-sidebar-collapsed` は DSH の状態なので対象外。
- `ConditionLossRestores`: 条件を外れた介入は、その時点で元の値へ戻す。

  | 介入 | 条件 | 外れたとき |
  |---|---|---|
  | `--dsh-mobile-vvh` / `--dsh-mobile-vvtop` | `COARSE` | 元の値へ戻す（元に無ければ外す）。戻ったら今の値で付け直す |
  | `--dsh-mobile-safe-*`、`data-dsh-mobile-native-gap` | `SAFE_AREA`（印は §6 の判定も） | 元の値へ戻す（元に無ければ外す） |
  | `data-dsh-mobile-overlay` | `COARSE` | 外す（§6） |
  | `html[data-dsh-mobile-remote]` | `REMOTE`（起動時に 1 回判定） | dispose でだけ元の値へ戻す |

- `ForeignWriteKept`: 戻すのは、今の値が本プラグインの最後に書いた値のままの項目だけ。後から他者（DSH 本体・他プラグイン）が書き換えた項目は、その値を残す（viewport meta の項目単位マージ §6 と同じ考え方）。
  判定は値の一致による。他者が本プラグインと同じ値を書いた場合は区別できず、元の値へ戻す。style を一度も書いていない要素の style 属性には触れない。

`hooks` を通さないもの（理由は ADR-20261105-2030）:
- 本プラグインが作る要素（safe probe・style タグ）: 要素ごと取り除けば戻る。
- viewport meta: §6 の項目単位マージが記録と復元を自前で持つ（T346）。
- `data-dsh-mobile-overlay`: body 直下へ portal されるたびに作り直される要素に付ける印で、元の値は無い（DSH は同名の属性を使わない）。dispose と `COARSE` の喪失で `querySelectorAll` により全部外す。
- ターミナル（§5.3）: 書き換えるのは helper textarea の値と選択範囲だけで、これは端末への入力そのもの（戻す対象ではない）。リスナーは disposer で外す。
- frame の `--dsh-frame-leading-clearance`: 注入 CSS の規則で与え、要素には書かない（style タグを外せば消える）。

## 8. 検証状況

- **0.2.2-rc.1 以降の本体のドロワーに合わせた 2026-12-23 の整理（ADR-20261223-1900）は、自動テストと配布物のソース読解だけで、実ブラウザ・実機では未確認**。ドロワーの二重表示が解消したか、本体のドロワーでスワイプが効き、セッションを開く・作るときに本体が閉じるか、検索結果・fork 経由でセッションへ遷移するときも本体がドロワーを閉じるか、キーボード追従とセーフエリアが本体のレイアウトで崩れないか、ターミナルをタップしても iOS が自動ズームしないか（§6 `TerminalHelperTextarea16px`）、セーフエリアの帯（ノッチ・ホームインジケータ付近）で、ドロワーを開いたときの暗幕の端がどう見えるか（§6。frame が `position:relative` のため帯には掛からない見込み）を iPhone PWA（DSH 0.3.0-rc.4）で縦・横とも確認する。本体の更新ごとに、frame の `data-sidebar-drawer` と `data-sidebar-collapsed` の対（§3 SafeDegrade の範囲）と、ターミナルの helper textarea の font-size（本体が 16px 以上を当てたら §6 の規則を撤去できる）も確認する。以下の実機確認は、DSH 0.2.0-rc.2 での結果である。
- 実機（0.2.0-rc.2）: iPhone PWA で、レイアウト、ドロワー、キーボード、ズーム、スワイプ（ADR の検証欄）をユーザーが確認した。固定オーバーレイの座標補正（KI-10）も 2026-10-24 に確認した。リモート接続での Open 系の非表示とフォルダ選択（§6.3）は 2026-10-26 にユーザーが確認した。iPad と Android は未確認。
  ピンチズームの許可、`PinchFreezesRoot`、`NoSwipeWhileZoomed`（ADR-20261026-1450、KI-2・KI-8）は 2026-11-15 に iPhone PWA で確認した。
  §4.4 のセッション行、§6.1 の自動フォーカス抑止、§6.2 の Enter で改行（ADR-20261026-1745）は 2026-11-16 に iPhone PWA で確認した（fork 経路・iPad・無効化設定は未確認）。happy-dom ではキーボードの表示を検査できず、`focus()` / `blur()` と `activeElement` で検査している。§6.2 は keydown の抑止と `beforeinput` の送出までを検査し、Lexical が実際に改行を挿入するかは検査できない（happy-dom の `InputEvent` は `getTargetRanges` を持たないため、テストで補っている）。happy-dom は `(pointer:coarse)` と `:has()` を組み合わせた規則・`:hover`・iOS の click 抑止を再現できないため、CSS は文字列と、media を外した規則の当たり方で検査している。
- モデル検査: §5.2 の判定表を写した純粋関数で、同値類と境界の直積 2160 件を全列挙した。対象は `x ∈ {0,28,29,195,196}`（幅 390）、`dx ∈ {±59,±60}`、`dy ∈ {0,30,31}` と各状態フラグ。不変条件 3 件に反例は無かった（行 5a の追加前のモデル）。これは手で抽象化したモデルに対する結果であり、コードの証明ではない。スクリプトは `tmp/spec-review/swipe-enum.mjs` にあり、コミットしない。
- 自動テスト: `npm test`（node:test + happy-dom、ADR-20261024-0410、117 件。`test/client.test.mjs` 39 件、`test/chrome.test.mjs` 14 件、`test/terminal-input.test.mjs` 57 件、`test/hooks.test.mjs` 7 件（§7.1）。うち 2 件は条件付き skip）。各テストは名前の `[§n]` で本書の節に対応する。
  `test/terminal-input.test.mjs` は devDependency の `@xterm/xterm@6.0.0`（MIT）を happy-dom 上で動かし、onData に届く列を検査する。DSH 同梱の xterm と入力処理が同じことの照合は、
  DSH の配布物がある環境でだけ走る（無ければ skip。`DSH_SIDEBAR_TERMINAL_JS` で場所を指定できる）。iOS のイベント列は実機の記録（xterm.js issue #5835）を合成したもので、実機の時刻・順序の全部は再現しない。
  2026-10-28 の Gboard の記録は、そのまま再生する（再生モデルの確認テストは、Backspace をネイティブ削除にしない版でだけ走り、修正後の版では skip。`DSH_MOBILE_UI_CLIENT` で修正前の `lib/client.js` を指定して流す）。
  happy-dom で検査できないもの: カスタムプロパティの継承と実際の重なり、`env()` の値（probe の computed をスタブにする）、`display-mode`（規則の文字列で検査）、ソフトキーボードの表示、xterm 本体のスクロール。
  CI は `.github/workflows/test.yml`。手順は [development.md](development.md)。
- ADR-20261026-1800（§4.5・§5.3・§6 のセーフエリア実測）は 2026-11-16 に iPhone PWA で 1・2 と 3 の見た目（余白が二重でない）を確認した。3 のインスペクタでの値の記録、mouse tracking 中のドラッグ、iPad は未確認。確認項目（再確認の手順として残す）:
  1. （旧 FAB の項目。2026-12-23 に廃止）本体の開閉ボタンと会話タイトルが重ならないか、右パネル（全画面）を閉じるボタン・左端からの右スワイプで畳めるか（縦・横向き。DSH 0.3.0-rc.4 で未確認）。
  2. ターミナル（書込可能）をタップしてキーボードが出るか。Gboard と標準キーボードの両方で、英字・数字・空白・かな→漢字の変換と確定・Enter・Backspace が 1 回ずつ入るか。変換で読みが端末の行に残らないか（KI-12、ADR-20261027-1400・1700・20261028-0330）。
     濁点・半濁点・小書きを含む読み（例: 「ごきげん」→「ご機嫌」、「ぱぴぷ」、「きょう」→「今日」、「がっこう」→「学校」）を変換し、端末の行と（Enter 前の）入力が一致するか。Backspace の 1 回押しと長押し（リピート）で、消えた数だけ端末の行も消えるか。読み取り専用ではキーボードが出ないか。縦ドラッグでスクロールバックが指に追従するか。横の右スワイプ（左端起点）で右パネルが畳まれるか。キーボード表示中に最下行が見えるか（見えなければ高さ合わせを追加する）。
  3. Safari の Web インスペクタで `html` の `--dsh-mobile-safe-*` と `data-dsh-mobile-native-gap` の値、`screen.height` / `innerHeight` を記録する。`detected` のとき、下端の余白が二重に見えるか。
     二重なら `localStorage.setItem("dsh-mobile-ui:native-gap","on")` で再読込し、余白が消えてホームインジケータに入力欄が重ならないかを見る。

## 9. 既知の問題・未確定事項

2026-10-24 のレビューで挙げた確認質問 Q1–Q9 は、オーナーの回答に従って次のように扱う。未解決のものは
[known-issues.md](known-issues.md) が正本で、本書の記述は修正されるまで現行の挙動を表す。

| 旧 ID | 扱い |
|---|---|
| Q1, Q3, Q6, Q8 | 既知の問題として記録した（KI-1〜KI-3, KI-7） |
| Q2 | 意図しない挙動だったため修正した（§5.2 行 5a、ADR-20261024-0420） |
| Q4 | 検討中（KI-4。iPad 実機で未確認） |
| Q5 | 実機では「ピンチによる拡大縮小がそもそも効かない」と報告された（KI-8）。対応済み・実機確認待ち（ADR-20261026-1450） |
| Q7 | 既知の問題（KI-5） |
| Q9 | 影響の評価を記録した（KI-6） |
