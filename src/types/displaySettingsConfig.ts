// 显示设置面板开关配置类型

export type DisplaySettingsConfig = {
	/** 视图设置面板总开关 */
	enable: boolean;
	/** Meteor 主题配色与自定义外观切换开关 */
	themeColorSwitchable: boolean;
	/** 动态流光开关 */
	dynamicFlowSwitchable: boolean;
	/** 毛玻璃通透效果开关（含模糊强度与卡片通透度调节） */
	glassSwitchable: boolean;
	/** 卡片边框和阴影开关 */
	cardBorderSwitchable: boolean;
	/** 卡片风格跟随主题色开关 */
	cardFollowThemeSwitchable: boolean;
	/** 特效设置（樱花开关、风速与下落速度） */
	effectsSwitchable: boolean;
};
