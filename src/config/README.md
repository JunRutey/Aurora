# 配置文件说明

本目录包含 Aurora 博客的配置文件（基于 Firefly 精简定制）。当前版本已**移除背景壁纸、背景视频、水波纹、音乐播放器、音频模块、看板娘（Live2D/Spine）和自定义字体加载**，背景使用纯主题色并支持 Meteor 六套配色与动态流光，全站字体统一使用系统默认字体栈。

## 配置文件结构

```
src/config/
├── index.ts                    # 统一导出
├── siteConfig.ts               # 站点基础配置（含 Meteor 配色 palette 与动态流光 dynamicFlow 默认值）
├── themePaletteConfig.ts       # 六套 WCAG 配色数据（晨雾蓝/珊瑚晨/森屿/暮紫/海岸/纯白）
├── analyticsConfig.ts          # 统计分析配置（Umami 等）
├── announcementConfig.ts       # 公告配置
├── commentConfig.ts            # 评论系统配置（Waline / Giscus；Waline 已改为接近视口才懒加载）
├── coverImageConfig.ts         # 文章封面图配置
├── displaySettingsConfig.ts    # 外观设置面板开关（主题色、动态流光、毛玻璃通透、特效、卡片）
├── dynamicConfig.ts            # 动态页面配置
├── effectsConfig.ts            # 动画特效配置（透明樱花默认关闭、默认风速/下落速度）
├── expressiveCodeConfig.ts     # 代码高亮配置
├── friendsConfig.ts            # 友链配置
├── galleryConfig.ts            # 相册配置
├── licenseConfig.ts            # 许可证配置
├── navBarConfig.ts             # 导航栏配置
├── mermaidConfig.ts            # Mermaid 图表配置
├── plantumlConfig.ts           # PlantUML 配置
├── profileConfig.ts            # 用户资料配置
├── sidebarConfig.ts            # 侧边栏布局配置
├── sponsorConfig.ts            # 打赏配置
└── README.md
```

## 使用方式

```typescript
import { siteConfig, profileConfig } from "@/config";
// 或直接导入单个模块
import { siteConfig } from "@/config/siteConfig";
```

## 主题色与动态流光

- 默认配色在 `siteConfig.ts` 的 `themeColor.palette` 配置（可选 `"mist-blue" | "coral-dawn" | "forest" | "dusk-violet" | "ocean" | "pure-white"`），也可以在网页右上角「显示设置」面板实时切换。
- `themeColor.dynamicFlow` 控制动态流光默认开关。流光只旋转强调色并保持 WCAG 相对亮度不变，页面纯色背景、卡片与正文墨色不流动；标签页切到后台、系统开启「减少动态效果」、打开显示设置面板或樱花逐帧动画运行时自动暂停，关闭后恢复。
- `themeColor.defaultMode` 控制亮色 / 暗色 / 跟随系统（`"light" | "dark" | "system"`）。

## 设置面板与字体

- 外观设置面板由 `displaySettingsConfig.ts` 的 `enable` 控制（当前默认开启），也可通过部署环境变量 `PUBLIC_DISPLAY_SETTINGS` 覆盖（`true/1/on/yes` 开启，`false/0/off/no` 关闭）。
- 字体不再提供自定义加载配置，正文与代码统一使用系统默认无衬线与等宽字体栈。
