import rss, { type RSSFeedItem } from "@astrojs/rss";
import { getSortedPosts } from "@utils/content-utils";
import {
	escapeXml,
	getPostFeedCategories,
	renderFeedEntries,
} from "@utils/feed-utils";
import type { APIContext } from "astro";
import { profileConfig, siteConfig } from "@/config";
import pkg from "../../package.json";

export const prerender = true;

export async function GET(context: APIContext): Promise<Response> {
	const includeContent = (siteConfig.feed?.contentMode ?? "full") === "full";
	const blog = await getSortedPosts();
	const entries = await renderFeedEntries(blog, { includeContent });
	const feedItems: RSSFeedItem[] = entries.map((entry) => {
		const categories = getPostFeedCategories(entry.post);
		return {
			title: entry.title,
			pubDate: entry.published,
			description: entry.description,
			link: entry.link,
			...(includeContent ? { content: entry.content } : {}),
			...(categories.length > 0 ? { categories } : {}),
		};
	});
	const siteBaseUrl = new URL(`${siteConfig.site_url.replace(/\/+$/, "")}/`);
	const rssUrl = new URL("rss.xml", siteBaseUrl).toString();
	const language = siteConfig.lang.replace("_", "-");
	const copyright = `Copyright © ${new Date().getFullYear()} ${profileConfig.name}`;
	return rss({
		title: siteConfig.title,
		description:
			siteConfig.description || siteConfig.subtitle || siteConfig.title,
		site: context.site ?? new URL(siteConfig.site_url),
		xmlns: { atom: "http://www.w3.org/2005/Atom" },
		customData: `<language>${escapeXml(language)}</language>
		<atom:link href="${escapeXml(rssUrl)}" rel="self" type="application/rss+xml"/>
		<generator>Firefly v${pkg.version}</generator>
		<copyright>${escapeXml(copyright)}</copyright>
		<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
		<templateTheme>Firefly</templateTheme>
		<templateThemeVersion>${pkg.version}</templateThemeVersion>
		<templateThemeUrl>https://github.com/CuteLeaf/Firefly</templateThemeUrl>`,
		items: feedItems,
	});
}
