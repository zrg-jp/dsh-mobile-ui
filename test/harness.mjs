// lib/client.js を happy-dom 上で読み込み、DSH の ModuleLoader / ctx を最小限で偽装する試験用ハーネス。
// 方式の比較は docs/adr/20261024-0410-dsh-mobile-ui-test-harness.md を参照（ADR-20261024-0410）。
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";

// DSH_MOBILE_UI_CLIENT: 変異テスト（壊した版で赤になるかの確認）用に読込元を差し替える。
const source = readFileSync(process.env.DSH_MOBILE_UI_CLIENT ?? new URL("../lib/client.js", import.meta.url), "utf8");

/**
 * DSH AppFrame の DOM 形（frame > [mask?], sidebarCol, centerCol, rightbarCol）を再現する。
 * 実物は 0.3.0-rc.4 の dsh-client-ui-layout AppFrame（docs/spec.md §3）。ドロワー幅（<768px）の間は、
 * frame が data-sidebar-drawer を持ち、先頭に本体のマスク（data-sidebar-mask）が入る。
 * 旧版（0.2.0-rc.2）の形は drawer:false（frame に属性もマスクも無い）で再現する。
 */
const frameHtml = (drawer) => `<div id="root"><div id="frame" data-sidebar-collapsed${drawer ? " data-sidebar-drawer" : ""}>
${drawer ? '<div id="mask" data-sidebar-mask aria-hidden="true"></div>\n' : ""}<div id="side"${drawer ? " inert" : ""}><div id="dialog"${drawer ? ' role="dialog"' : ""}><button id="side-btn">s</button></div></div>
<div id="center"><p id="msg">hello</p><div id="hscroll" style="overflow-x:auto;width:100px"><div style="width:400px">wide</div></div><textarea id="ta"></textarea></div>
<div data-rightbar-col id="right"></div>
<div data-side="sidebar" id="handle"></div>
</div></div>`;

/**
 * 本体のドロワーが frame の状態から付ける属性（0.3.0-rc.4 の AppFrame.tsx・SidebarRoot.tsx）を、frame の
 * data-sidebar-drawer / data-sidebar-collapsed に合わせて再現する。本プラグインが書く値ではない（試験は「本プラグインが
 * 足していない」ことをこの値との一致で確かめる）。閉時は sidebarCol（#side）が inert、開時は dialog（#dialog）が
 * aria-modal=true で、背面（#center・#right）が inert。
 */
const syncCoreDrawerAttrs = (document) => {
	const frame = document.getElementById("frame");
	if (frame === null) return;
	const drawer = frame.hasAttribute("data-sidebar-drawer");
	const open = drawer && !frame.hasAttribute("data-sidebar-collapsed");
	const set = (id, name, on, value = "") => {
		const el = document.getElementById(id);
		if (el === null) return;
		if (on) el.setAttribute(name, value);
		else el.removeAttribute(name);
	};
	set("side", "inert", drawer && !open);
	set("dialog", "role", drawer, "dialog");
	set("dialog", "aria-modal", open, "true");
	set("center", "inert", open);
	set("right", "inert", open);
};

/** 本体がドロワーを使う幅（SIDEBAR_DRAWER_BREAKPOINT = 768 未満）。 */
const DRAWER_MAX_WIDTH = 767;

/**
 * @param {object} opt
 * @param {number} [opt.width=390] innerWidth
 * @param {boolean} [opt.coarse=true] (pointer:coarse) の真偽
 * @param {boolean} [opt.withFrame=true] AppFrame を描画するか
 * @param {boolean} [opt.drawer] 本体のドロワー表示（frame[data-sidebar-drawer] とマスク）にするか。既定は width ≤ 767。幅の変化（setViewport）には追従する
 * @param {boolean} [opt.reducedMotion=false] prefers-reduced-motion:reduce を CSS の media で一致させるか
 * @param {string} [opt.url="http://localhost/"] ページの URL（リモート接続の判定に使う。spec §6.3）
 * @param {string} [opt.body=""] AppFrame の後に body 直下へ足す HTML
 * @param {(env: {window: any, document: any}) => void} [opt.beforeApply] プラグイン適用の直前に呼ぶ（mount 前の DOM の記録・加工。spec §7）
 */
export function mount({ width = 390, height = 800, coarse = true, withFrame = true, drawer = undefined, reducedMotion = false, viewport = "width=device-width, initial-scale=1", scale = 1, displayMode = "browser", standalone = undefined, screenSize = null, safeInsets = null, storage = {}, terminal = false, rightExpanded = false, url = "http://localhost/", body = "", beforeApply = null } = {}) {
	// prefers-reduced-motion は happy-dom の device 設定で CSS のカスケードに反映される（20.14.6 で確認）。
	const window = new Window({ width, height, url, settings: { device: { prefersReducedMotion: reducedMotion ? "reduce" : "no-preference" } } });
	const document = window.document;
	// viewport: 起動前の meta content（既定は DSH 0.2.0-rc.2 の dist/index.html と同じ値）。null なら content 属性なし。
	const drawerFixed = drawer !== undefined;
	const drawerMode = drawerFixed ? drawer : width <= DRAWER_MAX_WIDTH;
	const metaAttr = viewport === null ? "" : ` content="${viewport}"`;
	document.write(`<!doctype html><html><head><meta name="viewport"${metaAttr}></head><body>${withFrame ? frameHtml(drawerMode) : '<div id="root"></div>'}${body}</body></html>`);
	// terminal: 右パネルの sidebar-terminal（0.2.0-rc.2）が描く xterm 6.0 の DOM の要点を rightbarCol に置く。
	if (terminal && withFrame) {
		document.getElementById("right").innerHTML = `<section data-sidebar-terminal><div class="screen"><div class="terminal xterm" id="xterm">
<div class="xterm-scrollable-element" id="xscroll"><div class="xterm-screen" id="xscreen"><div class="xterm-helpers"><textarea class="xterm-helper-textarea" id="xinput"></textarea></div><div class="xterm-rows" id="xrows">$</div></div></div>
</div></div></section>`;
	}

	if (rightExpanded && withFrame) document.getElementById("right").setAttribute("data-sidebar-right-open", "");

	// happy-dom の matchMedia は pointer・display-mode を評価しないため、幅・coarse・表示モードを明示的に解く置換を入れる。
	// カンマ区切り（OR）は各項を解いて論理和を取る。
	const media = new Map();
	const state = { width, coarse, displayMode };
	const evaluateOne = (q) => {
		const max = /max-width:\s*(\d+)px/.exec(q);
		if (max && !(state.width <= Number(max[1]))) return false;
		if (q.includes("pointer:coarse") && !state.coarse) return false;
		const mode = /display-mode:\s*([a-z-]+)/.exec(q);
		if (mode && mode[1] !== state.displayMode) return false;
		return true;
	};
	const evaluate = (q) => q.split(",").some(evaluateOne);
	// iOS 固有の値（navigator.standalone、screen の寸法）と localStorage の偽装。
	if (standalone !== undefined) Object.defineProperty(window.navigator, "standalone", { value: standalone, configurable: true });
	if (screenSize !== null) Object.defineProperty(window, "screen", { value: { width: screenSize[0], height: screenSize[1] }, configurable: true });
	for (const [k, v] of Object.entries(storage)) window.localStorage.setItem(k, v);
	// env(safe-area-inset-*) は happy-dom では解けないので、probe 要素の computed padding を差し替える。
	const realGetComputedStyle = window.getComputedStyle.bind(window);
	const insets = { top: 0, right: 0, bottom: 0, left: 0, ...(safeInsets ?? {}) };
	const getComputedStyleStub = (el, ...rest) => {
		const style = realGetComputedStyle(el, ...rest);
		if (safeInsets === null || !el.hasAttribute?.("data-dsh-mobile-safe-probe")) return style;
		// padding 以外（position 等）は実物のまま返す。
		const getPropertyValue = (name) => { const m = /^padding-(top|right|bottom|left)$/.exec(name); return m ? `${insets[m[1]]}px` : style.getPropertyValue(name); };
		return new Proxy(style, { get: (target, key) => (key === "getPropertyValue" ? getPropertyValue : Reflect.get(target, key)) });
	};
	window.matchMedia = (q) => {
		if (!media.has(q)) {
			const listeners = new Set();
			media.set(q, {
				get matches() { return evaluate(q); },
				media: q,
				addEventListener: (_t, f) => listeners.add(f),
				removeEventListener: (_t, f) => listeners.delete(f),
				listeners
			});
		}
		return media.get(q);
	};
	const syncDrawerDom = (on) => {
		const frame = document.getElementById("frame");
		if (frame === null) return;
		const mask = document.getElementById("mask");
		if (on) {
			frame.setAttribute("data-sidebar-drawer", "");
			if (mask === null) {
				const el = document.createElement("div");
				el.id = "mask";
				el.setAttribute("data-sidebar-mask", "");
				el.setAttribute("aria-hidden", "true");
				frame.prepend(el);
			}
		} else {
			frame.removeAttribute("data-sidebar-drawer");
			mask?.remove();
		}
		syncCoreDrawerAttrs(document);
	};
	// 実ブラウザと同じく、matches が実際に変わった media だけに change を通知する。
	const setViewport = (next) => {
		const before = new Map([...media].map(([q, m]) => [q, m.matches]));
		Object.assign(state, next);
		if (next.width !== undefined) window.happyDOM.setViewport({ width: next.width });
		// 本体は幅がドロワーの境界をまたぐと frame の data-sidebar-drawer とマスクを出し入れする。
		if (next.width !== undefined && !drawerFixed) syncDrawerDom(next.width <= DRAWER_MAX_WIDTH);
		for (const [q, m] of media) if (m.matches !== before.get(q)) for (const f of m.listeners) f({ matches: m.matches });
	};

	// visualViewport は happy-dom に無いので、resize を発火できる簡易版を置く。
	const vvTarget = new window.EventTarget();
	// scale はピンチズームの倍率（KI-2）。
	const visualViewport = Object.assign(vvTarget, { height, offsetTop: 0, scale });
	window.visualViewport = visualViewport;

	// プラグイン適用前に window の resize を数える（KI-10: 起動時に送らないことの検査に要る）。
	let windowResizes = 0;
	window.addEventListener("resize", () => { windowResizes++; });

	// 公開サービスの偽装: toggleSidebar は AppFrame の data-sidebar-collapsed を反転する
	// （<1024px の narrowExpanded 反転に相当）。呼出回数も記録する。
	const calls = { toggleSidebar: 0, toggleExpanded: 0 };

	const ctx = {
		layout: {
			toggleSidebar() {
				calls.toggleSidebar++;
				const frame = document.getElementById("frame");
				if (frame === null) return;
				if (frame.hasAttribute("data-sidebar-collapsed")) frame.removeAttribute("data-sidebar-collapsed");
				else frame.setAttribute("data-sidebar-collapsed", "");
				syncCoreDrawerAttrs(document);
			}
		},
		sidebarRight: {
			isExpanded: () => rightExpanded,
			toggleExpanded() { calls.toggleExpanded++; rightExpanded = !rightExpanded; }
		},
		effects: [],
		effect(fn) { this.effects.push(fn()); },
		// cordis の ctx.inject 相当: 名前のサービスが全部あるときだけ callback を呼ぶ（任意依存）。
		// 子 scope の effect も同じ effects に積み、dispose で一緒に撤去する。
		inject(names, callback) {
			if (!names.every((name) => services[name] !== undefined)) return;
			const scope = { ...services, effect: (fn) => { ctx.effects.push(fn()); } };
			callback(scope);
		}
	};
	// 本体の ctx.sessions（ISessions.list の最小形: getSnapshot / subscribe）。本プラグインは使わない（ADR-20261223-1900）。
	// 購読が残っていないこと（sessionListeners() === 0）を試験が確かめる。
	const services = {
		sessions: {
			list: {
				getSnapshot: () => sessionList.snapshot,
				subscribe: (fn) => { sessionList.listeners.add(fn); return () => sessionList.listeners.delete(fn); }
			}
		}
	};
	const sessionList = { snapshot: { byId: {} }, listeners: new Set() };
	/** mainView で retain されているセッション id を指定して通知する（DSH の replaceMain は一瞬 2 件になる）。 */
	const setMainSessions = (ids, others = []) => {
		const byId = {};
		for (const id of others) byId[id] = { id, retainedBy: {} };
		for (const id of ids) byId[id] = { id, retainedBy: { mainView: 1 } };
		sessionList.snapshot = { byId };
		for (const fn of [...sessionList.listeners]) fn();
	};

	/**
	 * 本体の「セッションを開く」（0.3.0-rc.4 の ui-workspace navigation.ts の openSession / openWorkspace → replaceMain('reveal')）。
	 * 新参照を retain（一覧の通知）してから layout.selectPanel(null) を呼び、幅 < 768 なら narrowExpanded を false にする。
	 * ストアの更新は同期だが frame の属性は React の再描画で後から変わるので、閉の DOM 反映は次のタスクにする。
	 */
	const openSessionInCore = (id) => {
		setMainSessions([id]);
		const frame = document.getElementById("frame");
		if (frame === null || !frame.hasAttribute("data-sidebar-drawer")) return;
		setTimeout(() => {
			frame.setAttribute("data-sidebar-collapsed", "");
			syncCoreDrawerAttrs(document);
		}, 0);
	};

	let plugin = null;
	window.__ModuleLoader__ = { load: ({ factory }) => { plugin = factory(() => { throw new Error("require unused"); }); } };
	// client.js は window のグローバル名を素で参照するため、必要なものを引数として束縛して評価する。
	const globals = ["window", "document", "getComputedStyle", "MutationObserver", "Node", "Element"];
	new Function(...globals, source)(window, document, getComputedStyleStub, window.MutationObserver, window.Node, window.Element);
	beforeApply?.({ window, document });
	plugin.apply(ctx);

	const flush = () => new Promise((r) => setTimeout(r, 0));
	const dispose = () => { for (const d of ctx.effects.splice(0)) d?.(); };
	return {
		window, document, ctx, calls, flush, dispose, setViewport, visualViewport, setMainSessions, openSessionInCore,
		sessionListeners: () => sessionList.listeners.size,
		resizeCount: () => windowResizes,
		setRightExpanded: (v) => { rightExpanded = v; },
		/** 右パネルの展開を、DSH と同じく DOM 属性の変化（data-sidebar-right-open）つきで切り替える。 */
		setRightPanel: (v) => {
			rightExpanded = v;
			const right = document.getElementById("right");
			if (v) right?.setAttribute("data-sidebar-right-open", "");
			else right?.removeAttribute("data-sidebar-right-open");
		},
		setInsets: (next) => { Object.assign(insets, next); },
		// DSH の Modal 相当（createPortal(..., document.body) される全画面の前面レイヤ）を body 直下に足し、
		// その中の要素（タッチの起点）を返す。
		addPortal: () => {
			const layer = document.createElement("div");
			layer.setAttribute("role", "dialog");
			layer.setAttribute("aria-modal", "true");
			layer.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;";
			layer.innerHTML = "<p>modal</p>";
			document.body.append(layer);
			return layer.firstElementChild;
		},
		el: (id) => document.getElementById(id),
		close: () => { dispose(); window.happyDOM.close(); }
	};
}

/** 単指の touchstart を target から発火する。終了は返り値の end(to) で発火する（途中に操作を挟む検査用）。 */
export function touchStart(h, target, from) {
	const { window } = h;
	const mk = (x, y) => new window.Touch({ identifier: 1, target, clientX: x, clientY: y });
	const start = mk(from[0], from[1]);
	target.dispatchEvent(new window.TouchEvent("touchstart", { bubbles: true, touches: [start], changedTouches: [start] }));
	return {
		end(to) {
			const end = mk(to[0], to[1]);
			target.dispatchEvent(new window.TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [end] }));
		}
	};
}

/** 単指の touchstart → touchend を target から発火する。 */
export function swipe(h, target, from, to) {
	touchStart(h, target, from).end(to);
}
