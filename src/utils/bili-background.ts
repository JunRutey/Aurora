/**
 * B 站背景播放层：<bili-background>
 *
 * - 只负责把 B 站官方外链播放器 iframe 作为页面背景画面展示；
 * - 默认不加载任何 B 站资源，必须由访客点击“开启背景”后才创建 iframe；
 * - 控件映射仅限 URL 参数级：开启/停止（创建/销毁 iframe）、重播（t= 重载）、
 *   静音/取消静音（muted= 重载，从头开始）。不调用任何未公开的跨域控制协议，
 *   也不提供原地暂停续播、实时进度条或音量调节；
 * - 与内联 <bili-player> 互斥（bili-player:play 事件）；元素挂在 Swup 容器之外，
 *   站内切页时不会重建（除非访客主动停止或离开站点）。
 */

import {
	BILIBILI_PLAY_EVENT,
	buildBilibiliPlayerUrl,
	clampOpacity,
	isValidBvid,
	normalizeBilibiliPage,
	toNonNegativeInt,
} from "@/utils/bilibili-utils";

const DEFAULT_TITLE: string = "背景视频";
const NOTICE_HIDE_MS: number = 7000;
const LOAD_TIMEOUT_MS: number = 20000;

const STYLES: string = [
	":host { display: block; }",
	"[hidden] { display: none !important; }",
	".stage {",
	"\tposition: fixed;",
	"\tinset: 0;",
	"\tz-index: 0;",
	"\toverflow: hidden;",
	"\tbackground: var(--page-bg);",
	"\tpointer-events: none;",
	"}",
	".frame-host {",
	"\tposition: absolute;",
	"\tleft: 50%;",
	"\ttop: 50%;",
	"\twidth: max(100vw, 177.78vh);",
	"\theight: max(100vh, 56.25vw);",
	"\ttransform: translate(-50%, -50%);",
	"\topacity: var(--bili-opacity, 0.35);",
	"\tpointer-events: none;",
	"}",
	".frame {",
	"\tposition: absolute;",
	"\tinset: 0;",
	"\tdisplay: block;",
	"\twidth: 100%;",
	"\theight: 100%;",
	"\tborder: 0;",
	"\tbackground: #000;",
	"\tpointer-events: none;",
	"}",
	".scrim {",
	"\tposition: absolute;",
	"\tinset: 0;",
	"\tpointer-events: none;",
	"\tbackground: radial-gradient(ellipse 72% 60% at 50% 42%, color-mix(in srgb, var(--page-bg) 84%, transparent) 0%, color-mix(in srgb, var(--page-bg) 58%, transparent) 55%, color-mix(in srgb, var(--page-bg) 14%, transparent) 100%);",
	"}",
	".dock {",
	"\tposition: fixed;",
	"\tleft: max(0.75rem, env(safe-area-inset-left));",
	"\tbottom: max(0.75rem, env(safe-area-inset-bottom));",
	"\tz-index: 1000;",
	"\tdisplay: flex;",
	"\tflex-direction: column;",
	"\talign-items: flex-start;",
	"\tgap: 0.375rem;",
	"\tmax-width: min(34rem, calc(100vw - 1.5rem));",
	"\tpointer-events: none;",
	"\tfont-family: inherit;",
	"}",
	".notice {",
	"\tmax-width: 100%;",
	"\tpadding: 0.5rem 0.75rem;",
	"\tborder-radius: 0.625rem;",
	"\tborder: 1px solid var(--line-color);",
	"\tbackground: color-mix(in srgb, var(--card-bg) 94%, transparent);",
	"\tcolor: var(--btn-content);",
	"\tfont-size: 0.8125rem;",
	"\tline-height: 1.45;",
	"\tbox-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);",
	"\tpointer-events: none;",
	"}",
	".controls {",
	"\tpointer-events: auto;",
	"\tdisplay: flex;",
	"\tflex-wrap: wrap;",
	"\talign-items: center;",
	"\tgap: 0.5rem 0.75rem;",
	"\tmax-width: 100%;",
	"\tpadding: 0.5rem 0.75rem;",
	"\tborder-radius: var(--radius-large, 0.75rem);",
	"\tborder: 1px solid var(--line-color);",
	"\tbackground: color-mix(in srgb, var(--card-bg) 90%, transparent);",
	"\tcolor: var(--btn-content);",
	"\tfont-size: 0.8125rem;",
	"\tline-height: 1.3;",
	"\tbox-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);",
	"\tbackdrop-filter: blur(10px);",
	"\t-webkit-backdrop-filter: blur(10px);",
	"}",
	".info {",
	"\tdisplay: inline-flex;",
	"\talign-items: center;",
	"\tgap: 0.375rem;",
	"\tmin-width: 0;",
	"\tflex: 1 1 8rem;",
	"}",
	".dot {",
	"\tflex: none;",
	"\twidth: 0.5rem;",
	"\theight: 0.5rem;",
	"\tborder-radius: 9999px;",
	"\tbackground: var(--content-meta);",
	"}",
	':host([data-playing="true"]) .dot {',
	"\tbackground: var(--primary);",
	"\tbox-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 25%, transparent);",
	"}",
	".title {",
	"\toverflow: hidden;",
	"\tcolor: var(--btn-content);",
	"\tfont-weight: 600;",
	"\ttext-overflow: ellipsis;",
	"\twhite-space: nowrap;",
	"}",
	".badge {",
	"\tflex: none;",
	"\tpadding: 0.1rem 0.4rem;",
	"\tborder-radius: 9999px;",
	"\tbackground: color-mix(in srgb, var(--primary) 16%, transparent);",
	"\tcolor: var(--primary);",
	"\tfont-size: 0.6875rem;",
	"\twhite-space: nowrap;",
	"}",
	".actions {",
	"\tdisplay: inline-flex;",
	"\tflex-wrap: wrap;",
	"\talign-items: center;",
	"\tgap: 0.5rem;",
	"}",
	".btn {",
	"\tappearance: none;",
	"\tpadding: 0.35rem 0.7rem;",
	"\tborder: 1px solid var(--line-color);",
	"\tborder-radius: 9999px;",
	"\tbackground: var(--muted);",
	"\tcolor: var(--btn-content);",
	"\tfont-family: inherit;",
	"\tfont-size: 0.75rem;",
	"\tline-height: 1.25;",
	"\tcursor: pointer;",
	"\ttransition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;",
	"}",
	".btn:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }",
	".btn:disabled { opacity: 0.55; cursor: not-allowed; }",
	".btn-primary {",
	"\tborder-color: var(--primary);",
	"\tbackground: var(--primary);",
	"\tcolor: var(--card-bg);",
	"\tfont-weight: 600;",
	"}",
	".btn-primary:hover:not(:disabled) { filter: brightness(1.06); }",
	".btn:focus-visible {",
		"\toutline: 2px solid var(--primary);",
	"\toutline-offset: 2px;",
	"}",
	"@media (max-width: 640px) {",
	"\t.dock {",
	"\t\tleft: max(0.5rem, env(safe-area-inset-left));",
	"\t\tbottom: max(0.5rem, env(safe-area-inset-bottom));",
	"\t\tmax-width: calc(100vw - 1rem);",
	"\t}",
	"\t.controls { padding: 0.45rem 0.6rem; gap: 0.375rem 0.5rem; }",
	"\t.title { max-width: 9rem; }",
	"\t.notice { font-size: 0.75rem; }",
	"}",
	"@media (prefers-reduced-motion: reduce) {",
	"\t.btn { transition: none; }",
	"}",
].join("\n");

const TEMPLATE: string = [
	'<div class="dock">',
	'  <div class="notice" role="status" aria-live="polite" hidden></div>',
	'  <div class="controls" role="group" aria-label="背景播放控制">',
	'    <span class="info">',
	'      <span class="dot" aria-hidden="true"></span>',
	'      <span class="title"></span>',
	'      <span class="badge" hidden></span>',
	"    </span>",
	'    <span class="actions">',
	'      <button class="btn btn-primary toggle" type="button" aria-pressed="false">开启背景</button>',
	'      <button class="btn mute" type="button" hidden>取消静音</button>',
	'      <button class="btn replay" type="button" hidden>重播</button>',
	"    </span>",
	"  </div>",
	"</div>",
	'<div class="stage" hidden aria-hidden="true">',
	'  <div class="frame-host"></div>',
	'  <div class="scrim"></div>',
	"</div>",
].join("\n");

export class BiliBackgroundElement extends HTMLElement {
	static get observedAttributes(): string[] {
		return [
			"bvid",
			"page",
			"video-title",
			"start-time",
			"opacity",
			"default-muted",
			"danmaku",
		];
	}

	#root: ShadowRoot;
	#stage: HTMLDivElement;
	#frameHost: HTMLDivElement;
	#noticeEl: HTMLDivElement;
	#titleEl: HTMLSpanElement;
	#badgeEl: HTMLSpanElement;
	#toggleBtn: HTMLButtonElement;
	#muteBtn: HTMLButtonElement;
	#replayBtn: HTMLButtonElement;
	#iframe: HTMLIFrameElement | null = null;
	#loadTimer: number | null = null;
	#noticeTimer: number | null = null;
	#playing = false;
	#muted = true;

	constructor() {
		super();
		this.#root = this.attachShadow({ mode: "open" });
		this.#root.innerHTML = "<style>" + STYLES + "</style>" + TEMPLATE;
		this.#stage = this.#root.querySelector(".stage") as HTMLDivElement;
		this.#frameHost = this.#root.querySelector(".frame-host") as HTMLDivElement;
		this.#noticeEl = this.#root.querySelector(".notice") as HTMLDivElement;
		this.#titleEl = this.#root.querySelector(".title") as HTMLSpanElement;
		this.#badgeEl = this.#root.querySelector(".badge") as HTMLSpanElement;
		this.#toggleBtn = this.#root.querySelector(".toggle") as HTMLButtonElement;
		this.#muteBtn = this.#root.querySelector(".mute") as HTMLButtonElement;
		this.#replayBtn = this.#root.querySelector(".replay") as HTMLButtonElement;

		this.#toggleBtn.addEventListener("click", () => {
			if (this.#playing) this.stop();
			else this.start();
		});
		this.#muteBtn.addEventListener("click", () => {
			if (!this.#playing) return;
			this.#muted = !this.#muted;
			this.#createFrame();
			this.#syncUi();
			this.#showNotice(
				this.#muted
					? "已静音，并从配置起点重新加载。"
					: "已按有声模式从头重新加载；若浏览器限制了自动播放，视频可能无声或停住，请点击重播。",
			);
		});
		this.#replayBtn.addEventListener("click", () => {
			if (!this.#playing) return;
			this.#createFrame();
			this.#showNotice("已从配置起点重新播放。");
		});
	}

	connectedCallback(): void {
		this.#refreshStatic();
		document.addEventListener(BILIBILI_PLAY_EVENT, this.#handleOtherPlay);
	}

	disconnectedCallback(): void {
		document.removeEventListener(BILIBILI_PLAY_EVENT, this.#handleOtherPlay);
		this.stop();
	}

	attributeChangedCallback(
		name: string,
		oldValue: string | null,
		newValue: string | null,
	): void {
		if (oldValue === newValue) return;
		if (name === "opacity") {
			this.style.setProperty(
				"--bili-opacity",
				String(clampOpacity(newValue ?? undefined)),
			);
			return;
		}
		if (!this.isConnected) return;
		if (this.#playing || this.#iframe) this.stop();
		this.#refreshStatic();
	}

	/** 开启背景播放：重置为默认静音状态并创建官方 iframe */
	start(): void {
		const bvid = this.#bvid();
		if (!isValidBvid(bvid)) {
			this.#showNotice("背景视频编号无效，未启动播放。");
			return;
		}
		this.dispatchEvent(
			new CustomEvent(BILIBILI_PLAY_EVENT, {
				bubbles: true,
				composed: true,
				detail: { source: this, kind: "background" },
			}),
		);
		this.#playing = true;
		this.#muted = this.#defaultMuted();
		this.#createFrame();
		this.#syncUi();
		this.#showNotice(
			this.#muted
				? "已开启背景播放（静音）。"
				: "已开启背景播放；若浏览器限制了自动播放，请点击重播。",
		);
	}

	/** 停止背景播放：销毁 iframe */
	stop(): void {
		if (!this.#playing && !this.#iframe && this.#stage.hidden) return;
		this.#playing = false;
		this.#clearFrame();
		this.#syncUi();
	}

	#handleOtherPlay = (event: Event): void => {
		const detail = (event as CustomEvent<{ source?: unknown }>).detail;
		if (detail?.source === this) return;
		if (this.#playing) this.stop();
	};

	#bvid(): string {
		return (this.getAttribute("bvid") ?? "").trim();
	}

	#videoTitle(): string {
		return (this.getAttribute("video-title") ?? "").trim() || DEFAULT_TITLE;
	}

	#defaultMuted(): boolean {
		const value = this.getAttribute("default-muted");
		if (value === "0" || value === "false") return false;
		return true;
	}

	#danmakuEnabled(): boolean {
		const value = this.getAttribute("danmaku");
		return value === "1" || value === "true";
	}

	#refreshStatic(): void {
		const bvid = this.#bvid();
		const valid = isValidBvid(bvid);
		this.#toggleBtn.disabled = !valid;
		this.#titleEl.textContent = this.#videoTitle();
		this.style.setProperty(
			"--bili-opacity",
			String(clampOpacity(this.getAttribute("opacity") ?? undefined)),
		);
		this.#syncUi();
	}

	#syncUi(): void {
		const playing = this.#playing;
		this.#toggleBtn.textContent = playing ? "停止背景" : "开启背景";
		this.#toggleBtn.setAttribute("aria-pressed", String(playing));
		this.#muteBtn.hidden = !playing;
		this.#muteBtn.textContent = this.#muted ? "取消静音" : "静音";
		this.#muteBtn.setAttribute(
			"aria-label",
			this.#muted ? "取消静音并从配置起点重载" : "静音并从配置起点重载",
		);
		this.#replayBtn.hidden = !playing;
		this.#badgeEl.hidden = !playing;
		this.#badgeEl.textContent = playing
			? this.#muted
				? "背景播放中 · 静音"
				: "背景播放中"
			: "";
		this.dataset.playing = playing ? "true" : "false";
		if (!playing) this.#stage.hidden = true;
	}

	#createFrame(): void {
		const bvid = this.#bvid();
		if (!isValidBvid(bvid)) return;
		this.#clearFrame();
		this.#stage.hidden = false;
		const iframe = document.createElement("iframe");
		iframe.className = "frame";
		iframe.title = "背景视频：" + this.#videoTitle();
		iframe.setAttribute("allow", "autoplay; fullscreen");
		iframe.setAttribute("allowfullscreen", "true");
		iframe.setAttribute("tabindex", "-1");
		iframe.setAttribute("aria-hidden", "true");
		iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
		iframe.src = buildBilibiliPlayerUrl({
			bvid,
			page: normalizeBilibiliPage(this.getAttribute("page") ?? undefined),
			autoplay: true,
			muted: this.#muted,
			startTime: toNonNegativeInt(this.getAttribute("start-time") ?? undefined),
			danmaku: this.#danmakuEnabled(),
		});
		iframe.addEventListener("load", () => {
			if (this.#iframe !== iframe) return;
			if (this.#loadTimer !== null) {
				window.clearTimeout(this.#loadTimer);
				this.#loadTimer = null;
			}
		});
		this.#iframe = iframe;
		this.#frameHost.replaceChildren(iframe);
		this.#loadTimer = window.setTimeout(() => {
			if (this.#iframe !== iframe) return;
			this.#showNotice("视频加载较慢，可点击重播。");
		}, LOAD_TIMEOUT_MS);
	}

	#clearFrame(): void {
		if (this.#loadTimer !== null) {
			window.clearTimeout(this.#loadTimer);
			this.#loadTimer = null;
		}
		if (this.#iframe) {
			const frame = this.#iframe;
			this.#iframe = null;
			frame.src = "about:blank";
			frame.remove();
		}
		this.#frameHost.replaceChildren();
		this.#stage.hidden = true;
	}

	#showNotice(message: string): void {
		if (this.#noticeTimer !== null) {
			window.clearTimeout(this.#noticeTimer);
			this.#noticeTimer = null;
		}
		if (!message) {
			this.#noticeEl.hidden = true;
			this.#noticeEl.textContent = "";
			return;
		}
		this.#noticeEl.textContent = message;
		this.#noticeEl.hidden = false;
		this.#noticeTimer = window.setTimeout(() => {
			this.#noticeEl.hidden = true;
			this.#noticeEl.textContent = "";
			this.#noticeTimer = null;
		}, NOTICE_HIDE_MS);
	}
}

/** 幂等注册 <bili-background> 自定义元素（仅浏览器环境调用） */
export function defineBiliBackground(): void {
	if (typeof customElements === "undefined") return;
	if (!customElements.get("bili-background")) {
		customElements.define("bili-background", BiliBackgroundElement);
	}
}
