import { useBlockProps } from "@wordpress/block-editor";
import { __ } from "@wordpress/i18n";
import type { CSSProperties } from "react";
import type { CodeHighlightSaveProps } from "./types";

/**
 * save() の出力は、サイトの言語で変えない（言語が違うサイトに移すと、保存された内容と食い違って、ブロックが無効になるため）。
 * ラベルは英語で保存し、表示のときに、サーバー側（block-collections.php の render_block フィルター）で、サイトの言語に訳す。
 * 翻訳ありで保存した昔の内容は、legacySave（deprecated）で読む。
 */
export function createSave(t: (text: string) => string) {
	return function save({ attributes }: CodeHighlightSaveProps) {
	const {
		codeArea,
		linenums,
		linenumsStart,
		lang,
		skin,
		fileName,
		margin_value,
		padding_value,
		align,
		add_style
	} = attributes;

	//拡張したスタイル
	const extraStyle: CSSProperties = {
		margin: `${margin_value.top} ${margin_value.right} ${margin_value.bottom} ${margin_value.left}`,
		padding: `${padding_value.top} ${padding_value.right} ${padding_value.bottom} ${padding_value.left}`,
	};

	const blockProps = useBlockProps.save({ style: extraStyle });

	//テキストエリアに入力がなければ何も表示しない
	if (codeArea === "") {
		return null;
	}
	//ブロックに追加するクラス
	let add_block_class = "";
	//配置                  
	if (align) {
		add_block_class += " align" + align;
	}
	//スキン
	if (skin) {
		add_block_class += " " + skin;
	}
	//ファイル名が指定されていれば filename_wrapper クラスを追加
	if (fileName) {
		add_block_class += " filename_wrapper";
	}

	//pre 要素に追加するクラス
	let add_pre_class = "";
	if (linenums) {
		add_pre_class = " linenums";
		//行の開始番号が指定されていればその値を設定
		if (linenumsStart !== 1) {
			add_pre_class += ":" + linenumsStart;
		}
	}
	// 言語が指定されていればそのクラス（lang-xxxx）を設定
	if (lang) {
		add_pre_class += " lang-" + lang;
	}
	return (
		<div {...blockProps}>
			<div
				className={add_block_class}
				style={add_style}
			>
				{fileName &&
					<p className="file_name">{fileName}</p>
				}

				<pre className={"prettyprint" + add_pre_class}>
					{codeArea}
				</pre>
				<button className="code_copy">{t("Copy")}</button>
			</div>
		</div>
	);
	};
}

export default createSave((text) => text);

/** 昔の save()（サイトの言語で訳した文言を保存していたもの） */
export const legacySave = createSave((text) => __(text, "block-collections"));

/**
 * 日本語のサイトで保存された内容（ボタンが「コピー」）。上の legacySave は、エディターに読み込まれた翻訳に頼るので、
 * 翻訳ファイルに無い・読み込まれていないときは「Copy」になり、検証に失敗する。翻訳に頼らず、直接読めるようにしておく。
 */
export const legacySaveJa = createSave((text) => (text === "Copy" ? "コピー" : text));
