# ドロワー・開閉ボタン・入力 16px を DSH 本体へ任せ、本プラグインを補完に絞る

- Status: proposed（自動テストと配布物のソース読解のみ。DSH 0.3.0-rc.4 の実ブラウザ・iPhone PWA では未確認。確認後に accepted へ）
- Date: 2026-12-23
- Level: 3
- Deciders: AI（Claude 系の実装担当）。オーナーの確認待ち
- Task: T856（DSH 系プラグインの棚卸し）
- 置き換える範囲: ADR-20261023-1720（ドロワー化の CSS 部分）、ADR-20261024-0420（ドロワー表示中の右スワイプ。判定条件だけ置き換え、挙動は維持）、ADR-20261026-1800 の FAB とヘッダの重なり（決定点 1・2）。いずれも本文は変えない（受理済み ADR は status 行以外を変えない）。

## Context

本プラグインは DSH 0.2.0-rc.2 向けに、<768px のサイドバーのドロワー化（`position:fixed` の CSS・FAB・`::after` のバックドロップ・Escape・inert）と入力 16px を自前で持っていた。
DSH 本体は 0.2.2-rc.1（2026-11-04）で同じ機能を標準で取り込み、0.3.0-rc.4 でも維持している（配布物 `dsh-client-ui-layout`・`dsh-client-ui-sidebar`・`dsh-client-ui-conversation` ほかで確認）。

- frame に `data-sidebar-drawer` を付け、先頭の子に全面マスク `[data-sidebar-mask]`（`z-index:70`、`onClick` で閉じる）を置き、sidebarCol を `position:absolute; z-index:71` にする。
- 開閉ボタンは `shell.leading` スロット、見出しの席の `--dsh-frame-leading-clearance` も本体が定める。
- sidebarCol は `role=dialog`・開時 `aria-modal=true` で、`useModalLayer` が Escape での閉じとフォーカス復帰を担う。開時は背面を、閉時は sidebarCol を `inert` にする。
- 入力 16px は `@media (pointer:coarse)` で InputBar・Input・SearchField・ModelSelect などが指定する。

このため旧実装は 3 つの問題を起こす（静的な読解による推定。実機では未確認）。

1. **干渉**: 旧 CSS は「frame の先頭の子 = sidebarCol」と仮定して `position:fixed`・幅 `min(85vw,300px)`・`z-index:60` を当てる。0.2.2-rc.1 以降は drawer 時の先頭の子が本体のマスクなので、マスクがこの規則の対象になり、全面クリック受けが崩れる。
2. **二重化**: 本体の開閉ボタン・マスクと、本プラグインの FAB・バックドロップが並ぶ。`--dsh-frame-leading-clearance` も二重に設定される。
3. **無駄な介入**: 入力 16px の `!important` と、sidebarCol への `inert` の書き込み（本体も書く）。

## 決定

本体が提供する部分を本プラグインから撤去し、本体に無い補完に絞る。

撤去: sidebarCol への CSS（`position:fixed` 等）、frame の列の上書き、`::after` のバックドロップ、FAB、`[data-side]` の非表示、`--dsh-frame-leading-clearance` の付与、sidebarCol の `inert`、Escape・pointerdown での閉じ、`body[data-dsh-mobile-sidebar]` / `[data-dsh-mobile-right]`、セッション切替時の閉じ（`closeDrawerOnSessionSwitch`。本体が閉じるため。下記）、汎用の入力 16px。

残す（本体に無いことを 0.3.0-rc.4 の配布物の検索で確認した）:
- キーボード追従（`visualViewport` → `#root`）と、portal されたオーバーレイの座標補正
- viewport meta の `viewport-fit=cover` / `interactive-widget=resizes-content`（本体の `index.html` は `width=device-width, initial-scale=1` のみ）
- PWA のセーフエリア padding と実測
- スワイプ（サイドバーの開閉・右パネルを畳む）、端末のタッチ・入力、セッション行の 1 タップ化、入力欄の自動フォーカス抑止、Enter で改行、リモート接続での操作の非表示
- ターミナルの helper textarea の 16px（`COARSE`、`[data-sidebar-terminal] textarea.xterm-helper-textarea` の 1 要素だけ。下記の根拠）

ドロワーの有無と開閉は frame の `data-sidebar-drawer` / `data-sidebar-collapsed` を読んで判定し（`drawerState`）、操作は `ctx.layout.toggleSidebar()` だけで行う。ドロワーが無い（0.2.1 以前・768px 以上・frame 無し）ときは、サイドバーを開閉するスワイプを何もしない。

### 決定の根拠（独立レビュー 1 回目の指摘の一次照合。T856 R1）

- **セッション切替時の閉じは撤去する（高 2）**: ui-workspace の `navigation.ts` は `openSession`（行のクリック等）と `openWorkspace`（新規作成）で `replaceMain(…, 'reveal')` を呼び、`reveal` は `ctx.layout.selectPanel(null)` を呼ぶ。ui-layout の `stores.ts` `selectPanel` は幅 <768px（`SIDEBAR_DRAWER_BREAKPOINT`）で `narrowExpanded = false` にする。つまり本体は切替・作成で自分でドロワーを閉じる（0.3.0-rc.4。0.2.2-rc.5 から同じ）。起動時の復元（`preserve`）は閉じないが、そのときドロワーは閉じている。旧 `closeDrawerOnSessionSwitch` は `replaceMain` の retain による一覧の通知で、frame の属性が再描画前でまだ開のうちに `toggleSidebar()` を呼ぶ。続く本体の閉じと二重になり、閉じたドロワーを開き直しうる（`selectPanel` は反転でなく false の設定。トグルが先に閉じていれば結果は閉、通知が `selectPanel` の後なら開き直す）。いずれにしても本体が閉じるので本プラグインの閉じは不要で、`ctx.sessions` の購読ごと撤去した。
- **ターミナルの helper textarea の 16px は残す（高 1）**: xterm.js 同梱の `textarea.xterm-helper-textarea` は本体の `@media (pointer:coarse)` の 16px の規則（InputBar・Input・SearchField・ModelSelect 等）の対象ではない。0.3.0-rc.4 の sidebar-terminal は `xterm.css`（`.xterm .xterm-helper-textarea` は opacity・z-index・width・height・position 等で font-size なし）と `terminal.module.css`（`.root` が `font-size:13px`）だけで、xterm 自身も textarea の `style` に font-size を書かない（left・top・width・height・lineHeight・zIndex のみ）。0.2.2-rc.5 でも同じ。textarea の UA 既定は 16px 未満で、本プラグインはタップで `focus()` する（spec §5.3）ため、`PinchAllowed`（meta でズームを抑止しない）と合わせて iOS の自動ズームが起き、`PinchFreezesRoot`・`NoSwipeWhileZoomed` が連鎖する。よってこの 1 要素に限り `COARSE` で `font-size:16px !important` を持つ。ほかの入力欄は本体が担う。
- **frame の `position:relative`（中 6）**: ui-layout `AppFrame.module.css` の `.frame` は `position:relative`、`.frame[data-sidebar-drawer] .sidebarCol` と `.drawerMask` は `position:absolute`。ドロワー・マスクの基準は frame で、`position:fixed` の `#root` の padding box を突き抜けない。裏返しに、マスクの暗幕は `#root` の padding（セーフエリアの帯）には掛からない見込みで、実機の確認項目に加えた。
- **`data-sidebar-collapsed` 単独の変更（中 4）**: 見送りでなく仕様の範囲として明記した（spec §3 SafeDegrade）。`data-sidebar-drawer` が消えれば無動作に劣化するが、`data-sidebar-collapsed` だけが改名・廃止された場合は `drawerState` が常に `open` になり、閉時の左スワイプが意図せず開き、右パネルを畳む右スワイプが封じられる。2 属性は本体の CSS が 1 組で使うため、本体更新ごとに組で確認する。補助条件（`aria-modal` 等）は契約が増えるため足さない。

## 検討した代替案

- **旧実装を維持し、先頭の子の指定だけ直す（`:not([data-sidebar-mask])` 等）**: 本体の機能との二重化が残り、本体の CSS 変更のたびに衝突する。却下。
- **本体のドロワーが無い版（0.2.0 系・0.2.1 系）向けに旧実装を残す**: 条件分岐が増え、検査できない経路を抱える。0.2.1 系以前の本体はドロワーを持たないが、対象を 0.2.2-rc.1 以降とする。却下。旧版が要るなら git の履歴（本変更の前の commit）を使う。
- **狭幅の列の上書き（`grid-template-columns`）だけ残す**: 0.3.0-rc.4 の `computeColumns` は幅 −400px が 300px 未満なら右の列を 0 にし、ドロワー時の frame は `overflow:clip` なので、<700px の横はみ出しは起きない（静的な読解）。700–767px は幅が 700 以上あり center 最小 400px と右 300px が収まる。残す理由が無いため撤去する。
- **ターミナルの touch・viewport 補完なども本体へ任せる**: 本体に無い（`visualViewport`・`safe-area`・`interactive-widget`・touch スクロールはサードパーティ同梱コードと座標補正を除き未実装）。却下。

## 結果

- `lib/client.js` は約 200 行減り、本体の DOM 構造（frame の先頭の子の順序）に依存しなくなる。
- 本体が `data-sidebar-drawer` を変えても、サイドバーを開閉するスワイプが効かなくなるだけで、レイアウトは壊さない（安全側への劣化）。`data-sidebar-drawer` が残り `data-sidebar-collapsed` だけが変わった場合は安全側にならず、開閉の反転と右パネルのスワイプ封じが起きる（上記、spec §3）。
- 旧版の KI-1・KI-3・KI-7・KI-11 は実装ごと無くなる（known-issues に「廃止」と記す）。
- 本体の入力 16px の指定が無い入力欄が残ると、iOS のフォーカスで自動ズームが起きる。ターミナルの helper textarea を除き、本プラグインの規則では補わない（`PinchAllowed` のため meta でも抑止しない）。ほかの入力欄（改名ダイアログ・設定画面等）は本体の規則の網羅を配布物で全件は確認していないため、実機で確認し、漏れがあれば本体へ報告するか限定して補う。

## 検証

- 自動テスト 117 件（うち 2 件は条件付き skip）が通る。回帰の `DelegatedToCore`・`NoInterferenceWithCore`・`NeedsCoreDrawer` は、変更前の `lib/client.js` を `DSH_MOBILE_UI_CLIENT` で流すと赤になる（5 件失敗）ことを確認した。ハーネスは 0.3.0-rc.4 の DOM 形（frame の先頭に `[data-sidebar-mask]`、sidebarCol の inert・dialog の aria-modal・背面の inert）で組み直した。
- 独立レビュー 1 回目（T856 R1）の対応で追加・変更した回帰（`DelegatedSessionClose`・`TerminalHelperTextarea16px`・強化した `DelegatedToCore`・`NoInterferenceWithCore`）は、1 回目の staged 版の `lib/client.js` で流すと赤になる（`DelegatedToCore`・`DelegatedSessionClose`・`TerminalHelperTextarea16px` の 3 件）。`NoInterferenceWithCore` は、適用時に本体の要素へ属性を足す変異と、開時だけ効く CSS（media を外して評価）を足す変異の両方で赤になることを確認した。
- 未確認（実機・実ブラウザ）: 二重表示の解消、本体のドロワーでのスワイプ・切替時の閉じ（本体）、キーボード追従とセーフエリアが本体のレイアウトで崩れないこと、入力 16px が全入力欄で効くこと（ターミナルの helper textarea を含む）、ドロワー開時の暗幕とセーフエリアの帯の見え方、`0.2.2-rc.1` 自体での挙動（配布物が手元に無く、`0.2.2-rc.5` 以降で確認）。確認したら本 ADR を accepted にし、spec.md §8 に記録する。
- 出典（DSH 本体）: `@deepseek-ai/dsh-client-ui-layout` 0.3.0-rc.4 の `src/client/AppFrame.tsx`・`AppFrame.module.css`・`columns.ts`・`stores.ts`、`dsh-client-ui-sidebar` の `SidebarRoot.tsx`、`dsh-client-ui-sidebar-right` の `service.ts`、`dsh-client-ui-workspace` の `src/client/navigation.ts`（`openSession`・`openWorkspace`・`replaceMain`）、`dsh-client-ui-sidebar-terminal` の `lib/client.terminal.js`（`xterm.css` の文字列）・`src/client/terminal.module.css`。`0.2.2-rc.5`・`0.3.0-rc.1`・`0.3.0-rc.2` の同じファイルも読み、上記の点は同じだった。
