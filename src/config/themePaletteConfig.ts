// 六套求解配色（前五套移植自 Meteor 的 MeteorPalettes.kt，纯白为中性极简配色；色值经 WCAG 对比度求解，请勿手改单个色值）
// 预览色取浅色方案的 primary / secondary / tertiary，与 Meteor 的选择器一致。

export type MeteorPaletteId =
	| "mist-blue"
	| "coral-dawn"
	| "forest"
	| "dusk-violet"
	| "ocean"
	| "pure-white";

export interface ThemeSchemeTokens {
	primary: string;
	onPrimary: string;
	primaryContainer: string;
	onPrimaryContainer: string;
	secondary: string;
	onSecondary: string;
	secondaryContainer: string;
	onSecondaryContainer: string;
	tertiary: string;
	onTertiary: string;
	tertiaryContainer: string;
	onTertiaryContainer: string;
	background: string;
	onBackground: string;
	surface: string;
	onSurface: string;
	surfaceVariant: string;
	onSurfaceVariant: string;
	outline: string;
	outlineVariant: string;
}

export interface MeteorPalette {
	id: MeteorPaletteId;
	name: string;
	light: ThemeSchemeTokens;
	dark: ThemeSchemeTokens;
}

export const DEFAULT_PALETTE_ID: MeteorPaletteId = "mist-blue";

export const meteorPalettes: readonly MeteorPalette[] = [
	{
		id: "mist-blue",
		name: "晨雾蓝",
		light: {
			primary: "#3B589B",
			onPrimary: "#FFFFFF",
			primaryContainer: "#D9E0F2",
			onPrimaryContainer: "#1C2D54",
			secondary: "#307E79",
			onSecondary: "#FFFFFF",
			secondaryContainer: "#D9F2F1",
			onSecondaryContainer: "#1C5450",
			tertiary: "#9F5738",
			onTertiary: "#FFFFFF",
			tertiaryContainer: "#F2E0D9",
			onTertiaryContainer: "#542D1C",
			background: "#FAFBFC",
			onBackground: "#1C263B",
			surface: "#FFFFFF",
			onSurface: "#1C263B",
			surfaceVariant: "#EFF1F4",
			onSurfaceVariant: "#525F7A",
			outline: "#8A94A8",
			outlineVariant: "#D4DBE8",
		},
		dark: {
			primary: "#9CAFDE",
			onPrimary: "#141D34",
			primaryContainer: "#2B395A",
			onPrimaryContainer: "#D9E0F2",
			secondary: "#9CDED9",
			onSecondary: "#143432",
			secondaryContainer: "#2B5A56",
			onSecondaryContainer: "#E7F7F6",
			tertiary: "#DEAF9C",
			onTertiary: "#341D14",
			tertiaryContainer: "#5A392B",
			onTertiaryContainer: "#F2E0D9",
			background: "#0F141C",
			onBackground: "#E6E9F0",
			surface: "#141924",
			onSurface: "#E6E9F0",
			surfaceVariant: "#1F2737",
			onSurfaceVariant: "#ACB6C8",
			outline: "#7E89A0",
			outlineVariant: "#303A50",
		},
	},
	{
		id: "coral-dawn",
		name: "珊瑚晨",
		light: {
			primary: "#A24739",
			onPrimary: "#FFFFFF",
			primaryContainer: "#F2DCD9",
			onPrimaryContainer: "#54241C",
			secondary: "#96642C",
			onSecondary: "#FFFFFF",
			secondaryContainer: "#F2E6D9",
			onSecondaryContainer: "#543A1C",
			tertiary: "#337E7C",
			onTertiary: "#FFFFFF",
			tertiaryContainer: "#D9F2F1",
			onTertiaryContainer: "#1C5452",
			background: "#FCFBFA",
			onBackground: "#3B271C",
			surface: "#FFFFFF",
			onSurface: "#3B271C",
			surfaceVariant: "#F5F1EF",
			onSurfaceVariant: "#7A6152",
			outline: "#A8958A",
			outlineVariant: "#E8DBD4",
		},
		dark: {
			primary: "#DEA49C",
			onPrimary: "#341814",
			primaryContainer: "#5A312B",
			onPrimaryContainer: "#F2DCD9",
			secondary: "#DEBF9C",
			onSecondary: "#342514",
			secondaryContainer: "#5A442B",
			onSecondaryContainer: "#F2E6D9",
			tertiary: "#9CDEDC",
			onTertiary: "#143433",
			tertiaryContainer: "#2B5A58",
			onTertiaryContainer: "#E7F7F6",
			background: "#1C140F",
			onBackground: "#F0E9E6",
			surface: "#241A14",
			onSurface: "#F0E9E6",
			surfaceVariant: "#37281F",
			onSurfaceVariant: "#C8B6AC",
			outline: "#A08A7E",
			outlineVariant: "#503C30",
		},
	},
	{
		id: "forest",
		name: "森屿",
		light: {
			primary: "#397F5A",
			onPrimary: "#FFFFFF",
			primaryContainer: "#D9F2E5",
			onPrimaryContainer: "#1C5436",
			secondary: "#347B89",
			onSecondary: "#FFFFFF",
			secondaryContainer: "#D9EEF2",
			onSecondaryContainer: "#1C4B54",
			tertiary: "#956A2B",
			onTertiary: "#FFFFFF",
			tertiaryContainer: "#F2E8D9",
			onTertiaryContainer: "#543E1C",
			background: "#FBFCFB",
			onBackground: "#1C3B26",
			surface: "#FFFFFF",
			onSurface: "#1C3B26",
			surfaceVariant: "#F0F4F1",
			onSurfaceVariant: "#4C7259",
			outline: "#8AA894",
			outlineVariant: "#D4E8DB",
		},
		dark: {
			primary: "#9CDEBA",
			onPrimary: "#143423",
			primaryContainer: "#2B5A41",
			onPrimaryContainer: "#E2F5EB",
			secondary: "#9CD3DE",
			onSecondary: "#142E34",
			secondaryContainer: "#2B525A",
			onSecondaryContainer: "#D9EEF2",
			tertiary: "#DEC39C",
			onTertiary: "#342714",
			tertiaryContainer: "#5A472B",
			onTertiaryContainer: "#F2E8D9",
			background: "#0F1C14",
			onBackground: "#E6F0E9",
			surface: "#142419",
			onSurface: "#E6F0E9",
			surfaceVariant: "#1F3727",
			onSurfaceVariant: "#ACC8B6",
			outline: "#7EA089",
			outlineVariant: "#30503A",
		},
	},
	{
		id: "dusk-violet",
		name: "暮紫",
		light: {
			primary: "#61409C",
			onPrimary: "#FFFFFF",
			primaryContainer: "#E2D9F2",
			onPrimaryContainer: "#311C54",
			secondary: "#347B89",
			onSecondary: "#FFFFFF",
			secondaryContainer: "#D9EEF2",
			onSecondaryContainer: "#1C4B54",
			tertiary: "#9C4066",
			onTertiary: "#FFFFFF",
			tertiaryContainer: "#F2D9E3",
			onTertiaryContainer: "#541C33",
			background: "#FBFAFC",
			onBackground: "#251C3B",
			surface: "#FFFFFF",
			onSurface: "#251C3B",
			surfaceVariant: "#F1EFF4",
			onSurfaceVariant: "#5E527A",
			outline: "#938AA8",
			outlineVariant: "#DAD4E8",
		},
		dark: {
			primary: "#B49CDE",
			onPrimary: "#1F1434",
			primaryContainer: "#3C2B5A",
			onPrimaryContainer: "#E2D9F2",
			secondary: "#9CD3DE",
			onSecondary: "#142E34",
			secondaryContainer: "#2B525A",
			onSecondaryContainer: "#D9EEF2",
			tertiary: "#DE9CB7",
			onTertiary: "#341421",
			tertiaryContainer: "#5A2B3E",
			onTertiaryContainer: "#F2D9E3",
			background: "#130F1C",
			onBackground: "#E9E6F0",
			surface: "#191424",
			onSurface: "#E9E6F0",
			surfaceVariant: "#261F37",
			onSurfaceVariant: "#B5ACC8",
			outline: "#887EA0",
			outlineVariant: "#393050",
		},
	},
	{
		id: "ocean",
		name: "海岸",
		light: {
			primary: "#307891",
			onPrimary: "#FFFFFF",
			primaryContainer: "#D9EBF2",
			onPrimaryContainer: "#1C4554",
			secondary: "#307F6F",
			onSecondary: "#FFFFFF",
			secondaryContainer: "#D9F2ED",
			onSecondaryContainer: "#1C5449",
			tertiary: "#9F6138",
			onTertiary: "#FFFFFF",
			tertiaryContainer: "#F2E3D9",
			onTertiaryContainer: "#54321C",
			background: "#FAFBFC",
			onBackground: "#1C303B",
			surface: "#FFFFFF",
			onSurface: "#1C303B",
			surfaceVariant: "#EFF3F4",
			onSurfaceVariant: "#516C79",
			outline: "#8A9EA8",
			outlineVariant: "#D4E1E8",
		},
		dark: {
			primary: "#9CCCDE",
			onPrimary: "#142B34",
			primaryContainer: "#2B4D5A",
			onPrimaryContainer: "#D9EBF2",
			secondary: "#9CDED1",
			onSecondary: "#14342D",
			secondaryContainer: "#2B5A50",
			onSecondaryContainer: "#E5F6F3",
			tertiary: "#DEB69C",
			onTertiary: "#342014",
			tertiaryContainer: "#5A3E2B",
			onTertiaryContainer: "#F2E3D9",
			background: "#0F181C",
			onBackground: "#E6ECF0",
			surface: "#141F24",
			onSurface: "#E6ECF0",
			surfaceVariant: "#1F2F37",
			onSurfaceVariant: "#ACBFC8",
			outline: "#7E94A0",
			outlineVariant: "#304550",
		},
	},
	{
		id: "pure-white",
		name: "纯白",
		light: {
			primary: "#1F1F1F",
			onPrimary: "#FFFFFF",
			primaryContainer: "#EBEBEB",
			onPrimaryContainer: "#1A1A1A",
			secondary: "#3D3D3D",
			onSecondary: "#FFFFFF",
			secondaryContainer: "#F0F0F0",
			onSecondaryContainer: "#262626",
			tertiary: "#595959",
			onTertiary: "#FFFFFF",
			tertiaryContainer: "#F5F5F5",
			onTertiaryContainer: "#333333",
			background: "#FFFFFF",
			onBackground: "#1F1F1F",
			surface: "#FFFFFF",
			onSurface: "#1F1F1F",
			surfaceVariant: "#F5F5F5",
			onSurfaceVariant: "#525252",
			outline: "#8C8C8C",
			outlineVariant: "#E0E0E0",
		},
		dark: {
			primary: "#FFFFFF",
			onPrimary: "#141414",
			primaryContainer: "#333333",
			onPrimaryContainer: "#F5F5F5",
			secondary: "#D4D4D4",
			onSecondary: "#141414",
			secondaryContainer: "#2B2B2B",
			onSecondaryContainer: "#EBEBEB",
			tertiary: "#B8B8B8",
			onTertiary: "#141414",
			tertiaryContainer: "#262626",
			onTertiaryContainer: "#DEDEDE",
			background: "#0D0D0D",
			onBackground: "#F2F2F2",
			surface: "#141414",
			onSurface: "#F2F2F2",
			surfaceVariant: "#1F1F1F",
			onSurfaceVariant: "#BDBDBD",
			outline: "#8C8C8C",
			outlineVariant: "#333333",
		},
	},
];

export function isMeteorPaletteId(
	value: string | null | undefined,
): value is MeteorPaletteId {
	return meteorPalettes.some((palette) => palette.id === value);
}

export function getMeteorPalette(id: string | null | undefined): MeteorPalette {
	return (
		meteorPalettes.find((palette) => palette.id === id) ?? meteorPalettes[0]
	);
}
