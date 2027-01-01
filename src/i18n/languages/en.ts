import Key from "../i18nKey";
import type { Translation } from "../translation";

export const en: Translation = {
	[Key.home]: "Home",
	[Key.about]: "About",
	[Key.archive]: "Archive",
	[Key.search]: "Search",
	[Key.searchNoResults]: "No results found.",
	[Key.searchTypeSomething]: "Type something to search...",
	[Key.searchLoading]: "Searching...",
	[Key.searchContent]: "Content",
	[Key.searchViewMore]: "View more results ({count} more)",

	// Navbar menu groups
	[Key.navArticles]: "Articles",
	[Key.navSocial]: "Social",
	[Key.navMine]: "Mine",
	[Key.navAbout]: "About",
	[Key.navLinks]: "Links",
	[Key.all]: "All",

	[Key.tags]: "Tags",
	[Key.categories]: "Categories",
	[Key.allCategories]: "All Categories",
	[Key.allTags]: "All Tags",
	[Key.allSeries]: "All Series",
	[Key.postList]: "Post List",
	[Key.tableOfContents]: "Table of Contents",
	[Key.tocEmpty]: "No table of contents on this page",
	[Key.dynamic]: "Moments",
	[Key.latestDynamics]: "Latest Moments",
	[Key.moreDynamics]: "More moments",
	[Key.dynamicDescription]: "Short thoughts and everyday moments.",
	[Key.dynamicEmpty]: "No moments have been posted yet",
	[Key.dynamicSearch]: "Search moments...",
	[Key.dynamicNoResults]: "No matching moments found",
	[Key.dynamicLoading]: "Loading moments",
	[Key.dynamicAllYears]: "All years",
	[Key.dynamicProfile]: "View {name}'s profile",
	[Key.dynamicCollapseGallery]: "Collapse",
	[Key.dynamicViewOriginal]: "View full size",
	[Key.dynamicPreviousImage]: "Previous image",
	[Key.dynamicNextImage]: "Next image",
	[Key.dynamicViewImage]: "View image {index}",
	[Key.dynamicSelectImage]: "Select image {index}",

	// Announcement
	[Key.announcement]: "Announcement",
	[Key.announcementClose]: "Close",

	[Key.comments]: "Comments",
	[Key.commentSection]: "Comments",
	[Key.commentSubtitle]: "Share your thoughts and discuss with everyone",
	[Key.commentNotConfigured]: "Comment system not configured",
	[Key.guestbookCommentHint]:
		"You have not enabled the comment system in the configuration file yet. After enabling it, visitors will be able to leave messages here",
	[Key.friends]: "Friends",
	[Key.friendsDescription]:
		"Here are my friends, welcome to visit and communicate with each other",
	[Key.searchFriends]: "Search friends...",
	[Key.friendsEmpty]: "No friends yet.",
	[Key.booknav]: "Bookmark Nav",
	[Key.booknavDescription]:
		"A curated collection of useful sites, organized by category.",
	[Key.searchBooknav]: "Search bookmarks...",
	[Key.booknavEmpty]: "No bookmarks yet.",

	// Project showcase
	[Key.projects]: "Projects",
	[Key.projectsDescription]: "Here are the projects I've built",
	[Key.projectDetails]: "View details",
	[Key.projectBack]: "Back to projects",
	[Key.projectEmpty]: "No projects yet",
	[Key.projectSearch]: "Search projects",
	[Key.projectStatusPlanning]: "Planning",
	[Key.projectStatusDeveloping]: "In Development",
	[Key.projectStatusPublished]: "Published",
	[Key.projectStatusArchived]: "Archived",
	[Key.guestbook]: "Guestbook",
	[Key.guestbookDescription]:
		"Welcome to leave your mark here, share your thoughts and suggestions",
	[Key.uncategorized]: "Uncategorized",
	[Key.noTags]: "No Tags",

	[Key.wordCount]: "word",
	[Key.wordsCount]: "words",
	[Key.minuteCount]: "minute",
	[Key.minutesCount]: "minutes",
	[Key.postCount]: "post",
	[Key.postsCount]: "posts",
	[Key.tagsCount]: "tags",
	[Key.noData]: "No data yet",

	[Key.themeColor]: "Theme Color",
	[Key.dynamicFlow]: "Dynamic Flow",
	[Key.dynamicFlowDesc]: "Theme accents drift slowly while preserving contrast",
	[Key.glassEffect]: "Glassmorphism",
	[Key.glassEffectDesc]: "Translucent blur on cards and navbar",
	[Key.glassBlur]: "Blur strength",
	[Key.glassCardOpacity]: "Card opacity",
	[Key.effectsSettings]: "Effects",
	[Key.sakuraEffect]: "Sakura",
	[Key.sakuraWindSpeed]: "Wind speed",
	[Key.sakuraFallSpeed]: "Fall speed",

	[Key.lightMode]: "Light",
	[Key.darkMode]: "Dark",
	[Key.systemMode]: "System",

	[Key.more]: "More",
	[Key.collapse]: "Collapse",

	[Key.author]: "Author",
	[Key.publishedAt]: "Published at",
	[Key.license]: "License",

	// Pagination
	[Key.paginationPrev]: "Previous",
	[Key.paginationNext]: "Next",
	[Key.paginationPage]: "Page",
	[Key.paginationJump]: "Jump to page",

	// 404 Page
	[Key.notFound]: "404",
	[Key.notFoundTitle]: "Page Not Found",
	[Key.notFoundDescription]:
		"Sorry, the page you visited does not exist or has been moved.",
	[Key.backToHome]: "Back to Home",

	// RSS Page
	[Key.rss]: "RSS Feed",
	[Key.rssDescription]: "Subscribe to get latest updates",
	[Key.rssSubtitle]:
		"Subscribe via RSS to get the latest articles and updates imediately",
	[Key.rssLink]: "RSS Link",
	[Key.rssCopyToReader]: "Copy link to your RSS reader",
	[Key.rssCopyLink]: "Copy Link",
	[Key.rssLatestPosts]: "Latest Posts",
	[Key.rssWhatIsRSS]: "What is RSS?",
	[Key.rssWhatIsRSSDescription]:
		"RSS (Really Simple Syndication) is a standard format for publishing frequently updated content. With RSS, you can:",
	[Key.rssBenefit1]:
		"Get the latest website content in time without manually visiting",
	[Key.rssBenefit2]: "Manage subscriptions to multiple websites in one place",
	[Key.rssBenefit3]: "Avoid missing important updates and articles",
	[Key.rssBenefit4]: "Enjoy an ad-free, clean reading experience",
	[Key.rssHowToUse]:
		"It is recommended to use Feedly, Inoreader or other RSS readers to subscribe to this site.",
	[Key.rssCopied]: "RSS link copied to clipboard!",
	[Key.rssCopyFailed]: "Copy failed, please copy the link manually",

	// Atom Page
	[Key.atom]: "Atom Feed",
	[Key.atomDescription]: "Subscribe to get latest updates",
	[Key.atomSubtitle]:
		"Subscribe via Atom to get the latest articles and updates immediately",
	[Key.atomLink]: "Atom Link",
	[Key.atomCopyToReader]: "Copy link to your Atom reader",
	[Key.atomCopied]: "Atom link copied to clipboard!",

	// Last Modified Time Card
	[Key.lastModifiedPrefix]: "Last updated on ",
	[Key.lastModifiedOutdated]: "Some content may be outdated",
	[Key.lastModifiedDaysAgo]: "{days} days ago",
	[Key.year]: "year",

	// Pinned
	[Key.pinned]: "Pinned",

	// Related Posts
	[Key.relatedPosts]: "Related Posts",
	[Key.randomPosts]: "Random Posts",
	[Key.smartRecommend]: "Smart",
	[Key.randomRecommend]: "Random",
	[Key.noRelatedPosts]: "No related posts",
	[Key.noRandomPosts]: "No random posts",

	// Article Series
	[Key.series]: "Series",
	[Key.seriesPartOf]: "Part of series",
	[Key.seriesPart]: "Part {n}",
	[Key.seriesThisArticle]: "This article",
	[Key.noSeries]: "No series yet",

	// Encrypted
	[Key.postEncrypted]: "This post is encrypted",

	// Card Style
	[Key.cardSettings]: "Card Style",
	[Key.cardBorder]: "Card Border & Shadow",
	[Key.cardFollowTheme]: "Card Follow Theme Color",

	// Sponsor Page
	[Key.sponsor]: "Sponsor",
	[Key.sponsorTitle]: "Support Me",
	[Key.sponsorDescription]:
		"If my content has been helpful to you, welcome to sponsor me through the following methods. Your support is the driving force for my continued creation!",
	[Key.sponsorList]: "Sponsors",
	[Key.sponsorEmpty]: "No sponsors yet",
	[Key.scanToSponsor]: "Scan to Sponsor",
	[Key.sponsorGoTo]: "Go to Sponsor",
	[Key.sponsorButton]: "Support & Share",
	[Key.sponsorButtonText]:
		"If this article helped you, please share or support!",

	[Key.shareOnSocial]: "Share Article",
	[Key.shareOnSocialDescription]:
		"If this article helped you, please share it with others!",

	// Site Statistics
	[Key.siteStats]: "Site Statistics",
	[Key.siteStatsPostCount]: "Posts",
	[Key.siteStatsCategoryCount]: "Categories",
	[Key.siteStatsTagCount]: "Tags",
	[Key.siteStatsTotalWords]: "Total Words",
	[Key.siteStatsRunningDays]: "Running Days",
	[Key.siteStatsLastUpdate]: "Last Activity",
	[Key.siteStatsDaysAgo]: "{days} days ago",
	[Key.siteStatsDays]: "{days} days",
	[Key.today]: "Today",

	// Site Info
	[Key.siteInfo]: "Site Info",
	[Key.siteInfoBuildTime]: "Build Time",
	[Key.siteInfoBuildPlatform]: "Build Platform",
	[Key.siteInfoBlogVersion]: "Blog Version",
	[Key.siteInfoAstroVersion]: "Astro Version",
	[Key.siteInfoNodeVersion]: "Node Version",
	[Key.siteInfoPnpmVersion]: "pnpm Version",
	[Key.siteInfoSystem]: "System",
	[Key.siteInfoExpand]: "Show build info",
	[Key.siteInfoCollapse]: "Hide build info",
	[Key.siteInfoDomain]: "Domain",
	[Key.siteInfoLicense]: "License",

	// Calendar Component
	[Key.calendarSunday]: "Sun",
	[Key.calendarMonday]: "Mon",
	[Key.calendarTuesday]: "Tue",
	[Key.calendarWednesday]: "Wed",
	[Key.calendarThursday]: "Thu",
	[Key.calendarFriday]: "Fri",
	[Key.calendarSaturday]: "Sat",
	[Key.calendarJanuary]: "Jan",
	[Key.calendarFebruary]: "Feb",
	[Key.calendarMarch]: "Mar",
	[Key.calendarApril]: "Apr",
	[Key.calendarMay]: "May",
	[Key.calendarJune]: "Jun",
	[Key.calendarJuly]: "Jul",
	[Key.calendarAugust]: "Aug",
	[Key.calendarSeptember]: "Sep",
	[Key.calendarOctober]: "Oct",
	[Key.calendarNovember]: "Nov",
	[Key.calendarDecember]: "Dec",
	[Key.calendar]: "Site Calendar",
	[Key.calendarHeatmapWeek]: "Week {week} of {month}, {count} posts",
	[Key.advertisement]: "Advertisement",

	[Key.shareArticle]: "Share",
	[Key.generatingPoster]: "Generating Poster...",
	[Key.copied]: "Copied",
	[Key.copyLink]: "Copy Link",
	[Key.savePoster]: "Save Poster",
	[Key.scanToRead]: "Scan to Read",

	// Code Block Collapsible Configuration
	[Key.codeCollapsibleShowMore]: "Show more",
	[Key.codeCollapsibleShowLess]: "Show less",
	[Key.codeCollapsibleExpanded]: "Code block expanded",
	[Key.codeCollapsibleCollapsed]: "Code block collapsed",

	// Gallery Page
	[Key.gallery]: "Gallery",
	[Key.galleryDescription]: "Capturing beautiful moments in life",
	[Key.galleryPhotos]: "photos",
	[Key.galleryNoAlbums]: "No albums yet",
	[Key.galleryBackToAlbums]: "Back to albums",
	[Key.galleryEnterAlbum]: "Enter album",
	[Key.searchAlbums]: "Search albums...",

	// Password Protection
	[Key.passwordProtected]: "Password Protected",
	[Key.passwordProtectedDesc]:
		"This content is password protected. Please enter the password to view.",
	[Key.passwordHint]: "Hint",
	[Key.passwordPlaceholder]: "Enter password",
	[Key.passwordSubmit]: "Unlock",
	[Key.passwordError]: "Incorrect password, please try again.",
	[Key.passwordProtectedRss]:
		"This article is encrypted. Please visit the website to view it.",

	// Immersive Reading
	[Key.immersiveReading]: "Immersive Reading",
	[Key.enterImmersiveReading]: "Enter Immersive Reading",
	[Key.exitImmersiveReading]: "Exit Immersive Reading",
	[Key.tocExpand]: "Expand directory",
	[Key.tocCollapse]: "Collapse directory",
};
