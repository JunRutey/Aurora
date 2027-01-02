import type { VideoConfig } from "../types/videoConfig";

// B 站视频功能配置：只加载 B 站官方外链播放器 iframe，不托管、不代理、不抓取视频流。
// 内联播放器用法见 docs/Bilibili-Video.md；背景层为显式 opt-in（默认关闭）。
export const videoConfig: VideoConfig = {
	bilibili: {
		// 是否启用 B 站视频组件（内联播放器与背景层的全局脚本）；关闭后页面中的组件不会初始化
		enable: true,
		// 是否默认开启官方播放器弹幕
		danmaku: false,
	},
	// 背景播放层：可选功能，默认关闭；启用后访客仍需手动点击“开启背景”才会请求 B 站
	background: {
		enable: false,
		// 填 B 站视频 BV 号（形如 BV1xx411c7mD）
		bvid: "",
		// 分 P，从 1 开始
		page: 1,
		// 控制条显示的标题，可留空
		title: "",
		// 开启/重播时从第几秒开始播放
		startTime: 0,
		// 背景视频层不透明度（0-1），越低越淡
		opacity: 0.35,
		// 开启背景时是否默认静音；取消静音会重建 iframe 从头播放
		defaultMuted: true,
	},
};
