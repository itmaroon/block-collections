import type { TitleOptionStyle } from "./types";

/**
 * フレーム（is-style-frame）のCSS。
 * 内側のラッパー（.itmar-wrap）の疑似要素2つで描く。::before が線、::after が面。
 * 見出し側の疑似要素は下線とサブメニューの三角が使うので、触らない。
 *
 * 線は background の gradient を重ねて描く（色に var() を使えるようにするため。
 * border-image や SVG 画像ではテーマの色を参照できない）。
 */

export type FrameType = "cross" | "arch" | "flag" | "corner";

/** 種類ごとの寸法の初期値。色は種類を切り替えても引き継ぐので、ここには持たない */
export const frameTypeDefaults: Record<FrameType, TitleOptionStyle> = {
	cross: { lineLength: 48, lineGap: 4, lineOffset: 6, accentSize: 24, frameSpace: 12 },
	arch: { lineRatio: 100, accentSize: 128, accentThickness: 35, accentPos: 60, frameSpace: 12 },
	flag: {
		ornamentSize: 14,
		notchDepth: 16,
		accentLength: 70,
		accentSlant: 32,
		accentOffset: 100,
		frameSpace: 8,
	},
	corner: {
		lineLength: 96,
		ornamentSize: 10,
		accentLength: 100,
		accentSlant: 48,
		accentOffset: 50,
		frameSpace: 8,
	},
};

const px = (value: unknown, fallback: number): number => {
	const n = parseFloat(String(value ?? ""));
	return Number.isFinite(n) && n >= 0 ? n : fallback;
};

interface FrameParts {
	padding: string;
	/** ::before の background のレイヤー */
	lines: string[];
	/** ::after の位置と形 */
	accent: string;
}

interface FrameParams {
	style: TitleOptionStyle;
	color: string;
	width: number;
	space: number;
	size: (key: string) => number;
}

/**
 * 面の左右の位置と幅。両端から start / end を除いた範囲の length% の長さにし、
 * offset（0＝左端、100＝右端）で、余った範囲の中を動かす
 */
const accentSpan = (
	start: number,
	end: number,
	length: number,
	offset: number,
): string => {
	const ratio = Math.min(length, 100) / 100;
	const shift = (1 - ratio) * (Math.min(offset, 100) / 100);
	const range = `(100% - ${start + end}px)`;
	return `left:calc(${start}px + ${range} * ${shift});width:calc(${range} * ${ratio});`;
};

const solid = (color: string): string => `linear-gradient(${color},${color})`;

/** 箱の対角線を引く。to bottom right は右上－左下、to top right は左上－右下の線になる */
const diagonal = (to: string, color: string, width: number): string =>
	`linear-gradient(${to},transparent calc(50% - ${width / 2}px),${color} calc(50% - ${
		width / 2
	}px),${color} calc(50% + ${width / 2}px),transparent calc(50% + ${width / 2}px))`;

/**
 * 左端の太さが半径の ratio 倍で、右端へ一定の割合で細くなり、幅0で終わる半円の帯。
 * 幅が直径、高さが半径の箱に対する clip-path を返す
 */
const taperedArch = (ratio: number): string => {
	const steps = 48;
	//radius は外周を1とした半径、step は左端（0）から右端（steps）
	const point = (radius: number, step: number): string => {
		const angle = Math.PI * (1 - step / steps);
		const x = 50 + 50 * radius * Math.cos(angle);
		const y = 100 - 100 * radius * Math.sin(angle);
		return `${x.toFixed(2)}% ${y.toFixed(2)}%`;
	};
	const indexes = Array.from({ length: steps + 1 }, (_, i) => i);
	const outerEdge = indexes.map((i) => point(1, i));
	const innerEdge = indexes
		.map((i) => point(1 - ratio * (1 - i / steps), i))
		.reverse();
	return `polygon(${[...outerEdge, ...innerEdge].join(",")})`;
};

const builders: Record<FrameType, (p: FrameParams) => FrameParts> = {
	/** 角で交差する二重線（左上と右下）と、角の四角 */
	cross: ({ color, width, space, size }) => {
		const line = solid(color);
		const length = size("lineLength");
		const offset = size("lineOffset");
		const horizontal = `min(${length}px,100%) ${width}px no-repeat`;
		const vertical = `${width}px min(${length}px,100%) no-repeat`;
		return {
			padding: `${space}px`,
			lines: [offset, offset + size("lineGap")].flatMap((at) => [
				`${line} left 0 top ${at}px / ${horizontal}`,
				`${line} left ${at}px top 0 / ${vertical}`,
				`${line} right 0 bottom ${at}px / ${horizontal}`,
				`${line} right ${at}px bottom 0 / ${vertical}`,
			]),
			accent: `top:${offset}px;left:${offset}px;width:${size(
				"accentSize",
			)}px;height:${size("accentSize")}px;`,
		};
	},

	/** 下の線と、その上に乗る先細りする半円の帯 */
	arch: ({ color, width, space, size }) => {
		const diameter = size("accentSize");
		const outer = diameter / 2;
		return {
			padding: `${space}px ${space * 2}px`,
			lines: [
				`${solid(color)} center bottom / ${Math.min(
					size("lineRatio"),
					100,
				)}% ${width}px no-repeat`,
			],
			accent: `bottom:${width}px;left:${size(
				"accentPos",
			)}%;transform:translateX(-50%);width:${diameter}px;height:${outer}px;clip-path:${taperedArch(Math.min(size("accentThickness"), 100) / 100)};`,
		};
	},

	/** 左の丸付きの柱と、右端が切れ込んだ旗 */
	flag: ({ color, width, space, size }) => {
		const circle = size("ornamentSize");
		const radius = circle / 2;
		const notch = size("notchDepth");
		const top = circle + 2;
		const bottom = 10;
		const start = circle + 6;
		const half = `calc((100% - ${top + bottom}px) / 2)`;
		const line = solid(color);
		const horizontal = `calc(100% - ${start}px) ${width}px no-repeat`;
		const slant = size("accentSlant");
		const length = size("accentLength");
		const offset = size("accentOffset");
		//面が右端まで届くときは旗の切れ込みに合わせ、途中で終わるときは平行四辺形にする
		const rightEdge =
			length >= 100 || offset >= 100
				? `100% 0,calc(100% - ${notch}px) 50%,100% 100%`
				: `100% 0,calc(100% - ${slant}px) 100%`;
		return {
			padding: `${top + space}px ${notch + space}px ${bottom + space}px ${
				start + space
			}px`,
			lines: [
				`radial-gradient(circle,transparent ${radius - width - 0.5}px,${color} ${
					radius - width
				}px,${color} ${radius - 0.5}px,transparent ${radius}px) left 0 top 0 / ${circle}px ${circle}px no-repeat`,
				`${line} left ${radius - width / 2}px top ${circle}px / ${width}px calc(100% - ${circle}px) no-repeat`,
				`${line} left ${start}px top ${top}px / ${horizontal}`,
				`${line} left ${start}px bottom ${bottom}px / ${horizontal}`,
				`${diagonal("to bottom right", color, width)} right 0 top ${top}px / ${notch}px ${half} no-repeat`,
				`${diagonal("to top right", color, width)} right 0 bottom ${bottom}px / ${notch}px ${half} no-repeat`,
			],
			accent: `top:${top}px;bottom:${bottom}px;${accentSpan(
				start,
				0,
				length,
				offset,
			)}clip-path:polygon(${slant}px 0,${rightEdge},0 100%);`,
		};
	},

	/** 右上と左下の角の小さな四角から伸びる線と、平行四辺形 */
	corner: ({ color, width, space, size }) => {
		const box = size("ornamentSize");
		const length = size("lineLength");
		const slant = size("accentSlant");
		const line = solid(color);
		const horizontal = `min(${length}px,100%) ${width}px no-repeat`;
		const vertical = `${width}px min(${length}px,75%) no-repeat`;
		const inner = Math.max(box - width, 0);
		return {
			padding: `${box + space}px ${box + space * 2}px`,
			lines: [
				["right", "top"],
				["left", "bottom"],
			].flatMap(([x, y]) => [
				`${line} ${x} 0 ${y} 0 / ${box}px ${width}px no-repeat`,
				`${line} ${x} 0 ${y} 0 / ${width}px ${box}px no-repeat`,
				`${line} ${x} 0 ${y} ${inner}px / ${horizontal}`,
				`${line} ${x} ${inner}px ${y} 0 / ${vertical}`,
			]),
			accent: `top:${box}px;bottom:${box}px;${accentSpan(
				box,
				box,
				size("accentLength"),
				size("accentOffset"),
			)}clip-path:polygon(${slant}px 0,100% 0,calc(100% - ${slant}px) 100%,0 100%);`,
		};
	},
};

export const createFrameCss = (
	optionStyle: TitleOptionStyle,
	scope: string,
): string => {
	const type: FrameType =
		optionStyle.frameType in builders ? optionStyle.frameType : "cross";
	const lineColor = optionStyle.colorVal_line || "var(--itmar-content)";
	const accent =
		optionStyle.gradientVal_accent ||
		optionStyle.colorVal_accent ||
		"var(--itmar-accent-1)";
	const accentOpacity = Math.min(px(optionStyle.accentOpacity, 0.8), 1);
	const parts = builders[type]({
		style: optionStyle,
		color: lineColor,
		width: px(optionStyle.lineWidth, 1),
		space: px(optionStyle.frameSpace, frameTypeDefaults[type].frameSpace),
		size: (key) => px(optionStyle[key], frameTypeDefaults[type][key]),
	});

	return `
		${scope} { padding:${parts.padding}; }
		${scope}::before {
			content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;
			background:${parts.lines.join(",")};
		}
		${
			optionStyle.isAccent
				? `
		${scope}::after {
			content:"";position:absolute;z-index:-2;pointer-events:none;
			${parts.accent}
			background:${accent};opacity:${accentOpacity};
		}
		`
				: ""
		}
	`;
};
