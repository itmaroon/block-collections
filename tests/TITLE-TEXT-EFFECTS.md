# Design Title 縁取り・二重縁取り・文字影（2026-11-26）

ローカルWordPress 7.1.5／Block Collections 2.5.0開発ツリー、Design Titleアセット版1.5.0。プラグイン全体の公開版、公開済みBundleは変更しない。

## 実装

任意属性textOutline（color/width/outer）とtextShadow（color/x/y/blur）を追加。太さはfont-sizeに対する割合、影のずれ・ぼかしはpx。未設定なら保存HTMLに新設定を追加せず、設定時はdata-attributesの末尾へ固定順で書く。旧deprecated saveは維持する。

文字の塗りを壊さないよう、表示時にSVGフィルターを作る。元の文字のSourceAlphaからfeMorphologyで内側・外側の領域を拡大し、それぞれの色を合成後、元のSourceGraphicを最前面へ重ねる。文字のコピーや文字分割を追加せず、通常色・グラデーション・改行を保持する。CSSのdrop-shadowは縁を合成した後に適用し、影だけでも使用できる。文字内容・装飾用のフィルターIDは二重に保存しない。

当初試したwebkit-text-stroke方式は、background-clip:textのグラデーションでは透明な塗りの内側に縁が残ることを実表示で確認したため採用しない。現在の方式では全ての縁を元の塗りの後ろへ合成する。

エディターとフロントは共通処理を使用。各ブロックに固有IDを発行し、サイズ変更・フォント読込に追従する。解除やDOM削除時は定義・監視・イベントを破棄する。テロップの縦方向には装飾ぶんの余白を取り、emの基準を実際の文字サイズにそろえる。

文字分割前の隠蔽CSSをfade/riseだけに限定し、動きを減らす設定で通常表示へ戻したテロップの元の文字がvisibility:hiddenにならないよう修正する。

## 検証

node tools/fade-frame-lab/verify-title-effects.mjs：11項目すべて合格、未処理例外0。最終検証下書き6941は終了処理で削除し、検証用ログインセッションも破棄。

- 既存legacy-blocks.htmlのparse/serialize一致、保存済みテンプレート41件と斜めスライドMVの解析で無効0。新設定も有効。
- 実際のインスペクターで縁取りオン、太さ3％、二重縁オン、外側1.2％、影オン、横4px・縦5px・ぼかし2pxを指定。
- 下書き保存・再読込で全設定を保持、検証エラー0。
- PCで文字96px、内側の半径2.88px、外側の総半径4.032px。スマホで48px、内側1.44px、外側総半径2.016pxへ追従。横はみ出しなし。
- 原文の見出しは1つだけ。表示用フィルターIDは全て一意。
- 通常文字・グラデーション・テロップ・円周文字・文字ごとの登場と併用して実表示を確認。
- 動きを減らす設定ではテロップを隠し、元の装飾付き文字がvisibleで静止表示。
- 縁取りだけを解除し、影だけを残せる。両方解除・保存すると追加フィルター定義が消え、元の文字色・装飾なし表示へ戻る。
- 元パターン6900と全テンプレート本文のハッシュは検証前後で一致。

verify-template-validation.mjs：41件のparseとserialize→parseで無効0。main-viewのサイトエディターは12個のDesign Titleを含め無効0、未処理例外0。既存本文は変更しない。

verify-no-code.mjs：従来の順次表示・せり上がり・円周回転の設定条件・保存・PC／スマホ等19項目すべて合格、例外0。元パターン本文ハッシュ一致。検証下書き6937とセッションは削除済み。

npm run build成功。Design Title関連の型エラー0。全体の型検査には既存の対象外エラーが残る。ChromeのPC1440×1000／スマホ390×844で確認。Safari／Firefox実機は未検証。

詳細はtools/fade-frame-lab/output/title-effects-results.json、template-validation-results.json、no-code-results.json。画像title-effects-desktop.png、title-effects-mobile.png。一時検証ページの表示であり、既存作品への装飾の追加は行っていない。
