# Design Title テロップ・文字グラデーション（2026-11-25）

ローカル開発ツリー、WordPress 7.1.5／Block Collections 2.5.0、Design Titleアセット版1.4.0。プラグイン全体の公開版は変更しない。

## 実装

charAnime.pattern=marqueeと任意属性marquee（direction/speed/gap/pauseOnHover）を追加。元の見出しのHTMLは変更せず、表示専用のaria-hiddenな複製を生成する。文字幅と表示幅を測り、同じ内容の2組を一定速度（px/秒）で循環させる。最後の文章間隔も循環距離へ含める。コピーはプレーンテキストとし、改行は空白へ変換する。幅・文字サイズ・フォント読み込み・本文変更に追従する。設定解除、要素削除時にはアニメーション・監視・イベントを破棄する。

マウス／フォーカス時の一時停止に対応。prefers-reduced-motionが有効なら複製を隠して元の見出しを静止表示。エディターとフロントは同じmountMarqueeを使用する。

任意属性textGradient（start/end/angle）を追加。通常文字とテロップにはbackground-clip:text、円周文字には個別IDのSVG linearGradientを使用する。色と角度は検証・正規化してCSSへ渡す。グラデーション解除時は既存の文字色を使用する。

新属性は未設定なら保存データに出さず、設定時のみ末尾の一定位置へ追加する。既存のdeprecated saveを保持。作品固有CSSや新しいラッパーブロックは不要。

## 検証結果

node tools/fade-frame-lab/verify-title-motion.mjs：11項目すべて合格、未処理例外0。

- 旧HTMLのparse/serialize一致、新HTML有効、既存テンプレート41件の解析で無効0。
- 実際のインスペクターでなし／連続横スクロールの切替、方向・速度・文章間隔・文字グラデーションのオン／オフ・角度を変更。
- 下書き保存・再読み込み後も設定値を保持、検証エラー0。
- PC1440×1000で表示幅1438px、1組の幅2507.38px。末尾の64px間隔を含む実際の1組の幅と循環距離が一致。100px/秒の所要時間25073.8msと一致。2組の複製はaria-hidden。
- 右へ流れるテロップ、左へ流れるテロップ、間隔0を確認。
- マウスを重ねると停止、外すと再開。
- 通常見出し・テロップのCSSグラデーション、円周文字のSVGグラデーションを確認。
- スマホ390×844で文字64→36pxへ追従、横はみ出しなし。表示幅388px、1組1141.83pxへ再計算。
- 元の見出し本文をNEXTへ変更すると複製も更新。
- 動きを減らす設定で追加アニメーション0、元の見出しを通常表示。
- 既存テンプレート本文のハッシュは検証前後で一致。一時下書き6911と検証セッションは破棄済み。

verify-no-code.mjs：選択肢を5種類へ更新し、ユーザーが編集した元パターンから一時コピーだけを設定して実行。従来の19項目すべて合格、例外0。順次表示・せり上がり・回転の設定条件と解除・保存・PC／スマホ・Kit書き出し／取り込みを確認。元パターンの本文ハッシュ一致。一時下書き6907とセッションは破棄済み。

verify-template-validation.mjs：保存済みテンプレート／パーツ41件のparse、serialize→parseとも無効0。main-viewのサイトエディターも12個のDesign Titleを含め無効0、例外0。保存本文は全件変更なし。

npm run build成功。Design Title関連の型エラー0。プラグイン全体の型検査には既存の対象外エラーが残る。ChromeのPC／スマホ相当で検証し、Safari／Firefox実機は未検証。

詳細：tools/fade-frame-lab/output/title-motion-results.json、no-code-results.json、template-validation-results.json。画像title-motion-desktop.png、title-motion-mobile.png。一時検証用ページのみ使用し、既存ページ・パターン・公開Bundleは変更していない。
