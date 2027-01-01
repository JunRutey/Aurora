/**
 * merman 0.14 主题预设（设计组）ID。
 * 完整目录可在构建期通过 `engine.themeCatalog()` 获取。
 */
export type MermaidThemeName =
	| "studio"
	| "prism"
	| "paper"
	| "monograph"
	| "swiss"
	| "high-contrast"
	| "gruvbox"
	| "tokyo"
	| "paper-cut"
	| "riso"
	| "carbon-copy"
	| "blueprint"
	| "lacquer"
	| "cyberpunk"
	| "pop-art"
	| "aurora"
	| "sketch"
	| "bauhaus"
	| "phosphor"
	| "ukiyo"
	| "botanical";

/** 支持 light appearance 渲染的预设子集 */
export type MermaidLightThemeName =
	| "studio"
	| "prism"
	| "paper"
	| "monograph"
	| "swiss"
	| "high-contrast"
	| "gruvbox"
	| "tokyo"
	| "paper-cut"
	| "riso"
	| "carbon-copy"
	| "pop-art"
	| "aurora"
	| "sketch"
	| "bauhaus"
	| "ukiyo"
	| "botanical";

/** 支持 dark appearance 渲染的预设子集 */
export type MermaidDarkThemeName =
	| "studio"
	| "prism"
	| "paper"
	| "monograph"
	| "swiss"
	| "high-contrast"
	| "gruvbox"
	| "tokyo"
	| "blueprint"
	| "lacquer"
	| "cyberpunk"
	| "aurora"
	| "sketch"
	| "phosphor";

/**
 * Mermaid 图表渲染配置
 *
 * 控制 markdown 文章中 ` ```mermaid ` 代码块在构建时的服务端 SVG 渲染行为。
 *
 * merman 使用「预设（设计组）× appearance（light/dark）」主题模型：
 * lightTheme 以 light appearance 渲染，darkTheme 以 dark appearance 渲染。
 */
export type MermaidConfig = {
	/** 亮色模式下使用的 merman 预设（以 light appearance 渲染） */
	lightTheme: MermaidLightThemeName;
	/** 暗色模式下使用的 merman 预设（以 dark appearance 渲染） */
	darkTheme: MermaidDarkThemeName;
};
