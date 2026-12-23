import {ScrollMotionControls} from "./ScrollMotionControls";
import {previewScrollMotion} from "./scrollMotion";
import {refreshScrollMotion} from "./scrollMotionRuntime";
import { normalizeBackgroundDisplay, type BackgroundDisplay, type GroupBackgroundImage } from "./backgroundImage";
import { __ } from "@wordpress/i18n";
import "./editor.scss";
import { createGroupStyleCss } from "./StyleGroup";
import { useSelect } from "@wordpress/data";
import {
	useElementStyleObject,
	useIsIframeMobile,
	DraggableBox,
	useDraggingMove,
	ShadowStyle,
	ShadowElm,
	AnimationBlock,
	BlockPlace,
	PositionValueControl,
	ToggleElement,
	IconSelectControl,
} from "itmar-block-packages";

import {
	useBlockProps,
	useInnerBlocksProps,
	InspectorControls,
	MediaUpload,
	MediaUploadCheck,
	BlockControls,
	store as blockEditorStore,
	__experimentalPanelColorGradientSettings as PanelColorGradientSettings,
} from "@wordpress/block-editor";

import {
	PanelBody,
	PanelRow,
	ComboboxControl,
	__experimentalUnitControl as UnitControl,
	__experimentalNumberControl as NumberControl,
	ToggleControl,
	RadioControl,
	SelectControl,
	RangeControl,
	TextControl,
	Toolbar,
	Button,
	ToolbarGroup,
	ToolbarButton,
	Icon,
	BoxControl,
} from "@wordpress/components";

import { useEffect, useRef, useState } from "@wordpress/element";
import type { FormEvent } from "react";
import type { BlockInstance } from "@wordpress/blocks";
import type { GroupDirection, GroupEditProps, MovePosition } from "./types";
import { toStyleRecord } from "../front-common";
import { isGroupDomType, isSectioningDomType } from "./domTypes";
import { DEFAULT_MENU_ICON, menuIconVars } from "./menuIcon";

type ShadowState = Parameters<typeof ShadowElm>[0];

interface BlockEditorSelectors {
	getBlocks: () => BlockInstance[];
	getBlocksByClientId: (clientId: string) => BlockInstance[];
	getBlockParentsByBlockName: (clientId: string, blockName: string) => string[];
	getBlockAttributes: (clientId: string) => Record<string, unknown>;
}

import { ReactComponent as ToFront } from "../../../assets/img/turn-up.svg";
import { ReactComponent as ToBack } from "../../../assets/img/turn-down.svg";

//スペースのリセットバリュー
const padding_resetValues = {
	top: "0px",
	left: "0px",
	right: "0px",
	bottom: "0px",
};
const padding_mobile_resetValues = {
	top: "20px",
	left: "10px",
	right: "10px",
	bottom: "20px",
};

//単位のリセットバリュー
const units = [
	{ value: "px", label: "px" },
	{ value: "em", label: "em" },
	{ value: "rem", label: "rem" },
];

//マージンとパディングは、親の幅に対する割合（%）を使える。マージンは負の値も使える。画像の上に本文を重ねるときなどに、左マージンを -60%、画像の右パディングを 60% のように指定する
const unitsWithPercent = [...units, { value: "%", label: "%" }];

function checkSubmenuBlocks(blocks: BlockInstance[] = []): boolean {
	for (const block of blocks) {
		// itmar/design-title ブロックで linkKind が submenu の場合
		if (
			block.name === "itmar/design-title" &&
			block.attributes.linkKind === "submenu"
		) {
			return true;
		}
	}
	return false;
}

const paraValueMap = {
	x: { min: -300, max: 300, step: 10 },
	y: { min: -300, max: 300, step: 10 },
	"x%": { min: 0, max: 100, step: 5 },
	"y%": { min: 0, max: 100, step: 5 },
	opacity: { min: 0, max: 1, step: 0.1 },
	scale: { min: 0, max: 3, step: 0.1 },
};

const getParallaxRange = (
	type: string,
	unit: string,
): { min: number; max: number; step: number } => {
	const key = `${type}${unit}`;

	if (key in paraValueMap) {
		return paraValueMap[key as keyof typeof paraValueMap];
	}

	return paraValueMap.x;
};

const mergeDefined = <T extends object>(base: T, updates: Partial<T>): T => {
	const definedUpdates = Object.fromEntries(
		Object.entries(updates).filter(([, value]) => value !== undefined),
	) as Partial<T>;

	return { ...base, ...definedUpdates };
};

const isGroupDirection = (value: string): value is GroupDirection =>
	value === "block" ||
	value === "horizen" ||
	value === "vertical" ||
	value === "grid";

export default function Edit(props: GroupEditProps) {
	const { attributes, setAttributes, clientId } = props;

	const {
		domType,
		formID,
		positionType,
		default_val,
		mobile_val,
		shadow_element,
		anime_prm,
		is_shadow,
		is_anime,
		is_swiper,
		is_moveable,
		position,
		mobile_position,
		is_menu,
		zIndex,
		scrollInside,
		scrollScale,
		menuId,
		hamburger_style,
		menuTrigger,
		menuIcon,
		parallax_obj,
		is_submenu,
		is_link,
		selectedPageUrl,
		isBlank,
		isAppear,
	} = attributes;

	//モバイルの判定
	const isMobile = useIsIframeMobile();
	const background = attributes.backgroundImage;
	const backgroundDisplay = normalizeBackgroundDisplay(isMobile ? {...background,...background?.mobile} : background);
	const setBackgroundDisplay = (patch: BackgroundDisplay) => {
		if (!background) return;
		setAttributes({backgroundImage:isMobile
			? {...background,mobile:{...backgroundDisplay,...patch}}
			: {...background,...patch}});
	};

	//いま編集しているデバイス幅で非表示になっているか
	const isHiddenNow = isMobile ? !!mobile_val?.hidden : !!default_val?.hidden;

	/*
	 * メニュー本体のIDを採番する。ハンバーガーは aria-controls でこのIDを名指しし、
	 * view.ts はそれを頼りに開閉対象を特定する。以前は兄弟要素をたどっていたが、
	 * 同じ親に別のブロックがあると巻き込むため、IDで結ぶ形に変えた。
	 */
	useEffect(() => {
		if (is_menu && !is_submenu && !menuId) {
			setAttributes({
				menuId: `itmar-menu-${clientId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12)}`,
			});
		}
	}, [is_menu, is_submenu, menuId, clientId]);

	/*
	 * ハンバーガーの色。save() と同じCSS変数をエディタ側の ToggleElement にも渡す。
	 * これを渡さないと、インスペクタで色を変えてもエディタでは既定色のままになる。
	 */
	const hamburgerVars: Record<string, string> = {};
	if (hamburger_style?.barColor)
		hamburgerVars["--itmar-hamburger-bar"] = hamburger_style.barColor;
	if (hamburger_style?.barOpenColor)
		hamburgerVars["--itmar-hamburger-bar-open"] = hamburger_style.barOpenColor;
	//位置。save() と同じ計算をして、エディタでも同じ場所に出す
	if (hamburger_style?.vertBase || hamburger_style?.vertValue) {
		const base = hamburger_style.vertBase ?? "top";
		const val = hamburger_style.vertValue ?? "2em";
		hamburgerVars.top = base === "top" ? val : "auto";
		hamburgerVars.bottom = base === "bottom" ? val : "auto";
	}
	if (hamburger_style?.horBase || hamburger_style?.horValue) {
		const base = hamburger_style.horBase ?? "right";
		const val = hamburger_style.horValue ?? "2em";
		hamburgerVars.left = base === "left" ? val : "auto";
		hamburgerVars.right = base === "right" ? val : "auto";
	}
	const backdropVars: Record<string, string> = {};
	if (hamburger_style?.drawerSide && typeof zIndex === "number") {
		hamburgerVars.zIndex = String(zIndex + 2);
		backdropVars.zIndex = String(zIndex);
	}
	if (hamburger_style?.backdropColor)
		backdropVars["--itmar-hamburger-backdrop"] = hamburger_style.backdropColor;
	if (typeof hamburger_style?.backdropOpacity === "number")
		backdropVars["--itmar-hamburger-backdrop-opacity"] = String(
			hamburger_style.backdropOpacity,
		);

	//ブロックの参照
	const blockRef = useRef<HTMLDivElement | null>(null);
	const scrollWasRegistered = useRef(false);
	const [scrollPreview, setScrollPreview] = useState<number | null>(null);
	const manualScrollPreview = !!props.isSelected && scrollPreview !== null;
	useEffect(() => {
		if (!props.isSelected) setScrollPreview(null);
	}, [props.isSelected]);
	const editorStyleClass = `itmar-group-editor-${clientId.replace(
		/[^a-zA-Z0-9_-]/g,
		"",
	)}`;
	const editorStyleCss = createGroupStyleCss(
		attributes,
		`.${editorStyleClass}`,
		true,
	);
	useEffect(() => {
		const el = blockRef.current;
		const motion = attributes.scrollMotion;
		if (!el) return;
		if (motion || attributes.scrollScene || scrollWasRegistered.current) {
			refreshScrollMotion(el.ownerDocument, true);
			scrollWasRegistered.current = !!(motion || attributes.scrollScene);
		}
		if (!motion || !manualScrollPreview) return;
		const percent = scrollPreview!;
		let restore: (() => void) | undefined;
		let frame = 0;
		const win = el.ownerDocument.defaultView!;
		const apply = () => {
			frame = 0;
			restore?.();
			restore = previewScrollMotion(el, motion, percent, isMobile);
		};
		const schedule = () => {
			if (!frame) frame = win.requestAnimationFrame(apply);
		};
		const observer = new ResizeObserver(schedule);
		observer.observe(el);
		observer.observe(el.ownerDocument.body);
		win.addEventListener("resize", schedule);
		apply();
		return () => {
			observer.disconnect();
			win.removeEventListener("resize", schedule);
			if (frame) win.cancelAnimationFrame(frame);
			restore?.();
		};
	}, [manualScrollPreview, attributes.scrollMotion, attributes.scrollScene, scrollPreview, isMobile, editorStyleCss]);
	const swiperParallaxAttributes = parallax_obj
		? {
				[`data-swiper-parallax-${parallax_obj.type}`]: `${
					parallax_obj.scale
				}${parallax_obj.unit === "%" ? "%" : ""}`,
		  }
		: {};

	//インナーブロックの参照
	const innerRef = useRef<HTMLDivElement | null>(null);

	//ハンバーガーボタンのクリックによるイベントハンドラ(クラス名の付加)
	const [isMenuOpen, setIsmenuOpen] = useState(false);
	const handleHambergerToggle = (isOpen: boolean): void => {
		setIsmenuOpen(isOpen);
	};

	//blockPropsの参照
	const blockProps = useBlockProps({
		ref: blockRef,
		// A modal inside a pattern must also raise its ancestor stacking contexts
		// above sibling calendars. This editor-only marker is never serialized.
		"data-itmar-editor-front-layer": isAppear &&
			attributes.className?.split(/\s+/).includes("itmar-auth-modal")
			? "true" : undefined,
		"data-itmar-scroll-scene": attributes.scrollScene ? "true" : undefined,
		"data-itmar-scroll-motion": attributes.scrollMotion ? JSON.stringify(attributes.scrollMotion) : undefined,
		"data-itmar-scroll-preview": manualScrollPreview ? "true" : undefined,
	});

	//ブロックのインナースタイルを取得
	const styleObject = useElementStyleObject(blockRef, blockProps.style);

	useEffect(() => {
		if (styleObject) {
			const parseObj = JSON.parse(styleObject);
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
						...(shadow_element as ShadowState),
						baseColor: baseColor,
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

	//アニメーション開始のトリガーとなるクラスを付加するフラグ
	const [startAnime, setStartAnime] = useState(false);
	//ブロックアイテム（インナーブロック）
	const innerBlocksProps = useInnerBlocksProps(
		{
			className: `group_contents ${is_anime ? "fadeTrigger" : ""} ${
				startAnime ? anime_prm.pattern : ""
			}`,
			ref: innerRef,
		},
		{
			templateLock: false,
		},
	);

	//移動可能ブロックならドラッグのカスタムフックを付加
	// 編集中の幅（デスクトップ/モバイル）に応じて、書き込む先を切り替える。
	// モバイルは未設定ならデスクトップの値から始める
	const activePosition: MovePosition = isMobile
		? mobile_position ?? position
		: position;
	const handlePositionChange = (newPosition: MovePosition): void => {
		setAttributes(
			isMobile ? { mobile_position: newPosition } : { position: newPosition },
		);
	};
	useDraggingMove(is_moveable, blockRef, activePosition, handlePositionChange);

	// Each drawer has its own menuId, so navigation and filter drawers can coexist.

	//ブロックの監視（サブメニューをもつデザインタイトルが含まれるか)
	const isSubmenuInclude = useSelect(
		(select) => {
			// ブロックエディタから現在のブロックの子ブロックを取得
			const { getBlocksByClientId } = select(
				"core/block-editor",
			) as unknown as BlockEditorSelectors;
			const innerBlocks = getBlocksByClientId(clientId)[0]?.innerBlocks;
			// 子ブロックをチェックする関数を呼び出し
			return checkSubmenuBlocks(innerBlocks);
		},
		[clientId],
	);

	useEffect(() => {
		// 値が変わらないときは書き込まない（開いただけで「変更あり」にしない）
		if (Boolean(attributes.has_submenu) !== Boolean(isSubmenuInclude)) {
			setAttributes({ has_submenu: isSubmenuInclude });
		}
	}, [isSubmenuInclude]);

	//ブロックの監視（オープニングブロックが含まれているか）
	const { openBlockAnimation } = useSelect((select) => {
		const { getBlocks } = select(
			"core/block-editor",
		) as unknown as BlockEditorSelectors;
		const blocks = getBlocks();
		const openingBlocks = [
			"itmar/logo-anime",
			"itmar/tea-time",
			"itmar/welcome",
		];
		// ブロックリストを検索し、openingBlocks配列のブロック名を持つブロックがあるか確認
		for (let block of blocks) {
			if (openingBlocks.includes(block.name)) {
				// 対象のブロックが見つかった場合、そのブロックの属性を返す
				return {
					openBlockAnimation: {
						is_anime: block.attributes.is_anime,
						is_front: block.attributes.is_front,
					},
				};
			}
		}

		// 対象のブロックが見つからなかった場合
		return { openBlockAnimation: null };
	}, []);

	//アニメーションスタートのトリガー
	useEffect(() => {
		//アニメーション設定によるアニメスタート
		if (is_anime) {
			setStartAnime(true);
		} else {
			setStartAnime(false);
		}
	}, [is_anime]);

	useEffect(() => {
		//オープニング終了によるアニメスタート
		if (is_anime && openBlockAnimation && anime_prm.trigger === "opend") {
			if (openBlockAnimation.is_front) {
				setStartAnime(false);
			}
			if (
				is_anime &&
				!openBlockAnimation.is_front &&
				!openBlockAnimation.is_anime
			) {
				setStartAnime(true);
			}
		}
	}, [is_anime, openBlockAnimation]);

	useEffect(() => {
		//可視領域に入ったことによるアニメスタート
		if (is_anime && anime_prm.trigger === "visible") {
			const observer = new IntersectionObserver(
				(entries) => {
					entries.forEach((entry) => {
						if (entry.isIntersecting) {
							// ブロックが可視領域に入った時の処理
							setStartAnime(true);
						} else {
							// ブロックが可視領域から出た時の処理
							setStartAnime(false);
						}
					});
				},
				{
					root: null, // ビューポートをルートとする
					rootMargin: "0px", // ビューポートのマージンは0px
					threshold: 0.1, // 10%の交差を閾値とする
				},
			);

			// 監視対象のブロックを選択
			if (blockRef.current) {
				observer.observe(blockRef.current);
			}

			// コンポーネントのアンマウント時にオブザーバーをクリーンアップ
			return () => observer.disconnect();
		}
	}, [is_anime, anime_prm.trigger]);

	useEffect(() => {
		//スライドが表示されたことによるアニメスタート
		if (!is_anime || anime_prm.trigger !== "slide") return;
		//Swiperの初期化でスライドのクラスが後から付くので、スライドブロック全体を見て、その都度、自分のスライドを探す
		const slideBlock = blockRef.current?.closest(".wp-block-itmar-slide-mv");
		if (!slideBlock) return;
		const sync = () => {
			const slide = blockRef.current?.closest(".swiper-slide");
			if (!slide) return;
			setStartAnime(slide.classList.contains("swiper-slide-active"));
		};
		sync();
		const observer = new MutationObserver(sync);
		observer.observe(slideBlock, {
			attributes: true,
			attributeFilter: ["class"],
			subtree: true,
		});
		return () => observer.disconnect();
	}, [is_anime, anime_prm.trigger]);

	//親ブロックにis_swiperが設定されているか
	const hasSlideBlock = useSelect(
		(select) => {
			// blockEditorストアから必要な関数を取得
			const { getBlockParentsByBlockName, getBlockAttributes } = select(
				blockEditorStore,
			) as unknown as BlockEditorSelectors;

			// 現在のブロックの親ブロックのIDリストを取得
			const parentIds = getBlockParentsByBlockName(
				clientId,
				"itmar/design-group",
			);

			// 条件に合致する親ブロックの存在を確認
			return parentIds.some((parentId) => {
				const attributes = getBlockAttributes(parentId);
				return attributes.is_swiper === true;
			});
		},
		[clientId],
	);
	//フォームの送信を止めておく
	const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
		e.preventDefault();
	};
	//本体のレンダリング内容
	const content = (
		<div
			{...swiperParallaxAttributes}
			className={`itmar-wrap ${editorStyleClass}${
				isMenuOpen ? " open" : ""
			}${is_submenu ? " sub_menu" : ""}`}
		>
			<style>{editorStyleCss}</style>
			<div {...blockProps}>
				{domType === "div" && <div {...innerBlocksProps}></div>}
				{domType === "form" && (
					<form onSubmit={handleSubmit} {...innerBlocksProps}></form>
				)}
				{isSectioningDomType(domType) &&
					(() => {
						const SectionTag = domType;
						return <SectionTag {...innerBlocksProps}></SectionTag>;
					})()}
			</div>
			{/* 前面の閉じるボタンの見た目。エディターでは押せない飾り */}
			{is_menu && !is_submenu && menuTrigger === "event" && isMobile && (
				<span
					className="itmar_menu_close"
					aria-hidden="true"
					style={
						hamburger_style?.barColor
							? ({
									"--itmar-hamburger-bar": hamburger_style.barColor,
								} as React.CSSProperties)
							: undefined
					}
				></span>
			)}
		</div>
	);

	return (
		<>
			{/* インスペクター領域内 */}
			<InspectorControls group="settings">
				<PanelBody
					title={__("DOM Type", "block-collections")}
					initialOpen={true}
					className="form_design_ctrl"
				>
					<SelectControl
						label={__("HTML element", "block-collections")}
						value={domType}
						options={[
							{ label: __("div (generic)", "block-collections"), value: "div" },
							{ label: __("form (form submission)", "block-collections"), value: "form" },
							{ label: __("main (main content)", "block-collections"), value: "main" },
							{ label: __("section (thematic group)", "block-collections"), value: "section" },
							{ label: __("article (self-contained content)", "block-collections"), value: "article" },
							{ label: __("aside (supplementary)", "block-collections"), value: "aside" },
							{ label: __("header (introductory content)", "block-collections"), value: "header" },
							{ label: __("footer (closing content)", "block-collections"), value: "footer" },
							{ label: __("nav (navigation)", "block-collections"), value: "nav" },
						]}
						help={
							domType === "main"
								? __(
										"Use main only once per page, for the main content.",
										"block-collections",
								  )
								: undefined
						}
						onChange={(newVal) => {
							if (isGroupDomType(newVal)) {
								setAttributes({ domType: newVal });
							}
						}}
						__nextHasNoMarginBottom
					/>

					<TextControl
						label={__("BLOCK ID", "block-collections")}
						value={formID}
						onChange={(newValue) => {
							setAttributes({ formID: newValue });
						}}
					/>
				</PanelBody>
				<PanelBody
					title={__("Menu or Group", "block-collections")}
					initialOpen={true}
					className="form_design_ctrl"
				>
					<ToggleControl
						label={__("Is Menu", "block-collections")}
						checked={is_menu}
						onChange={(newVal) => setAttributes({ is_menu: newVal })}
					/>
					{is_menu && !is_submenu && (
						<>
							<SelectControl label={__("Drawer side", "block-collections")}
								value={hamburger_style?.drawerSide ?? "left"}
								options={[{label: __("From the left", "block-collections"), value:"left"},{label: __("From the right", "block-collections"), value:"right"}]}
								onChange={(value) => setAttributes({hamburger_style:{...(hamburger_style ?? {}),drawerSide:value === "right" ? "right" : undefined}})}
							/>
							<TextControl label={__("Menu button label", "block-collections")} value={hamburger_style?.buttonLabel ?? ""} onChange={(value)=>setAttributes({hamburger_style:{...(hamburger_style??{}),buttonLabel:value || undefined}})} />
							<div className="itmar_title_type">
								<RadioControl
									label={__("Open by", "block-collections")}
									selected={menuTrigger ?? "button"}
									options={[
										{ label: __("Hamburger button", "block-collections"), value: "button" },
										{ label: __("Icon", "block-collections"), value: "icon" },
										{ label: __("Event", "block-collections"), value: "event" },
									]}
									onChange={(value) =>
										setAttributes({
											menuTrigger:
												value === "event" || value === "icon" ? value : undefined,
										})
									}
									help={__(
										"With Icon, the button shows the chosen icon and turns into a cross when open. With Event, no button is shown. Other blocks open the panel, for example when a date is clicked in the reservation calendar. It is closed with the close button, the backdrop or the Esc key.",
										"block-collections",
									)}
								/>
							</div>
							{menuTrigger === "icon" && (
								<IconSelectControl
									iconStyle={menuIcon ?? DEFAULT_MENU_ICON}
									setPosition={false}
									onChange={(newValue) => {
										setAttributes({ menuIcon: newValue });
									}}
								/>
							)}
							<PanelColorGradientSettings
								title={__("Hamburger Button", "block-collections")}
								settings={[
									{
										colorValue: hamburger_style?.barColor,
										label: __("Bar Color", "block-collections"),
										onColorChange: (newValue?: string) =>
											setAttributes({
												hamburger_style: {
													...(hamburger_style ?? {}),
													barColor: newValue ?? "",
												},
											}),
									},
									{
										colorValue: hamburger_style?.barOpenColor,
										label: __("Bar Color (Open)", "block-collections"),
										onColorChange: (newValue?: string) =>
											setAttributes({
												hamburger_style: {
													...(hamburger_style ?? {}),
													barOpenColor: newValue ?? "",
												},
											}),
									},
									{
										colorValue: hamburger_style?.backdropColor,
										label: __("Backdrop Color", "block-collections"),
										onColorChange: (newValue?: string) =>
											setAttributes({
												hamburger_style: {
													...(hamburger_style ?? {}),
													backdropColor: newValue ?? "",
												},
											}),
									},
								]}
							/>
							{/*
							 * ハンバーガーは position:fixed で画面の隅に固定される。
							 * 基準にする辺と、その辺からの距離を指定する。
							 * BlockPlace の「ブロックの位置」と同じ操作感にそろえてある。
							 */}
							{menuTrigger !== "event" && (
								<>
							<p>{__("Hamburger Position", "block-collections")}</p>
							<PanelRow className="position_row itmar_hamburger_pos">
								<ComboboxControl
									options={[
										{ value: "top", label: __("Top", "block-collections") },
										{
											value: "bottom",
											label: __("Bottom", "block-collections"),
										},
									]}
									value={hamburger_style?.vertBase || "top"}
									onChange={(newValue) => {
										setAttributes({
											hamburger_style: {
												...(hamburger_style ?? {}),
												vertBase: (newValue as "top" | "bottom") ?? "top",
											},
										});
									}}
								/>
								<PositionValueControl
										value={hamburger_style?.vertValue || "2em"}
										onChange={(newValue: string) => {
											setAttributes({
												hamburger_style: {
													...(hamburger_style ?? {}),
													vertValue: newValue || "2em",
												},
											});
										}}
									/>
							</PanelRow>
							<PanelRow className="position_row itmar_hamburger_pos">
								<ComboboxControl
									options={[
										{ value: "left", label: __("Left", "block-collections") },
										{ value: "right", label: __("Right", "block-collections") },
									]}
									value={hamburger_style?.horBase || "right"}
									onChange={(newValue) => {
										setAttributes({
											hamburger_style: {
												...(hamburger_style ?? {}),
												horBase: (newValue as "left" | "right") ?? "right",
											},
										});
									}}
								/>
								<PositionValueControl
										value={hamburger_style?.horValue || "2em"}
										onChange={(newValue: string) => {
											setAttributes({
												hamburger_style: {
													...(hamburger_style ?? {}),
													horValue: newValue || "2em",
												},
											});
										}}
									/>
							</PanelRow>
							<TextControl
								label={__("Follow element (CSS selector)", "block-collections")}
								value={hamburger_style?.followSelector || ""}
								placeholder=".wp-block-itmar-post-crumbs"
								help={__(
									"The button's vertical position follows the center of this element while it scrolls, and stops at the Top distance above. The button must be based on the top.",
									"block-collections",
								)}
								onChange={(newValue: string) => {
									setAttributes({
										hamburger_style: {
											...(hamburger_style ?? {}),
											followSelector: newValue.trim(),
										},
									});
								}}
							/>
								</>
							)}
							<RangeControl
								label={__("Backdrop Opacity", "block-collections")}
								value={hamburger_style?.backdropOpacity ?? 0.7}
								min={0}
								max={1}
								step={0.05}
								onChange={(newVal) =>
									setAttributes({
										hamburger_style: {
											...(hamburger_style ?? {}),
											backdropOpacity: newVal ?? 0.7,
										},
									})
								}
							/>
						</>
					)}
				</PanelBody>
				<PanelBody
					title={__("Link Setting", "block-collections")}
					initialOpen={true}
					className="form_design_ctrl"
				>
					<ToggleControl
						label={__("Is Link", "block-collections")}
						checked={is_link}
						onChange={(newVal) => {
							setAttributes({ is_link: newVal });
						}}
					/>
					{is_link && (
						<>
							<TextControl
								label={__("Link to URL", "block-collections")}
								value={selectedPageUrl}
								onChange={(newValue) => {
									setAttributes({ selectedPageUrl: newValue });
								}}
							/>
							<ToggleControl
								label={__("Open in new tab", "block-collections")}
								checked={isBlank}
								onChange={(newVal) => {
									setAttributes({ isBlank: newVal });
								}}
							/>
						</>
					)}
				</PanelBody>

				<AnimationBlock
					attributes={attributes}
					onChange={(newValue) => setAttributes(newValue)}
				/>
				{hasSlideBlock && (
					<PanelBody
						title={__("Slide Parallax", "block-collections")}
						initialOpen={false}
						className="form_design_ctrl"
					>
						<ToggleControl
							label={__("Is Parallax", "block-collections")}
							checked={parallax_obj != null}
							onChange={(newVal) => {
								if (newVal) {
									//パララックスオブジェクトをセットして、中央揃えを解除
									setAttributes({
										parallax_obj: {
											type: "y",
											scale: 300,
											unit: "",
										},
										isPosCenter: false,
										default_val: {
											...default_val,
											posValue: {
												...default_val.posValue,
												isVertCenter: false,
												isHorCenter: false,
											},
										},
										mobile_val: {
											...mobile_val,
											posValue: {
												...mobile_val.posValue,
												isVertCenter: false,
												isHorCenter: false,
											},
										},
									});
								} else {
									setAttributes({ parallax_obj: null });
									// transformインラインスタイルをリセット
									const parentElement = blockRef.current?.parentElement;
									if (parentElement) {
										parentElement.style.transform = "";
									}
								}
							}}
						/>
						{parallax_obj != null && (
							<div className="itmar_title_type">
								<RadioControl
									label={__("Parallax Type", "block-collections")}
									selected={parallax_obj.type}
									options={[
										{
											label: __("Lateral", "block-collections"),
											value: "x",
										},
										{
											label: __("Longitudinal", "block-collections"),
											value: "y",
										},
										{
											label: __("Scale", "block-collections"),
											value: "scale",
										},
										{
											label: __("Opacity", "block-collections"),
											value: "opacity",
										},
									]}
									onChange={(newVal) => {
										setAttributes({
											parallax_obj: {
												...parallax_obj,
												type: newVal,
											},
										});
									}}
								/>
								<RangeControl
									label={__("Value", "block-collections")}
									value={parallax_obj.scale}
									max={
										getParallaxRange(parallax_obj.type, parallax_obj.unit).max
									}
									min={
										getParallaxRange(parallax_obj.type, parallax_obj.unit).min
									}
									step={
										getParallaxRange(parallax_obj.type, parallax_obj.unit).step
									}
									onChange={(newVal) =>
										setAttributes({
											parallax_obj: {
												...parallax_obj,
												scale: newVal ?? parallax_obj.scale,
											},
										})
									}
									withInputField={true}
								/>
								{(parallax_obj.type === "x" || parallax_obj.type === "y") && (
									<RadioControl
										label={__("unit", "block-collections")}
										selected={parallax_obj.unit}
										options={[
											{
												label: "px",
												value: "",
											},
											{
												label: "%",
												value: "%",
											},
										]}
										onChange={(newVal) => {
											setAttributes({
												parallax_obj: { ...parallax_obj, unit: newVal },
											});
										}}
									/>
								)}
							</div>
						)}
					</PanelBody>
				)}
			</InspectorControls>
			<InspectorControls group="styles">
				<PanelBody title={__("Background image", "block-collections")} initialOpen={false}>
					<p>{__("The image is layered over the background color or gradient. Opacity applies to the background image only.", "block-collections")}</p>
					<MediaUploadCheck>
						<MediaUpload allowedTypes={["image"]} value={background?.media?.id}
							onSelect={(media: {id:number;url:string;alt?:string})=>setAttributes({backgroundImage:{...background,media:{id:media.id,url:media.url,alt:media.alt||""}}})}
							render={({open}: {open:()=>void})=><Button variant="secondary" onClick={open}>{background?.media?.url ? __("Change background image", "block-collections") : __("Select background image", "block-collections")}</Button>} />
					</MediaUploadCheck>
					{background?.media?.url && <>
						<img src={background.media.url} alt={__("Background image preview", "block-collections")} style={{display:"block",maxWidth:"100%",maxHeight:140,marginTop:12}} />
						<Button variant="tertiary" isDestructive onClick={()=>setAttributes({backgroundImage:undefined})}>{__("Remove background image", "block-collections")}</Button>
						{isMobile && <ToggleControl label={__("Use the same display settings as desktop", "block-collections")} checked={!background.mobile} onChange={shared=>setAttributes({backgroundImage:{...background,mobile:shared?undefined:normalizeBackgroundDisplay(background)}})} />}
						{(!isMobile || background.mobile) && <>
							<SelectControl label={isMobile?__("Image size (mobile)", "block-collections"):__("Image size (desktop)", "block-collections")} value={backgroundDisplay.size} options={[
								{label:__("Cover the area (cover)", "block-collections"),value:"cover"},{label:__("Fit the whole image (contain)", "block-collections"),value:"contain"},{label:__("Original size (auto)", "block-collections"),value:"auto"},{label:__("Set the image width", "block-collections"),value:"custom"},
							]} onChange={size=>setBackgroundDisplay({size:size as BackgroundDisplay["size"]})} />
							{backgroundDisplay.size==="custom" && <RangeControl label={__("Background image width (px)", "block-collections")} value={backgroundDisplay.width} min={16} max={3000} step={1} onChange={width=>setBackgroundDisplay({width})} />}
							<SelectControl label={__("Repeat", "block-collections")} value={backgroundDisplay.repeat} options={[{label:__("No repeat", "block-collections"),value:"no-repeat"},{label:__("Repeat in both directions", "block-collections"),value:"repeat"},{label:__("Repeat horizontally", "block-collections"),value:"repeat-x"},{label:__("Repeat vertically", "block-collections"),value:"repeat-y"}]} onChange={repeat=>setBackgroundDisplay({repeat:repeat as BackgroundDisplay["repeat"]})} />
							<RangeControl label={__("Background horizontal position (%)", "block-collections")} value={backgroundDisplay.x} min={0} max={100} onChange={x=>setBackgroundDisplay({x})} />
							<RangeControl label={__("Background vertical position (%)", "block-collections")} value={backgroundDisplay.y} min={0} max={100} onChange={y=>setBackgroundDisplay({y})} />
							<RangeControl label={__("Background image opacity", "block-collections")} value={backgroundDisplay.opacity} min={0} max={1} step={0.05} onChange={opacity=>setBackgroundDisplay({opacity})} />
						</>}
						<p>{__("The background image is treated as decoration. Use an Image block for images that need a description.", "block-collections")}</p>
					</>}
				</PanelBody>

				<PanelBody
					title={__("Dimensions", "block-collections")}
					initialOpen={false}
					className="form_design_ctrl"
				>
					<BoxControl
						label={
							!isMobile
								? __("Margin settings(desk top)", "block-collections")
								: __("Margin settings(mobile)", "block-collections")
						}
						values={!isMobile ? default_val.margin : mobile_val.margin}
						onChange={(value) => {
							if (!isMobile) {
								setAttributes({
									default_val: {
										...default_val,
										margin: {
											...default_val.margin,
											...value,
										},
									},
								});
							} else {
								setAttributes({
									mobile_val: {
										...mobile_val,
										margin: {
											...mobile_val.margin,
											...value,
										},
									},
								});
							}
						}}
						inputProps={{ min: -Infinity }} // 負の値を許可する（既定は 0 以上）
						units={unitsWithPercent} // 許可する単位
						allowReset={true} // リセットの可否
						resetValues={padding_resetValues} // リセット時の値
					/>
					<BoxControl
						label={
							!isMobile
								? __("Padding settings(desk top)", "block-collections")
								: __("Padding settings(mobile)", "block-collections")
						}
						values={!isMobile ? default_val.padding : mobile_val.padding}
						onChange={(value) => {
							if (!isMobile) {
								setAttributes({
									default_val: {
										...default_val,
										padding: {
											...default_val.padding,
											...value,
										},
									},
								});
							} else {
								setAttributes({
									mobile_val: {
										...mobile_val,
										padding: {
											...mobile_val.padding,
											...value,
										},
									},
								});
							}
						}}
						units={unitsWithPercent} // 許可する単位（%を含む）
						allowReset={true} // リセットの可否
						resetValues={padding_resetValues} // リセット時の値
					/>
				</PanelBody>
				<BlockPlace
					//ポジションタイプはデバイスごと。モバイルは、未設定ならデスクトップと同じ
					attributes={{
						...attributes,
						positionType: isMobile
							? mobile_val?.positionType || positionType
							: positionType,
					}}
					clientId={clientId}
					blockRef={blockRef}
					isMobile={isMobile}
					isSubmenu={is_submenu}
					isParallax={parallax_obj != null}
					onDirectionChange={(position) => {
						if (!isGroupDirection(position)) return;
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, direction: position },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, direction: position },
							});
						}
					}}
					onFlexItemChange={(flexObj) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, flex: flexObj },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, flex: flexObj },
							});
						}
					}}
					onReverseChange={(checked) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, reverse: checked },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, reverse: checked },
							});
						}
					}}
					onWrapChange={(checked) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, wrap: checked },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, wrap: checked },
							});
						}
					}}
					onFlexChange={(position, axis) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, [axis]: position },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, [axis]: position },
							});
						}
					}}
					onAlignChange={(position) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, outer_align: position },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, outer_align: position },
							});
						}
					}}
					onVerticalChange={(position) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, outer_vertical: position },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, outer_vertical: position },
							});
						}
					}}
					onWidthChange={(key, position) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, [key]: position },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, [key]: position },
							});
						}
					}}
					onHeightChange={(position) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, height_val: position },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, height_val: position },
							});
						}
					}}
					onFreeWidthChange={(key, value) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, [key]: value },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, [key]: value },
							});
						}
					}}
					onFreeHeightChange={(value) => {
						if (!isMobile) {
							setAttributes({
								default_val: { ...default_val, free_height: String(value) },
							});
						} else {
							setAttributes({
								mobile_val: { ...mobile_val, free_height: String(value) },
							});
						}
					}}
					onGridChange={(value) => {
						if (!isMobile) {
							setAttributes({
								default_val: {
									...default_val,
									grid_info: mergeDefined(default_val.grid_info, value),
								},
							});
						} else {
							setAttributes({
								mobile_val: {
									...mobile_val,
									grid_info: mergeDefined(default_val.grid_info, value),
								},
							});
						}
					}}
					onPositionChange={(value) => {
						if (!isMobile) {
							setAttributes({ positionType: value });
						} else {
							//デスクトップと同じ値のときは、未設定に戻す
							setAttributes({
								mobile_val: {
									...mobile_val,
									positionType: value === positionType ? undefined : value,
								},
							});
						}
					}}
					onIsPosCenterChange={(value) => {
						setAttributes({ isPosCenter: value });
					}}
					onPosValueChange={(value) => {
						if (!isMobile) {
							setAttributes({
								default_val: {
									...default_val,
									posValue: mergeDefined(default_val.posValue, value),
								},
							});
						} else {
							setAttributes({
								mobile_val: {
									...mobile_val,
									posValue: mergeDefined(default_val.posValue, value),
								},
							});
						}
					}}
				/>

				<PanelBody
					title={__("Content Style", "block-collections")}
					initialOpen={false}
					className="form_design_ctrl"
				>
					<BoxControl
						label={
							!isMobile
								? __("Padding settings(desk top)", "block-collections")
								: __("Padding settings(mobile)", "block-collections")
						}
						values={
							!isMobile
								? default_val.padding_content
								: mobile_val.padding_content
						}
						onChange={(value) => {
							setAttributes(
								!isMobile
									? {
											default_val: {
												...default_val,
												padding_content: {
													...default_val.padding_content,
													...value,
												},
											},
									  }
									: {
											mobile_val: {
												...mobile_val,
												padding_content: {
													...mobile_val.padding_content,
													...value,
												},
											},
									  },
							);
						}}
						units={unitsWithPercent} // 許可する単位（%を含む）
						allowReset={true} // リセットの可否
						resetValues={
							!isMobile ? padding_resetValues : padding_mobile_resetValues
						} // リセット時の値
					/>

					<ToggleControl
						label={__("Is Shadow", "block-collections")}
						checked={is_shadow}
						onChange={(newVal) => {
							setAttributes({ is_shadow: newVal });
						}}
					/>
					{is_shadow && (
						<ShadowStyle
							shadowStyle={shadow_element as ShadowState}
							onChange={(newStyle, newState) => {
								setAttributes({
									shadow_result: toStyleRecord(newStyle.style),
								});
								setAttributes({ shadow_element: newState });
							}}
						/>
					)}
				</PanelBody>

				{(is_menu ||
					positionType === "relative" ||
					positionType === "absolute" ||
					positionType === "fixed" ||
					positionType === "sticky") && (
					<PanelBody
						title={__("Stacking Order", "block-collections")}
						initialOpen={false}
						className="form_design_ctrl"
					>
						{/*
						 * 重ね順。position:absolute などのグループは既定で z-index:100 になるが、
						 * 同じ値どうしではDOM順で後ろにあるほうが前面に出る。前後を入れ替えたい
						 * ときにここで指定する。未設定なら従来の既定値のまま。
						 */}
						<NumberControl
							label={__("z-index", "block-collections")}
							value={zIndex}
							onChange={(newValue?: string) => {
								const num =
									newValue === undefined || newValue === ""
										? undefined
										: Number(newValue);
								setAttributes({
									zIndex: Number.isNaN(num as number) ? undefined : num,
								});
							}}
							help={__(
								"Leave empty to use the default (100 for menus and positioned groups). Larger values come to the front.",
								"block-collections",
							)}
						/>
					</PanelBody>
				)}
				<ScrollMotionControls attributes={attributes} setAttributes={setAttributes} preview={scrollPreview} setPreview={setScrollPreview}/>
				<PanelBody
					title={__("Scroll", "block-collections")}
					initialOpen={false}
					className="form_design_ctrl"
				>
					<ToggleControl label={__("Clip overflowing content", "block-collections")} checked={!!attributes.clipContent}
						onChange={(clipContent)=>setAttributes({clipContent, ...(clipContent ? {scrollInside:false}: {})})} />
					<ToggleControl
						label={__("Scroll inside", "block-collections")}
						checked={!!scrollInside}
						help={__(
							"Scrolls only this group when its contents do not fit. The group needs a fixed height: full or a vh value, or the flex item setting (grow 1, shrink 1, basis 0) inside a column.",
							"block-collections",
						)}
						onChange={(newVal: boolean) =>
							setAttributes({ scrollInside: newVal ? true : undefined })
						}
					/>
					{scrollInside && <SelectControl
						label={__("Scrollbar", "block-collections")}
						value={attributes.scrollbarStyle ?? "auto"}
						options={[
							{label: __("Standard", "block-collections"), value: "auto"},
							{label: __("Thin", "block-collections"), value: "thin"},
						]}
						onChange={(value: string) => setAttributes({scrollbarStyle: value === "thin" ? "thin" : undefined})}
					/>}
					<ToggleControl
						label={__("Scale when target is hidden", "block-collections")}
						checked={scrollScale !== undefined}
						help={__(
							"Enlarges this group while the target element is scrolled out of view, and returns it to normal size when the target comes back. The group is not moved, only scaled.",
							"block-collections",
						)}
						onChange={(newVal: boolean) =>
							setAttributes({
								scrollScale: newVal
									? { target: "", scale: 1.3, duration: 300, origin: "center" }
									: undefined,
							})
						}
					/>
					{scrollScale !== undefined && (
						<>
							<TextControl
								label={__("Target (CSS selector)", "block-collections")}
								value={scrollScale.target ?? ""}
								help={__(
									"The element to watch, for example the menu body group's additional CSS class. Nothing happens when it is not found or not displayed.",
									"block-collections",
								)}
								onChange={(val: string) =>
									setAttributes({ scrollScale: { ...scrollScale, target: val } })
								}
							/>
							<RangeControl
								label={__("Scale", "block-collections")}
								value={scrollScale.scale ?? 1.3}
								min={1}
								max={3}
								step={0.05}
								onChange={(val?: number) =>
									setAttributes({
										scrollScale: { ...scrollScale, scale: val ?? 1.3 },
									})
								}
							/>
							<RangeControl
								label={__("Duration (ms)", "block-collections")}
								value={scrollScale.duration ?? 300}
								min={0}
								max={1500}
								step={50}
								onChange={(val?: number) =>
									setAttributes({
										scrollScale: { ...scrollScale, duration: val ?? 300 },
									})
								}
							/>
							<SelectControl<string>
								label={__("Scale origin", "block-collections")}
								value={scrollScale.origin ?? "center"}
								options={[
									{ label: __("Center", "block-collections"), value: "center" },
									{ label: __("Top left", "block-collections"), value: "top left" },
									{ label: __("Top right", "block-collections"), value: "top right" },
									{ label: __("Bottom left", "block-collections"), value: "bottom left" },
									{ label: __("Bottom right", "block-collections"), value: "bottom right" },
								]}
								onChange={(val: string) =>
									setAttributes({ scrollScale: { ...scrollScale, origin: val } })
								}
							/>
						</>
					)}
				</PanelBody>
				<PanelBody
					title={__("Position moveable", "block-collections")}
					initialOpen={true}
				>
					<ToggleControl
						label={__("make it moveable", "block-collections")}
						checked={is_moveable}
						onChange={(newVal) => {
							setAttributes({ is_moveable: newVal });
						}}
					/>
					{is_moveable && (
							<p style={{ margin: "0 0 8px", fontSize: "12px", opacity: 0.8 }}>
								{isMobile
									? __("Editing the mobile position (until moved, it follows the desktop position).", "block-collections")
									: __("Editing the desktop position (mobile follows it unless set separately).", "block-collections")}
							</p>
						)}
						{is_moveable && (
						<DraggableBox
							attributes={activePosition}
							labelSuffix={isMobile ? "(Mobile)" : "(DeskTop)"}
							onPositionChange={handlePositionChange}
						/>
					)}
				</PanelBody>
			</InspectorControls>
				{/* 表示するデバイス幅ごとの非表示。いま編集している幅（デスクトップ/モバイル）の設定を切り替える */}
				<BlockControls>
					<ToolbarGroup>
						<ToolbarButton
							icon={isHiddenNow ? "hidden" : "visibility"}
							label={
								isMobile
									? isHiddenNow
										? __("Show on mobile", "block-collections")
										: __("Hide on mobile", "block-collections")
									: isHiddenNow
										? __("Show on desktop", "block-collections")
										: __("Hide on desktop", "block-collections")
							}
							isPressed={isHiddenNow}
							showTooltip
							onClick={() => {
								if (!isMobile) {
									setAttributes({
										default_val: {
											...default_val,
											hidden: isHiddenNow ? undefined : true,
										},
									});
								} else {
									setAttributes({
										mobile_val: {
											...mobile_val,
											hidden: isHiddenNow ? undefined : true,
										},
									});
								}
							}}
						/>
					</ToolbarGroup>
				</BlockControls>
			{/* 隠した（To Back）あとでポジションタイプを relative に変えても、戻せなくならないよう、隠れている間は常に出す */}
			{(positionType === "absolute" ||
				positionType === "fixed" ||
				mobile_val?.positionType === "absolute" ||
				mobile_val?.positionType === "fixed" ||
				!isAppear) && (
				<BlockControls>
					<ToolbarGroup>
						<ToolbarButton
							icon={
								<Icon icon={isAppear ? <ToBack /> : <ToFront />} size={24} />
							}
							//表示するラベルを切り替え
							label={
								isAppear
									? __("To Back", "block-collections")
									: __("To Front", "block-collections")
							}
							showTooltip
							//setAttributes を使って属性の値を更新（真偽値を反転）
							onClick={() => {
								setAttributes({ isAppear: !isAppear });
							}}
						/>
					</ToolbarGroup>
				</BlockControls>
			)}
			{/* イベントで開くメニューは、エディターにボタンがないので、ツールバーから開閉する */}
			{is_menu && !is_submenu && menuTrigger === "event" && (
				<BlockControls>
					<ToolbarGroup>
						<ToolbarButton
							icon={isMenuOpen ? "hidden" : "visibility"}
							label={
								isMenuOpen
									? __("Hide panel", "block-collections")
									: __("Show panel", "block-collections")
							}
							showTooltip
							onClick={() => handleHambergerToggle(!isMenuOpen)}
						/>
					</ToolbarGroup>
				</BlockControls>
			)}
			{/* ブロックエディタ領域内 */}
			{is_menu && !is_submenu && (
				<>
					{menuTrigger !== "event" && (
					<ToggleElement
						onToggle={handleHambergerToggle}
						className={`itmar_hamberger_btn${menuTrigger === "icon" ? " itmar_icon_btn" : ""}`}
						style={
							menuTrigger === "icon"
								? { ...hamburgerVars, ...menuIconVars(menuIcon) }
								: hamburgerVars
						}
						openFlg={isMenuOpen}
					>
						<span></span>
						<span></span>
						<span></span>
					</ToggleElement>
					)}
					<ToggleElement
						onToggle={handleHambergerToggle}
						openFlg={isMenuOpen}
						className="itmar_back_ground"
						style={backdropVars}
					/>
				</>
			)}

			{is_swiper ? <div className="swiper-slide">{content}</div> : content}
		</>
	);
}
