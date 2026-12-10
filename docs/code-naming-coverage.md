# code-naming 規約の機械強制対応表

[skills/code-naming/SKILL.md](../skills/code-naming/SKILL.md) の各項目を、guard が pre-commit で拒否できる規約へ対応付けた一覧。各規約の拒否条件・正例/反例・例外は `rules/` 配下の各 JSON が正本であり、ここでは対応関係と未対応部分だけを記録する。

## §1 既存構造を優先する

既存責務への統合・不要な要素の削除を優先する原則は、調査・判断を要し静的検査で完結しない。**未対応**（agent の作業規約として SKILL.md に残る）。

## §2 名前を評価する

| 観点 | 対応規約 | 拒否条件 | 未対応部分 |
| --- | --- | --- | --- |
| 意味 | `rules/naming/nonstandard-terms.json` | 登録された非標準同義語 token を含む path | 意味の良し悪し自体は判断不能 |
| 区別 | `rules/naming/sibling-alias-collision.json`、`rules/naming/parent-leaf-duplication.json`、`rules/naming/no-multiple-hyphens.json` | alias 正規化後に衝突する file 同士・directory 同士、無番号の兄弟が存在する数値 suffix directory、親 token を反復する子名、basename の連続 hyphen | 同階層の意味的区別は判断不能 |
| 重複 | `rules/naming/parent-leaf-duplication.json`、`rules/code/identifier-case-{ts,js}.json` | path の親子 token 反復、宣言名の case 違反 | receiver/namespace が意味を補う場合の冗長語（§4 の `backgroundToGridStyle` 型）は AST 上の文脈判断が必要で未対応 |
| 一貫性 | `rules/code/registered-abbreviations-{ts,js,rust}.json`、`rules/naming/abbreviation.json`、`rules/code/identifier-case-{ts,js}.json`、`rules/code/lint-baseline.json` | 登録略語の長形使用、case 規約違反、一般 lint 違反 | suffix・複数形の repository 固有契約は対象 repo の規約が担う |
| 安定性 | `rules/naming/temporary-names.json`、`rules/hygiene/stale-patches.json` | 一時意図 token（`new`/`tmp`/`fixme` 系）を含む通常 source 名、完了証跡のない stale patch | 「維持すべき責務」の判断は主観的 |

## §3 対象別に判断する

| 対象 | 対応規約 | 未対応部分 |
| --- | --- | --- |
| 階層全体 | `rules/structure/single-child-directory.json`、`rules/structure/abstract-classification.json`、`rules/naming/sibling-alias-collision.json` | 同じ基底名と無番号の兄弟を持つ数値 suffix directory は sibling 規約で拒否する。それ以外の責務重複・不要な抽象化・意味の有無は §1 の調査に依存。個人上限は dotfiles が所有する |
| ファイル・ディレクトリ | `rules/naming/*`、`rules/placement/required-locations.json` | `page.tsx`/`route.ts`/`mod.rs` 等の framework 規定名は変更しない前提で、これらを誤検知しない scope 設計に留まる |
| 関数・メソッド | `rules/code/identifier-case-{ts,js}.json`、`rules/code/registered-abbreviations-{ts,js,rust}.json` | receiver が意味を補う場合の重複語削り（§4）は未対応。`process`/`handle` の曖昧さは登録語彙でしか判定できない |
| 型・定数・変数 | `rules/code/identifier-case-ts.json`（PascalCase 宣言名）、`rules/code/identifier-case-js.json`（class 名）、`rules/code/registered-abbreviations-rust.json` | Rust の case 規約は `lint-baseline` の clippy lints に含まれる rustc lint（`non_camel_case_types`/`non_snake_case`/`non_upper_case_globals`）が deny する |
| action・schema・serialization key | 各規約の `exceptions`/`scope.exclude` | 外部契約名の**検出**（rename が必要な変更の識別）は規約では扱わず、契約保護の例外機構のみ |

## §4 反例で判断を補正する

`background.toGridStyle` / `backgroundToGridStyle` / `createUser` の使い分けは参照形態と意味の判断を要し、機械判定できる構文境界に落とせていない。**未対応**。identifier-case 系規約はこの節の意図に従い、PascalCase component 名・`UPPER_SNAKE` 定数・pair key の外部プロパティ名を許容する設計になっている。object literal の method 短縮形（`fd_write() {}`）は pair key と同じく外部契約が所有しうるプロパティ名として扱い、class 内の method のみを snake_case 検査の対象にする。外部契約を持たない object method もこの例外に含まれる点は既知の隙間であり、契約名であることの確認は review が担う。

## §5 既存構造と名前を更新するとき

rename の参照整合・外部契約維持・verification は各 repository の gate（typecheck/lint/test）と agent の作業手順が担う。guard は違反の混入を拒否するが、rename 作業自体の完全性は証明しない。**未対応**（`rules/hygiene/generated-drift.json` が生成物の source 乖離のみを補完的に検査する）。

## 完了条件

機械検査の成功を Skill 全体の適合とはみなさない。検査のために別の冗長性を導入した変更も不適合とする。例外は実在する外部契約と必要な範囲に限る。

「意味の改善」「曖昧さの減少」は静的検査で完全証明できないため、機械強制の対象外とする。検査可能な部分（case・略語・path 構造・lint 違反・一時名・重複候補）は上記規約が担当する。

## identifier-case 規約の既知の隙間

`rules/code/identifier-case-{ts,js}.json` の `limitations` に記録済みのもの:

- 名前が意味を保つかどうかの判断（case shape のみを強制する）
- Rust（snake_case が canonical であり、`lint-baseline` の rustc lint が担当）

re-export specifier（`export {x as snake_name}`・`export * as snake_ns`・alias なし shorthand）は `export_specifier.alias`/`name`・`namespace_export` を対象に含めており、対応済みである。
