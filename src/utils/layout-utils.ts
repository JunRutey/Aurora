// 检查是否为首页（兼容 BASE_URL 子路径部署）
export function isHomePage(pathname: string): boolean {
	const baseUrl = import.meta.env.BASE_URL || "/";
	const baseUrlNoSlash = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;

	if (pathname === baseUrl) return true;
	if (pathname === baseUrlNoSlash) return true;
	return pathname === "/";
}
