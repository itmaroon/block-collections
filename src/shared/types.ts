import type { ComponentProps, ReactNode } from "react";
import type { BorderBoxControl, BoxControl } from "@wordpress/components";
import type { radius_prm, space_prm } from "itmar-block-packages/front";

export interface BoxValues {
	top: string;
	left: string;
	right: string;
	bottom: string;
}

export interface FontStyle {
	default_fontSize: string;
	mobile_fontSize: string;
	fontFamily: string;
	fontWeight: string;
	isItalic: boolean;
}

export interface TooltipAttributes {
	font_style: FontStyle;
	color?: string;
	bgColor?: string;
	bgGradient?: string;
	border: ComponentProps<typeof BorderBoxControl>["value"];
	borderRadius: Parameters<typeof radius_prm>[0];
	padding: {
		default: ComponentProps<typeof BoxControl>["values"];
		mobile: ComponentProps<typeof BoxControl>["values"];
	};
	tooltip_text?: string;
	[key: string]: unknown;
}

export interface ToolTipsProps {
	attributes: TooltipAttributes;
	isMobile: boolean;
	onChange: (attributes: TooltipAttributes) => void;
}

export interface LabelStyleAttributes {
	htmlFor?: string;
	font_style_label?: Partial<FontStyle>;
	bgColor_label?: string;
	bgGradient_label?: string;
	textColor_label?: string;
	radius_label?: Parameters<typeof radius_prm>[0];
	border_label?: Record<string, unknown>;
	padding_label?: Parameters<typeof space_prm>[0];
	labelSpace?: string;
	labelWidth?: string;
	default_pos?: { labelPos?: string };
	mobile_pos?: { labelPos?: string };
	shadow_result?: Record<string, string | number>;
	is_shadow?: boolean;
	className?: string;
	[key: string]: unknown;
}

export interface LabelBoxProps {
	attributes: Record<string, any>;
	onChange: (key: string, value: unknown) => void;
	children?: ReactNode;
	/** 言語ごとの文字を持つブロックが渡す。編集中の言語の文字を、ラベルと必須の表示に読み書きする */
	lang?: LabelLang;
}

export interface LabelLang {
	active: string;
	text: (key: "labelContent" | "requiredDisplay") => string;
	set: (key: "labelContent" | "requiredDisplay", value: string) => void;
}

export interface OptionItem {
	id: string;
	value: string;
	label: string;
	classname: string;
}

export interface OptionModalProps {
	optionValues: OptionItem[];
	onUpdateOption: (options: OptionItem[]) => void;
	onAddOption: (option: OptionItem | null) => void;
}
