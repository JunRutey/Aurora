/**
 * B 站内联视频播放器：<bili-player>
 *
 * - 只嵌入 B 站官方外链播放器 iframe（player.bilibili.com），视频流由访客浏览器直接向 B 站请求；
 * - 初始只展示本站占位/海报与播放按钮，点击后才创建 iframe；
 * - 停止即移除 iframe（再次播放从头开始）；
 * - 同一页面多个播放器互斥（通过 bili-player:play 事件），Swup 切页移除元素时自动停止。
 */

import {
	BILIBILI_PLAY_EVENT,
	buildBilibiliPlayerUrl,
	isValidBvid,
	normalizeBilibiliPage,
	toNonNegativeInt,
} from "@/utils/bilibili-utils";

const DEFAULT_TITLE: string = "视频";
const LOAD_TIMEOUT_MS: number = 15000;

const STYLES: string = [
	":host {",
	"\tdisplay: block;",
	"\tmargin: 1.25rem 0;",
	"\t--bili-radius: var(--radius-large, 0.75rem);",
	"}",
	"[hidden] { display: none !important; }",
	".player {",
	"\twidth: 100%;",
	"\toverflow: hidden;",
	"\tborder-radius: var(--bili-radius);",
	"\tborder: 1px solid var(--line-color);",
	"\tbackground: var(--card-bg);",
	"\tcolor: var(--btn-content);",
	"\tfont-family: inherit;",
	"}",
	".stage {",
	"\tposition: relative;",
	"\twidth: 100%;",
	"\taspect-ratio: 16 / 9;",
	"\toverflow: hidden;",
	"\tbackground: #000;",
	"}",
	".start {",
	"\tposition: absolute;",
	"\tinset: 0;",
	"\tdisplay: flex;",
	"\tflex-direction: column;",
	"\talign-items: center;",
	"\tjustify-content: center;",
	"\tgap: 0.625rem;",
	"\twidth: 100%;",
	"\theight: 100%;",
	"\tmargin: 0;",
	"\tpadding: 0;",
	"\tborder: 0;",
	"\tcursor: pointer;",
	"\tcolor: #fff;",
	"\tfont-family: inherit;",
	"\tbackground: linear-gradient(135deg, color-mix(in srgb, var(--primary) 24%, var(--muted)) 0%, var(--muted) 52%, color-mix(in srgb, var(--primary) 14%, var(--card-bg)) 100%);",
	"}",
	".start::after {",
	'\tcontent: "";',
	"\tposition: absolute;",
	"\tinset: 0;",
	"\tpointer-events: none;",
	"\tbackground: linear-gradient(180deg, rgba(0, 0, 0, 0.08), rgba(0, 0, 0, 0.5));",
	"}",
	".start:disabled { cursor: not-allowed; }",
	".poster {",
	"\tposition: absolute;",
	"\tinset: 0;",
	"\twidth: 100%;",
	"\theight: 100%;",
	"\tobject-fit: cover;",
	"\topacity: 0.88;",
	"}",
	".play-badge, .play-hint { position: relative; z-index: 1; }",
	".play-badge {",
	"\tdisplay: inline-flex;",
	"\talign-items: center;",
	"\tjustify-content: center;",
	"\twidth: 4.25rem;",
	"\theight: 4.25rem;",
	"\tborder-radius: 9999px;",
	"\tbackground: rgba(0, 0, 0, 0.62);",
	"\tbox-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);",
	"\ttransition: transform 0.2s ease, background-color 0.2s ease;",
	"}",
	".start:hover:not(:disabled) .play-badge {",
	"\ttransform: scale(1.06);",
	"\tbackground: rgba(0, 0, 0, 0.74);",
	"}",
	".play-hint {",
	"\tpadding: 0.2rem 0.75rem;",
	"\tborder-radius: 9999px;",
	"\tbackground: rgba(0, 0, 0, 0.46);",
	"\tfont-size: 0.8125rem;",
	"\tletter-spacing: 0.02em;",
	"}",
	".frame-host { position: absolute; inset: 0; }",
	".frame {",
	"\tposition: absolute;",
	"\tinset: 0;",
	"\tdisplay: block;",
	"\twidth: 100%;",
	"\theight: 100%;",
	"\tborder: 0;",
	"\tbackground: #000;",
	"}",
	".frame-status {",
	"\tposition: absolute;",
	"\tleft: 50%;",
	"\ttop: 50%;",
	"\tz-index: 2;",
	"\ttransform: translate(-50%, -50%);",
	"\tmax-width: calc(100% - 2rem);",
	"\tpadding: 0.45rem 0.875rem;",
	"\tborder-radius: 9999px;",
	"\tbackground: rgba(0, 0, 0, 0.68);",
	"\tcolor: #fff;",
	"\tfont-size: 0.8125rem;",
	"\tline-height: 1.4;",
	"\ttext-align: center;",
	"\tpointer-events: none;",
	"}",
	".error {",
	"\tposition: absolute;",
	"\tinset: 0;",
	"\tz-index: 1;",
	"\tdisplay: flex;",
	"\talign-items: center;",
	"\tjustify-content: center;",
	"\tpadding: 1rem;",
	"\tbackground: var(--muted);",
	"\tcolor: var(--btn-content);",
	"\tfont-size: 0.875rem;",
	"\ttext-align: center;",
	"}",
	".bar {",
	"\tdisplay: flex;",
	"\tflex-wrap: wrap;",
	"\talign-items: center;",
	"\tjustify-content: space-between;",
	"\tgap: 0.5rem 0.75rem;",
	"\tpadding: 0.625rem 0.875rem;",
	"\tborder-top: 1px solid var(--line-color);",
	"\tbackground: var(--card-bg);",
	"}",
	".meta {",
	"\tdisplay: flex;",
	"\tflex-direction: column;",
	"\tgap: 0.125rem;",
	"\tmin-width: 0;",
	"\tflex: 1 1 10rem;",
	"}",
	".title {",
	"\toverflow: hidden;",
	"\tcolor: var(--btn-content);",
	"\tfont-size: 0.875rem;",
	"\tfont-weight: 600;",
	"\tline-height: 1.4;",
	"\ttext-overflow: ellipsis;",
	"\twhite-space: nowrap;",
	"}",
	".actions {",
	"\tdisplay: flex;",
	"\talign-items: center;",
	"\tgap: 0.625rem;",
	"\tflex: 0 0 auto;",
	"}",
	".btn {",
	"\tappearance: none;",
	"\tpadding: 0.4rem 0.8rem;",
	"\tborder: 1px solid var(--line-color);",
	"\tborder-radius: 9999px;",
	"\tbackground: var(--muted);",
	"\tcolor: var(--btn-content);",
	"\tfont-family: inherit;",
	"\tfont-size: 0.8125rem;",
	"\tline-height: 1.2;",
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
	".start:focus-visible, .btn:focus-visible {",
		"\toutline: 2px solid var(--primary);",
	"\toutline-offset: 2px;",
	"}",
	"@media (prefers-reduced-motion: reduce) {",
	"\t.play-badge, .btn { transition: none; }",
	"}",
].join("\n");

const TEMPLATE: string = [
	'<div class="player">',
	'  <div class="stage">',
	'    <button class="start" type="button" aria-label="播放视频">',
	'      <img class="poster" alt="" hidden decoding="async" loading="lazy" />',
	'      <span class="play-badge" aria-hidden="true">',
	'        <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
	"      </span>",
	'      <span class="play-hint" aria-hidden="true">点击播放</span>',
	"    </button>",
	'    <div class="frame-host" hidden></div>',
	'    <div class="frame-status" role="status" aria-live="polite" hidden></div>',
	'    <div class="error" role="alert" hidden></div>',
	"  </div>",
	'  <div class="bar">',
	'    <div class="meta">',
	'      <span class="title"></span>',
	"    </div>",
	'    <div class="actions">',
	'      <button class="btn btn-primary toggle" type="button" aria-pressed="false">播放</button>',
	"    </div>",
	"  </div>",
	"</div>",
].join("\n");

function isSafePosterUrl(value: string): boolean {
	if (!value) return false;
	if (/^https?:\/\//i.test(value)) return true;
	return value.startsWith("/") && !value.startsWith("//");
}

export class BiliPlayerElement extends HTMLElement {
	static get observedAttributes(): string[] {
		return ["bvid", "page", "video-title", "poster", "start-time", "danmaku"];
	}

	#root: ShadowRoot;
	#startBtn: HTMLButtonElement;
	#posterImg: HTMLImageElement;
	#frameHost: HTMLDivElement;
	#frameStatus: HTMLDivElement;
	#errorEl: HTMLDivElement;
	#titleEl: HTMLSpanElement;
	#toggleBtn: HTMLButtonElement;
	#iframe: HTMLIFrameElement | null = null;
	#loadTimer: number | null = null;
	#playing = false;

	constructor() {
		super();
		this.#root = this.attachShadow({ mode: "open" });
		this.#root.innerHTML = "<style>" + STYLES + "</style>" + TEMPLATE;
		this.#startBtn = this.#root.querySelector(".start") as HTMLButtonElement;
		this.#posterImg = this.#root.querySelector(".poster") as HTMLImageElement;
		this.#frameHost = this.#root.querySelector(".frame-host") as HTMLDivElement;
		this.#frameStatus = this.#root.querySelector(
			".frame-status",
		) as HTMLDivElement;
		this.#errorEl = this.#root.querySelector(".error") as HTMLDivElement;
		this.#titleEl = this.#root.querySelector(".title") as HTMLSpanElement;
		this.#toggleBtn = this.#root.querySelector(".toggle") as HTMLButtonElement;

		this.#startBtn.addEventListener("click", () => this.play());
		this.#toggleBtn.addEventListener("click", () => {
			if (this.#playing) this.stop();
			else this.play();
		});
	}

	connectedCallback(): void {
		this.#refresh();
		document.addEventListener(BILIBILI_PLAY_EVENT, this.#handleOtherPlay);
	}

	disconnectedCallback(): void {
		document.removeEventListener(BILIBILI_PLAY_EVENT, this.#handleOtherPlay);
		this.stop();
	}

	attributeChangedCallback(
		_name: string,
		oldValue: string | null,
		newValue: string | null,
	): void {
		if (oldValue === newValue) return;
		if (!this.isConnected) return;
		// 属性变化即停止当前播放态并重建静态信息，避免新旧视频混用
		if (this.#playing || this.#iframe) this.stop();
		this.#refresh();
	}

	/** 开始播放：派发互斥事件并创建官方 iframe */
	play(): void {
		const bvid = this.#bvid();
		if (!isValidBvid(bvid)) {
			this.#refresh();
			return;
		}
		this.dispatchEvent(
			new CustomEvent(BILIBILI_PLAY_EVENT, {
				bubbles: true,
				composed: true,
				detail: { source: this, kind: "inline" },
			}),
		);
		this.#playing = true;
		this.#createIframe(bvid);
		this.#updateUi();
		if (this.#root.activeElement === this.#startBtn) {
			this.#toggleBtn.focus();
		}
	}

	/** 停止播放：销毁 iframe，再次播放从头开始 */
	stop(): void {
		const hadFocus =
			this.#root.activeElement === this.#toggleBtn ||
			this.#root.activeElement === this.#startBtn;
		this.#playing = false;
		this.#clearIframe();
		this.#updateUi();
		if (hadFocus) this.#toggleBtn.focus();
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

	#danmakuEnabled(): boolean {
		const value = this.getAttribute("danmaku");
		return value === "1" || value === "true";
	}

	#refresh(): void {
		const bvid = this.#bvid();
		const valid = isValidBvid(bvid);
		const title = this.#videoTitle();

		this.#titleEl.textContent = title;
		this.#startBtn.setAttribute("aria-label", "播放视频：" + title);
		this.#toggleBtn.disabled = !valid;
		this.#startBtn.disabled = !valid;

		if (valid) {
			if (!this.#playing) {
				this.#errorEl.hidden = true;
				this.#errorEl.textContent = "";
			}
		} else {
			this.#errorEl.textContent = "视频编号无效。";
			this.#errorEl.hidden = false;
		}

		const poster = (this.getAttribute("poster") ?? "").trim();
		if (isSafePosterUrl(poster)) {
			this.#posterImg.src = poster;
			this.#posterImg.hidden = false;
			this.#startBtn.classList.add("has-poster");
		} else {
			this.#posterImg.removeAttribute("src");
			this.#posterImg.hidden = true;
			this.#startBtn.classList.remove("has-poster");
		}

		this.#updateUi();
	}

	#updateUi(): void {
		const playing = this.#playing;
		this.#startBtn.hidden = playing;
		this.#frameHost.hidden = !playing;
		this.#toggleBtn.textContent = playing ? "停止" : "播放";
		this.#toggleBtn.setAttribute("aria-pressed", String(playing));
		this.dataset.playing = playing ? "true" : "false";
		if (!playing) this.#hideFrameStatus();
	}

	#createIframe(bvid: string): void {
		this.#clearIframe();
		const iframe = document.createElement("iframe");
		iframe.className = "frame";
		iframe.title = this.#videoTitle();
		iframe.setAttribute("allow", "autoplay; fullscreen; picture-in-picture");
		iframe.setAttribute("allowfullscreen", "true");
		iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
		iframe.src = buildBilibiliPlayerUrl({
			bvid,
			page: normalizeBilibiliPage(this.getAttribute("page") ?? undefined),
			autoplay: true,
			muted: false,
			startTime: toNonNegativeInt(this.getAttribute("start-time") ?? undefined),
			danmaku: this.#danmakuEnabled(),
		});
		iframe.addEventListener("load", () => {
			if (this.#iframe !== iframe) return;
			this.#hideFrameStatus();
		});
		this.#iframe = iframe;
		this.#frameHost.replaceChildren(iframe);
		this.#showFrameStatus("正在加载视频…");
		this.#loadTimer = window.setTimeout(() => {
			if (this.#iframe !== iframe) return;
			this.#showFrameStatus("加载较慢，可点击停止后重试。");
		}, LOAD_TIMEOUT_MS);
	}

	#clearIframe(): void {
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
		this.#hideFrameStatus();
	}

	#showFrameStatus(message: string): void {
		this.#frameStatus.textContent = message;
		this.#frameStatus.hidden = false;
	}

	#hideFrameStatus(): void {
		this.#frameStatus.hidden = true;
		this.#frameStatus.textContent = "";
	}
}

/** 幂等注册 <bili-player> 自定义元素（仅浏览器环境调用） */
export function defineBiliPlayer(): void {
	if (typeof customElements === "undefined") return;
	if (!customElements.get("bili-player")) {
		customElements.define("bili-player", BiliPlayerElement);
	}
}
