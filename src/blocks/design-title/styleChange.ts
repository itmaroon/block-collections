import type { TitleOptionStyle } from "./types";

/**
 * スタイルのクラスが切り替わったときに、optionStyle をどうするか。
 * keep＝そのまま、reset＝初期値にする、confirm＝確認してから初期値にする。
 */
export type StyleChangeAction = "keep" | "reset" | "confirm";

const styleClassOf = (className?: string | null): string => {
	const found = String(className || "")
		.split(/\s+/)
		.find((name) => name.startsWith("is-style-"));
	return found && found !== "is-style-default" ? found : "";
};

export const decideStyleChange = (
	prevClassName: string,
	className: string | undefined,
	optionStyle: TitleOptionStyle | undefined,
	isSelected: boolean,
): StyleChangeAction => {
	//パンくずや絞り込みの見出しは、確認せずに初期化する
	if (
		className?.includes("itmar_filter_title") ||
		className?.includes("itmar_design_crumbs")
	) {
		return "reset";
	}
	const prevStyle = styleClassOf(prevClassName);
	const nextStyle = styleClassOf(className);
	//スタイル以外のクラスが変わっただけ
	if (prevStyle === nextStyle) return "keep";
	//選択していないブロックのクラスは、ほかのブロックやマークダウンブロックからの写し。
	//設定も一緒に写されてくるので、ここで初期化や確認をしない
	if (!isSelected) return "keep";
	//設定が切り替え後のスタイルのものになっている（元に戻す、など）
	if (nextStyle && optionStyle?.styleName === nextStyle) return "keep";

	return prevStyle ? "confirm" : "reset";
};
