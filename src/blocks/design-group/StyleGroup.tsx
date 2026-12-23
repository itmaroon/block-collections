import { groupBackgroundCss } from "./backgroundImage";
import {
	width_prm,
	height_prm,
	max_width_prm,
	align_prm,
	position_prm,
	space_prm,
	convertToScss,
	anime_comp,
	cssValueToString,
} from "itmar-block-packages/front";
import type { GridElement, GroupAttributes, GroupLayout } from "./types";
import { MEDIA_MOBILE, MEDIA_TABLET_UP } from "../breakpoints";

/*
 * 最大幅のCSSを作る。
 * max_width は block.json の既定値が "100%" で、これはインスペクタからは
 * 選べない値（設定できるのは full / fit / wideSize / contentSize / free の5つ）。
 * つまり "100%" は「最大幅が未設定」を意味する。
 * max_width_prm は未知の値をすべて fit-content に落とすため、そのまま渡すと
 * 未設定のグループにまで max-width: fit-content が付き、幅が 0 に潰れる。
 * 設定済みの値のときだけ宣言を出す。
 */
const MAX_WIDTH_VALUES = ["full", "fit", "wideSize", "contentSize", "free"];

const maxWidthCss = (max_width?: string, max_free_width?: string): string =>
	max_width && MAX_WIDTH_VALUES.includes(max_width)
		? cssValueToString(max_width_prm(max_width, max_free_width))
		: "";

/*
 * 左右の負のマージン。「コンテナの配置」（align_prm）は margin-left / margin-right を auto や 0 で
 * 書くので、そのままでは、マージン設定の左右の値が上書きされて効かない。
 * 画像の上に本文を重ねる、のような配置に使う負の値だけは、配置のあとに書き直す。
 * 正の値は、これまでどおり、配置が優先される（既存のブロックの見た目を変えない）。
 */
const negativeSideMarginCss = (margin?: { left?: string | number; right?: string | number }): string =>
	(["left", "right"] as const)
		.map((side) => {
			const value = String(margin?.[side] ?? "").trim();
			return /^-\s*\d/.test(value) ? `margin-${side}: ${value};` : "";
		})
		.join(" ");

const createGridItemCss = (gridElms: GridElement[] = []): string =>
	gridElms
		.map((element, index) => {
			if (!element?.startCell || !element?.endCell) return "";

			const minCol = Math.min(element.startCell.colInx, element.endCell.colInx);
			const maxCol = Math.max(element.startCell.colInx, element.endCell.colInx);
			const minRow = Math.min(element.startCell.rowInx, element.endCell.rowInx);
			const maxRow = Math.max(element.startCell.rowInx, element.endCell.rowInx);
			const vertical =
				element.vertAlign === "middle"
					? "center"
					: element.vertAlign === "lower"
					? "end"
					: element.vertAlign === "stretch"
					? "stretch"
					: "start";

			/*
			 * 縦に引き伸ばすとき：子の height が auto でないと、align-self: stretch は効かない。
			 * さらに、背景を持つ内側の要素（> div と .group_contents）が、中身の高さのままだと、
			 * 枠だけが伸びて背景が伸びないので、内側も 100% にする。
			 * 子の高さが「内容に合わせる」だと、内側に auto を入れる指定があるので、詳細度の高いこの指定で上書きする。
			 */
			const stretchInnerCss =
				vertical === "stretch"
					? `
					&:nth-child(${index + 1}) { height: auto; }
					&:nth-child(${index + 1}) > div,
					&:nth-child(${index + 1}) > div > .group_contents { height: 100%; }
				`
					: "";

			return `
				&:nth-child(${index + 1}) {
					grid-column: ${minCol + 1} / ${maxCol + 2};
					grid-row: ${minRow + 1} / ${maxRow + 2};
					align-self: ${vertical};
					justify-self: ${element.latAlign};
				}
				${stretchInnerCss}
			`;
		})
		.join("");

const createDirectionCss = (scope: string, values: GroupLayout): string => {
	const contentSelector = `${scope} > div > .group_contents`;
	const direction = values?.direction;

	if (direction === "grid") {
		const grid = values.grid_info ?? {};
		return `
			${contentSelector} {
				display: grid;
				grid-template-columns: ${(grid.colUnit ?? []).join(" ")};
				grid-template-rows: ${(grid.rowUnit ?? []).join(" ")};
				gap: ${grid.rowGap ?? "0"} ${grid.colGap ?? "0"};
			}
			/*
			 * グリッドの既定として子の余白を落とす。ただし :where() で詳細度を 0 にして
			 * おかないと、子ブロック自身の margin 設定（.itmar-group-style-* 側）を
			 * 上書きしてしまい、インスペクタで余白を変えても効かなくなる。
			 */
			:where(${contentSelector}) > :is(div, figure) {
				margin: 0;
			}
			${createGridItemCss(grid.gridElms).replaceAll("&", `${contentSelector} > div`)}
			${createGridItemCss(grid.gridElms).replaceAll(
				"&",
				`${contentSelector} > figure`,
			)}
		`;
	}

	/*
	 * "block" はフレックス解除。何も出さないとデスクトップの display:flex が
	 * メディアクエリの外に残ったまま効いてしまうので、明示的に戻す。
	 */
	if (direction === "block") {
		return `
			${contentSelector} {
				display: block;
			}
		`;
	}

	if (direction !== "horizen" && direction !== "vertical") return "";

	const axis = direction === "horizen" ? "row" : "column";
	const reverseAxis =
		direction === "horizen" ? "row-reverse" : "column-reverse";

	/*
	 * フレックスの子は既定で min-width / min-height が auto、つまり
	 * 「中身の最小幅より小さくならない」。中身が大きいブロック（投稿一覧の
	 * カードなど）を横並びに入れると、グループが縮もうとしてもそこで止まり、
	 * 親からはみ出す。並びの方向にだけ 0 を入れて縮めるようにする。
	 * :where() で詳細度を 0 にしてあるので、子ブロック側の指定が勝つ。
	 */
	/*
	 * 縦並びのときは、子の横幅が「中身の幅」で決まる（align-items が flex-start の
	 * ため）。中に自分で幅を計算して書き込むもの（Swiper のスライダーなど）が
	 * あると、「子が広がる → 親が広がる → 子がさらに広がる」の連鎖になり、
	 * ブラウザの上限（33,554,432px）まで膨れ上がる。
	 * 親より横に広がらない上限を置いて、この連鎖を止める。
	 */
	const shrinkAxis =
		direction === "horizen"
			? "min-width: 0;"
			: "min-height: 0; max-width: 100%;";

	return `
		${contentSelector} {
			display: flex;
			flex-direction: ${values.reverse ? reverseAxis : axis};
			flex-wrap: ${values.wrap ? "wrap" : "nowrap"};
			justify-content: ${values.inner_align ?? "flex-start"};
			align-items: ${values.inner_items ?? "stretch"};
		}
		:where(${contentSelector}) > * {
			${shrinkAxis}
		}
	`;
};

/**
 * エディタとフロントエンドで共有する純粋CSS生成関数。
 */
export const createGroupStyleCss = (
	attributes: GroupAttributes,
	scope: string,
	//エディターでは、非表示のグループも消さずに、薄く表示する（消すと選べなくなる）
	isEditor = false,
): string => {
	const {
		positionType = "relative",
		isPosCenter = false,
		default_val,
		mobile_val,
		shadow_result,
		is_shadow,
		is_moveable,
		position = { x: "0px", y: "0px" },
		mobile_position,
		is_menu,
		hamburger_style,
		is_submenu,
		isAppear = true,
		has_submenu,
		zIndex,
		scrollInside,
		scrollbarStyle,
		clipContent,
		anime_prm,
	} = attributes;

	/*
	 * flex は3つの値が揃っていないと `flex: null null ;` のような不正な宣言になる。
	 * キーの有無ではなく、値が入っているかで判定する。
	 */
	const flexCss = (layout: GroupLayout): string => {
		const f = layout?.flex;
		if (!f) return "";
		const grow = f.grow ?? "";
		const shrink = f.shrink ?? "";
		const basis = f.basis ?? "";
		if (grow === "" && shrink === "" && basis === "") return "";
		return `flex: ${grow || 0} ${shrink || 0} ${basis || "auto"}; min-width: 0; min-height: 0;`;
	};
	const defaultFlex = flexCss(default_val);
	/*
	 * モバイルに指定が無いとき、デスクトップの flex が（メディアクエリの外にあるため）
	 * そのまま効いてしまう。flex はフレックスアイテムの主軸サイズを決めるので、
	 * 高さ・幅の指定より優先され、インスペクタで直しても変わらなくなる。
	 * 指定が無ければ初期値へ明示的に戻す。
	 */
	const mobileFlex =
		flexCss(mobile_val) ||
		(defaultFlex ? "flex: 0 1 auto; min-width: auto; min-height: auto;" : "");

	/*
	 * 幅「fit（中身に合わせる）」は「中身の幅にする」という指定なので、横並びの中で
	 * 中身より小さく潰れないようにする。日本語は文字単位で折り返せるため、
	 * これが無いと1文字幅まで縮んで縦に積まれてしまう。
	 * フレックスを自分で指定しているブロックは、そちらの意図を優先して何も足さない。
	 */
	const fitShrinkCss = (layout: GroupLayout, hasOwnFlex: boolean): string =>
		layout?.width_val === "fit" && !hasOwnFlex ? "flex-shrink: 0;" : "";

	const defaultPosition = cssValueToString(
		position_prm(isPosCenter || default_val.posValue, positionType),
	);
	/*
	 * モバイルだけ、ポジションタイプを変えられる（未設定ならデスクトップと同じ）。
	 * 位置指定のあるタイプから無いタイプへ変えるときは、デスクトップの top/left などが
	 * そのまま効いてしまうので、モバイル側で戻す。
	 */
	const isPositionedType = (t?: string): boolean =>
		t === "absolute" || t === "fixed" || t === "sticky";
	const mobilePositionType = mobile_val?.positionType || positionType;
	const mobilePositionTypeCss =
		mobilePositionType === positionType
			? ""
			: `position: ${mobilePositionType};${
					isPositionedType(positionType) && !isPositionedType(mobilePositionType)
						? "top: auto; right: auto; bottom: auto; left: auto; transform: none;"
						: ""
				}`;
	const mobilePosition = cssValueToString(
		position_prm(isPosCenter || mobile_val.posValue, mobilePositionType),
	);
	const shadow = is_shadow && shadow_result ? convertToScss(shadow_result) : "";
	const transform = is_moveable
		? `transform: translate(${position.x}, ${position.y});`
		: "";
	// モバイルだけ別の移動量を持てる。未設定ならデスクトップと同じ（メディアクエリに何も足さない）
	const mobileTransform =
		is_moveable && mobile_position
			? `transform: translate(${mobile_position.x}, ${mobile_position.y});`
			: "";
	/*
	 * モバイルで中身を縦スクロールさせるのは、画面いっぱいに開くメニューのため。
	 * すべてのグループに付けるとスクロール領域ができてしまい、中に置いた
	 * position: sticky がページではなくその領域を基準にする＝効かなくなる。
	 */
	const overflow = is_menu && !has_submenu ? "scroll" : "visible";
	/*
	 * せりだしパネル（is_menu）は、モバイルで、画面の左の外に置いた固定の位置から出てくる。
	 * 位置（top/left）は固定だが、上のマージンは、パネルを下へ下げる量として使う（既定は 0）。
	 * 高さは、その分を引いて、画面の下にはみ出さないようにする。
	 */
	const menuTopMarginOf = (layout?: GroupLayout): string => {
		const top = String(layout?.margin?.top ?? "").trim();
		return top && top !== "0" ? top : "0px";
	};
	/*
	 * 引き出しパネルのCSS（モバイル幅でだけ引き出しにするメニュー用）。
	 */
	const drawerCss = (layout: GroupLayout): string => {
		const menuTopMargin = menuTopMarginOf(layout);
		const fromRight = hamburger_style?.drawerSide === "right";
		return `
				${scope} {
					position: fixed !important;
					top: 0;
					${fromRight ? "right: 0; left: auto;" : "left: 0;"}
					margin-top: ${menuTopMargin};
					transform: translateX(${fromRight ? "100%" : "-100%"});
					transition: all 0.5s ease 0s;
					z-index: ${typeof zIndex === "number" ? zIndex : 120};
					height: calc(100vh - ${menuTopMargin});
					/*
					 * パネルの高さは、「実際に見える高さ」にする。iPhone の Safari（iOS 26）は、
					 * 下のツールバーの下に、position:fixed の要素を描画しない。lvh（ツールバーが引っ込んだ高さ）だと、
					 * パネルの下端がツールバーの下に隠れ、中身が、見えず、スクロールもできない。
					 */
					height: calc(100svh - ${menuTopMargin});
					height: calc(100dvh - ${menuTopMargin});
					width: 80% !important;
					background-color: var(--itmar-content-back);
				}
				${scope} > div,
				${scope} > div > .group_contents {
					height: 100%;
				}
				/*
				 * 引き出しパネルの中身は、パネルの高さに収まらなければスクロールさせる。
				 * 縦並びの子は min-height: 0 を持つので、既定の flex-shrink: 1 のままだと、
				 * パネルの高さに合わせて子が潰れ、中身が下の子に重なる。
				 * :where() で詳細度を 0 にして、子ブロック側の flex の指定を優先する。
				 */
				:where(${scope} > div > .group_contents) > * {
					flex-shrink: 0;
				}
				${scope}.open {
					transform: translateX(0);
				}
				${
					is_submenu
						? `
					${scope} {
						position: relative !important;
						transform: translateX(0);
						width: auto !important;
						height: auto;
					}
				`
						: ""
				}
			`;
	};
	const contentSelector = `${scope} > div > .group_contents`;
	/*
	 * 高さが fit / auto のグループは、内側の要素の高さも auto にする。
	 * 内側は、既定で height:100% / inherit を持つ。親の高さが内容で決まる（fit-content）とき、
	 * Chrome は、その % を auto として扱うが、iPhone の Safari（iOS 26）は 0 として扱い、
	 * 中身がはみ出して、position:fixed のバーなどが、潰れて、見切れる。
	 */
	const fitInnerHeightCss = (heightVal?: string) =>
		heightVal === "fit" || heightVal === "auto"
			? `${scope} > div, ${contentSelector} { height: auto; }`
			: "";

	/*
	 * 重ね順。position_prm は absolute のとき `z-index: auto` を出すので、
	 * その後ろで上書きする必要がある。モバイル側のブロックでも同じ指定を
	 * 入れないと @media の中で `z-index: auto` に戻ってしまい、前面に出したい
	 * グループ（ログオンバーなど）が背面に沈む。
	 */
	const stackingCss =
		typeof zIndex === "number"
			? `z-index: ${zIndex};`
			: is_menu || positionType === "absolute" || positionType === "fixed"
				? "z-index: 100;"
				: "";

	//モバイルのポジションタイプに合わせた重ね順。タイプを変えたときは、デスクトップの指定を戻す
	const mobileStackingCss =
		mobilePositionType === positionType
			? stackingCss
			: typeof zIndex === "number"
				? `z-index: ${zIndex};`
				: is_menu ||
					  mobilePositionType === "absolute" ||
					  mobilePositionType === "fixed"
					? "z-index: 100;"
					: stackingCss
						? "z-index: auto;"
						: "";

	/*
	 * デバイスごとの非表示。デスクトップはタブレット以上の幅だけ、モバイルはモバイル幅だけ消す。
	 * エディターでは、消さずに薄く表示する。
	 */
	const hideCss = (hidden?: boolean): string =>
		!hidden
			? ""
			: isEditor
				? `${scope} { opacity: 0.35; outline: 1px dashed rgba(128, 128, 128, 0.7); outline-offset: -1px; }`
				: `${scope} { display: none !important; }`;
	const defaultHideCss = default_val?.hidden
		? `${MEDIA_TABLET_UP} { ${hideCss(true)} }`
		: "";

	/*
	 * サブメニューの入れ物（design-title の .submenu-block）は、中身に合わせた幅（fit-content）。
	 * その中のグループの width:100% は入れ物の幅に対する割合で、親のタイトルまで届かない。
	 * 幅が「full」のグループは、入れ物のほうを親のタイトルの幅（100%）にする。
	 * 入れ物の幅は、デバイスごとに、グループの幅に合わせる。
	 */
	const submenuHolder = `.submenu-block:has(> ${scope})`;
	const defaultFull = default_val.width_val === "full";
	const mobileFull = mobile_val.width_val === "full";
	const submenuWidthCss = is_submenu
		? `${defaultFull ? `${submenuHolder} { width: 100%; }` : ""}
		${
			mobileFull !== defaultFull
				? `${MEDIA_MOBILE} { ${submenuHolder} { width: ${mobileFull ? "100%" : "fit-content"}; } }`
				: ""
		}`
		: "";

	/*
	 * 「中でスクロール」を選んだグループは、中身が収まらないとき、グループの中だけをスクロールさせる。
	 * 高さが決まっていること（full・vh の値、または、親の中で余りを埋めるフレックス指定）が前提。
	 * 外へ出る影やサブメニューは切れるので、選んだときだけ有効にする。
	 */
	const scrollCss = scrollInside
		? `overflow-y: auto; overscroll-behavior: contain;${scrollbarStyle === "thin" ? "overflow-x: hidden; scrollbar-width: thin; scrollbar-color: rgba(110, 104, 118, 0.4) transparent; scrollbar-gutter: stable;" : ""}`
		: clipContent ? "overflow: hidden;" : "";

	const defaultDirection = createDirectionCss(scope, default_val);
	const mobileDirection = createDirectionCss(scope, mobile_val);
	const animationCss = cssValueToString(anime_comp(anime_prm));

	return `
		${groupBackgroundCss(scope, attributes.backgroundImage)}
		${scope} {
			${!isAppear ? "display: none;" : ""}
			${defaultFlex}
			${fitShrinkCss(default_val, !!defaultFlex)}
			box-sizing: border-box;
			position: ${positionType};
			${defaultPosition}
			margin: ${space_prm(default_val.margin)};
			${stackingCss}
			${
				/*
				 * サブメニューを持つグループは、兄弟のグループより手前に置く。
				 * サブメニュー自身は z-index:1000 を持つが、glassmorphism の影を
				 * 付けると .group_contents に backdrop-filter が乗って積層コンテキストが
				 * できるため、その z-index はグループの外まで効かない。結果として
				 * DOM順で後ろにある兄弟グループ（ボタン列など）にサブメニューが
				 * 隠れる。ここで持ち上げておけば、影の設定に関わらず前面に出る。
				 */
				/*
				 * 30 なのは、design-title の内側ラッパが全て z-index:10 を持つため
				 * （StyleWapper の innerScope）。同値だとDOM順で後ろの項目（LINEボタン等）
				 * が前に来てしまい、開いたサブメニューが下に潜る。
				 */
				has_submenu && !is_menu && positionType === "relative"
					? "z-index: 30;"
					: ""
			}
			${cssValueToString(width_prm(default_val.width_val, default_val.free_width))}
			${maxWidthCss(default_val.max_width, default_val.max_free_width)}
			${cssValueToString(height_prm(default_val.height_val, default_val.free_height))}
			${cssValueToString(align_prm(default_val.outer_align))}
			${negativeSideMarginCss(default_val.margin)}
			align-self: ${default_val.outer_vertical};
				${scrollCss}
		}

		/*
		 * padding は背景色・枠線が乗る内側の要素に当てる。
		 * 外側（.itmar-wrap）に当てていた頃は、余白が背景の外側にできてしまい、
		 * 「余白を足したのに背景が広がらない」という見え方になっていた。
		 * margin は外側のまま（背景の外に置くのが正しい）。
		 */
		${scope} > div {
			box-sizing: border-box;
			padding: ${space_prm(default_val.padding)};
			${transform}
		}

		${fitInnerHeightCss(default_val.height_val)}

		${
			/*
			 * 「コンテナの配置」を縦に引き伸ばし（stretch）にしたとき。
			 * align-self: stretch は、自分の高さが auto のときだけ効く。そして、引き伸ばされた枠の中身
			 * （内側の要素と .group_contents）が、中身の高さのままだと、枠だけが伸びて、背景や中身の枠が伸びない。
			 * なので、自分は auto、内側は 100% にする（上の fitInnerHeightCss の指定を上書きする）。
			 */
			default_val.outer_vertical === "stretch"
				? `${scope} { height: auto; }
					${scope} > div, ${contentSelector} { height: 100%; }`
				: ""
		}

		${contentSelector} {
			/* 角丸はブロックのサポート機能が外側（.wp-block-itmar-design-group）に付ける。影はこの内側の要素に付くので、角丸を引き継がないと、影が四角いままになる */
			border-radius: inherit;
			${animationCss}
			${cssValueToString(shadow)};
			padding: ${space_prm(default_val.padding_content)};
		}

		${defaultDirection}

		${
			/*
			 * 高さが決まったグループの中で、子は既定で縮める（min-height:0）。そのままだと、中身が
			 * 収まらないとき、スクロールする前に子が潰れて重なり合う。縮めないようにして、はみ出した分を
			 * スクロールで受ける。子が自分でフレックスを指定していれば、そちらを優先する（:where で詳細度0）。
			 * 内側の要素は高さを中身に合わせる（最小は枠いっぱい）。height:100% のままだと、はみ出した中身の
			 * 後ろに下の余白が付かず、最後の項目が枠の下端に付く。
			 */
			scrollInside
				? `:where(${contentSelector}) > * { flex-shrink: 0; }
					${scope} > div { height: auto; min-height: 100%; }
					${contentSelector} { height: auto; }`
				: ""
		}

		${defaultHideCss}

		${submenuWidthCss}

		${MEDIA_MOBILE} {
			${scope} {
				${mobileFlex}
				${fitShrinkCss(mobile_val, !!flexCss(mobile_val))}
				${mobilePositionTypeCss}
				${mobilePosition}
				${mobileStackingCss}
				margin: ${space_prm(mobile_val.margin)};
				${cssValueToString(width_prm(mobile_val.width_val, mobile_val.free_width))}
				${maxWidthCss(mobile_val.max_width, mobile_val.max_free_width)}
				${cssValueToString(height_prm(mobile_val.height_val, mobile_val.free_height))}
				${cssValueToString(align_prm(mobile_val.outer_align))}
				${negativeSideMarginCss(mobile_val.margin)}
			}

			${scope} > div {
				padding: ${space_prm(mobile_val.padding)};
				${mobileTransform}
			}

			${fitInnerHeightCss(mobile_val.height_val)}

			${contentSelector} {
				padding: ${space_prm(mobile_val.padding_content)};
				overflow-y: ${overflow};
			}

			${mobileDirection}

			${hideCss(mobile_val?.hidden)}

			${is_menu ? drawerCss(mobile_val) : ""}
		}
	`;
};
