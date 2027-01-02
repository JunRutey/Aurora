import type { ImageHostConfig } from "../types/imageHostConfig";

// 外置媒体访问基址：未设置或为空时默认走自建的 EdgeOne GitHub 加速代理
// （JunRutey/edgeone-github-proxy，把 /raw/<owner>/<repo>/<ref>/<path> 映射到 GitHub 单文件）；
// 也可以配置为 GitHub raw / jsDelivr / 对象存储等 http(s) 地址覆盖默认值，
// 文章与封面中的 media: 引用会被解析为该基址下的远程图片。
const DEFAULT_MEDIA_BASE_URL =
	"https://gh.lolicute.ccwu.cc/raw/JunRutey/aurora-media/main";
const configuredBaseUrl = (process.env.PUBLIC_MEDIA_BASE_URL ?? "").trim();
const rawBaseUrl = configuredBaseUrl || DEFAULT_MEDIA_BASE_URL;

export const imageHostConfig: ImageHostConfig = {
	baseUrl: rawBaseUrl.trim().replace(/\/+$/, ""),
};
