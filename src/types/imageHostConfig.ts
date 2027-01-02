/** 外置媒体（GitHub 图片仓库 / 自建加速节点等）配置 */
export interface ImageHostConfig {
	/** 媒体访问基址：优先取 PUBLIC_MEDIA_BASE_URL；未设置或为空时默认指向 aurora-media 的 EdgeOne GitHub 加速代理地址 */
	baseUrl: string;
}
