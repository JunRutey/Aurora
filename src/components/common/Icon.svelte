<script lang="ts">
/**
 * 统一的图标组件（自研轻量 SVG 渲染，替代 @iconify/svelte/offline）
 * 从 icons-data.json 的已裁剪子集中读取 body，直接输出 <svg>，无额外运行时依赖。
 */
import iconsData from "@/constants/icons-data.json";

interface IconEntry {
	body: string;
	width?: number;
	height?: number;
	left?: number;
	top?: number;
}

interface IconCollection {
	width?: number;
	height?: number;
	icons?: Record<string, IconEntry>;
}

const collections = iconsData as unknown as Record<string, IconCollection>;

interface Props {
	icon: string;
	class?: string;
	style?: string;
}

let { icon, class: className = "", style = "" }: Props = $props();

const iconData = $derived.by(() => {
	const [prefix, name] = icon.split(":");
	if (!prefix || !name) return null;
	const collection = collections[prefix];
	const entry = collection?.icons?.[name];
	if (!collection || !entry) return null;
	const width = entry.width ?? collection.width ?? 16;
	const height = entry.height ?? collection.height ?? 16;
	const left = entry.left ?? 0;
	const top = entry.top ?? 0;
	return {
		body: entry.body,
		viewBox: `${left} ${top} ${width} ${height}`,
	};
});
</script>

{#if iconData}
	<svg
		xmlns="http://www.w3.org/2000/svg"
		class="inline-icon inline-flex items-center justify-center {className}"
		style={style}
		width="1em"
		height="1em"
		viewBox={iconData.viewBox}
		aria-hidden="true"
		focusable="false"
	>
		{@html iconData.body}
	</svg>
{:else}
	<span
		class="inline-icon inline-flex items-center justify-center {className}"
		style={style}
		aria-hidden="true"
		title="Icon not found: {icon}"
	>
		<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24">
			<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" opacity="0.3" />
		</svg>
	</span>
{/if}
