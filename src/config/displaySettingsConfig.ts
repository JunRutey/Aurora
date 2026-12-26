import type { DisplaySettingsConfig } from "../types/displaySettingsConfig";
import { resolveDisplaySettingsConfig } from "../utils/display-settings-utils";

// 视图设置面板开关配置
// 也可在部署平台配置环境变量 PUBLIC_DISPLAY_SETTINGS=true 开启面板
export const displaySettingsConfig: DisplaySettingsConfig =
	resolveDisplaySettingsConfig({
		enable: true,
		themeColorSwitchable: true,
		dynamicFlowSwitchable: true,
		glassSwitchable: true,
		cardBorderSwitchable: true,
		cardFollowThemeSwitchable: true,
		effectsSwitchable: true,
	});
