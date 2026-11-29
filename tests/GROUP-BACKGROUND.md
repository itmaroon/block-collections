# Design Group 背景画像（2026-11-25）

ローカルWordPress 7.1.5／Block Collections 2.5.0開発ツリー、Design Groupアセット版0.2.0。プラグイン全体の公開版は変更しない。

## 実装

任意属性backgroundImageを追加し、media（id/url/alt）とsize/repeat/x/y/opacity/width、任意のmobile表示設定を保存する。既定属性は追加せず、未設定の旧ブロックのHTMLは維持する。保存時は新設定の出力位置を末尾に固定し、編集順によるバリデーション不一致を防ぐ。

スタイルの「背景画像」パネルでメディア選択・変更・削除、cover/contain/auto/幅指定、繰り返し、横・縦位置、画像だけの不透明度を設定する。モバイルは既定でPCを継承し、共通設定トグルを外すと個別設定できる。

画像レイヤーは内側ブロックのbefore疑似要素。isolationで既存背景色より上・内容より下に配置し、位置指定の基準となる祖先は増やさない。pointer-events:noneでクリックを遮らず、角丸を継承する。透明な継承ボーダーとpadding-boxへの背景クリップで既存枠線を覆わない。背景画像に説明が必要なら画像ブロックを使用する。

画像URLはhttp(s)またはサイト内絶対パスのみ。列挙値・数値の範囲を正規化し、URLの制御文字を拒否、CSS文字列へエスケープして出力する。作品固有CSSや新規ラッパーブロックは不要。既存のメディア素材回収と参照変換が扱えるようmedia内にID/URLをまとめる。

## 検証

node tools/fade-frame-lab/verify-group-background.mjs：8項目すべて合格、未処理JS例外0。

- 既存HTMLのparse/serialize一致、既存テンプレート41件と斜めスライドMVの解析で無効ブロック0。新設定HTMLも有効。
- 実際のメディアライブラリから添付281を検索・選択し、幅512px・繰り返し・横位置25％・不透明度0.2を設定。
- 下書き保存・再読み込み後にID・URLと表示設定を保持。
- Chrome PC1440×1000で背景画像の512px auto、repeat、25％ 50％、不透明度0.2を確認。文字とグループ本体の不透明度は1。見出しの位置x74/y502は背景なしと一致。
- スマホ390×844で別設定cover/no-repeat/75％ 25％/不透明度0.4が反映。横はみ出しなし。見出し位置も背景なしと一致。
- Kitの作品ZIP作成・読込で背景画像が素材として回収され、IDとURLを対でトークン化。元のID/URLへ参照を戻したHTMLもWordPressパーサーで無効0。取り込みによる追加添付の作成は不要なため行わない。
- エディターで背景画像を削除し保存、フロントを再表示するとbeforeの背景画像がnoneになり、元の背景色へ復帰。
- 元のパターン6900と全テンプレート本文のハッシュは一致。検証用下書き6927と認証セッションを終了処理で削除。途中の検証下書きも各終了処理で削除済み。公開Bundleは変更しない。

verify-template-validation.mjsでも41件のparse、serialize→parseがともに無効0。main-viewのサイトエディターは12個のDesign Titleを含め無効0、未処理例外0。

npm run build成功。新規backgroundImage.tsと追加設定に型エラーなし。全体の型検査には従来のdesign-group内scrollScaleのorigin型、menuIconの必須属性／型等の対象外エラーが残る。Chrome PC／スマホ相当で確認し、Safari／Firefox実機は未検証。

結果：tools/fade-frame-lab/output/group-background-results.json、template-validation-results.json。画像group-background-desktop.png、group-background-mobile.pngは一時検証用コピーの背景であり、元パターンには背景画像を追加していない。
