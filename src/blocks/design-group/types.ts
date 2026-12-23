import type { ScrollMotion } from "./scrollMotion";
import type { GroupBackgroundImage } from "./backgroundImage";
import type { IconStyle } from "itmar-block-packages";
import type { GroupDomType } from "./domTypes";

export interface BoxValues {
	top: string;
	left: string;
	right: string;
	bottom: string;
}

export interface PositionValue {
	vertBase: string;
	horBase: string;
	vertValue: string;
	horValue: string;
	isVertCenter: boolean;
	isHorCenter: boolean;
}

export interface GridCell {
	rowInx: number;
	colInx: number;
}

export interface GridElement {
	startCell?: GridCell;
	endCell?: GridCell;
	vertAlign?: string;
	latAlign?: string;
}

/** "block" はフレックス解除（通常フロー）。BlockPlace の左端のボタン。 */
export type GroupDirection = "block" | "horizen" | "vertical" | "grid";

export interface GroupLayout {
	/** モバイルだけ、ポジションタイプを変えるときの値（mobile_val のみ）。未設定ならデスクトップと同じ */
	positionType?: string;
	/** このデバイス幅で非表示（display: none）にする */
	hidden?: boolean;
	direction: GroupDirection;
	flex: { grow?: number; shrink?: number; basis?: string };
	reverse: boolean;
	wrap: boolean;
	inner_align: string;
	inner_items: string;
	outer_align: string;
	outer_vertical: string;
	width_val: string;
	max_width: string;
	free_width: string;
	max_free_width: string;
	height_val: string;
	free_height: string;
	posValue: PositionValue;
	margin: BoxValues;
	padding: BoxValues;
	padding_content: BoxValues;
	grid_info: {
		gridElms: GridElement[];
		rowNum: number;
		colNum: number;
		rowGap: string | number;
		colGap: string | number;
		rowUnit?: unknown[];
		colUnit?: unknown[];
	};
}

export interface AnimationParams {
	pattern: string;
	trigger: string;
	delay: number;
	duration: number;
}

export interface MovePosition {
	x: string;
	y: string;
}

export interface ParallaxValue {
	type: string;
	scale: number;
	unit: string;
}

/** ハンバーガーボタンと背景の色。スコープCSSが届かない位置にあるため、
 *  save() が要素へCSS変数として載せ、style.scss が var() で受ける。 */
export interface HamburgerStyle {
 drawerSide?: "left" | "right";
 buttonLabel?: string;
	barColor?: string;
	barOpenColor?: string;
	backdropColor?: string;
	backdropOpacity?: number;
	/** 表示位置。position:fixed の基準辺と、その辺からの距離。
	 *  BlockPlace の posValue と同じ形にそろえてある。 */
	vertBase?: "top" | "bottom";
	vertValue?: string;
	horBase?: "left" | "right";
	horValue?: string;
	/** 縦位置が、この要素の高さの中央に追従する（CSS セレクター）。上基準のときだけ効く。 */
	followSelector?: string;
}

export interface GroupAttributes {
 scrollScene?: boolean;
 scrollMotion?: ScrollMotion;
	backgroundImage?: GroupBackgroundImage;
	className: string;
	domType: GroupDomType;
	formID: string;
	positionType: string;
	isPosCenter: boolean;
	default_val: GroupLayout;
	mobile_val: GroupLayout;
	shadow_element: Record<string, any>;
	shadow_result?: Record<string, string | number>;
	is_shadow: boolean;
	is_anime: boolean;
	anime_prm: AnimationParams;
	blockNum: number;
	is_moveable: boolean;
	position: MovePosition;
	/** モバイルの移動量。未設定（undefined）ならデスクトップの position に従う */
	mobile_position?: MovePosition;
	is_menu: boolean;
	/** 重ね順。未設定なら従来どおり自動（メニュー/絶対配置は100） */
	zIndex?: number;
	/** Scroll only this group when its contents do not fit. Unset does nothing */
	scrollInside?: boolean;
	scrollbarStyle?: "thin";
	clipContent?: boolean;
	/** 対象の要素が画面から外れたとき、このグループを拡大する */
	scrollScale?: {
		target?: string;
		scale?: number;
		duration?: number;
		origin?: string;
	};
	menuId?: string;
	hamburger_style?: HamburgerStyle;
	/**
	 * メニューの開き方。未設定は "button"（ハンバーガーボタン）。
	 * "event" は、ボタンを出さず外からの合図で開閉する。既定値を持たせないのは、
	 * 既存のメニューの保存内容を変えないため。
	 */
	menuTrigger?: "button" | "icon" | "event";
	/** 開き方がアイコンのときのアイコン。未設定なら既定のアイコン。同じく既定値なし */
	menuIcon?: IconStyle;
	is_swiper: boolean;
	parallax_obj: ParallaxValue | null;
	is_submenu: boolean;
	is_link: boolean;
	selectedPageUrl: string;
	isBlank: boolean;
	isAppear: boolean;
	has_submenu: boolean;
	block_style: Record<string, unknown> | null;
	[key: string]: unknown;
}

export interface GroupEditProps {
	isSelected?: boolean;
	attributes: GroupAttributes;
	setAttributes: (attributes: Partial<GroupAttributes>) => void;
	clientId: string;
}

export interface GroupSaveProps {
	attributes: GroupAttributes;
}
