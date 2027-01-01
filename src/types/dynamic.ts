/** 动态（microblog）领域类型：本地 JSON API 与 Memos 数据源共用同一输出结构 */

export interface DynamicImage {
	alt: string;
	src: string;
	title?: string;
}

export interface DynamicEntry {
	id: string;
	published: number;
	html: string;
	images: DynamicImage[];
	searchText: string;
	pinned?: boolean;
	location?: string;
}

export interface MemosConfig {
	enable: boolean;
	apiUrl: string;
	parent?: string;
}

export interface DynamicSourceConfig {
	/** 本地 /api/dynamic.json 或第三方兼容接口地址 */
	source: string;
	memos?: MemosConfig;
}
