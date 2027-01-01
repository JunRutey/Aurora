/**
 * 动态数据源统一入口（UI 只依赖本模块）
 *
 * - memos.enable=true：按需动态导入 memos-service（带作用域缓存与增量同步）
 * - 否则：读取本地 /api/dynamic.json 或第三方兼容接口（并发去重 + 内存短缓存）
 */

import { dedupeRequest, fetchJson } from "@/services/http";
import type { DynamicEntry, DynamicSourceConfig } from "@/types/dynamic";

const LOCAL_CACHE_TTL_MS = 60 * 1000;
const inflight = new Map<string, Promise<DynamicEntry[]>>();
const localCache = new Map<
	string,
	{ data: DynamicEntry[]; expiresAt: number }
>();

async function loadFromUrl(source: string): Promise<DynamicEntry[]> {
	const cached = localCache.get(source);
	if (cached && cached.expiresAt > Date.now()) return cached.data;

	return dedupeRequest(inflight, source, async () => {
		const data = await fetchJson<DynamicEntry[]>(
			source,
			{},
			{ timeoutMs: 15000 },
		);
		if (!Array.isArray(data)) {
			throw new Error(`Invalid dynamic data from ${source}`);
		}
		localCache.set(source, {
			data,
			expiresAt: Date.now() + LOCAL_CACHE_TTL_MS,
		});
		return data;
	});
}

export async function loadDynamicEntries(
	config: DynamicSourceConfig,
): Promise<DynamicEntry[]> {
	if (config.memos?.enable) {
		// 仅启用 Memos 时才加载 Memos 服务与自研 Markdown 渲染
		const { fetchMemos } = await import("@/services/memos-service");
		return fetchMemos(config.memos.apiUrl, { parent: config.memos.parent });
	}
	return loadFromUrl(config.source);
}
