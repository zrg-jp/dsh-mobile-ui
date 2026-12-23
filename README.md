# dsh-mobile-ui

Mobile / tablet **complement** for the [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) Web GUI, as a local client plugin. No rebuild of DSH required — register it in your profile's `cordis.patch.yml` and reload the page.

DSH Web GUI をスマホ・タブレットで使うときの、本体に無い部分を補うローカル client プラグイン。DSH 本体の再ビルドは不要で、profile の `cordis.patch.yml` に登録してページを再読み込みするだけで反映される。

## Role and target DSH version / 役割と対象バージョン

- **Target: DSH 0.2.2-rc.1 or later** (checked against the 0.2.2-rc.5 and 0.3.0-rc.4 distributions; 0.2.2-rc.1 itself not checked; not yet verified in a real browser or on a device). From 0.2.2-rc.1 the DSH core itself provides the narrow-screen drawer (<768px), its toggle button and backdrop, and 16px touch inputs, and it also closes the drawer when a session is opened or created, so this plugin **no longer ships** a drawer, hamburger button, backdrop, close-on-session-switch or general 16px rule (ADR-20261223-1900). The one 16px exception is the terminal's xterm helper textarea, which the core's rule does not reach. For DSH 0.2.1 or earlier, use an older revision of this repository (git history before that change).
- This plugin now covers only what the core does not: keyboard tracking, `viewport-fit` / safe-area, swipe gestures, touch terminal input, and a few touch-input fixes (listed below).

- **対象は DSH 0.2.2-rc.1 以降**（0.2.2-rc.5・0.3.0-rc.4 の配布物で確認。0.2.2-rc.1 自体は未確認。実ブラウザ・実機での確認はまだ）。0.2.2-rc.1 以降は本体がスマホ幅（<768px）のドロワー・開閉ボタン・バックドロップと、タッチ端末の入力 16px を標準で提供し、セッションを開く・作るときの閉じも本体が行うため、本プラグインはドロワー・ハンバーガー・バックドロップ・切替時の閉じ・汎用の 16px の規則を**持たない**（ADR-20261223-1900）。例外は、本体の 16px の規則が届かないターミナル（xterm）の helper textarea 1 要素だけ。DSH 0.2.1 以前では、この変更より前の版（git 履歴）を使う。
- 現在の役割は、本体に無いキーボード追従・`viewport-fit` とセーフエリア・スワイプ・ターミナルのタッチ入力と、いくつかのタッチ入力の補正に限る。

## Features / 機能

- **Swipe gestures** (needs the core drawer, i.e. <768px on DSH 0.2.2-rc.1+): right-swipe opens the sidebar drawer; right-swipe from the left edge collapses the right panel (diff viewer etc.) back to the chat; left-swipe closes the drawer. Guards against horizontal scrollers (allowed again once scrolled fully left), text selection, and edit areas. Passive listeners only — native scrolling is never blocked. The drawer itself (open button, backdrop, Escape) is the core's.
  スワイプ操作（本体のドロワーがある <768px）: 右スワイプでサイドバー（本体のドロワー）、左端からの右スワイプで右パネルから戻る、左スワイプで閉じる。ドロワー自体（開くボタン・バックドロップ・Escape）は本体の機能。
- **Keyboard tracking**: `visualViewport` tracking so the iOS keyboard does not cover the composer in PWA (standalone/fullscreen) mode. Tracking and swipe gestures pause while pinch-zoomed.
  PWA でキーボードが入力欄を覆う問題の補正（ピンチ中は追従を止める。ADR-20261026-1450）。
- **viewport meta**: merged per directive (`width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content`; other directives are kept, no zoom limit is added, so pinch-zoom stays available). The core's `index.html` has neither `viewport-fit` nor `interactive-widget`.
  viewport meta は項目単位でマージし、ズームは制限しない。本体の `index.html` には `viewport-fit` も `interactive-widget` も無い。
- **Portal overlays stay in view**: overlays portaled to `document.body` (the model picker, modals, toasts) are translated by the same visual-viewport offset as `#root`, so the iOS keyboard no longer pushes them off-screen.
  body 直下へ portal されるオーバーレイ（モデル選択メニュー等）も `#root` と同じ補正を受け、キーボード表示中も画面内に留まる（KI-10、ADR-20261024-1646）。
- **Safe-area padding** for notch / home-indicator in PWA display modes (the core has none).
  PWA の表示モードでのノッチ・ホームインジケータ用のセーフエリア padding（本体には無い）。
- **Touch fixes**: one-tap session rows, no auto-focus of the composer when opening a session, Enter inserts a newline on touch devices (the core closes the drawer when a session is opened).
  タッチ入力の補正: セッション行を 1 タップで開く、セッションを開いたときの入力欄への自動フォーカスの抑止、Enter で改行（セッションを開くときのドロワーの閉じは本体が行う）。
- **Terminal on touch**: tapping the right-panel terminal focuses xterm's input (shows the keyboard); a vertical drag scrolls the scrollback; iOS text input reaches xterm once; the terminal's helper textarea is kept at 16px on touch so focusing it does not auto-zoom.
  右パネルのターミナルはタップでキーボード、縦ドラッグでスクロール、iOS の文字入力を 1 回だけ届ける（T311 / T343 / KI-12）。タップで focus する helper textarea は、自動ズームを避けるため touch で 16px にする。

## Install / 導入

```sh
git clone https://github.com/zrg-jp/dsh-mobile-ui.git
ln -s "$(pwd)/dsh-mobile-ui" ~/.dsh/local-plugins/dsh-mobile-ui
```

Add to your DSH web profile patch layer (e.g. `~/.dsh/profiles/web/cordis.patch.yml`):

```yaml
- insert:
    - id: mobile-ui
      name: /Users/<you>/.dsh/local-plugins/dsh-mobile-ui/lib/index.js
```

Then reload the DSH web page on your device. To uninstall, remove the insert entry (and the symlink).

### Remote access: folder picker / リモート利用時のフォルダ選択

When you reach DSH from another device (e.g. Tailscale Serve), "Add workspace" opens a native chooser on the host's screen by default.
Pin the in-app browser instead, then reload the page — the profile patch is hot-reloaded, no DSH restart needed (docs/spec.md §6.3):

別端末（Tailscale Serve など）から使う場合、「Workspace 追加」は既定でホスト画面のフォルダ選択を開くため、手元では何も起きない。
次をプロファイルに足してページを再読込すると、アプリ内のフォルダ一覧ダイアログになる（プロファイルの patch は DSH が読み直すので、再起動は要らない）。

```yaml
- id: directory-picker
  disabled: true
- insert:
    - id: directory-picker-browse
      name: "@deepseek-ai/dsh-host-directory-picker-browse"
    - id: ui-directory-picker-browse
      name: "@deepseek-ai/dsh-client-ui-directory-picker-browse"
```

The plugin itself hides "Open In…" / "Show file location" when the page host is not loopback.
「Open In…」「ファイルの場所を表示」は、ページのホスト名がループバック以外ならプラグインが自動で隠す。

`package.json` の `"private": true` は npm への誤 publish を防ぐためのもので、GitHub 上での公開とは無関係。

## Design / 設計

The plugin never touches DSH's hashed CSS class names or internal stores, and it writes no layout rules for the drawer (it leaves the core's mask and sidebar column alone). It relies only on:

- stable `data-*` attributes (`data-rightbar-col`, `data-sidebar-drawer`, `data-sidebar-collapsed`, `data-composer-*`, `data-row-key`),
- public cross-plugin services: `ctx.layout` (sidebar toggle) and `ctx.sidebarRight` (right-panel expand state).

If a future DSH build changes these, the affected gesture or rule simply stops working and the stock layout remains — degradation is safe.

The current specification is [docs/spec.md](docs/spec.md); decision records live in [docs/adr/](docs/adr/) (both Japanese). Code comments reference them by number (e.g. `ADR-20261023-1720`).

ハッシュ化クラス名や内部ストアには依存せず、安定した data 属性と公開サービスだけを使う。ドロワーのレイアウト規則は書かない（本体のマスク・サイドバー列に触れない）。壊れた場合は該当の操作・規則が効かなくなるだけで、本体の表示は保たれる（安全側）。現在の仕様は [docs/spec.md](docs/spec.md)、設計判断の経緯は [docs/adr/](docs/adr/) を参照。

## Compatibility / 互換性

- Targets DSH **0.2.2-rc.1 or later** (web profile); DOM/CSS structure checked against 0.3.0-rc.4 (not yet verified in a real browser or on a device). Earlier history was developed against `@deepseek-ai/dsh-web-app` 0.2.0-rc.2 and the current code has no fallback for DSH versions without the core drawer.
  対象は DSH 0.2.2-rc.1 以降（web プロファイル）。DOM・CSS の構造は 0.3.0-rc.4 の配布物で確認した（実ブラウザ・実機では未確認）。0.2.0-rc.2 向けの履歴の版は git に残る。
- `:has()` requires iOS 15.4+ / modern browsers; older browsers keep the stock layout.
- Earlier versions added `maximum-scale=1`, and pinch-zoom was reported not to work in iPhone PWA mode. It is no longer added; the fix is awaiting confirmation on a device (see [known issues](docs/known-issues.md) KI-8). Primary targets are iPhone PWA and iPad.

## Development / 開発

`npm ci && npm test` runs the test suite (node:test + happy-dom). Branch flow, test harness and checklist: [docs/development.md](docs/development.md). Known issues: [docs/known-issues.md](docs/known-issues.md).

開発手順・ブランチ運用・テストは [docs/development.md](docs/development.md)、既知の問題は [docs/known-issues.md](docs/known-issues.md)。

## License

MIT. Third-party notices (including code adapted from [dsh-mobile-maxxing](https://github.com/kuraneko1/dsh-mobile-maxxing), MIT): [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

第三者ソフトウェアの表示（上流 dsh-mobile-maxxing から移植したコードの一覧とライセンス全文）は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照。
