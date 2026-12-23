import { mountTextEffects, normalizeOutline, normalizeTextShadow } from "./textEffects";
import { mountMarquee, normalizeMarquee } from "./marquee";
import { normalizeTextGradient } from "./textGradient";
import { __ } from "@wordpress/i18n";
import * as React from "react";
import type { CSSProperties } from "react";

import {
	useIsIframeMobile,
	useElementStyleObject,
	ShadowStyle,
	//align_prm,
	ShadowElm,
	PageSelectControl,
	ArchiveSelectControl,
	ArchiveTermSelect,
	archiveBaseUrl,
	archiveTermQuery,
	IconSelectControl,
	TypographyControls,
	isValidUrlWithUrlApi,
	FormatSelectControl,
	displayFormated,
} from "itmar-block-packages";

import { createTitleInnerScope, createTitleStyleCss } from "./StyleWapper";
import { mountCircleText, isCirclePercentageWidth, type CircleLayout } from "./circleText";
import { normalizeTitleRotation, type TitleRotation } from "./titleRotation";
import { getTitleAnimationType, type TitleAnimationType } from "./titleAnimation";
import {
	formatStoredTitleDate,
	formatTitleDate,
	getValidIsoDate,
} from "./date";
import {
	DEFAULT_LANG,
	canTranslateBlock,
	defaultText,
	isLangMap,
	setEditLang,
	textForLang,
	translateText,
	useEditLang,
	useTranslationConfig,
	withLangText,
} from "./lang";
import apiFetch from "@wordpress/api-fetch";
import { ReactComponent as Play } from "../../../assets/img/circle-play.svg";
import { ReactComponent as Stop } from "../../../assets/img/circle-stop.svg";

import {
	Button,
	PanelBody,
	PanelRow,
	ToggleControl,
	RangeControl,
	RadioControl,
	Modal,
	DateTimePicker,
	TextControl,
	TextareaControl,
	SelectControl,
	ToolbarDropdownMenu,
	ToolbarGroup,
	ToolbarButton,
	Icon,
	BoxControl,
	__experimentalUnitControl as UnitControl,
	AlignmentMatrixControl,
} from "@wordpress/components";
import {
	useBlockProps,
	useInnerBlocksProps,
	RichText,
	BlockControls,
	AlignmentToolbar,
	InspectorControls,
	__experimentalPanelColorGradientSettings as PanelColorGradientSettings,
	__experimentalBorderRadiusControl as BorderRadiusControl,
} from "@wordpress/block-editor";

import "./editor.scss";
import { decideStyleChange } from "./styleChange";
import {
	CHAR_ANIME_DEFAULT,
	charAnimeVars,
	normalizeCharAnime,
	splitCharsHtml,
	type CharAnime,
} from "./charAnime";
import {
	FLUID_SIZE_DEFAULT,
	HEADING_SIZE_FLUID,
	HEADING_SIZE_LEVELS,
	type FluidSize,
} from "./headingSize";
import {
	circleMarkerDefaults,
	completeOptionStyle,
	frameDefaults,
	subCopyDefaults,
} from "./optionStyleDefaults";
import { frameTypeDefaults, type FrameType } from "./frame";
import { useEffect, useMemo, useRef, useState } from "@wordpress/element";
import { useSelect, useDispatch } from "@wordpress/data";
import { toStyleRecord } from "../front-common";
import type {
	CurrentUserResponse,
	NoticesActions,
	ShadowStyleResult,
	SiteInfoResponse,
	TitleAttributes,
	TitleEditProps,
	TitleOptionStyle,
	UnderLineDirection,
} from "./types";

type ShadowState = Parameters<typeof ShadowElm>[0];
type BoxControlValue = Partial<
	Record<"top" | "right" | "bottom" | "left", string | undefined>
>;
type AlignmentMatrixValue = React.ComponentProps<
	typeof AlignmentMatrixControl
>["value"];
type IconSelectValue = Parameters<
	NonNullable<React.ComponentProps<typeof IconSelectControl>["onChange"]>
>[0];

interface BlockEditorSelectors {
	hasSelectedInnerBlock: (clientId: string, deep?: boolean) => boolean;
	getBlockParents: (clientId: string) => string[];
	getBlock: (clientId: string) => { attributes?: Record<string, any> } | null;
}

const isSelectInfo = (
	value: unknown,
): value is { slug: string; link: string } =>
	Boolean(
		value && typeof value === "object" && "slug" in value && "link" in value,
	);

const HOME_URL_TOKEN = "[home_url]";

/**
 * 現在のサイト内の絶対URLを、環境に依存しないURLへ変換する。
 * 外部URLはそのまま返す。
 */
const toPortableUrl = (url: string, homeUrl: string): string => {
	const value = String(url ?? "").trim();
	const normalizedHomeUrl = String(homeUrl ?? "")
		.trim()
		.replace(/\/+$/, "");

	if (!value || !normalizedHomeUrl) {
		return value;
	}

	if (value === normalizedHomeUrl || value === `${normalizedHomeUrl}/`) {
		return HOME_URL_TOKEN;
	}

	const isInternalUrl =
		value.startsWith(`${normalizedHomeUrl}/`) ||
		value.startsWith(`${normalizedHomeUrl}?`) ||
		value.startsWith(`${normalizedHomeUrl}#`);

	return isInternalUrl
		? `${HOME_URL_TOKEN}${value.slice(normalizedHomeUrl.length)}`
		: value;
};

//スペースのリセットバリュー
const padding_resetValues = {
	top: "10px",
	left: "10px",
	right: "10px",
	bottom: "10px",
};

/**
 * インスペクターの入力欄用。RichText の値は HTML で、"&" は "&amp;" で入っている。
 * 太字などの書式（タグ）を含まない文字は、エンティティを戻して見せ、入力されたときに戻す。
 * タグを含む文字は、書式を壊さないよう、そのままの文字で見せて、そのまま書き込む。
 */
const hasMarkup = (html: string) => /<[^>]+>/.test(html);
const htmlToPlain = (html: string) =>
	hasMarkup(html)
		? html
		: html
				.replace(/&nbsp;/g, " ")
				.replace(/&lt;/g, "<")
				.replace(/&gt;/g, ">")
				.replace(/&amp;/g, "&");
const plainToHtml = (plain: string, current: string) =>
	hasMarkup(current)
		? plain
		: plain.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

//リセットバリュー

const units = [
	{ value: "px", label: "px" },
	{ value: "em", label: "em" },
	{ value: "rem", label: "rem" },
];

//ヘッダーレベルアイコン
const getIconForLevel = (level: number) => {
	return (
		<svg width="20" height="20" xmlns="http://www.w3.org/2000/svg">
			<text x="0" y="15" fontSize="15" fontWeight="bold">{`H${level}`}</text>
		</svg>
	);
};
/**
 * コピーの長さ。
 *
 * canvas の font には `var(--wp--preset--font-family--gothic)` のような CSS 変数を
 * 書けない。指定が不正だと canvas は既定の 10px sans-serif のまま測るため、
 * テーマのフォントをプリセット参照で持たせていると実寸より狭い値になる。
 * host（ブロックの要素）のある文書に実際の要素を置いて測る。
 */
const measureTextWidth = (
	text: string,
	fontSize = "16px",
	fontFamily = "sans-serif",
	fontWeight?: string,
	host?: HTMLElement | null,
) => {
	if (!text) return 0;
	const doc = host?.ownerDocument ?? document;
	const parent = doc.body;
	if (!parent) return 0;
	const probe = doc.createElement("span");
	probe.textContent = text;
	probe.setAttribute("aria-hidden", "true");
	probe.style.cssText =
		"position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;pointer-events:none;";
	if (fontSize) probe.style.fontSize = fontSize;
	if (fontFamily) probe.style.fontFamily = fontFamily;
	if (fontWeight) probe.style.fontWeight = fontWeight;
	parent.appendChild(probe);
	const width = probe.getBoundingClientRect().width;
	probe.remove();
	return width;
};

const toStyleObject = (value: unknown): Record<string, unknown> => {
	if (!value) return {};
	if (typeof value === "string") {
		try {
			const parsed = JSON.parse(value);
			return parsed && typeof parsed === "object" ? parsed : {};
		} catch {
			return {};
		}
	}
	return typeof value === "object" ? (value as Record<string, unknown>) : {};
};

const toBoxValues = (
	current: TitleAttributes["padding_heading"],
	value: BoxControlValue,
) => ({
	...current,
	...Object.fromEntries(
		Object.entries(value).filter(
			(entry): entry is ["top" | "right" | "bottom" | "left", string] =>
				typeof entry[1] === "string",
		),
	),
});

export default function Edit({
	attributes,
	setAttributes,
	clientId,
	isSelected,
}: TitleEditProps) {
	const {
		headingContent,
		uniqueID,
		headingType,
		headingSizeDesktop,
		headingSizeMobile,
		headingFluidDesktop,
		headingFluidMobile,
		charAnime,
		titleType,
		align,
		isVertical,
		default_val,
		mobile_val,
		optionStyle,
		shadow_element,
		is_shadow,
		is_underLine,
		is_wrap,
		is_waiting,
		waiting_state,
		underLine_prop,
		bgColor_underLine,
		bgGradient_underLine,
		linkKind,
		menu_pos,
		is_title_menu,
		mobile_submenu,
		selectedSlug,
		archiveTerm,
		selectedPageUrl,
		isBlank,
		dateValue,
		userFormat,
		freeStrFormat,
		decimal,
		className,
		langSwitch,
		langManual,
	} = attributes;

	//言語ごとの文字を持てるのは、書式を使わない通常のタイトルだけ
	const canMultiLang = titleType === "plaine" && !userFormat;
	//翻訳する言語と対象は、slug-translater の設定。プラグインがないときは、手入力の JP と EN だけ
	const translationConfig = useTranslationConfig();
	const langOptions = translationConfig.languages;
	const canAutoTranslate =
		canMultiLang && canTranslateBlock(translationConfig, "itmar/design-title");
	const editLang = useEditLang();
	const activeLang = canMultiLang ? editLang : DEFAULT_LANG;
	//入力欄に出す、編集中の言語の文字
	const shownText = textForLang(headingContent, activeLang);
	//非同期の翻訳が終わったときに、最新の属性を読むための参照
	const latestRef = useRef({ headingContent, langManual });
	latestRef.current = { headingContent, langManual };
	const translateTimer = useRef<number>(0);
	useEffect(() => () => window.clearTimeout(translateTimer.current), []);

	//テキストの配置
	// const align_style = align_prm(align, true);
	// const alignStyleObject =
	// 	typeof align_style === "object" && align_style !== null ? align_style : {};

	const { createNotice } = useDispatch("core/notices") as NoticesActions;

	/**
	 * 既定の言語の文字を、指定した言語に自動翻訳して入れる。
	 * 手で直した言語（langManual）は、force が true のとき（ボタンで頼んだとき）以外は上書きしない。
	 */
	const autoTranslate = async (langs: string[], force: boolean) => {
		const source = defaultText(latestRef.current.headingContent);
		if (!source.trim()) return;
		const results: Record<string, string> = {};
		for (const lang of langs) {
			if (!force && latestRef.current.langManual?.[lang]) continue;
			const res = await translateText(source, lang);
			if (!res.ok) {
				createNotice("error", res.message, {
					type: "snackbar",
					isDismissible: true,
				});
				return;
			}
			results[lang] = res.text;
		}
		if (Object.keys(results).length === 0) return;
		let next = latestRef.current.headingContent;
		const manual = { ...(latestRef.current.langManual ?? {}) };
		Object.entries(results).forEach(([lang, text]) => {
			next = withLangText(next, lang, text);
			delete manual[lang];
		});
		setAttributes({
			headingContent: next,
			langManual: Object.keys(manual).length ? manual : undefined,
		});
	};

	//モバイルの判定
	const isMobile = useIsIframeMobile();

	//ブロックの参照
	const blockRef = useRef<HTMLDivElement | null>(null);
	const editorRootClass = `itmar-title-editor-${clientId.replace(
		/[^a-zA-Z0-9_-]/g,
		"",
	)}`;
	const editorRootScope = `.${editorRootClass}`;

	const blockStyle: CSSProperties = {
		position: is_title_menu ? "relative" : "static",
		//...alignStyleObject,
	};

	const blockProps = useBlockProps({
		ref: blockRef,
		style: blockStyle,
		className: `${editorRootClass}${getTitleAnimationType(attributes) === "rotate" && titleType === "plaine" ? " has-itmar-circle-text" : ""}`,
	});
	const editorStyleCss = createTitleStyleCss(attributes, {
		root: editorRootScope,
		inner: createTitleInnerScope(editorRootScope),
		lang: activeLang,
	});

	//ブロックのインナースタイルを取得
	const styleObject = useElementStyleObject(blockRef, blockStyle);

	useEffect(() => {
		if (styleObject) {
			const parseObj = toStyleObject(styleObject);
			if (Object.keys(parseObj).length !== 0) {
				//背景色変更によるシャドー属性の書き換え
				const baseColor = parseObj.backgroundColor;
				if (baseColor && !/^(transparent|rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*0(\.0+)?\s*\))$/.test(String(baseColor))) {
					if ((attributes.shadow_element as { baseColor?: string } | undefined)?.baseColor !== baseColor) {
						setAttributes({
							shadow_element: { ...shadow_element, baseColor: baseColor },
						});
					}
					const new_shadow = ShadowElm({
						...(shadow_element as unknown as ShadowState),
						baseColor: String(baseColor),
					});
					if (new_shadow) {
						const nextShadow = toStyleRecord(new_shadow.style);
						if (JSON.stringify(nextShadow) !== JSON.stringify(attributes.shadow_result)) {
							setAttributes({ shadow_result: nextShadow });
						}
					}
				}
				//スタイルオブジェクトをブロックの属性に書き込む
				if (JSON.stringify(parseObj) !== JSON.stringify(attributes.block_style)) {
					setAttributes({ block_style: parseObj });
				}
			}
		}
	}, [styleObject]);

	//最初の状態
	const prevClassRef = useRef<string | null>(null);

	// ローカル状態の作成
	const [localOptionStyle, setLocalOptionStyle] = useState<TitleOptionStyle>(
		optionStyle ?? {},
	);
	//このブロックが最後に書いた（または取り込んだ）optionStyle
	const syncedOptionRef = useRef(JSON.stringify(optionStyle ?? {}));

	// localOptionStyle の変更があるたびに setAttributes を呼び出す
	useEffect(() => {
		let textWidth;
		let copyWidths: Record<string, number> | undefined;
		const copyValue = optionStyle?.copy_content;
		const measureCopy = (text: string) =>
			measureTextWidth(
				text,
				optionStyle.font_style_copy?.fontSize,
				optionStyle.font_style_copy?.fontFamily,
				optionStyle.font_style_copy?.fontWeight,
				blockRef.current,
			);
		if (defaultText(copyValue)) {
			// textWidthの計算（既定の言語）
			textWidth = measureCopy(defaultText(copyValue));
			//ほかの言語は、言語ごとの文字で幅が違うので、別に測る
			if (isLangMap(copyValue)) {
				copyWidths = {};
				Object.entries(copyValue).forEach(([code, text]) => {
					if (code !== DEFAULT_LANG && text) {
						copyWidths![code] = measureCopy(text);
					}
				});
			}
		}
		const setOption = defaultText(copyValue)
			? { ...localOptionStyle, copy_width: textWidth, copy_widths: copyWidths }
			: localOptionStyle;

		// 値が変わらないときは書き込まない（開いただけで「変更あり」にしない）
		if (JSON.stringify(setOption) !== JSON.stringify(optionStyle ?? {})) {
			syncedOptionRef.current = JSON.stringify(setOption);
			setAttributes({ optionStyle: setOption });
		}
	}, [localOptionStyle]);

	//外から書き換えられた optionStyle（マークダウンブロックの写し、元に戻す操作など）を取り込む。
	//取り込まないと、次の操作で古い設定を書き戻してしまう
	useEffect(() => {
		const incoming = JSON.stringify(optionStyle ?? {});
		if (incoming === syncedOptionRef.current) return;
		syncedOptionRef.current = incoming;
		if (incoming !== JSON.stringify(localOptionStyle)) {
			setLocalOptionStyle(optionStyle ?? {});
		}
	}, [optionStyle]);

	// titleTypeの変更があるたびに titleの内容を変える
	const [siteTitle, setSiteTitle] = useState("");
	useEffect(() => {
		if (titleType === "site" || titleType === "catch") {
			const fetchSiteInfo = async () => {
				try {
					const response = (await apiFetch({ path: "/" })) as SiteInfoResponse;
					if (titleType === "site") {
						setSiteTitle(response.name ?? "");
					} else {
						setSiteTitle(response.description ?? "");
					}
				} catch (error) {
					console.error("Error fetching data:", error);
				}
			};
			fetchSiteInfo();
		} else if (titleType === "user") {
			async function fetchUserName() {
				try {
					const res = (await apiFetch({
						path: "/itmar/v1/current-user",
					})) as CurrentUserResponse;

					const name = res.is_logged_in
						? res.display_name ?? ""
						: __("Guest", "block-collections");
					//setSiteTitle(`ようこそ、${name} さん`);
					setSiteTitle(freeStrFormat.replace("%s", name));
					//アバターの情報をオプションスタイルに渡しておく
					if (optionStyle) {
						optionStyle.icon_style = {
							...optionStyle?.icon_style,
							icon_type: "avatar",
							avatar_url: res.avatar_url ?? "",
						};
					}
				} catch (error) {
					console.error("Error fetching data:", error);
				}
			}

			fetchUserName();
		} else if (titleType === "date") {
			setHeadingContentVal(
				formatStoredTitleDate(headingContent, dateValue, userFormat),
			);
		} else {
			const formatedValue = displayFormated(
				defaultText(headingContent),
				userFormat,
				freeStrFormat,
				decimal,
			);
			setHeadingContentVal(formatedValue);
		}
	}, [titleType, userFormat, freeStrFormat, decimal]);

	const frameType: FrameType =
		optionStyle?.frameType in frameTypeDefaults
			? (optionStyle.frameType as FrameType)
			: "cross";

	//スタイル変更時のデフォルト再設定
	const execHandle = () => {
		let reset_style;
		if (className?.split(" ").includes("is-style-circle_marker")) {
			reset_style = circleMarkerDefaults();
		} else if (className?.split(" ").includes("is-style-sub_copy")) {
			reset_style = subCopyDefaults();
		} else if (className?.split(" ").includes("is-style-frame")) {
			reset_style = frameDefaults();
		} else {
			reset_style = {};
		}

		setLocalOptionStyle(reset_style);

		//refの更新
		prevClassRef.current = className ?? null;
		//確認待ちフラグをオフ
		const removeClass = className
			? className.replace(/\bauto_attr_change\b/, "").trim()
			: "";

		setAttributes({
			isIdle: false,
			className: removeClass,
		});
		//確認ダイアログを消す
		setIsChangeModalOpen(false);
	};

	const cancelHandle = () => {
		//キャンセルが押されたことを記録
		setIsCancelFlg(true);
		//classNameを元に戻す
		setAttributes({ className: prevClassRef.current ?? undefined });
		//確認ダイアログを消す
		setIsChangeModalOpen(false);
	};

	//スタイル変更確認ダイアログ操作関数
	const [isCangeModalOpen, setIsChangeModalOpen] = useState(false);
	const [isCancelFlg, setIsCancelFlg] = useState(false);

	//スタイル変更によるoptionStyleの初期化
	useEffect(() => {
		//最初のレンダリングでは初期化
		if (prevClassRef.current !== null) {
			//auto_attr_changeの取り外しのみの時は処理しない
			// const removeAuto = prevClassRef.current
			// 	.replace(/\bauto_attr_change\b/, "")
			// 	.trim();
			// if (removeAuto === className) {
			// 	return;
			// }
			//isCancelFlgがtrueのときはfalseに戻して何もしない
			if (isCancelFlg) {
				//確認待ちフラグをオン
				//setAttributes({ isIdle: false });
				setIsCancelFlg(false);
				return;
			}
			const action = decideStyleChange(
				prevClassRef.current,
				className,
				optionStyle,
				!!isSelected,
			);
			if (action === "reset") {
				execHandle();
			} else if (action === "confirm") {
				//確認ダイアログの表示
				setIsChangeModalOpen(true);
			} else {
				prevClassRef.current = className ?? null;
			}
		} else {
			prevClassRef.current = className ?? null;
			//最初からスタイルのクラスが付いていて、optionStyle の初期化が済んでいないブロックを補う
			const completed = completeOptionStyle(className, optionStyle);
			if (completed && completed !== optionStyle) {
				setLocalOptionStyle(completed);
			}
		}
	}, [className]);

	//iframeにfontawesomeを読み込む
	//useFontawesomeIframe();

	//TextControlの表示用変数

	//サブタイトルの文字は、言語ごとに持てる。入力欄には、編集中の言語の文字を出す
	const copyInputValue = textForLang(
		localOptionStyle.copy_content ?? "SAMPLE",
		activeLang,
	);
	const copyLatest = useRef(localOptionStyle);
	copyLatest.current = localOptionStyle;
	const copyTimer = useRef<number>(0);
	useEffect(() => () => window.clearTimeout(copyTimer.current), []);
	//サブタイトルの自動翻訳（このブロックが翻訳の対象で、エンジンが使えるとき）
	const canTranslateCopy = canTranslateBlock(
		translationConfig,
		"itmar/design-title",
	);
	const autoTranslateCopy = async () => {
		const source = defaultText(copyLatest.current.copy_content);
		if (!source.trim()) return;
		const results: Record<string, string> = {};
		for (const lang of langOptions.map((l) => l.value)) {
			if (lang === DEFAULT_LANG) continue;
			//手で直した言語は、上書きしない
			if (copyLatest.current.copy_manual?.[lang]) continue;
			const res = await translateText(source, lang);
			if (!res.ok) {
				createNotice("error", res.message, {
					type: "snackbar",
					isDismissible: true,
				});
				return;
			}
			results[lang] = res.text;
		}
		if (Object.keys(results).length === 0) return;
		setLocalOptionStyle((prev) => {
			let next: unknown = prev.copy_content;
			Object.entries(results).forEach(([lang, text]) => {
				next = withLangText(next, lang, text);
			});
			return { ...prev, copy_content: next };
		});
	};

	//サブメニュー（インナーブロック）
	const hasSelectedInnerBlock = useSelect(
		(select) => {
			const blockEditor = select(
				"core/block-editor",
			) as unknown as BlockEditorSelectors;
			return blockEditor.hasSelectedInnerBlock(clientId, true);
		},
		[clientId],
	); //ブロックの選択状態を把握

	//親ブロックがメニューかサブメニューの判定
	const [menuItemFlg, setMenuItemFlg] = useState(false);
	useSelect(
		(select) => {
			const blockEditor = select(
				"core/block-editor",
			) as unknown as BlockEditorSelectors;
			//親IDを取得
			const parentBlockIds = blockEditor.getBlockParents(clientId);
			// 各親ブロックを走査
			for (let i = 0; i < parentBlockIds.length; i++) {
				const parentBlock = blockEditor.getBlock(parentBlockIds[i]);
				if (!parentBlock) continue;
				if (parentBlock.attributes?.is_menu) {
					setMenuItemFlg(true);
					break;
				}
				if (parentBlock.attributes?.is_submenu) {
					setMenuItemFlg(true);
					break;
				}
			}
		},
		[clientId],
	);

	//メニューアイテムフラグをオンにする
	useEffect(() => {
		// 値が変わらないときは書き込まない（開いただけで「変更あり」にしない）
		if (Boolean(attributes.isMenuItem) !== menuItemFlg) {
			setAttributes({ isMenuItem: menuItemFlg });
		}
	}, [menuItemFlg]);

	const subMenuBlocksProps = useInnerBlocksProps(
		{
			className: `submenu-block ${
				hasSelectedInnerBlock ? "visible" : ""
			} ${menu_pos.replace(/ /g, "_")} mobile_${
				mobile_submenu ?? (is_title_menu ? "virtical" : "horizen")
			}`,
		},
		{
			allowedBlocks: ["itmar/design-group"],
			template: [
				[
					"itmar/design-group",
					{ is_submenu: true },
					[["itmar/design-title", { headingType: "H3" }]],
				],
			],
			templateLock: false,
		},
	);

	const [headingContentVal, setHeadingContentVal] = useState(shownText);

	//他のブロック（design-calender の年月の表示、予約ブロックの選択日など）が headingContent を書き換えたとき、入力欄の表示へ反映する。
	//数値などの書式を使うタイトルは表示が属性と一致しないので対象にしない（日付形式は別に扱う）
	useEffect(() => {
		//日付形式のタイトルは、保存されている日付を書式に当てた文字を表示する
		if (titleType === "date") {
			const shown = formatStoredTitleDate(headingContent, dateValue, userFormat);
			if (shown !== headingContentVal) {
				setHeadingContentVal(shown);
			}
			return;
		}
		if (titleType !== "plaine" || userFormat) return;
		if (shownText !== headingContentVal) {
			setHeadingContentVal(shownText);
		}
	}, [headingContent, activeLang]);

	/**
	 * 文字アニメーションのプレビュー。キャンバスの入力欄（RichText）を、いったん分割済みの見出しに
	 * 置き換えて動かし、終わったら入力欄に戻す。ready: 初期状態を描く / play: 動かす / off: 通常表示
	 */
	const [charPhase, setCharPhase] = useState<"off" | "ready" | "play">("off");
	const charPreviewTimer = useRef<number>(0);
	useEffect(() => () => window.clearTimeout(charPreviewTimer.current), []);
	const charCfg = normalizeCharAnime(charAnime);
	const charSplit = useMemo(
		() =>
			charPhase !== "off" && charCfg && getTitleAnimationType(attributes) !== "rotate"
				? splitCharsHtml(headingContentVal)
				: { html: "", count: 0 },
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[charPhase === "off", headingContentVal],
	);
	useEffect(() => {
		if (charPhase !== "ready") return;
		let frame2 = 0;
		const frame1 = requestAnimationFrame(() => {
			frame2 = requestAnimationFrame(() => {
				//分割した見出しを、強制的に配置させて、初期状態を確定させる
				blockRef.current
					?.querySelector<HTMLElement>(".itmar-char-anime")
					?.getBoundingClientRect();
				setCharPhase("play");
			});
		});
		return () => {
			cancelAnimationFrame(frame1);
			cancelAnimationFrame(frame2);
		};
	}, [charPhase]);
	const startCharPreview = () => {
		if (!charCfg) return;
		window.clearTimeout(charPreviewTimer.current);
		//初期状態を描かせてから動かす（同じ描画に入れると transition が走らず、いきなり終わりの状態になる）
		setCharPhase("ready");
		const total = charCfg.delay + charCfg.stagger * 40 + charCfg.duration;
		charPreviewTimer.current = window.setTimeout(
			() => setCharPhase("off"),
			(Math.min(total, 8) + 0.8) * 1000,
		);
	};
	const setCharAnime = (patch: Partial<CharAnime> | null) => {
		if (patch === null) {
			setAttributes({ charAnime: undefined });
			return;
		}
		setAttributes({
			charAnime: { ...CHAR_ANIME_DEFAULT, ...(charCfg ?? {}), ...patch },
		});
	};

	/**
	 * インスペクターの入力欄の下書き。打つたびに属性へ書くと、そのたびにブロックが
	 * 描き直されて、文字ごとのアニメーションが走ってしまう。入力欄から外れたときに書き込む。
	 */
	const [titleDraft, setTitleDraft] = useState(() => htmlToPlain(headingContentVal));
	const titleDraftEditing = useRef(false);
	useEffect(() => {
		if (!titleDraftEditing.current) {
			setTitleDraft(htmlToPlain(headingContentVal));
		}
	}, [headingContentVal]);

	/**
	 * タイトルの文字を、編集中の言語へ書き込む。キャンバスの入力欄（RichText）と、
	 * インスペクターの入力欄の両方から使う。
	 */
	const commitHeadingText = (processedContent: string) => {
		const nextContent = withLangText(
			headingContent,
			activeLang,
			processedContent,
		);
		if (activeLang === DEFAULT_LANG) {
			setAttributes({ headingContent: nextContent });
			//既定の言語を書き換えたら、少し待って、ほかの言語を自動翻訳する
			if (canAutoTranslate) {
				window.clearTimeout(translateTimer.current);
				translateTimer.current = window.setTimeout(() => {
					autoTranslate(
						langOptions
							.map((l) => l.value)
							.filter((code) => code !== DEFAULT_LANG),
						false,
					);
				}, 1500);
			}
		} else {
			//ほかの言語を手で直したら、自動翻訳で上書きしない印を付ける
			setAttributes({
				headingContent: nextContent,
				langManual: { ...(langManual ?? {}), [activeLang]: true },
			});
		}
		setHeadingContentVal(processedContent);
	};

	//リッチテキストをコンテンツにする
	const renderRichText = () => {
		if (charPhase !== "off" && charCfg && getTitleAnimationType(attributes) !== "rotate") {
			const Tag = headingType.toLowerCase() as "h2";
			return (
				<Tag
					className={`itmar-char-anime${charPhase === "play" ? " is-char-playing" : ""}`}
					data-char-anime={charCfg.pattern}
					style={charAnimeVars(charCfg)}
					dangerouslySetInnerHTML={{ __html: charSplit.html }}
				/>
			);
		}
		return (
			<RichText
				tagName={headingType.toLowerCase() as keyof HTMLElementTagNameMap}
				className={getTitleAnimationType(attributes) === "rotate" && titleType === "plaine" ? "itmar-circle-source" : undefined}
				onChange={(newContent: string | { text?: string }) => {
					let processedContent: string;

					//リッチテキストの戻り値がオブジェクトの場合に対応
					if (typeof newContent === "object" && newContent !== null) {
						// オブジェクトの場合、textプロパティを使用
						processedContent = (newContent as { text?: string }).text || "";
					} else {
						// 文字列の場合はそのまま使用
						processedContent = newContent;
					}
					commitHeadingText(processedContent);
				}}
				onFocus={() => {
					if (titleType === "date") {
						//タイトルタイプがdateの時は日付入力ダイアログをだす
						setIsDateModal(true);
					}
				}}
				onBlur={() => {
					//URLバリデーションチェック
					if (linkKind === "url") {
						if (!isValidUrlWithUrlApi(headingContentVal)) {
							createNotice(
								"error",
								__(
									"The input string is not in URL format.",
									"block-collections",
								),
								{ type: "snackbar", isDismissible: true },
							);
							// バリデーションエラーがある場合、表示を元の値に戻す
							setHeadingContentVal(shownText);
						} else {
							//URLの形式を確認してリンク先をセット
							setAttributes({
								headingContent: headingContentVal,
								selectedPageUrl: toPortableUrl(
									headingContentVal,
									itmar_option.home_url,
								),
							});
						}
					} else {
						//setAttributes({ headingContent: headingContentVal });
					}
				}}
				value={headingContentVal}
				placeholder={__("Write Title text...", "block-collections")}
				keepPlaceholderOnFocus={true}
			/>
		);
	};

	//ヘッダー要素をコンテンツにする
	const renderElement = () => {
		const headingTag = headingType.toLowerCase();
		const heading = React.createElement(headingTag, {}, siteTitle);
		return heading;
	};

	//コンテンツを返す
	function renderContent() {
		const iconType = optionStyle?.icon_style?.icon_type;
		const iconUrl = optionStyle?.icon_style?.icon_url;
		const avatarUrl = optionStyle?.icon_style?.avatar_url;

		// アイコン画像の条件判定
		const iconImg =
			iconType === "image" && iconUrl
				? React.createElement("img", {
						src: iconUrl,
						alt: "",
						"aria-hidden": true,
				  })
				: iconType === "avatar" && avatarUrl
				? React.createElement("img", {
						src: avatarUrl,
						alt: "",
						"aria-hidden": true,
				  })
				: null;
		//コンテンツの選択
		const content =
			titleType === "plaine" || titleType === "date"
				? renderRichText()
				: renderElement();
		// ラッパーを使わず複数要素を並べる
		if (iconImg) {
			return React.createElement(React.Fragment, {}, content, iconImg);
		} else {
			return content;
		}
	}
	//編集中の値を確保するための状態変数
	const [url_editing, setUrlValue] = useState(selectedPageUrl);
	//日付入力用のダイアログ表示用フラグ
	const [isDateModal, setIsDateModal] = useState(false);

	const circleParent = useSelect((select) => {
		const editor = select("core/block-editor") as any;
		let id = editor.getBlockRootClientId(clientId);
		while (id) {
			const block = editor.getBlock(id);
			if (block?.name === "itmar/design-group") return block.attributes;
			id = editor.getBlockRootClientId(id);
		}
		return undefined;
	}, [clientId]);
	const [circleLayout, setCircleLayout] = useState<CircleLayout>({allowed:false, reason:__("To choose continuous rotation, set the Design Group height and the Design Title width in %.", "block-collections"), width:0, height:0});
	const animationType = getTitleAnimationType(attributes);
	const circleWidth = (isMobile ? attributes.mobile_val : attributes.default_val)?.width;
	useEffect(() => {
		if (animationType === "rotate" && !isCirclePercentageWidth(circleWidth)) {
			setAttributes({ charAnime: undefined, circleText: undefined, titleRotation: undefined });
		}
	}, [animationType, circleWidth, setAttributes]);
	const rotationCfg = normalizeTitleRotation(attributes);
	const marqueeCfg = normalizeMarquee(attributes.marquee);
	const gradientCfg = normalizeTextGradient(attributes.textGradient);
	const outlineCfg = normalizeOutline(attributes.textOutline);
	const textShadowCfg = normalizeTextShadow(attributes.textShadow);
	const setAnimationType = (type: TitleAnimationType) => {
		if (type === "rotate" && !circleLayout.allowed) return;
		window.clearTimeout(charPreviewTimer.current);
		setCharPhase("off");
		if (type === "rotate") {
			setAttributes({ charAnime: { pattern: "rotate" }, circleText: undefined,
				marquee: undefined, titleRotation: { direction: rotationCfg.direction === "counterclockwise" ? "counterclockwise" : "clockwise", duration: rotationCfg.duration } });
		} else if (type === "marquee") {
			setAttributes({charAnime:{pattern:"marquee"},marquee:marqueeCfg,circleText:undefined,titleRotation:undefined});
		} else {
			setAttributes({ marquee:undefined, charAnime: type ? { ...CHAR_ANIME_DEFAULT, ...(charCfg ?? {}), pattern: type } : undefined,
				circleText: undefined, titleRotation: undefined });
		}
	};
	useEffect(() => {
		if (titleType !== "plaine" || !blockRef.current) return;
		return mountCircleText(blockRef.current, attributes, {groupAttributes:circleParent,mobile:isMobile,onLayout:setCircleLayout});
	}, [circleParent, isMobile, attributes.default_val, attributes.mobile_val, animationType, headingContentVal, attributes.style, attributes.fontFamily, attributes.textColor, attributes.textGradient, attributes.className, attributes.headingSizeDesktop, attributes.headingSizeMobile, attributes.headingFluidDesktop, attributes.headingFluidMobile, titleType, activeLang]);

	useEffect(() => {
		if (animationType !== "marquee" || titleType !== "plaine" || !blockRef.current) return;
		return mountMarquee(blockRef.current, attributes.marquee);
	}, [animationType, titleType, attributes.marquee, headingContentVal, attributes.style, attributes.fontFamily, attributes.textColor, attributes.headingSizeDesktop, attributes.headingSizeMobile, attributes.headingFluidDesktop, attributes.headingFluidMobile, attributes.textGradient, attributes.default_val, attributes.mobile_val, isMobile]);

	useEffect(() => {
		if(!blockRef.current)return;
		return mountTextEffects(blockRef.current,attributes);
	}, [attributes.textOutline, attributes.textShadow, attributes.style, attributes.fontFamily, attributes.headingSizeDesktop, attributes.headingSizeMobile, attributes.headingFluidDesktop, attributes.headingFluidMobile, headingContentVal, animationType, isMobile]);

	const handleBurstEnd = () => {
		// パーティクル完了で完全停止
		setAttributes({ waiting_state: "hold" });
	};

	return (
		<>
			<InspectorControls group="settings">
				<PanelBody title={__("Title Source Setting", "block-collections")}>
					{titleType === "plaine" && (
						<TextareaControl
							label={
								canMultiLang
									? `${__("Title text", "block-collections")} (${activeLang})`
									: __("Title text", "block-collections")
							}
							value={titleDraft}
							rows={2}
							onFocus={() => {
								titleDraftEditing.current = true;
							}}
							onChange={(newValue: string) => setTitleDraft(newValue)}
							onBlur={() => {
								titleDraftEditing.current = false;
								const html = plainToHtml(titleDraft, headingContentVal);
								if (html !== headingContentVal) {
									commitHeadingText(html);
								}
							}}
							help={__(
								"Enter the text here when it is hard to click it on the canvas, such as inside a slide. It is applied when you leave this field.",
								"block-collections",
							)}
						/>
					)}
					<div className="itmar_title_type">
						<RadioControl
							label={__("Title type", "block-collections")}
							selected={titleType}
							options={[
								{ label: __("Plaine", "block-collections"), value: "plaine" },
								{ label: __("Date", "block-collections"), value: "date" },
								{ label: __("Site Title", "block-collections"), value: "site" },
								{
									label: __("Chatch Phrase", "block-collections"),
									value: "catch",
								},
								{
									label: __("Login User", "block-collections"),
									value: "user",
								},
							]}
							onChange={(changeOption: string) =>
								setAttributes({ titleType: changeOption })
							}
							help={
								titleType === "site" || titleType === "catch"
									? __(
											"The Site Title and Chatch Phrase provide the ability to display whatever you set in the WordPress General Settings.",
											"block-collections",
									  )
									: titleType === "date"
									? __(
											"Select the date format from the select box.",
											"block-collections",
									  )
									: titleType === "user"
									? __(
											"Please enter the string to display. User name should be %s.",
											"block-collections",
									  )
									: ""
							}
						/>
						<FormatSelectControl
							titleType={titleType}
							userFormat={userFormat}
							freeStrFormat={freeStrFormat}
							decimal={decimal}
							onFormatChange={(formatInfo: {
								userFormat: string;
								freeStrFormat: string;
								decimal: number;
							}) => {
								setAttributes({
									userFormat: formatInfo.userFormat,
									freeStrFormat: formatInfo.freeStrFormat,
									decimal: formatInfo.decimal,
								});
							}}
						/>
					</div>

					<div className="itmar_link_type">
						<RadioControl
							label={__("Link type", "block-collections")}
							selected={linkKind}
							options={[
								{ label: __("None", "block-collections"), value: "none" },
								{
									label: __("Fixed Page", "block-collections"),
									value: "fixed",
								},
								{
									label: __("Archive Page", "block-collections"),
									value: "archive",
								},
								{ label: __("Free Link", "block-collections"), value: "free" },

								{ label: __("Login", "block-collections"), value: "login" },
								{ label: __("Modal Open", "block-collections"), value: "open" },
								{
									label: __("Language Switch", "block-collections"),
									value: "lang",
								},
								{
									label: __("Sub Menu", "block-collections"),
									value: "submenu",
								},
							]}
							onChange={(changeOption: string) => {
								if (changeOption === "url") {
									//リンク種別がURLの場合
									//URLのバリデーションチェック
									if (isValidUrlWithUrlApi(defaultText(headingContent))) {
										setAttributes({
											linkKind: changeOption,
											selectedPageUrl: toPortableUrl(
												defaultText(headingContent),
												itmar_option.home_url,
											),
										});
									} else {
										//エラーの通知
										createNotice(
											"error",
											__(
												"The input string is not in URL format.",
												"block-collections",
											),
											{ type: "snackbar", isDismissible: true },
										);
									}
								} else if (changeOption === "lang") {
									//言語切替は、選ぶ言語の既定を入れておく
									setAttributes({
										linkKind: changeOption,
										langSwitch: langSwitch ?? DEFAULT_LANG,
									});
								} else {
									setAttributes({ linkKind: changeOption });
								}
							}}
							help={
								linkKind === "fixed"
									? __("Link to the selected fixed page.", "block-collections")
									: linkKind === "archive"
									? __("Link to the selected archive page", "block-collections")
									: linkKind === "free"
									? __(
											"Enter the URL freely. If you add [home_url]/ at the beginning, it will become the URL from the top of the site.",
											"block-collections",
									  )
									: linkKind === "login"
									? __(
											"By specifying the title and two lines, the first line will be a link to the specified custom login static page, and the second line will be used for the logout process.",
											"block-collections",
									  )
									: linkKind === "open"
									? __(
											"Brings the element with the specified ID to the front.",
											"block-collections",
									  )
									: linkKind === "lang"
									? __(
											"When clicked, the site is shown in the selected language. The choice is remembered in a cookie.",
											"block-collections",
									  )
									: linkKind === "submenu"
									? __(
											"Allows the title to have a submenu.",
											"block-collections",
									  )
									: ""
							}
						/>
					</div>

					{(linkKind === "fixed" || linkKind === "login") && (
						<PageSelectControl
							selectedSlug={selectedSlug}
							label={
								linkKind === "fixed"
									? __("Select a fixed page to link to", "block-collections")
									: __(
											"Choose a static page to display when you log in (Home will display the built-in login page).",
											"block-collections",
									  )
							}
							homeUrl={itmar_option.home_url}
							onChange={(pageInfo: unknown) => {
								if (isSelectInfo(pageInfo)) {
									const portableUrl = toPortableUrl(
										pageInfo.link,
										itmar_option.home_url,
									);
									setUrlValue(portableUrl);
									setAttributes({
										selectedSlug: pageInfo.slug,
										selectedPageUrl: portableUrl,
									});
								}
							}}
						/>
					)}
					{linkKind === "archive" && (
						<ArchiveSelectControl
							selectedSlug={selectedSlug}
							label={__("Select archive page to link to", "block-collections")}
							homeUrl={itmar_option.home_url}
							onChange={(postInfo: unknown) => {
								if (isSelectInfo(postInfo)) {
									const portableUrl = toPortableUrl(
										postInfo.link,
										itmar_option.home_url,
									);
									setUrlValue(portableUrl);
									setAttributes({
										selectedSlug: postInfo.slug,
										selectedPageUrl: portableUrl,
										//アーカイブを選び直したら、絞り込みは外す
										archiveTerm: undefined,
									});
								}
							}}
						/>
					)}
					{linkKind === "archive" && selectedSlug && (
						<ArchiveTermSelect
							postType={selectedSlug}
							value={archiveTerm}
							onChange={(next) => {
								const url =
									archiveBaseUrl(selectedPageUrl) + archiveTermQuery(next);
								setUrlValue(url);
								setAttributes({ archiveTerm: next, selectedPageUrl: url });
							}}
						/>
					)}
					{linkKind === "free" && (
						<TextControl
							label={__("Link URL", "block-collections")}
							value={url_editing ?? ""}
							onChange={(newVal: string) => setUrlValue(newVal)} // 一時的な編集値として保存する
							onBlur={() => {
								const portableUrl = toPortableUrl(
									url_editing ?? "",
									itmar_option.home_url,
								);
								setUrlValue(portableUrl);
								setAttributes({ selectedPageUrl: portableUrl });
							}}
						/>
					)}
					{linkKind === "lang" && (
						<SelectControl
							label={__("Language to switch to", "block-collections")}
							value={langSwitch ?? DEFAULT_LANG}
							options={langOptions.map((lang) => ({
								label: `${lang.label} (${lang.value})`,
								value: lang.value,
							}))}
							onChange={(value: string) => setAttributes({ langSwitch: value })}
						/>
					)}
					{linkKind === "open" && (
						<TextControl
							label={__("Modal ID", "block-collections")}
							value={url_editing ?? ""}
							onChange={(newVal: string) => setUrlValue(newVal)} // 一時的な編集値として保存する
							onBlur={() => {
								setAttributes({ selectedPageUrl: url_editing });
							}}
						/>
					)}
					{(linkKind === "fixed" ||
						linkKind === "archive" ||
						linkKind === "url" ||
						linkKind === "free") && (
						<ToggleControl
							label={__("Open in new tab", "block-collections")}
							checked={isBlank}
							onChange={(newVal: boolean) => {
								setAttributes({ isBlank: newVal });
							}}
						/>
					)}
					{linkKind === "submenu" && (
						<PanelBody
							title={__("Submenu position settings", "block-collections")}
						>
							{/*
							 * モバイルではサブメニューはアコーディオンで真下に開くので、
							 * 位置の指定は効かない。誤解を招くのでコントロールごと隠す。
							 */}
							{!isMobile && (
								<PanelRow className="imgPos_row">
									<label>{__("Menu Alignment", "block-collections")}</label>
									<AlignmentMatrixControl
										value={menu_pos as AlignmentMatrixValue}
										onChange={(newVal: AlignmentMatrixValue) => {
											setAttributes({ menu_pos: newVal ?? "bottom right" });
										}}
									/>
								</PanelRow>
							)}
							<ToggleControl
								label={__("Based on title", "block-collections")}
								checked={is_title_menu}
								help={__(
									"If unchecked, the parent menu will be used as the reference. If there is no parent menu, do not uncheck it.",
									"block-collections",
								)}
								onChange={(newVal: boolean) => {
									setAttributes({ is_title_menu: newVal });
								}}
							/>
							{/*
							 * モバイルでの開き方。以前は「Based on title」がデスクトップの
							 * 配置基準とモバイルの開き方を兼ねていたため、片方を選ぶと
							 * もう片方も変わってしまった。独立して選べるように分けている。
							 */}
							<div className="itmar_link_type">
								<RadioControl
									label={__("Submenu on mobile", "block-collections")}
									selected={
										mobile_submenu ?? (is_title_menu ? "virtical" : "horizen")
									}
									options={[
										{
											label: __("Dropdown (overlay below)", "block-collections"),
											value: "dropdown",
										},
										{
											label: __(
												"Accordion (expand below)",
												"block-collections",
											),
											value: "virtical",
										},
										{
											label: __("Slide in from the side", "block-collections"),
											value: "horizen",
										},
									]}
									onChange={(newVal) =>
										setAttributes({
											mobile_submenu:
												newVal === "dropdown" ? "dropdown" : newVal === "horizen" ? "horizen" : "virtical",
										})
									}
								/>
							</div>
						</PanelBody>
					)}
					<TextControl
						label={__("Unique ID", "block-collections")}
						value={uniqueID ?? ""}
						help={__(
							"Set an ID for this block. Since this is an ID, please be careful not to duplicate it on the page by duplicating it, etc.",
							"block-collections",
						)}
						onChange={(newValue: string) => {
							setAttributes({ uniqueID: newValue });
						}}
					/>
				</PanelBody>
			</InspectorControls>

			<InspectorControls group="styles">
				<PanelBody
					title={__("Shadow settings", "block-collections")}
					initialOpen={true}
					className="title_design_ctrl"
				>
					<ToggleControl
						label={__("Is Shadow", "block-collections")}
						checked={is_shadow}
						onChange={(newVal: boolean) => {
							setAttributes({ is_shadow: newVal });
						}}
					/>
					{is_shadow && (
						<ShadowStyle
							shadowStyle={shadow_element as unknown as ShadowState}
							onChange={(
								newStyle: ShadowStyleResult,
								newState: ShadowState,
							) => {
								setAttributes({ shadow_result: toStyleRecord(newStyle.style) });
								setAttributes({ shadow_element: { ...newState } });
							}}
						/>
					)}
				</PanelBody>
				<PanelBody title={__("Text outline and shadow", "block-collections")} initialOpen={false}>
					<ToggleControl label={__("Use text outline", "block-collections")} checked={!!attributes.textOutline} onChange={enabled=>setAttributes({textOutline:enabled?outlineCfg:undefined})} />
					{attributes.textOutline && <>
						<PanelColorGradientSettings title={__("Outline color", "block-collections")} settings={[{label:__("Inner outline color", "block-collections"),colorValue:outlineCfg.color,onColorChange:(color?:string)=>setAttributes({textOutline:{...outlineCfg,color}})}]} />
						<RangeControl label={__("Outline width (% of font size)", "block-collections")} help={__("At 2%, a 100px font gets an outline of about 2px. It follows changes of the font size.", "block-collections")} value={outlineCfg.width*100} min={0} max={15} step={0.1} onChange={width=>setAttributes({textOutline:{...outlineCfg,width:(width??2)/100}})} />
						<ToggleControl label={__("Use a double outline", "block-collections")} checked={!!outlineCfg.outer} onChange={enabled=>setAttributes({textOutline:{...outlineCfg,outer:enabled?{color:"#5160e7",width:.008}:undefined}})} />
						{outlineCfg.outer && <>
							<PanelColorGradientSettings title={__("Outer outline color setting", "block-collections")} settings={[{label:__("Outer outline color", "block-collections"),colorValue:outlineCfg.outer.color,onColorChange:(color?:string)=>setAttributes({textOutline:{...outlineCfg,outer:{...outlineCfg.outer,color}}})}]} />
							<RangeControl label={__("Outer outline width (% of font size)", "block-collections")} value={outlineCfg.outer.width*100} min={0} max={10} step={0.1} onChange={width=>setAttributes({textOutline:{...outlineCfg,outer:{...outlineCfg.outer,width:(width??.8)/100}}})} />
						</>}
					</>}
					<ToggleControl label={__("Use text shadow", "block-collections")} checked={!!attributes.textShadow} onChange={enabled=>setAttributes({textShadow:enabled?textShadowCfg:undefined})} />
					{attributes.textShadow && <>
						<PanelColorGradientSettings title={__("Text shadow color", "block-collections")} settings={[{label:__("Shadow color", "block-collections"),colorValue:textShadowCfg.color,onColorChange:(color?:string)=>setAttributes({textShadow:{...textShadowCfg,color}})}]} />
						<RangeControl label={__("Shadow horizontal offset (px)", "block-collections")} value={textShadowCfg.x} min={-60} max={60} onChange={x=>setAttributes({textShadow:{...textShadowCfg,x}})} />
						<RangeControl label={__("Shadow vertical offset (px)", "block-collections")} value={textShadowCfg.y} min={-60} max={60} onChange={y=>setAttributes({textShadow:{...textShadowCfg,y}})} />
						<RangeControl label={__("Shadow blur (px)", "block-collections")} value={textShadowCfg.blur} min={0} max={40} onChange={blur=>setAttributes({textShadow:{...textShadowCfg,blur}})} />
					</>}
				</PanelBody>
				<PanelBody title={__("Text gradient", "block-collections")} initialOpen={false}>
					<ToggleControl label={__("Use a gradient on the text", "block-collections")} checked={!!attributes.textGradient} onChange={enabled=>setAttributes({textGradient:enabled?gradientCfg:undefined})} />
					{attributes.textGradient && <>
						<PanelColorGradientSettings title={__("Gradient colors", "block-collections")} settings={[
							{label:__("Start color", "block-collections"),colorValue:gradientCfg.start,onColorChange:(start?:string)=>setAttributes({textGradient:{...gradientCfg,start}})},
							{label:__("End color", "block-collections"),colorValue:gradientCfg.end,onColorChange:(end?:string)=>setAttributes({textGradient:{...gradientCfg,end}})},
						]} />
						<RangeControl label={__("Gradient angle (degrees)", "block-collections")} value={gradientCfg.angle} min={0} max={360} onChange={angle=>setAttributes({textGradient:{...gradientCfg,angle}})} />
					</>}
				</PanelBody>
				<PanelBody
					title={__("Character animation", "block-collections")}
					initialOpen={false}
					className="title_design_ctrl"
				>
					<SelectControl
						label={__("Animation type", "block-collections")}
						value={animationType}
						options={[
							{ label: __("None", "block-collections"), value: "" },
							{
								label: __("Appear one by one", "block-collections"),
								value: "fade",
							},
							{ label: __("Rise up", "block-collections"), value: "rise" },
							{ label: __("Marquee (continuous horizontal scroll)", "block-collections"), value: "marquee", disabled: titleType !== "plaine" },
							{ label: __("Continuous rotation", "block-collections"), value: "rotate", disabled: titleType !== "plaine" || !circleLayout.allowed },
						]}
						onChange={(value: string) => setAnimationType(value as TitleAnimationType)}
						help={animationType === "marquee" ? __("Enter the text once and it is repeated to fill the width. Edit it in the title text field of the settings tab.", "block-collections") : animationType === "rotate"
							? __("The title width determines the circle diameter. The title height automatically matches its width. Set text size with the normal title settings.", "block-collections")
							: __("The text is split into characters when the page is displayed. Screen readers read the original text.", "block-collections")}
					/>
					{!circleLayout.allowed && <p role="status" className="itmar-circle-layout-help">{circleLayout.reason}{animationType === "rotate" ? ` ${__("The setting is kept. Rotation resumes when the conditions are met.", "block-collections")}` : ""}</p>}
					{animationType === "rotate" && <>
						<SelectControl label={__("Rotation direction", "block-collections")} value={rotationCfg.direction === "counterclockwise" ? "counterclockwise" : "clockwise"}
							options={[{label:__("Clockwise","block-collections"),value:"clockwise"},{label:__("Counterclockwise","block-collections"),value:"counterclockwise"}]}
							onChange={(direction)=>setAttributes({titleRotation:{...rotationCfg,direction:direction as TitleRotation["direction"]}})} />
						<RangeControl label={__("Rotation period (seconds)","block-collections")} value={rotationCfg.duration} min={2} max={180} onChange={(duration)=>setAttributes({titleRotation:{...rotationCfg,duration}})} />
					</>}
					{animationType === "marquee" && <>
						<SelectControl label={__("Scroll direction", "block-collections")} value={marqueeCfg.direction} options={[{label:__("To the left", "block-collections"),value:"left"},{label:__("To the right", "block-collections"),value:"right"}]} onChange={direction=>setAttributes({marquee:{...marqueeCfg,direction:direction as "left"|"right"}})} />
						<RangeControl label={__("Scroll speed (px/s)", "block-collections")} value={marqueeCfg.speed} min={10} max={400} onChange={speed=>setAttributes({marquee:{...marqueeCfg,speed}})} />
						<RangeControl label={__("Gap between repetitions (px)", "block-collections")} value={marqueeCfg.gap} min={0} max={400} onChange={gap=>setAttributes({marquee:{...marqueeCfg,gap}})} />
						<ToggleControl label={__("Pause on hover", "block-collections")} checked={marqueeCfg.pauseOnHover} onChange={pauseOnHover=>setAttributes({marquee:{...marqueeCfg,pauseOnHover}})} />
					</>}
					{(animationType === "fade" || animationType === "rise") && charCfg && (
						<>
							<SelectControl
								label={__("Start when", "block-collections")}
								value={charCfg.trigger}
								options={[
									{
										label: __("Visible on screen", "block-collections"),
										value: "visible",
									},
									{
										label: __("Slide Shown", "block-collections"),
										value: "slide",
									},
								]}
								onChange={(value: string) =>
									setCharAnime({ trigger: value as CharAnime["trigger"] })
								}
							/>
							<RangeControl
								label={__("Delay between characters (sec)", "block-collections")}
								value={charCfg.stagger}
								min={0}
								max={0.3}
								step={0.01}
								onChange={(value?: number) =>
									setCharAnime({ stagger: value ?? CHAR_ANIME_DEFAULT.stagger })
								}
							/>
							<RangeControl
								label={__("Duration of each character (sec)", "block-collections")}
								value={charCfg.duration}
								min={0.1}
								max={2}
								step={0.05}
								onChange={(value?: number) =>
									setCharAnime({ duration: value ?? CHAR_ANIME_DEFAULT.duration })
								}
							/>
							<RangeControl
								label={__("Start delay (sec)", "block-collections")}
								value={charCfg.delay}
								min={0}
								max={3}
								step={0.1}
								onChange={(value?: number) =>
									setCharAnime({ delay: value ?? CHAR_ANIME_DEFAULT.delay })
								}
							/>
							<Button
								variant="secondary"
								disabled={titleType !== "plaine" && titleType !== "date"}
								onClick={startCharPreview}
							>
								{__("Play preview", "block-collections")}
							</Button>
						</>
					)}
				</PanelBody>
				<PanelBody
					title={__("Title settings", "block-collections")}
					initialOpen={true}
					className="title_design_ctrl"
				>
					<SelectControl
						label={
							!isMobile
								? __("Heading size (desk top)", "block-collections")
								: __("Heading size (mobile)", "block-collections")
						}
						value={
							(!isMobile ? headingSizeDesktop : headingSizeMobile) ?? ""
						}
						options={[
							{
								label: __("Same as the tag (theme default)", "block-collections"),
								value: "",
							},
							...HEADING_SIZE_LEVELS.map((level) => ({
								label: `${level.toUpperCase()} ${__("size", "block-collections")}`,
								value: level,
							})),
							{
								label: __("Fluid (min / screen width / max)", "block-collections"),
								value: HEADING_SIZE_FLUID,
							},
						] as { label: string; value: string }[]}
						onChange={(value) =>
							setAttributes(
								!isMobile
									? { headingSizeDesktop: value || undefined }
									: { headingSizeMobile: value || undefined },
							)
						}
						help={__(
							"Uses the size the theme defines for the chosen heading level. The HTML tag stays the same.",
							"block-collections",
						)}
					/>
					{(!isMobile ? headingSizeDesktop : headingSizeMobile) ===
						HEADING_SIZE_FLUID &&
						(() => {
							const current: FluidSize =
								(!isMobile ? headingFluidDesktop : headingFluidMobile) ??
								(!isMobile ? undefined : headingFluidDesktop) ??
								FLUID_SIZE_DEFAULT;
							const setFluid = (patch: FluidSize) => {
								const next = { ...FLUID_SIZE_DEFAULT, ...current, ...patch };
								setAttributes(
									!isMobile
										? { headingFluidDesktop: next }
										: { headingFluidMobile: next },
								);
							};
							return (
								<>
									<UnitControl
										label={__("Minimum size", "block-collections")}
										value={current.min ?? FLUID_SIZE_DEFAULT.min}
										units={[
											{ value: "rem", label: "rem" },
											{ value: "px", label: "px" },
											{ value: "em", label: "em" },
										]}
										onChange={(value?: string) => setFluid({ min: value })}
									/>
									<RangeControl
										label={__("Screen width ratio (vw)", "block-collections")}
										value={current.vw ?? FLUID_SIZE_DEFAULT.vw}
										min={0.5}
										max={30}
										step={0.1}
										onChange={(value?: number) => setFluid({ vw: value })}
									/>
									<UnitControl
										label={__("Maximum size", "block-collections")}
										value={current.max ?? FLUID_SIZE_DEFAULT.max}
										units={[
											{ value: "rem", label: "rem" },
											{ value: "px", label: "px" },
											{ value: "em", label: "em" },
										]}
										onChange={(value?: string) => setFluid({ max: value })}
										help={__(
											"The size follows the screen width and stops at the minimum and the maximum. Narrow screens use the mobile settings.",
											"block-collections",
										)}
									/>
								</>
							);
						})()}
					<UnitControl
						dragDirection="e"
						onChange={(value?: string) => {
							if (!isMobile) {
								setAttributes({
									default_val: {
										...default_val,
										width: value ?? "",
									},
								});
							} else {
								setAttributes({
									mobile_val: {
										...mobile_val,
										width: value ?? "",
									},
								});
							}
						}}
						label={
							!isMobile
								? __("Width Value(desk top)", "block-collections")
								: __("Width Value(mobile)", "block-collections")
						}
						value={!isMobile ? default_val.width : mobile_val.width}
					/>
					<BoxControl
						label={
							!isMobile
								? __("Padding settings(desk top)", "block-collections")
								: __("Padding settings(mobile)", "block-collections")
						}
						values={
							!isMobile
								? default_val.padding_heading
								: mobile_val.padding_heading
						}
						onChange={(value: BoxControlValue) => {
							if (!isMobile) {
								setAttributes({
									default_val: {
										...default_val,
										padding_heading: {
											...default_val.padding_heading,
											...value,
										},
									},
								});
							} else {
								setAttributes({
									mobile_val: {
										...mobile_val,
										padding_heading: {
											...mobile_val.padding_heading,
											...value,
										},
									},
								});
							}
						}}
						units={units} // 許可する単位
						allowReset={true} // リセットの可否
						resetValues={padding_resetValues} // リセット時の値
					/>

					<ToggleControl
						label={__("Add an underline", "block-collections")}
						checked={is_underLine}
						onChange={(newVal: boolean) => {
							setAttributes({ is_underLine: newVal });
						}}
					/>
					{is_underLine && (
						<PanelBody
							title={__("UnderLine settings", "block-collections")}
							initialOpen={true}
							className="title_design_ctrl"
						>
							<PanelRow className="distance_row">
								<UnitControl
									dragDirection="e"
									onChange={(newValue?: string) => {
										const newStyle = {
											...underLine_prop,
											height: newValue ?? underLine_prop.height,
										};
										setAttributes({ underLine_prop: newStyle });
									}}
									label={__("Height", "block-collections")}
									value={underLine_prop.height}
								/>
								<UnitControl
									dragDirection="e"
									onChange={(newValue?: string) => {
										const newStyle = {
											...underLine_prop,
											width: newValue ?? underLine_prop.width,
										};
										setAttributes({ underLine_prop: newStyle });
									}}
									label={__("Width", "block-collections")}
									value={underLine_prop.width}
								/>
								<UnitControl
									dragDirection="e"
									onChange={(newValue?: string) => {
										const newStyle = {
											...underLine_prop,
											distance: newValue ?? underLine_prop.distance,
										};
										setAttributes({ underLine_prop: newStyle });
									}}
									label={__("Distance", "block-collections")}
									value={underLine_prop.distance}
								/>
							</PanelRow>
							<PanelColorGradientSettings
								title={__("Under Line Color Setting", "block-collections")}
								settings={[
									{
										colorValue: bgColor_underLine,
										gradientValue: bgGradient_underLine,
										label: __("Choose Under Line color", "block-collections"),

										onColorChange: (newValue?: string) => {
											setAttributes({
												bgColor_underLine:
													newValue === undefined ? "" : newValue,
											});
										},
										onGradientChange: (newValue?: string) => {
											setAttributes({ bgGradient_underLine: newValue });
										},
									},
								]}
							/>
							<div className="itmar_link_type">
								<RadioControl
									label={__("Underline direction", "block-collections")}
									selected={underLine_prop.direction ?? "center"}
									options={[
										{
											label: __("Center", "block-collections"),
											value: "center",
										},
										{
											label: __("Right", "block-collections"),
											value: "right",
										},
										{
											label: __("Left", "block-collections"),
											value: "left",
										},
									]}
									onChange={(newVal) => {
										setAttributes({
											underLine_prop: {
												...underLine_prop,
												direction: newVal as UnderLineDirection,
											},
										});
									}}
								/>
							</div>
							<ToggleControl
								label={__("Animation on hover", "block-collections")}
								checked={underLine_prop.is_anime}
								onChange={(newVal: boolean) => {
									const newStyle = { ...underLine_prop, is_anime: newVal };
									setAttributes({ underLine_prop: newStyle });
								}}
							/>
						</PanelBody>
					)}
					<ToggleControl
						label={__("Write vertically", "block-collections")}
						checked={isVertical}
						onChange={(newVal: boolean) => {
							setAttributes({ isVertical: newVal });
						}}
					/>
					<ToggleControl
						label={__("Wrap display", "block-collections")}
						checked={is_wrap}
						onChange={(newVal: boolean) => {
							setAttributes({ is_wrap: newVal });
						}}
					/>
				</PanelBody>

				{className?.split(" ").includes("is-style-circle_marker") && (
					<PanelBody
						title={__("Circle Marker Settings", "block-collections")}
						initialOpen={false}
						className="title_design_ctrl"
					>
						<PanelColorGradientSettings
							title={__("Circle Color Setting", "block-collections")}
							settings={[
								{
									colorValue:
										optionStyle && optionStyle.colorVal_circle
											? optionStyle.colorVal_circle
											: "var(--itmar-accent-1)",
									gradientValue:
										optionStyle && optionStyle.gradientVal_circle
											? optionStyle.gradientVal_circle
											: undefined,

									label: __("Choose Circle Background", "block-collections"),
									onColorChange: (newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											colorVal_circle: newValue,
										}));
									},
									onGradientChange: (newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											gradientVal_circle: newValue,
										}));
									},
								},
							]}
						/>

						<UnitControl
							dragDirection="e"
							onChange={(newValue?: string) => {
								setLocalOptionStyle((prev) => ({
									...prev,
									circleScale: newValue ?? prev.circleScale ?? "3em",
								}));
							}}
							label={__("Circle Scale Setting", "block-collections")}
							value={
								optionStyle && optionStyle.circleScale
									? optionStyle.circleScale
									: "3em"
							}
						/>
						<PanelBody
							title={__("Position Settings", "block-collections")}
							initialOpen={true}
							className="title_design_ctrl"
						>
							<RangeControl
								value={
									optionStyle && optionStyle.first_lat
										? optionStyle.first_lat
										: 10
								}
								label={__("Lateral direction", "block-collections")}
								max={50}
								min={-30}
								step={1}
								onChange={(newValue?: number) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										first_lat: newValue ?? prev.first_lat ?? 10,
									}));
								}}
								withInputField={false}
							/>
							<RangeControl
								value={
									optionStyle && optionStyle.first_long
										? optionStyle.first_long
										: 10
								}
								label={__("Longitudinal direction", "block-collections")}
								max={50}
								min={-30}
								step={1}
								onChange={(newValue?: number) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										first_long: newValue ?? prev.first_long ?? 10,
									}));
								}}
								withInputField={false}
							/>
						</PanelBody>
						<PanelBody
							title={__("Second Circle Settings", "block-collections")}
							initialOpen={true}
						>
							<ToggleControl
								label={__("Second Circle", "block-collections")}
								checked={
									optionStyle && optionStyle.isSecond
										? optionStyle.isSecond
										: true
								}
								onChange={(newValue: boolean) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										isSecond: newValue,
									}));
								}}
							/>
						</PanelBody>
						{(optionStyle && optionStyle.isSecond
							? optionStyle.isSecond
							: false) && (
							<>
								<PanelColorGradientSettings
									title={__("Circle Color Setting", "block-collections")}
									settings={[
										{
											colorValue:
												optionStyle && optionStyle.colorVal_second
													? optionStyle.colorVal_second
													: "var(--itmar-accent-2)",
											gradientValue:
												optionStyle && optionStyle.gradientVal_second
													? optionStyle.gradientVal_second
													: undefined,

											label: __(
												"Choose Circle Background",
												"block-collections",
											),
											onColorChange: (newValue?: string) => {
												setLocalOptionStyle((prev) => ({
													...prev,
													colorVal_second: newValue,
												}));
											},
											onGradientChange: (newValue?: string) => {
												setLocalOptionStyle((prev) => ({
													...prev,
													gradientVal_second: newValue,
												}));
											},
										},
									]}
								/>
								<RangeControl
									value={
										optionStyle && optionStyle.second_opacity
											? optionStyle.second_opacity
											: 0.7
									}
									label={__("Opacity", "block-collections")}
									max={1}
									min={0.1}
									step={0.1}
									onChange={(newValue?: number) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											second_opacity: newValue ?? prev.second_opacity ?? 0.7,
										}));
									}}
									withInputField={false}
								/>
								<UnitControl
									dragDirection="e"
									onChange={(newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											secondScale: newValue ?? prev.secondScale ?? "1.5em",
										}));
									}}
									label={__("Circle Scale Setting", "block-collections")}
									value={
										optionStyle && optionStyle.secondScale
											? optionStyle.secondScale
											: "1.5em"
									}
								/>
								<PanelBody
									title={__("Position Settings", "block-collections")}
									initialOpen={true}
									className="title_design_ctrl"
								>
									<RangeControl
										value={
											optionStyle && optionStyle.second_lat
												? optionStyle.second_lat
												: 20
										}
										label={__("Lateral direction", "block-collections")}
										max={50}
										min={-30}
										step={1}
										onChange={(newValue?: number) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												second_lat: newValue ?? prev.second_lat ?? 20,
											}));
										}}
										withInputField={false}
									/>
									<RangeControl
										value={
											optionStyle && optionStyle.second_long
												? optionStyle.second_long
												: -10
										}
										label={__("Longitudinal direction", "block-collections")}
										max={50}
										min={-30}
										step={1}
										onChange={(newValue?: number) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												second_long: newValue ?? prev.second_long ?? -10,
											}));
										}}
										withInputField={false}
									/>
								</PanelBody>
							</>
						)}
					</PanelBody>
				)}

				{className?.split(" ").includes("is-style-frame") && (
					<PanelBody
						title={__("Frame Settings", "block-collections")}
						initialOpen={false}
						className="title_design_ctrl"
					>
						<SelectControl
							label={__("Frame Type", "block-collections")}
							value={frameType}
							options={[
								{ value: "cross", label: __("Cross Lines", "block-collections") },
								{ value: "arch", label: __("Arch", "block-collections") },
								{ value: "flag", label: __("Flag", "block-collections") },
								{ value: "corner", label: __("Corner Squares", "block-collections") },
							]}
							onChange={(newValue: string) => {
								const nextType = newValue as FrameType;
								//寸法は種類ごとの初期値に戻し、色と線の太さは引き継ぐ
								setLocalOptionStyle((prev) => ({
									...prev,
									...frameTypeDefaults[nextType],
									frameType: nextType,
								}));
							}}
						/>
						<PanelColorGradientSettings
							title={__("Line Color Setting", "block-collections")}
							settings={[
								{
									colorValue: optionStyle?.colorVal_line || "var(--itmar-content)",
									label: __("Choose Line Color", "block-collections"),
									onColorChange: (newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											colorVal_line: newValue,
										}));
									},
								},
							]}
						/>
						<RangeControl
							label={__("Line Width", "block-collections")}
							value={optionStyle?.lineWidth ?? 1}
							min={1}
							max={10}
							step={1}
							onChange={(newValue?: number) => {
								setLocalOptionStyle((prev) => ({
									...prev,
									lineWidth: newValue ?? 1,
								}));
							}}
						/>
						{(frameType === "cross" || frameType === "corner") && (
							<RangeControl
								label={__("Line Length", "block-collections")}
								value={optionStyle?.lineLength ?? frameTypeDefaults[frameType].lineLength}
								min={8}
								max={400}
								step={1}
								onChange={(newValue?: number) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										lineLength: newValue ?? frameTypeDefaults[frameType].lineLength,
									}));
								}}
							/>
						)}
						{(frameType === "arch") && (
							<RangeControl
								label={__("Line Length (%)", "block-collections")}
								value={optionStyle?.lineRatio ?? frameTypeDefaults[frameType].lineRatio}
								min={10}
								max={100}
								step={1}
								onChange={(newValue?: number) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										lineRatio: newValue ?? frameTypeDefaults[frameType].lineRatio,
									}));
								}}
							/>
						)}
						{(frameType === "cross") && (
							<RangeControl
								label={__("Line Gap", "block-collections")}
								value={optionStyle?.lineGap ?? frameTypeDefaults[frameType].lineGap}
								min={0}
								max={30}
								step={1}
								onChange={(newValue?: number) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										lineGap: newValue ?? frameTypeDefaults[frameType].lineGap,
									}));
								}}
							/>
						)}
						{(frameType === "cross") && (
							<RangeControl
								label={__("Cross Offset", "block-collections")}
								value={optionStyle?.lineOffset ?? frameTypeDefaults[frameType].lineOffset}
								min={0}
								max={40}
								step={1}
								onChange={(newValue?: number) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										lineOffset: newValue ?? frameTypeDefaults[frameType].lineOffset,
									}));
								}}
							/>
						)}
						{(frameType === "flag" || frameType === "corner") && (
							<RangeControl
								label={__("Ornament Size", "block-collections")}
								value={optionStyle?.ornamentSize ?? frameTypeDefaults[frameType].ornamentSize}
								min={4}
								max={60}
								step={1}
								onChange={(newValue?: number) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										ornamentSize: newValue ?? frameTypeDefaults[frameType].ornamentSize,
									}));
								}}
							/>
						)}
						{(frameType === "flag") && (
							<RangeControl
								label={__("Notch Depth", "block-collections")}
								value={optionStyle?.notchDepth ?? frameTypeDefaults[frameType].notchDepth}
								min={0}
								max={80}
								step={1}
								onChange={(newValue?: number) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										notchDepth: newValue ?? frameTypeDefaults[frameType].notchDepth,
									}));
								}}
							/>
						)}
						<RangeControl
							label={__("Frame Space", "block-collections")}
							value={optionStyle?.frameSpace ?? 12}
							min={0}
							max={80}
							step={1}
							onChange={(newValue?: number) => {
								setLocalOptionStyle((prev) => ({
									...prev,
									frameSpace: newValue ?? 12,
								}));
							}}
						/>
						<ToggleControl
							label={__("Show Accent", "block-collections")}
							checked={!!optionStyle?.isAccent}
							onChange={(newValue: boolean) => {
								setLocalOptionStyle((prev) => ({
									...prev,
									isAccent: newValue,
								}));
							}}
						/>
						{optionStyle?.isAccent && (
							<>
						<PanelColorGradientSettings
							title={__("Accent Color Setting", "block-collections")}
							settings={[
								{
									colorValue: optionStyle?.colorVal_accent || "var(--itmar-accent-1)",
									gradientValue: optionStyle?.gradientVal_accent,
									label: __("Choose Accent Background", "block-collections"),
									onColorChange: (newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											colorVal_accent: newValue,
										}));
									},
									onGradientChange: (newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											gradientVal_accent: newValue,
										}));
									},
								},
							]}
						/>
								{(frameType === "cross" || frameType === "arch") && (
									<RangeControl
										label={__("Accent Size", "block-collections")}
										value={optionStyle?.accentSize ?? frameTypeDefaults[frameType].accentSize}
										min={4}
										max={240}
										step={1}
										onChange={(newValue?: number) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												accentSize: newValue ?? frameTypeDefaults[frameType].accentSize,
											}));
										}}
									/>
								)}
								{(frameType === "flag" || frameType === "corner") && (
									<RangeControl
										label={__("Accent Size (%)", "block-collections")}
										value={optionStyle?.accentLength ?? frameTypeDefaults[frameType].accentLength}
										min={5}
										max={100}
										step={1}
										onChange={(newValue?: number) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												accentLength: newValue ?? frameTypeDefaults[frameType].accentLength,
											}));
										}}
									/>
								)}
								{(frameType === "flag" || frameType === "corner") && (
									<RangeControl
										label={__("Accent Slant", "block-collections")}
										value={optionStyle?.accentSlant ?? frameTypeDefaults[frameType].accentSlant}
										min={0}
										max={240}
										step={1}
										onChange={(newValue?: number) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												accentSlant: newValue ?? frameTypeDefaults[frameType].accentSlant,
											}));
										}}
									/>
								)}
								{(frameType === "arch") && (
									<RangeControl
										label={__("Accent Position (%)", "block-collections")}
										value={optionStyle?.accentPos ?? frameTypeDefaults[frameType].accentPos}
										min={0}
										max={100}
										step={1}
										onChange={(newValue?: number) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												accentPos: newValue ?? frameTypeDefaults[frameType].accentPos,
											}));
										}}
									/>
								)}
								{(frameType === "flag" || frameType === "corner") && (
									<RangeControl
										label={__("Accent Position (%)", "block-collections")}
										value={optionStyle?.accentOffset ?? frameTypeDefaults[frameType].accentOffset}
										min={0}
										max={100}
										step={1}
										onChange={(newValue?: number) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												accentOffset: newValue ?? frameTypeDefaults[frameType].accentOffset,
											}));
										}}
									/>
								)}
								{frameType === "arch" && (
									<RangeControl
										label={__("Arch Width (%)", "block-collections")}
										value={optionStyle?.accentThickness ?? frameTypeDefaults.arch.accentThickness}
										min={5}
										max={100}
										step={1}
										onChange={(newValue?: number) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												accentThickness: newValue ?? frameTypeDefaults.arch.accentThickness,
											}));
										}}
									/>
								)}
						<RangeControl
							label={__("Accent Opacity", "block-collections")}
							value={optionStyle?.accentOpacity ?? 0.8}
							min={0}
							max={1}
							step={0.1}
							onChange={(newValue?: number) => {
								setLocalOptionStyle((prev) => ({
									...prev,
									accentOpacity: newValue ?? 0.8,
								}));
							}}
						/>
							</>
						)}
					</PanelBody>
				)}

				{className?.split(" ").includes("is-style-sub_copy") && (
					<PanelBody
						title={__("Sub Copy Settings", "block-collections")}
						initialOpen={false}
						className="title_design_ctrl"
					>
						<PanelColorGradientSettings
							title={__("Copy Color Setting", "block-collections")}
							settings={[
								{
									colorValue:
										optionStyle && optionStyle.color_text_copy
											? optionStyle.color_text_copy
											: "var(--itmar-content)",
									label: __("Choose Text color", "block-collections"),
									onColorChange: (newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											color_text_copy: newValue,
										}));
									},
								},
								{
									colorValue:
										optionStyle && optionStyle.color_background_copy
											? optionStyle.color_background_copy
											: "var(--itmar-accent-2)",
									gradientValue:
										optionStyle && optionStyle.gradient_background_copy
											? optionStyle.gradient_background_copy
											: undefined,

									label: __("Choose Background color", "block-collections"),
									onColorChange: (newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											color_background_copy: newValue,
										}));
									},
									onGradientChange: (newValue?: string) => {
										setLocalOptionStyle((prev) => ({
											...prev,
											gradient_background_copy: newValue,
										}));
									},
								},
							]}
						/>

						<PanelRow className="copyInfo_row">
							<TextControl
								label={__("Copy Text", "block-collections")}
								value={copyInputValue}
								onChange={(newValue: string) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										copy_content: withLangText(
											prev.copy_content ?? "",
											activeLang,
											newValue,
										),
										//ほかの言語を手で直したら、自動翻訳で上書きしない印を付ける
										...(activeLang !== DEFAULT_LANG
											? {
													copy_manual: {
														...(prev.copy_manual ?? {}),
														[activeLang]: true,
													},
											  }
											: {}),
									}));
									//既定の言語を書き換えたら、少し待って、ほかの言語を自動翻訳する
									if (activeLang === DEFAULT_LANG && canTranslateCopy) {
										window.clearTimeout(copyTimer.current);
										copyTimer.current = window.setTimeout(autoTranslateCopy, 1500);
									}
								}}
							/>
						</PanelRow>
						<PanelRow className="copyInfo_row">
							<label>{__("Copy Alignment", "block-collections")}</label>
							<AlignmentMatrixControl
								value={
									optionStyle && optionStyle.alignment_copy
										? optionStyle.alignment_copy
										: "top left"
								}
								onChange={(newValue: string | undefined) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										alignment_copy: newValue ?? "top left",
									}));
								}}
							/>
						</PanelRow>

						<TypographyControls
							title={__("Typography", "block-collections")}
							fontStyle={
								optionStyle && optionStyle.font_style_copy
									? optionStyle.font_style_copy
									: {
											default_fontSize: "16px",
											mobile_fontSize: "12px",
											fontFamily: "Arial, sans-serif",
											fontWeight: "500",
											isItalic: false,
									  }
							}
							initialOpen={false}
							isMobile={isMobile}
							onChange={(newValue: TitleOptionStyle["font_style_copy"]) => {
								setLocalOptionStyle((prev) => ({
									...prev,
									font_style_copy: newValue,
								}));
							}}
						/>

						<PanelBody
							title={__("Border Settings", "block-collections")}
							initialOpen={true}
						>
							<BorderRadiusControl
								values={
									optionStyle && optionStyle.radius_copy
										? optionStyle.radius_copy
										: {
												topLeft: "10px",
												topRight: "10px",
												bottomRight: "0px",
												bottomLeft: "0px",
												value: "0px",
										  }
								}
								onChange={(newBrVal: unknown) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										radius_copy:
											typeof newBrVal === "string"
												? { value: newBrVal }
												: newBrVal && typeof newBrVal === "object"
												? newBrVal
												: {},
									}));
								}}
							/>

							<BoxControl
								label={__("Padding settings", "block-collections")}
								values={
									optionStyle && optionStyle.padding_copy
										? optionStyle.padding_copy
										: {
												top: "10px",
												left: "10px",
												bottom: "10px",
												right: "10px",
										  }
								}
								onChange={(newValue: BoxControlValue) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										padding_copy: toBoxValues(
											prev.padding_copy ?? {
												top: "10px",
												left: "10px",
												bottom: "10px",
												right: "10px",
											},
											newValue,
										),
									}));
								}}
								units={units} // 許可する単位
								allowReset={true} // リセットの可否
								resetValues={padding_resetValues} // リセット時の値
							/>
						</PanelBody>
						<PanelBody
							title={__("Icon settings", "block-collections")}
							initialOpen={true}
						>
							<ToggleControl
								label={__("Append icon", "block-collections")}
								checked={
									optionStyle && optionStyle.isIcon ? optionStyle.isIcon : false
								}
								onChange={(newValue: boolean) => {
									setLocalOptionStyle((prev) => ({
										...prev,
										isIcon: newValue,
									}));
								}}
							/>
							{(optionStyle && optionStyle.isIcon
								? optionStyle.isIcon
								: false) && (
								<>
									<IconSelectControl
										iconStyle={
											optionStyle && optionStyle.icon_style
												? optionStyle.icon_style
												: {
														icon_type: "awesome",
														icon_url: "",
														icon_name: "f030",
														icon_pos: "left",
														icon_size: "24px",
														icon_color: "var(--itmar-content)",
														icon_space: "5px",
												  }
										}
										setPosition={true}
										onChange={(newValue: IconSelectValue) => {
											setLocalOptionStyle((prev) => ({
												...prev,
												icon_style: newValue,
											}));
										}}
									/>
									<PanelBody
										title={__(
											"Pending animations settings",
											"block-collections",
										)}
										initialOpen={true}
									>
										<ToggleControl
											label={__("Pending animations", "block-collections")}
											checked={is_waiting}
											onChange={(newVal: boolean) => {
												setAttributes({ is_waiting: newVal });
											}}
										/>
									</PanelBody>
								</>
							)}
						</PanelBody>
					</PanelBody>
				)}
			</InspectorControls>

			<BlockControls>
				<AlignmentToolbar
					value={align}
					onChange={(nextAlign: string | undefined) => {
						setAttributes({ align: nextAlign ?? "left" });
					}}
				/>
				{canAutoTranslate && activeLang !== DEFAULT_LANG && (
					<ToolbarButton
						label={__("Translate again automatically", "block-collections")}
						showTooltip
						onClick={() => autoTranslate([activeLang], true)}
					>
						{langManual?.[activeLang]
							? __("Manual", "block-collections")
							: __("Auto", "block-collections")}
					</ToolbarButton>
				)}
				{canMultiLang && (
					<ToolbarDropdownMenu
						label={__("Editing language", "block-collections")}
						text={activeLang}
						icon={null}
						controls={langOptions.map((lang) => ({
							title: lang.label,
							isActive: activeLang === lang.value,
							onClick: () => setEditLang(lang.value),
						}))}
					/>
				)}
				<ToolbarDropdownMenu
					label={__("Change heading level", "block-collections")}
					icon={getIconForLevel(parseInt(headingType.slice(1), 10))}
					controls={[1, 2, 3, 4, 5, 6].map((level) => ({
						icon: getIconForLevel(level),
						title: `Heading ${level}`,
						isActive: headingType === `H${level}`,
						onClick: () => setAttributes({ headingType: `H${level}` }),
					}))}
				/>
				{is_waiting && (
					<ToolbarGroup>
						<ToolbarButton
							icon={
								<Icon
									icon={waiting_state === "hold" ? <Play /> : <Stop />}
									size={24}
								/>
							}
							label={
								waiting_state === "hold"
									? __("Run", "opening-block")
									: __("Stop", "opening-block")
							}
							showTooltip
							isPressed={waiting_state === "exec"} // 押下状態の視覚反映（任意）
							onClick={() => {
								const next = waiting_state === "hold" ? "exec" : "done";
								setAttributes({ waiting_state: next });
							}}
						/>
					</ToolbarGroup>
				)}
			</BlockControls>

			{isCangeModalOpen && (
				<Modal
					title={__("Confirm Deletion", "block-collections")}
					onRequestClose={cancelHandle}
				>
					<p>
						{__(
							"Changing a style resets the style-specific settings. Are you sure?",
							"block-collections",
						)}
					</p>
					<Button variant="primary" onClick={execHandle}>
						{__("Yes, Change", "block-collections")}
					</Button>
					<Button variant="secondary" onClick={cancelHandle}>
						{__("Cancel", "block-collections")}
					</Button>
				</Modal>
			)}

			<div {...blockProps}>
				<style>{editorStyleCss}</style>
				<div id={attributes.headingID} className="itmar-wrap">
					{renderContent()}
					{is_waiting && (
						<>
							<div className={`spinner ${waiting_state}`}></div>
							<div
								className={`particles ${waiting_state}`}
								onAnimationEnd={(event) => {
									if (
										waiting_state === "done" &&
										event.currentTarget === event.target
									) {
										handleBurstEnd();
									}
								}}
							>
								{Array.from({ length: 8 }, (_, index) => (
									<i key={index} />
								))}
							</div>
						</>
					)}
				</div>
				{linkKind === "submenu" && <div {...subMenuBlocksProps}></div>}
				{isDateModal && (
					<Modal
						title={__("Select Date and Time", "block-collections")}
						onRequestClose={() => setIsDateModal(false)}
					>
						<DateTimePicker
							currentDate={
								getValidIsoDate(dateValue) ??
								getValidIsoDate(headingContent) ??
								new Date().toISOString()
							}
							onChange={(newDatetime: string | null) => {
								const isoDate = getValidIsoDate(newDatetime);
								if (!isoDate) return;
								setAttributes({
									headingContent: isoDate,
									dateValue: isoDate,
								});
								const newDisp = formatTitleDate(isoDate, userFormat);
								setHeadingContentVal(newDisp);
								setIsDateModal(false);
							}}
						/>
						<Button variant="primary" onClick={() => setIsDateModal(false)}>
							Close
						</Button>
					</Modal>
				)}
			</div>
		</>
	);
}
