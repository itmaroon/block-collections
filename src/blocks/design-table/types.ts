import type { CSSProperties } from "react";
import type { BoxValues, FontStyle } from "../../shared/types";

export interface TableColRow {
	colNum: number;
	rowNum: number;
}

export interface CellPosition {
	row?: number;
	col?: number;
}

export type TableCellTag = "td" | "th";

/** 文字列なら言語を分けていない。{JP, EN} なら言語ごとの文字 */
export type LangText = string | Record<string, string>;

export interface TableCell {
	attributes?: Record<string, unknown>;
	content?: LangText;
	tag?: TableCellTag;
	style?: CSSProperties;
	[key: string]: unknown;
}

export interface TableRow {
	cells?: TableCell[];
	[key: string]: unknown;
}

export interface RadiusValue {
	value: string;
	topLeft?: string;
	topRight?: string;
	bottomRight?: string;
	bottomLeft?: string;
}

export interface TablePosition {
	margin_value: BoxValues;
	padding_value: BoxValues;
	padding_th: BoxValues;
	padding_td: BoxValues;
	headding_min_width: number;
}

export type TableLayout = "auto" | "fixed" | string;

export interface DesignTableAttributes {
	is_data_form: boolean;
	defineID: string;
	tableColRow: TableColRow;
	tableSource: TableRow[];
	clickCellPos: CellPosition;
	tableLayout: TableLayout;
	is_heading: boolean;
	is_rowHeading: boolean;
	tableHeading: LangText[];
	rowTableHeading: LangText[];
	bgColor: string;
	font_style_th: FontStyle;
	font_style_td: FontStyle;
	th_color: string;
	bgColor_th?: string;
	bgGradient_th?: string;
	td_color: string;
	bgColor_td?: string;
	bgGradient_td?: string;
	sel_color: string;
	bgColor_sel?: string;
	bgGradient_sel?: string;
	/**
	 * セルの大きさと間隔。未設定の項目は従来どおり（表の幅に任せる）。
	 * 以下の属性はどれも既定値を持たない。既定値を持たせると、既存の保存内容の
	 * data-attributes と一致しなくなりブロックが無効になるため。
	 */
	cell_size?: CellSize;
	/** データ要素（セル）の影。未設定なら影なし */
	is_shadow_td?: boolean;
	shadow_td?: Record<string, any>;
	shadow_result_td?: Record<string, string | number>;
	/** リストスタイルで、行の両端（最初と最後のセル）に付ける角丸（CSSの長さ）。未設定は 8px */
	row_radius?: string;
	radius_value: RadiusValue;
	border_value?: Record<string, any>;
	default_pos: TablePosition;
	mobile_pos: TablePosition;
	columWidth: string[];
	columAlign: Array<string | undefined>;
	columAlignTH: string;
	intensity: number;
	shadow_element: Record<string, any>;
	shadow_result?: Record<string, string | number>;
	is_shadow: boolean;
	className?: string;
	[key: string]: unknown;
}

/** セルの幅・高さ・間隔（CSSの長さ。例 "3em"）。mobile は画面幅が狭いときの値 */
export interface CellSizeValues {
	width?: string;
	height?: string;
	gap?: string;
	/** リストスタイルの列の間隔。未設定なら0（行を1つの項目として見せる）。設定すると各セルが独立して見える */
	colGap?: string;
}

export interface CellSize extends CellSizeValues {
	mobile?: CellSizeValues;
}

export interface DesignTableEditProps {
	attributes: DesignTableAttributes;
	setAttributes: (attributes: Partial<DesignTableAttributes>) => void;
	clientId: string;
}

export interface DesignTableSaveProps {
	attributes: DesignTableAttributes;
}

export interface BlockEditorSelectors {
	getBlockName: (clientId: string) => string | null;
	getBlockParents: (clientId: string) => string[];
}
