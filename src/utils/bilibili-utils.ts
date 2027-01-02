/**
 * B 站官方外链播放器工具函数。
 *
 * 只使用官方外链播放器文档列出的 QueryString 参数：
 * https://player.bilibili.com/ （bvid、p、autoplay、muted、t、danmaku、poster）
 * 不调用非公开接口、不提取视频流地址、不伪造请求头。
 */

export const BILIBILI_PLAYER_ORIGIN: string = "https://player.bilibili.com";
export const DEFAULT_BACKGROUND_OPACITY: number = 0.35;
/** 内联与背景播放器互斥事件：任一实例开始播放时派发，其余实例收到后停止自身 */
export const BILIBILI_PLAY_EVENT: string = "bili-player:play";

/** BV 号格式：BV + 10 位数字或字母 */
const BVID_PATTERN: RegExp = /^BV[0-9A-Za-z]{10}$/;

export interface BilibiliPlayerUrlOptions {
	/** 视频 BV 号 */
	bvid: string;
	/** 分 P，从 1 开始，默认 1 */
	page?: number;
	/** 是否自动播放 */
	autoplay?: boolean;
	/** 是否静音 */
	muted?: boolean;
	/** 起始播放时间（秒），0 表示不传 */
	startTime?: number;
	/** 是否开启弹幕 */
	danmaku?: boolean;
}

export function isValidBvid(value: string): boolean {
	return BVID_PATTERN.test(value.trim());
}

/** 把任意输入规整为从 1 开始的分 P 序号 */
export function normalizeBilibiliPage(
	value: number | string | undefined,
): number {
	const parsed =
		typeof value === "number"
			? value
			: Number.parseInt(String(value ?? ""), 10);
	if (!Number.isFinite(parsed) || parsed < 1) return 1;
	return Math.floor(parsed);
}

/** 把任意输入规整为非负整数秒数 */
export function toNonNegativeInt(value: number | string | undefined): number {
	const parsed =
		typeof value === "number"
			? value
			: Number.parseInt(String(value ?? ""), 10);
	if (!Number.isFinite(parsed) || parsed <= 0) return 0;
	return Math.floor(parsed);
}

/** 把背景层不透明度限制在 0-1，非法值回落默认 0.35 */
export function clampOpacity(value: number | string | undefined): number {
	const parsed =
		typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
	if (!Number.isFinite(parsed)) return DEFAULT_BACKGROUND_OPACITY;
	return Math.min(1, Math.max(0, parsed));
}

export function buildBilibiliPlayerUrl(
	options: BilibiliPlayerUrlOptions,
): string {
	const bvid = options.bvid.trim();
	if (!isValidBvid(bvid)) {
		throw new Error("无效的 B 站 BV 号：" + options.bvid);
	}
	const params = new URLSearchParams();
	params.set("bvid", bvid);
	params.set("p", String(normalizeBilibiliPage(options.page)));
	params.set("autoplay", options.autoplay ? "1" : "0");
	params.set("muted", options.muted ? "1" : "0");
	params.set("danmaku", options.danmaku ? "1" : "0");
	// 封面由本站自行展示，避免播放器初始封面与站点占位重复
	params.set("poster", "0");
	const startTime = toNonNegativeInt(options.startTime);
	if (startTime > 0) params.set("t", String(startTime));
	return BILIBILI_PLAYER_ORIGIN + "/player.html?" + params.toString();
}
