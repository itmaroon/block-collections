import type { CSSProperties } from "react";
import type { StretchInfo } from "./design-button/types";

export const normalizeGroupLayout = (layout: any = {}) => ({
	...layout,
	flex: layout.flex && !Array.isArray(layout.flex) ? layout.flex : {},
});

export const normalizeGroupAttributes = (attributes: any = {}) => ({
	...attributes,
	default_val: normalizeGroupLayout(attributes.default_val),
	mobile_val: normalizeGroupLayout(attributes.mobile_val),
});

export const setSelectValue = (
	$: JQueryStatic,
	select: JQuery,
	id: string | number | undefined,
	text: string,
	slug: string,
	kind: string,
): void => {
	//選択済みのアイテム
	let selItem = $(".itmar_block_selectSingle > div a");
	let a = null;
	//option要素の選択
	if (typeof id === "undefined" || id === "undefined") {
		// idがundefinedまたはnullの場合、全てのoptionを選択解除
		select.find("option").prop("selected", false).change();
		select.children("div").children("span").removeClass("hide");
	} else {
		//プレイスフォルダを非表示
		select.children("div").children("span").addClass("hide");
		// idが定義されている場合、特定のoptionを選択
		select
			.find('option[id="' + id + '"]')
			.prop("selected", true)
			.change();
		//選択された要素の生成
		a = $('<a id="' + id + '" data-value="' + slug + '"/>')
			.addClass("notShown")
			.html('<em class="' + kind + '">' + text + "</em><i></i>")
			.hide();
	}

	if (selItem.length != 0) {
		selItem.removeClass().addClass("remove");
		setTimeout(function () {
			selItem.addClass("disappear"); //選択済みがあればそれを消す
			selItem.animate(
				{
					width: 0,
					height: 0,
					padding: 0,
					margin: 0,
				},
				300,
				function () {
					if (a !== null) {
						a.appendTo(select.children("div")); //新しい要素をセット
						a.slideDown(400, function () {
							//選択肢を表示
							setTimeout(function () {
								a.addClass("shown");
							}, 200);
						});
					}
				},
			);
			selItem.remove();
		}, 400);
	} else {
		if (a !== null) {
			a.appendTo(select.children("div")); //新しい要素をセット
			a.slideDown(400, function () {
				//選択肢を表示
				setTimeout(function () {
					a.addClass("shown");
				}, 200);
			});
		}
	}

	//プルダウンを消す
	select.removeClass("open");

	//ul要素内は一旦空にする
	select.find("ul").empty();

	//li要素の付け直し
	select.find("option:not(:selected)").each(function () {
		$(
			'<li id="' +
				$(this).attr("id") +
				'" class="' +
				$(this).attr("class") +
				'" data-value="' +
				$(this).val() +
				'"/>',
		)
			.text($(this).text())
			.appendTo(select.find("ul"));
	});
};

//アコーディオンの開閉。開始時点の高さから動かし、開いた後はコンテンツの高さに追従させる。
interface StretchAccordionState {
	naturalStyle: { height: string; paddingTop: string; paddingBottom: string; overflow: string; transition: string };
	finish?: () => void;
}
const stretchAccordionStateMap = new WeakMap<HTMLElement, StretchAccordionState>();

export function applyStretchAccordion(el: HTMLElement | null | undefined, isOpen: boolean): () => void {
	if (!el) return () => {};

	const { style } = el;
	const previous = stretchAccordionStateMap.get(el);
	const current = window.getComputedStyle(el);
	const from = { height: current.height, paddingTop: current.paddingTop, paddingBottom: current.paddingBottom };
	previous?.finish?.();

	//閉じたグループが複製されると（投稿一覧のカードなど）、閉じた状態のスタイルまで写る。
	//開いたときの元のスタイルは属性にも残しておき、複製先ではそこから戻す
	const state: StretchAccordionState = previous ?? {
		naturalStyle: el.dataset.stretchNatural
			? JSON.parse(el.dataset.stretchNatural)
			: {
					height: style.height,
					paddingTop: style.paddingTop,
					paddingBottom: style.paddingBottom,
					overflow: style.overflow,
					transition: style.transition,
				},
	};
	el.dataset.stretchNatural = JSON.stringify(state.naturalStyle);
	stretchAccordionStateMap.set(el, state);

	const closed = { height: "0px", paddingTop: "0px", paddingBottom: "0px" };
	const settle = () => {
		Object.assign(style, state.naturalStyle);
		if (!isOpen) {
			Object.assign(style, closed, { overflow: "hidden", transition: "none" });
		}
	};
	if (!previous || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		settle();
		return () => {};
	}

	// Remove the temporary dimensions before measuring. The table may have changed while collapsed.
	Object.assign(style, state.naturalStyle, { transition: "none" });
	const natural = window.getComputedStyle(el);
	const to = isOpen
		? { height: natural.height, paddingTop: natural.paddingTop, paddingBottom: natural.paddingBottom }
		: closed;
	Object.assign(style, from, { overflow: "hidden" });
	void el.offsetHeight;

	const duration = 800;
	const onEnd = (event: TransitionEvent) => {
		if (event.target === el && event.propertyName === "height") finish();
	};
	const timer = window.setTimeout(() => finish(), duration + 50);
	const finish = () => {
		if (state.finish !== finish) return;
		window.clearTimeout(timer);
		el.removeEventListener("transitionend", onEnd);
		state.finish = undefined;
		settle();
	};
	state.finish = finish;
	el.addEventListener("transitionend", onEnd);
	Object.assign(style, to, { transition: `height ${duration}ms ease, padding ${duration}ms ease` });
	return finish;
}


//ストレッチ型のボタンに付記する矢印
export const createStretchPseudoCss = (stretchInfo: Pick<StretchInfo, "isOpen" | "arrowSize">): string => {
	const rotate = stretchInfo.isOpen ? "-45deg" : "135deg";
	const arrowSize = stretchInfo.arrowSize || "20px"; // "20px"

	const match = arrowSize.match(/^([\d.]+)([a-z%]+)$/i);

	const scaledArrowSize = match
		? `${parseFloat(match[1]) * 3.5}${match[2]}`
		: arrowSize;

	return `
    .stretch_pseudo {
      position: relative;
	  padding-right:${scaledArrowSize};
    }

    .stretch_pseudo::after {
      content: "";
      position: absolute;
      display: block;
      width: ${stretchInfo.arrowSize};
      height: ${stretchInfo.arrowSize};
      border-top: 2px solid var(--itmar-accent-2);
      border-right: 2px solid var(--itmar-accent-2);
      top: 50%;
      left: 90%;
      transform: translate(-50%, -50%) rotate(var(--stretch-arrow-rotate,${rotate}));
      transition: transform 0.25s ease;
    }
  `;
};

export const toStyleRecord = (
	style: CSSProperties,
): Record<string, string | number> => {
	const result: Record<string, string | number> = {};

	for (const [property, value] of Object.entries(style)) {
		if (typeof value === "string" || typeof value === "number") {
			result[property] = value;
		}
	}

	return result;
};
