/** B 站视频功能配置 */
export interface BilibiliVideoConfig {
	/** 是否启用 B 站视频组件（内联播放器与背景层） */
	enable: boolean;
	/** 是否默认开启官方播放器弹幕 */
	danmaku: boolean;
}

/** 背景播放层配置（使用 B 站官方 iframe，由访客手动开启后才加载） */
export interface BilibiliBackgroundConfig {
	/** 是否渲染背景播放层入口；默认关闭，开启后仍需访客点击才会创建 iframe */
	enable: boolean;
	/** 背景播放的 B 站视频 BV 号，例如 BV1xx411c7mD */
	bvid: string;
	/** 分 P，从 1 开始 */
	page: number;
	/** 展示在控制条与外链上的标题 */
	title: string;
	/** 每次开启/重播/重载时，从第几秒开始播放 */
	startTime: number;
	/** 背景视频层不透明度（0-1，默认 0.35），越低越淡 */
	opacity: number;
	/** 开启背景时是否默认静音（静音更容易通过浏览器自动播放策略） */
	defaultMuted: boolean;
}

/** 视频功能总配置 */
export interface VideoConfig {
	bilibili: BilibiliVideoConfig;
	background: BilibiliBackgroundConfig;
}
