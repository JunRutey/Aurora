import type { EffectsConfig } from "../types/effectsConfig";

/**
 * 动画特效配置。
 *
 * 樱花只绘制透明画布上的花瓣与整朵花，数量、景深与配色沿用
 * sakura-fall.html 的「透明背景」模式；完整花瓣占比固定为 35%。
 */
export const effectsConfig: EffectsConfig = {
	sakura: {
		enable: false,
		// 原版默认风速 16
		wind: 16,
		// 原版默认下落速度 68；此档位映射为 50 + (19 - 1) / 99 * 100 ≈ 68.18
		fallSpeed: 19,
	},
};
