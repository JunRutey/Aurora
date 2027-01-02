export const MEDIA_PREFIX: string;
export interface ResolveMediaUrlOptions {
	baseUrl?: string;
}
export function isMediaRef(value: unknown): boolean;
export function resolveMediaUrl(
	value: string,
	options?: ResolveMediaUrlOptions,
): string;
