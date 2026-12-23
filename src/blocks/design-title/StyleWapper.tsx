import { textEffectsCss } from "./textEffects";
import { textGradientCss } from "./textGradient";
import {
	radius_prm,
	space_prm,
	convertToScss,
	cssValueToString,
} from "itmar-block-packages/front";
import type {
	TitleAttributes,
	TitleStyleScopes,
	UnderLineProp,
} from "./types";
import { MEDIA_MOBILE } from "../breakpoints";
import { createHeadingSizeCss } from "./headingSize";
import { normalizeTitleRotation } from "./titleRotation";
import { getTitleAnimationType } from "./titleAnimation";
import { completeOptionStyle } from "./optionStyleDefaults";
import { createFrameCss } from "./frame";
import { currentViewLang, textForLang } from "./langCore";

type PositionKey =
	| "top left"
	| "top center"
	| "top right"
	| "center left"
	| "center center"
	| "center right"
	| "bottom left"
	| "bottom center"
	| "bottom right";

const positionKeys = new Set<PositionKey>([
	"top left",
	"top center",
	"top right",
	"center left",
	"center center",
	"center right",
	"bottom left",
	"bottom center",
	"bottom right",
]);

const normalizePositionKey = (
	value: unknown,
	fallback: PositionKey,
): PositionKey => {
	return typeof value === "string" && positionKeys.has(value as PositionKey)
		? (value as PositionKey)
		: fallback;
};

const defaultUnderLineProp: UnderLineProp = {
	width: "100%",
	height: "2px",
	distance: "0",
	is_anime: false,
	direction: "center",
};

// 20px の線を 135 度方向へ折り返したときの水平・垂直成分。
const underLineFoldOffset = "14.142px";

const createUnderLineCss = (
	selector: string,
	underLineProp: UnderLineProp,
	background: string,
): string => {
	const direction = underLineProp.direction ?? "center";
	const isDirectional = direction === "right" || direction === "left";
	const isRight = direction === "right";
	const height = underLineProp.height;
	const arrowInset = `calc(100% - ${underLineFoldOffset})`;
	const clipPath = isRight
		? `polygon(0 calc(100% - ${height}), calc(100% - ${height}) calc(100% - ${height}), ${arrowInset} ${height}, ${arrowInset} 0, 100% calc(100% - ${height}), 100% 100%, 0 100%)`
		: `polygon(100% calc(100% - ${height}), ${height} calc(100% - ${height}), ${underLineFoldOffset} ${height}, ${underLineFoldOffset} 0, 0 calc(100% - ${height}), 0 100%, 100% 100%)`;
	const position =
		direction === "right"
			? "left:0;right:auto;"
			: direction === "left"
			? "left:auto;right:0;"
			: "left:50%;right:auto;";
	const transformOrigin =
		direction === "right"
			? "left center"
			: direction === "left"
			? "right center"
			: "center center";
	const baseTransform = direction === "center" ? "translateX(-50%)" : "";
	const scale = underLineProp.is_anime ? "scaleX(0)" : "scaleX(1)";
	const expandedTransform = `${baseTransform} scaleX(1)`.trim();

	return `
		${selector}::after {
			content:"";position:absolute;display:block;
			width:${underLineProp.width};
			height:${
				isDirectional
					? `calc(${underLineFoldOffset} + ${height})`
					: height
			};
			bottom:${underLineProp.distance};
			background:${background};${position}
			transform:${baseTransform} ${scale};
			transform-origin:${transformOrigin};
			transition:transform .3s ease 0s;
			${isDirectional ? `clip-path:${clipPath};` : ""}
		}
		${
			underLineProp.is_anime
				? `${selector}:hover::after { transform:${expandedTransform}; }`
				: ""
		}
	`;
};

export const createTitleInnerScope = (rootScope: string): string =>
	`:is(${rootScope} > .itmar-wrap, ${rootScope} > a > .itmar-wrap)`;

const escapeCssContent = (value: unknown): string =>
	String(value ?? "")
		.replace(/\\/g, "\\\\")
		.replace(/"/g, '\\"')
		.replace(/\r?\n/g, "\\A ");

const adjustPadding = (
	padding: string,
	posX?: string,
	posY?: string,
	space?: string,
): string => {
	const values = String(padding || "0 0 0 0")
		.trim()
		.split(/\s+/);
	while (values.length < 4) values.push(values[values.length - 1] || "0");

	const index =
		posX === "left" && posY === "center"
			? 3
			: (posX === "right" || posX === "center") && posY === "center"
			? 1
			: posY === "top"
			? 0
			: posY === "bottom"
			? 2
			: null;

	if (index == null) return values.join(" ");

	values[index] =
		posY === "center"
			? `calc(${values[index]} + ${space || "1em"})`
			: `calc(${space || "0px"})`;

	return values.join(" ");
};

const menuArrowDirections: Record<PositionKey, string> = {
	"top left":
		"height:calc(12px / 2);width:12px;left:10px;clip-path:polygon(50% 0,100% 100%,0 100%);",
	"top center":
		"height:calc(12px / 2);width:12px;right:10px;clip-path:polygon(50% 0,100% 100%,0 100%);",
	"top right":
		"height:calc(12px / 2);width:12px;right:10px;clip-path:polygon(50% 0,100% 100%,0 100%);",
	"center left":
		"height:12px;width:calc(12px / 2);left:10px;clip-path:polygon(100% 0,100% 100%,0 50%);",
	"center center":
		"height:calc(12px / 2);width:12px;right:10px;clip-path:polygon(0 0,100% 0,50% 100%);",
	"center right":
		"height:12px;width:calc(12px / 2);right:10px;clip-path:polygon(100% 50%,0 100%,0 0);",
	"bottom left":
		"height:calc(12px / 2);width:12px;left:10px;clip-path:polygon(0 0,100% 0,50% 100%);",
	"bottom center":
		"height:calc(12px / 2);width:12px;right:10px;clip-path:polygon(0 0,100% 0,50% 100%);",
	"bottom right":
		"height:calc(12px / 2);width:12px;right:10px;clip-path:polygon(0 0,100% 0,50% 100%);",
};

const createWaitingCss = (scope: string): string => {
	const suffix = scope.replace(/[^a-zA-Z0-9_-]/g, "");
	const spin = `itmar-title-spin-${suffix}`;
	const explode = `itmar-title-explode-${suffix}`;
	const pop = `itmar-title-pop-${suffix}`;
	const burst = `itmar-title-burst-${suffix}`;

	return `
		${scope} .spinner {
			position:absolute;inset:0;border:3px solid #e0e0e0;
			border-top-color:currentColor;border-radius:50%;
			animation:${spin} 1s linear infinite;
		}
		${scope} .spinner.hold, ${scope} .particles.hold { display:none; }
		${scope} .spinner.exec, ${scope} .particles.exec { display:block; }
		${scope} .spinner.done {
			animation:${explode} 1s ease-out forwards;
			border-color:transparent;
		}
		${scope} .particles { position:absolute;inset:0;pointer-events:none; }
		${scope} .particles i {
			position:absolute;top:50%;left:50%;width:8px;height:8px;
			background:currentColor;border-radius:50%;
			transform:translate(-50%,-50%) scale(0);opacity:0;
		}
		${scope} .particles.done { animation:${burst} 1s ease-out 1 forwards; }
		${scope} .particles.done i { animation:${pop} 1s ease-out forwards; }
		${scope} .particles i:nth-child(1){--dx:0;--dy:-12}
		${scope} .particles i:nth-child(2){--dx:10;--dy:-6}
		${scope} .particles i:nth-child(3){--dx:12;--dy:0}
		${scope} .particles i:nth-child(4){--dx:10;--dy:6}
		${scope} .particles i:nth-child(5){--dx:0;--dy:12}
		${scope} .particles i:nth-child(6){--dx:-10;--dy:6}
		${scope} .particles i:nth-child(7){--dx:-12;--dy:0}
		${scope} .particles i:nth-child(8){--dx:-10;--dy:-6}
		@keyframes ${spin}{to{transform:rotate(360deg)}}
		@keyframes ${explode}{
			0%{transform:scale(1);opacity:1}
			60%{transform:scale(1.4);opacity:.7}
			100%{transform:scale(0);opacity:0}
		}
		@keyframes ${pop}{
			0%{transform:translate(-50%,-50%) scale(0);opacity:0}
			10%{transform:translate(-50%,-50%) scale(1);opacity:1}
			100%{
				transform:translate(
					calc(-50% + var(--dx)*5px),
					calc(-50% + var(--dy)*5px)
				) scale(.2);
				opacity:0;
			}
		}
		@keyframes ${burst}{from{opacity:1}to{opacity:1}}
	`;
};

const createOptionStyleCss = (
	attributes: TitleAttributes,
	scope: string,
	lang: string,
): string => {
	const { className } = attributes;
	const classes = String(className || "").split(/\s+/);
	//初期化が走っていないブロック（クラスだけ付いて optionStyle が空・一部）は、足りない項目を補って描く
	const optionStyle = completeOptionStyle(className, attributes.optionStyle);

	if (!optionStyle || !classes.includes(optionStyle.styleName)) {
		return "";
	}

	if (classes.includes("is-style-circle_marker")) {
		const circleColor =
			optionStyle.colorVal_circle ||
			optionStyle.gradientVal_circle ||
			"var(--itmar-accent-1)";
		const secondColor =
			optionStyle.colorVal_second ||
			optionStyle.gradientVal_second ||
			"var(--itmar-accent-2)";

		return `
			${scope}::before {
				content:"";position:absolute;display:block;
				width:${optionStyle.circleScale};height:${optionStyle.circleScale};
				border-radius:50%;background:${circleColor};
				top:${optionStyle.first_long}px;left:${optionStyle.first_lat}px;
				z-index:-1;
			}
			${
				optionStyle.isSecond
					? `
				${scope}::after {
					content:"";position:absolute;display:block;
					opacity:${optionStyle.second_opacity};
					width:${optionStyle.secondScale};height:${optionStyle.secondScale};
					border-radius:50%;background:${secondColor};
					top:${optionStyle.second_long}px;left:${optionStyle.second_lat}px;
					z-index:-1;
				}
			`
					: ""
			}
		`;
	}

	if (classes.includes("is-style-frame")) {
		return createFrameCss(optionStyle, scope);
	}

	if (!classes.includes("is-style-sub_copy")) return "";

	const {
		color_text_copy,
		color_background_copy,
		gradient_background_copy,
		font_style_copy,
		radius_copy,
		isIcon,
		icon_style,
		padding_copy,
		copy_content,
		alignment_copy,
	} = optionStyle;

	if (!font_style_copy || !icon_style || !padding_copy || !alignment_copy) {
		return "";
	}

	const background =
		color_background_copy ||
		gradient_background_copy ||
		"var(--itmar-accent-1)";
	const fontStyle = font_style_copy.isItalic ? "italic" : "normal";
	// コピーの文字サイズ。タイポグラフィーの設定が書くのは default_fontSize で、
	// 古い保存内容は fontSize を持つ。値が無いときに font-size:undefined を出さない。
	const copyFontSize =
		font_style_copy.default_fontSize || font_style_copy.fontSize || "16px";
	const copyMobileFontSize = font_style_copy.mobile_fontSize || copyFontSize;
	// 場所の確保に使うサイズは、これまでの計算に合わせて fontSize を優先する
	const copySpaceFontSize = font_style_copy.fontSize || copyFontSize;
	const iconSpace = icon_style.icon_space || "0px";
	const copyPadding = !isIcon
		? space_prm(padding_copy)
		: icon_style.icon_pos === "left"
		? `${padding_copy.top} ${padding_copy.right} ${padding_copy.bottom} calc(${padding_copy.left} + ${icon_style.icon_size} + ${iconSpace})`
		: `${padding_copy.top} calc(${padding_copy.right} + ${icon_style.icon_size} + ${iconSpace}) ${padding_copy.bottom} ${padding_copy.left}`;
	//サブタイトルの幅は、言語ごとの文字で違う（copy_widths）。測っていない言語は、既定の言語の幅で代える
	const langWidth = optionStyle.copy_widths?.[lang];
	const textWidth = Number(langWidth ?? optionStyle.copy_width ?? 0) || 0;
	const copyText = textForLang(copy_content, lang);
	const leftPosition =
		icon_style.icon_pos !== "left"
			? `left:calc(${padding_copy.left} + ${padding_copy.right} + ${textWidth}px);`
			: `left:${iconSpace};`;
	const centerPosition =
		icon_style.icon_pos !== "left"
			? `left:50%;transform:translateX(calc(-50% + ${textWidth / 2}px));`
			: `left:50%;transform:translateX(calc(-50% - ${textWidth / 2}px));`;
	const rightPosition =
		icon_style.icon_pos !== "left"
			? `right:${iconSpace};`
			: `right:calc(${padding_copy.left} + ${padding_copy.right} + ${textWidth}px);`;
	const alignMap: Record<PositionKey, [string, string]> = {
		"top left": ["top:0;left:0;", `top:0;${leftPosition}`],
		"top center": [
			"top:0;left:50%;transform:translateX(-50%);",
			`top:0;${centerPosition}`,
		],
		"top right": ["top:0;right:0;", `top:0;${rightPosition}`],
		"center left": [
			"top:50%;transform:translateY(-50%);left:0;",
			`top:50%;transform:translateY(-50%);${leftPosition}`,
		],
		"center center": [
			"top:50%;left:50%;transform:translate(-50%,-50%);",
			"top:50%;left:50%;transform:translate(-50%,-50%);",
		],
		"center right": [
			"top:50%;transform:translateY(-50%);right:0;",
			`top:50%;transform:translateY(-50%);${rightPosition}`,
		],
		"bottom left": ["bottom:0;left:0;", `bottom:0;${leftPosition}`],
		"bottom center": [
			"bottom:0;left:50%;transform:translateX(-50%);",
			`bottom:0;${centerPosition}`,
		],
		"bottom right": ["bottom:0;right:0;", `bottom:0;${rightPosition}`],
	};
	const alignmentPosition = normalizePositionKey(alignment_copy, "top left");
	const [beforePosition, afterPosition] = alignMap[alignmentPosition];
	const horizontalSpace = isIcon
		? `${textWidth}px + ${padding_copy.right} + ${padding_copy.left} + ${icon_style.icon_size} + ${iconSpace}`
		: `${textWidth}px + ${padding_copy.right} + ${padding_copy.left}`;
	// コピーとアイコンは同じ側に置かれるので、大きいほうのぶんだけ場所を空ける。
	// アイコンを入れていなかったときの計算は変えない。
	const verticalSpace = isIcon
		? `max(${copySpaceFontSize}, ${icon_style.icon_size}) + ${padding_copy.top} + ${padding_copy.bottom}`
		: `${copySpaceFontSize} + ${padding_copy.top} + ${padding_copy.bottom}`;
	const copySpace =
		alignmentPosition.split(" ")[0] === "center"
			? horizontalSpace
			: verticalSpace;
	const rootPadding = adjustPadding(
		"0px 0px 0px 0px",
		alignmentPosition.split(" ")[1],
		alignmentPosition.split(" ")[0],
		copySpace,
	);

	//アイコンのファミリーが保存されていないブロックがある（インスペクタは未設定を Font Awesome 6 Free として表示する）。
	//そのまま使うと font-family:"undefined" になりアイコンが出ないので、表示と同じ既定値に揃える
	const iconFamily = icon_style?.icon_family || "Font Awesome 6 Free";
	const awesomeIcon =
		isIcon && icon_style.icon_type === "awesome"
			? `
			${scope}::after {
				content:"\\${icon_style.icon_name}";
				font-family:"${escapeCssContent(iconFamily)}";
				font-weight:${iconFamily === "Font Awesome 6 Free" ? "900" : "400"};
				position:absolute;font-size:${icon_style.icon_size};
				color:${icon_style.icon_color};${afterPosition}
			}
		`
			: "";
	const imageIcon =
		isIcon &&
		(icon_style.icon_type === "image" || icon_style.icon_type === "avatar")
			? `
			${scope} img {
				position:absolute;width:${icon_style.icon_size};
				height:${icon_style.icon_size};${afterPosition}
			}
		`
			: "";

	return `
		${scope} { padding:${rootPadding}; }
		${scope}::before {
			font-size:${copyFontSize};
			font-family:${font_style_copy.fontFamily};
			font-weight:${font_style_copy.fontWeight};
			font-style:${fontStyle};position:absolute;${beforePosition}
			content:"${escapeCssContent(copyText)}";
			color:${color_text_copy};border-radius:${radius_prm(radius_copy)};
			background:${background};padding:${copyPadding};line-height:1;
				/* コピーは position:absolute なので、改行しないと、タイトルの幅（親の幅）で折り返される。1行の幅で測って場所を取っている（copy_width）のとも合わせる */
				white-space:nowrap;
		}
		${MEDIA_MOBILE} {
			${scope}::before { font-size:${copyMobileFontSize}; }
		}
		${awesomeIcon}
		${imageIcon}
	`;
};

/**
 * エディタとフロントエンドで共有するスコープ付きCSSを生成する。
 *
 * 見出しの文字サイズはここでは出さない。テーマの theme.json が
 * styles.elements.h1〜h6 で持つ（要素セレクタが見出しに直接当たるため、
 * ブロック側でラッパーに指定しても負ける）。文字サイズはテーマの役割とする。
 */
export const createTitleStyleCss = (
	attributes: TitleAttributes,
	scopes: TitleStyleScopes,
): string => {
	const { root: rootScope, inner: innerScope } = scopes;
	const {
		headingType = "H2",
		headingSizeDesktop,
		headingSizeMobile,
		headingFluidDesktop,
		headingFluidMobile,
		align,
		default_val,
		mobile_val,
		isVertical,
		shadow_result,
		is_shadow,
		is_underLine,
		is_waiting,
		is_wrap,
		underLine_prop = defaultUnderLineProp,
		linkKind,
		menu_pos = "bottom right",
		bgColor_underLine,
		bgGradient_underLine,
	} = attributes;

	const headingSelector = `${innerScope} ${headingType}`;
	const rotation = normalizeTitleRotation(attributes);
	const rotationTarget = getTitleAnimationType(attributes) === "rotate" ? `${innerScope} .itmar-title-circle` : headingSelector;
	const background =
		bgColor_underLine ||
		bgGradient_underLine ||
		"var(--itmar-content)";
	const shadow =
		is_shadow && shadow_result
			? cssValueToString(convertToScss(shadow_result))
			: "";
	//スペースの設定
	const default_padding_prm = space_prm(default_val.padding_heading);
	const mobile_padding_prm = space_prm(mobile_val.padding_heading);

	const default_renderedPadding =
		linkKind === "submenu"
			? adjustPadding(
					default_padding_prm,
					normalizePositionKey(menu_pos, "bottom right").split(" ")[1],
					"center",
			  )
			: default_padding_prm;
	const mobile_renderedPadding =
		linkKind === "submenu"
			? adjustPadding(
					mobile_padding_prm,
					normalizePositionKey(menu_pos, "bottom right").split(" ")[1],
					"center",
			  )
			: mobile_padding_prm;

	const underlineCss = is_underLine
		? createUnderLineCss(headingSelector, underLine_prop, background)
		: "";
	const submenuCss =
		linkKind === "submenu"
			? `
		${headingSelector}::before {
			content:"";position:absolute;top:50%;transform:translateY(-50%);
			background:var(--itmar-content);
			${menuArrowDirections[normalizePositionKey(menu_pos, "bottom right")] || ""}
		}
	`
			: "";

	/*
	 * 幅を％で指定したときは、見出しの親（ブロックと内側のラッパー）が中身に合わせた幅（fit-content）だと、
	 * 100% が「中身の幅」になり、親のグループに広がらない。％のときは、ブロック自身にその幅を持たせ、
	 * 内側と見出しはそれを100%で受ける（％は、親のグループに対する割合になる）。
	 * px などのときは、これまでどおり。
	 */
	const percentOf = (w?: string): string | null => {
		const v = (w ?? "").trim();
		return /^\d+(\.\d+)?%$/.test(v) ? v : null;
	};
	const defaultPercent = percentOf(default_val.width);
	const mobilePercent = percentOf(mobile_val.width);
	const rootWidthCss = (percent: string | null): string =>
		`${rootScope}${rootScope} { width: ${percent ?? "fit-content"}; }
		${innerScope} { width: ${percent ? "100%" : "fit-content"}; ${
			//内側の右の余白（矢印の分など）が、幅の外にはみ出さないようにする
			percent ? "box-sizing: border-box;" : "box-sizing: content-box;"
		} }`;
	const headingWidth = (percent: string | null, w?: string): string =>
		percent ? "100%" : (w ?? "fit-content");

	return `
		${rootScope} {
			${shadow}
		}
		${defaultPercent ? rootWidthCss(defaultPercent) : ""}
		${innerScope} {
			position:relative;z-index:10;
		}
		${headingSelector} {
			box-sizing: border-box;
			position:relative;padding:${default_renderedPadding};
			width: ${headingWidth(defaultPercent, default_val.width)};
			text-align: ${align};
			white-space:${is_wrap ? "pre-wrap" : "nowrap !important"};
			margin:0;font-weight:inherit;
			${createHeadingSizeCss(
				headingSizeDesktop,
				headingSizeMobile,
				MEDIA_MOBILE,
				headingFluidDesktop,
				headingFluidMobile,
			)}
			${isVertical ? "writing-mode:vertical-rl;text-orientation:upright;height:max-content;" : ""}
			${MEDIA_MOBILE} {
				padding:${mobile_renderedPadding};
				width: ${headingWidth(mobilePercent, mobile_val.width)};
			}
		}
		${defaultPercent || mobilePercent ? `${MEDIA_MOBILE} { ${rootWidthCss(mobilePercent)} }` : ""}
		${innerScope} a { text-decoration:none !important; }
		/* リンクで包んだときの外側の a。ブラウザ既定の青・下線・訪問済みの色が出ないようにする */
		${rootScope} > a, ${rootScope} > a:visited { text-decoration:none !important; color:inherit; }
		${getTitleAnimationType(attributes) === "marquee" ? `
		${rootScope}${rootScope}{width:${default_val.width || "100%"};min-width:0;max-width:100%;}
		${innerScope}{width:100%;min-width:0;}
		${MEDIA_MOBILE}{${rootScope}${rootScope}{width:${mobile_val.width || "100%"};}}
		` : ""}
		${attributes.textGradient ? `${headingSelector},${innerScope} .itmar-marquee-item {${textGradientCss(attributes.textGradient)}}` : ""}
		${textEffectsCss(attributes,innerScope,headingSelector)}
		${underlineCss}
		${submenuCss}
		${is_waiting ? createWaitingCss(innerScope) : ""}
		${createOptionStyleCss(attributes, innerScope, scopes.lang ?? currentViewLang())}
		${rotation.direction !== "none" ? `${rotationTarget} { animation: itmar-title-continuous-turn ${rotation.duration}s linear infinite ${rotation.direction === "counterclockwise" ? "reverse" : "normal"};transform-origin:center; }
		@media(prefers-reduced-motion:reduce){${rotationTarget}{animation:none!important}}` : ""}
	`;
};
