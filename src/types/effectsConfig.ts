/** 樱花飘落特效配置，均可由显示设置面板覆盖并持久化到本地。 */
export interface SakuraEffectConfig {
	/** 是否默认开启樱花特效 */
	enable: boolean;
	/** 基础风速，1~100，对应原版脚本的风速值 */
	wind: number;
	/** 下落速度档位，1~100，线性映射到原版脚本的 50~150 */
	fallSpeed: number;
}

export interface EffectsConfig {
	sakura: SakuraEffectConfig;
}
