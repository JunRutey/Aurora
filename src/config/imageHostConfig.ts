import type { ImageHostConfig } from "../types/imageHostConfig";

// 外置媒体访问基址：未设置或为空时默认使用公开的 aurora-media 仓库（GitHub raw）；
// 也可以配置为 jsDelivr / 自建加速节点 / 对象存储等 http(s) 地址覆盖默认值，
// 文章与封面中的 media: 引用会被解析为该基址下的远程图片。
const DEFAULT_MEDIA_BASE_URL =
	"https://raw.githubusercontent.com/JunRutey/aurora-media/main";
const configuredBaseUrl = (process.env.PUBLIC_MEDIA_BASE_URL ?? "").trim();
const rawBaseUrl = configuredBaseUrl || DEFAULT_MEDIA_BASE_URL;

export const imageHostConfig: ImageHostConfig = {
	baseUrl: rawBaseUrl.trim().replace(/\/+$/, ""),
};
