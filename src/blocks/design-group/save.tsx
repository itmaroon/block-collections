import { useBlockProps, InnerBlocks } from "@wordpress/block-editor";
import type { GroupSaveProps } from "./types";
import { isSectioningDomType } from "./domTypes";
import { menuIconVars } from "./menuIcon";
import metadata from "./block.json";

/*
 * data-attributes のキーを、block.json の定義順にそろえる。
 * 編集で後から足した属性は、キーが末尾に足される。一方、読み直したときの再生成は定義順になるので、
 * 保存時の並びが定義順でないと、読み込み時に並びが食い違って無効になる。
 * block.json に無いもの（style など、サポート機能が足す属性）は、定義順のあとに、元の順で並べる。
 */
const SCHEMA_KEYS = Object.keys(metadata.attributes);
const inSchemaOrder = (
	attrs: Record<string, unknown>,
): Record<string, unknown> => {
	const ordered: Record<string, unknown> = {};
	SCHEMA_KEYS.forEach((key) => {
		if (key in attrs) ordered[key] = attrs[key];
	});
	Object.keys(attrs).forEach((key) => {
		if (!(key in ordered)) ordered[key] = attrs[key];
	});
	return ordered;
};

/**
 * @param legacyMenuKeyOrder true のとき、menuId と hamburger_style を style の後ろへ並べる
 *   （この並びで保存された旧いブロックを、deprecated.tsx から検証するため）
 */
export default function save(
	{ attributes }: GroupSaveProps,
	legacyMenuKeyOrder = false,
) {
	const {
		className,
		domType,
		formID,
		is_menu,
		is_submenu,
		is_anime,
		anime_prm,
		is_link,
		selectedPageUrl,
		isBlank,
		is_swiper,
		menuId,
		hamburger_style,
		menuTrigger,
		menuIcon,
		zIndex,
		scrollInside,
		clipContent,
		scrollScale,
		backgroundImage,
        scrollScene,
        scrollMotion,
	} = attributes;

	/*
	 * 後から足した属性。編集した順にキーが末尾へ足される一方、読み直したときの再生成は
	 * 定義順になり、並びが食い違って無効になる。出力位置を最後に固定する。
	 * 未設定のときは出さないので、既存のブロックの保存内容は変わらない。
	 */
	const {
		zIndex: _zIndex,
		menuTrigger: _menuTrigger,
		menuIcon: _menuIcon,
		scrollInside: _scrollInside,
		clipContent: _clipContent,
		scrollScale: _scrollScale,
		backgroundImage: _backgroundImage,
        scrollScene: _scrollScene,
        scrollMotion: _scrollMotion,
		...otherAttributes
	} = attributes;
	const schemaOrdered = inSchemaOrder(otherAttributes as Record<string, unknown>);
	const { menuId: _legacyMenuId, hamburger_style: _legacyHamburger, ...ordinary } =
		schemaOrdered;
	const orderedAttributes = legacyMenuKeyOrder
		? {
				...ordinary,
				...(menuId !== undefined && { menuId }),
				...(hamburger_style !== undefined && { hamburger_style }),
			}
		: schemaOrdered;
	const blockProps = useBlockProps.save({
		"data-attributes": JSON.stringify({
			...orderedAttributes,
			// block.json の定義順（zIndex → menuTrigger → menuIcon）に固定する。編集で後から足したときの並びの食い違いを防ぐ
			...(zIndex !== undefined && { zIndex }),
			...(menuTrigger !== undefined && { menuTrigger }),
			...(menuTrigger === "icon" && menuIcon !== undefined && { menuIcon }),
			...(scrollInside && { scrollInside }),
			...(scrollScale !== undefined && { scrollScale }),
			...(clipContent !== undefined && { clipContent }),
			...(backgroundImage !== undefined && { backgroundImage }),
            ...(scrollScene !== undefined && {scrollScene}),
            ...(scrollMotion !== undefined && {scrollMotion}),
		}),
	});

	const contentDom =
		domType === "div" && formID ? (
			<div
				id={formID}
				className={`group_contents${is_anime ? " fadeTrigger" : ""}`}
				data-is_anime={is_anime}
				data-anime_prm={JSON.stringify(anime_prm)}
			>
				<InnerBlocks.Content />
			</div>
		) : domType === "div" ? (
			<div
				className={`group_contents${is_anime ? " fadeTrigger" : ""}`}
				data-is_anime={is_anime}
				data-anime_prm={JSON.stringify(anime_prm)}
			>
				<InnerBlocks.Content />
			</div>
		) : domType === "form" && formID ? (
			<form
				id={formID}
				method="POST"
				className={`group_contents${is_anime ? " fadeTrigger" : ""}`}
				data-is_anime={is_anime}
				data-anime_prm={JSON.stringify(anime_prm)}
			>
				<InnerBlocks.Content />
			</form>
		) : isSectioningDomType(domType) ? (
			/*
			 * main / section など、ページの構造を表す要素。
			 * div / form の分岐より後に置き、既存ブロックの出力を変えない。
			 */
			(() => {
				const SectionTag = domType;
				return (
					<SectionTag
						id={formID || undefined}
						className={`group_contents${is_anime ? " fadeTrigger" : ""}`}
						data-is_anime={is_anime}
						data-anime_prm={JSON.stringify(anime_prm)}
					>
						<InnerBlocks.Content />
					</SectionTag>
				);
			})()
		) : (
			<form
				method="POST"
				className={`group_contents${is_anime ? " fadeTrigger" : ""}`}
				data-is_anime={is_anime}
				data-anime_prm={JSON.stringify(anime_prm)}
			>
				<InnerBlocks.Content />
			</form>
		);

	//メニュー本体はハンバーガーから aria-controls で名指しできるようにIDを持つ
	const isMenuBody = is_menu && !is_submenu && !!menuId;
	const wrapId = isMenuBody ? menuId : undefined;
	//イベントで開くメニューは、ハンバーガーボタンの代わりに、パネル内の閉じるボタンで閉じる
	const isEventMenu = isMenuBody && menuTrigger === "event";
	//アイコンで開くメニュー。ボタンの形は同じで、3本線の代わりにアイコンを出す
	const isIconMenu = menuTrigger === "icon";
	//閉じるボタンの色は Bar Color に合わせる。設定したときだけ出す
	const closeVars: Record<string, string> | undefined = hamburger_style?.barColor
		? { "--itmar-hamburger-bar": hamburger_style.barColor }
		: undefined;
	const closeButton = isEventMenu ? (
		<button
			type="button"
			className="itmar_menu_close"
			style={closeVars}
			aria-controls={wrapId}
		></button>
	) : null;

	const innerContent = is_swiper ? (
		<div className="swiper-slide">
			<div className="itmar-wrap" id={wrapId}>
				<div {...blockProps}>{contentDom}</div>
				{closeButton}
			</div>
		</div>
	) : (
		<div className="itmar-wrap" id={wrapId}>
			<div {...blockProps}>{contentDom}</div>
			{closeButton}
		</div>
	);

	const linkRender = (
		<a
			href={selectedPageUrl}
			style={{ textDecoration: "none" }}
			target={isBlank ? "_blank" : "_self"}
			rel={isBlank ? "noopener noreferrer" : undefined}
		>
			{innerContent}
		</a>
	);

	/*
	 * ハンバーガーの色はスコープCSSが届かない位置（.itmar-wrap の外）にあるので、
	 * 要素へCSS変数として載せ、style.scss 側が var() で受ける。
	 * 値が空のときは変数を出さず、style.scss のフォールバックに任せる。
	 */
	const hamburgerVars: Record<string, string> = {};
	if (hamburger_style?.barColor)
		hamburgerVars["--itmar-hamburger-bar"] = hamburger_style.barColor;
	if (hamburger_style?.barOpenColor)
		hamburgerVars["--itmar-hamburger-bar-open"] = hamburger_style.barOpenColor;
	/*
	 * 表示位置。style.scss の既定は top/right の 2em。
	 * 値が入っているときだけ出力する。既定値まで書き出すと、位置を触っていない
	 * 既存ブロックの save 出力まで変わり、ブロック検証エラーになるため。
	 */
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
	// New side-selectable drawers keep their trigger above their own panel.
	// Unconfigured legacy drawers retain the exact existing save output.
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

	return (
		<>
			{is_menu && !is_submenu && (
				<>
					{/*
					 * aria-label は view.ts が実行時に付ける。save() に翻訳文字列を
					 * 埋めると、サイトの言語を変えた瞬間に保存済みHTMLと一致しなくなり
					 * ブロック検証エラーになるため。
					 */}
					{!isEventMenu && (
						<button
							type="button"
							className={`itmar_hamberger_btn${isIconMenu ? " itmar_icon_btn" : ""}`}
							style={isIconMenu ? { ...hamburgerVars, ...menuIconVars(menuIcon) } : hamburgerVars}
							aria-expanded="false"
							aria-controls={wrapId}
							{...(hamburger_style?.buttonLabel ? {"aria-label":hamburger_style.buttonLabel} : {})}
							{...(hamburger_style?.followSelector
								? { "data-follow-target": hamburger_style.followSelector }
								: {})}
						>
							<span></span>
							<span></span>
							<span></span>
						</button>
					)}
					<div
						className="itmar_back_ground"
						data-menu-target={wrapId}
						style={backdropVars}
						hidden
					></div>
				</>
			)}
			{is_link ? linkRender : innerContent}
		</>
	);
}
