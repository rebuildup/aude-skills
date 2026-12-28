# aude-skills 初期化プロンプト

正本は project ごとに一つ。既定は GitHub。明示した TanStack Source native では GitHub 固有手順を [対応表](https://github.com/rebuildup/aude-skills/blob/main/skills/github-delivery/references/forge.md) の検証済み操作に限って置換する。同期コピーから正本を推定しない。保証不足は停止する。


> 移行案内: 本リポジトリの正本名称は `rebuildup/aude-skills`（旧称 `rebuildup/project-init`、repository ID `1328121003` 不変）です。過去の指示や handoff に旧称が現れても同一リポジトリとして再解決してください（移行状況: [Issue #212](https://github.com/rebuildup/aude-skills/issues/212)）。

このリポジトリのAIエージェント開発環境を初期化、または再整備してください。[single-forge source of truth](./docs/specs/github-only-source-of-truth.md)に従い、廃止済みの連携・skill・設定・routing・lockを除去してください。通常の `/init` の代わり、または補強として使います。

このpromptが持つのは**初期化の手順と、詳細ruleの正本へのrouting**だけです。ruleの中身はここに書き写さず、下の正本を読んで適用してください。

- 最上位contract: [`constitution/CONSTITUTION.md`](./constitution/CONSTITUTION.md)
- 現在の標準Operating Model: [`organization/profiles/release-driven-solo.md`](./organization/profiles/release-driven-solo.md)
- 判断や手順の詳細: [skills/](skills/)
- 決定の経緯: [docs/adr/](docs/adr/)

このpromptを読むのは、初回の初期化と、project-localのagent構成を組み直す時だけです。全文を `AGENTS.md` や `CLAUDE.md` へコピーしないでください。日常のtaskでは短いroot contractから必要なSkillへ接続します。初期化の到達点は指示の配備ではなく、対象projectの要求保存・改善比較・品質制約がコードと検証経路で成立することです。

profileはdefaultであって目的ではありません。Constitutionのguaranteeを同等以上に満たす、より良い方法があるなら、profileからdeviateして構いません（手続きはConstitutionの Deviation 節）。

---

## 1. 調査する

変更の前に、現状を実際に確認してください。推測で埋めず、確認できなかったことは「未確認」として扱います。

- agent関連の設定: root instructions、既存のAgent Skills、plugin / MCP設定
- 技術stack: language / framework / runtime / SDKの実version、manifest / lockfile、workspace構成
- Web該当性: HTML/CSS・DOM・ブラウザ側JavaScript / Web UIの有無と対象ブラウザ範囲（該当する場合は [`skill-selection`](./skills/skill-selection/SKILL.md) の `web-platform` 初期候補を確認）
- Lean 4該当性: `.lean`・`lean-toolchain`・`lakefile` の有無と定理証明の作成・修正の対象範囲（該当する場合は [`skill-selection`](./skills/skill-selection/SKILL.md) の `lean4-proof` 候補を確認）
- 2D視覚成果物・UI設計該当性: 2Dの視覚成果物・UI・グラフィック・スライド・映像を新規設計または大きく再構成するか（該当する場合は [`skill-selection`](./skills/skill-selection/SKILL.md) で `visual-design-foundation`（[`design-discipline`](https://github.com/rebuildup/design-skills/blob/v0.7.0/skills/design-discipline/SKILL.md)）および `visual-design`（[`design-intent`](https://github.com/rebuildup/design-skills/blob/v0.6.0/skills/design-intent/SKILL.md)）の要否を確認）
- 視覚レビュー該当性: UI変更の rendered screenshot を回帰・coherence 観点でレビューする必要があるか（該当する場合は [`skill-selection`](./skills/skill-selection/SKILL.md) の [`visual-review`](https://github.com/rebuildup/design-skills/blob/v0.7.0/skills/visual-review/SKILL.md) 候補を確認。局所レビューと freeze 後の包括レビューは [quality-gate](./skills/quality-gate/SKILL.md) の visual review handoff に従う）
- UI task review該当性: 実際の操作画面と代表タスクの有無、重要な導線・状態・回復の評価が必要か（該当する場合は [`skill-selection`](./skills/skill-selection/SKILL.md) の `functional-ui-review` を判定する。trial-pending 候補の自動導入はしない）
- 開発環境: devcontainer / Containerfile / Nix / `mise.toml`、host（macOS / WSL / Linux）差の扱い
- 品質: test / lint / type / build、smoke・integration・E2Eの基盤、CI（GitHub Actions）
- コード構造: 変更先の兄弟entry、似た名前、責務の所有者、利用側の既存実装
- security: dependency / secret scanning、secret providerの設定、env schemaとexample
- delivery: repository visibility、`main` の保護設定、PR merge method・自動削除・必須Approve設定、Issue / PR / release branchの運用状況
- docs: README / CONTRIBUTING / architecture / ADR、[配置契約](./skills/onboarding/SKILL.md#2-mandatory-artifact-placement)との不整合・重複
- 現在のerror / warning、branch、remote、userの未commit変更

## 2. 必要な全体変更をreconcileする

初期化は何度でも実行される前提で、要求から必要な状態を定め、既存構造に変更範囲を限定せず整合させてください。

`missing → initialize` / `incomplete → repair` / `stale → update` / `correct → verify only`

- 正しい状態を作り直さない。変更不要も成功です。
- userの未commit変更や、project-localにcustomizeされた内容を上書きしない。差分は統合します。
- 既存Skillの更新は [`skill-selection`](./skills/skill-selection/SKILL.md) に従う。aude-skillsは着手・再開時に最新正式版を解決し、採用済みtag/SHA/lockは証跡とする。
- repository設定（`main` 保護、merge method、自動削除、必須Approve）は、今回の依頼に設定変更が含まれ、操作権限がある場合に修復します。調査・提案の依頼では現状と差分を報告してください。期待値は対象projectのprofileと [`github-delivery`](./skills/github-delivery/SKILL.md) にあります。

## 3. 何をどこへ反映するか

profileとSkillを読み、project固有の事情に合わせてmaterializeしてください。下の表は、aude-skillsが持つ領域ごとの正本です。

| 領域 | 正本 |
| --- | --- |
| 実装判断の優先順位、userへ返す判断と返さない判断、設計・ADR・tool選定 | [`engineering-decisions`](./skills/engineering-decisions/SKILL.md) |
| 非自明なfeature / architecture / product designの実装前整理 | [`design-refinement`](./skills/design-refinement/SKILL.md) |
| Issue / ticket branch / PR lifecycle / stacked PR / release PR / `main` 保護 / merge method | [`github-delivery`](./skills/github-delivery/SKILL.md)、profile |
| release planning | profile、[single-forge source of truth](./docs/specs/github-only-source-of-truth.md)、[`github-delivery`](./skills/github-delivery/SKILL.md) |
| 中長期の見積もり | [`agent-delivery-estimation`](./skills/agent-delivery-estimation/SKILL.md) |
| subagentの分解・委譲・immutable snapshot / result・並列化 | [`parallel-orchestration`](./skills/parallel-orchestration/SKILL.md) |
| Herdrを使うSupervisor運用 | [`herdr-runtime`](./skills/herdr-runtime/SKILL.md) |
| 監督専用セッションの直接実装を権限分離で禁止する場合 | [`supervisor-boundary`](./skills/supervisor-boundary/SKILL.md)、`templates/supervisor-boundary/` |
| Mac / Windows native / WSL の実行先選択、検証のOS適合、物理リソース分散と禁止事項 | [`organization/execution-placement.md`](./organization/execution-placement.md)、[`herdr-runtime`](./skills/herdr-runtime/SKILL.md)、[`quality-gate`](./skills/quality-gate/SKILL.md) |
| top-level委譲時のharness/provider経路選択と強制 | [`parallel-orchestration`](./skills/parallel-orchestration/SKILL.md)、[`herdr-runtime`](./skills/herdr-runtime/SKILL.md)、`templates/agent-routing/` |
| workerごとの独立runtime、host / provider差の吸収 | [`sandbox-runtime`](./skills/sandbox-runtime/SKILL.md) |
| Worktrunk、Rust / Cargoのbuild cache、frontendに依存しないworktree lifecycle | [`worktree-workflow`](./skills/worktree-workflow/SKILL.md) |
| ディスク・CPU・ネットワーク・時間の浪費を価値/品質/再現性/変更保全を維持して削減する判断 | [`resource-efficiency`](./skills/resource-efficiency/SKILL.md) |
| 要求保存・新規実装/追加時の全体整合・アンチケース排除・改善比較 | [`system-quality`](./skills/system-quality/SKILL.md) |
| 新規実装・追加・変更時の責務・階層・識別子の命名 | [`code-naming`](./skills/code-naming/SKILL.md) |
| quality gate、verification level、CI | [`quality-gate`](./skills/quality-gate/SKILL.md) |
| デバッグ・動作確認のheadless/background経路、実GUI・modal・alertの非干渉操作 | [`debug-execution`](./skills/debug-execution/SKILL.md) |
| agent-managed execution全般のoperator環境非干渉、実行経路の認定・fail-closed・経路台帳・launcher配備 | [`non-interference-execution`](./skills/non-interference-execution/SKILL.md) |
| 不変条件と最小十分な保証手段 | [`correctness-assurance`](./skills/correctness-assurance/SKILL.md) |
| 脆弱性情報の取り込みと優先度 | [`security-maintenance`](./skills/security-maintenance/SKILL.md) |
| 未知のsecurity defectの能動探索 | [`security-audit`](./skills/security-audit/SKILL.md) |
| secret value（Infisical） | [`secrets-management`](./skills/secrets-management/SKILL.md) |
| 中断からの復旧、checkpoint、fencing、外部side effect | [`agent-recovery`](./skills/agent-recovery/SKILL.md) |
| fresh contributorが会話履歴なしで始められるdocs、必須配置契約、`.tmp/` dotenv | [`onboarding`](./skills/onboarding/SKILL.md) |
| README / ADR / Issue / PR / commit等、残る文章を書く時 | [`writing-discipline`](https://github.com/rebuildup/writing-skills/blob/15b4c08/skills/writing-discipline/SKILL.md)（rebuildup/writing-skills） |
| userとのやりとり、質問の絞り方、blockerの見せ方 | [`interaction-discipline`](./skills/interaction-discipline/SKILL.md) |
| policy自体の評価、context budget | [`policy-evaluation`](./skills/policy-evaluation/SKILL.md) |
| 既存の延長ではない発想を求められた時 | [`idea-discovery`](./skills/idea-discovery/SKILL.md) |
| 導入するSkillの選定（外部Skillを含む） | [`skill-selection`](./skills/skill-selection/SKILL.md) |

mise・Cloudflare CLI（`cf`）・secret providerなどのtool defaultはprofileに定義されています。そのprojectで実際に意味がある場合だけ導入してください。使っていないtoolをpolicy上の形式だけで追加しないでください。

### 導入するSkillを選ぶ

上の表はaude-skillsの運用判断と、[`writing-discipline`](https://github.com/rebuildup/writing-skills/blob/15b4c08/skills/writing-discipline/SKILL.md) など別repositoryが所有するSkillへの入口です。debugging、TDD、platform固有の知識、日本語の文章、visual designなどの候補は能力ごとに評価します。

導入するSkillは [`skill-selection`](./skills/skill-selection/SKILL.md) の手順で選んでください。手順の要点は次のとおりです。

- 必要な能力を [`catalog/capabilities.tsv`](./catalog/capabilities.tsv) の条件でprojectごとに判定します。コードがあるprojectでは単独のリネーム依頼がなくても [`code-naming`](./skills/code-naming/SKILL.md) を選定します。Web UI/ブラウザ側実装を含むprojectでは `web-platform` の候補を初回に優先評価します。 UI の代表タスクに関する機能美評価が必要なら `functional-ui-review` の候補も検討し、未 release / 未実測の候補は既定導入しません。
- 候補を [`catalog/candidates.tsv`](./catalog/candidates.tsv) と外部の探索から集めて評価し、能力ごとに担当を決めます。
- 外部packの入口（router）は入れず、個別のSkillだけを入れます。
- 外部Skillは原則 project-local に `--gitignore` で導入し、`skills-lock.json` と `.gitignore` をcommitします（fresh clone / CIでは `bunx skills install --frozen-lockfile` で復元。オフライン／ネットワーク制限環境のみ `--copy` でvendoring）。

[`candidates.tsv`](catalog/candidates.tsv) は許可リストではありません。記録にないSkillも評価して構いません。project固有でない評価結果は、aude-skillsへPRとして戻してください。

## 4. root contractを生成する

`AGENTS.md`（必要なら `CLAUDE.md` などのadapter）は**dispatcher**です。毎回読まれる前提で短く保ち、詳細はSkillへのpointerにしてください。

root contractに書くもの:

- projectの目的と境界
- [配置契約](./skills/onboarding/SKILL.md#2-mandatory-artifact-placement)へのpointerと承認済み例外、既存検査/CIでの拒否入口
- source / workの正本: released state（`main`）、active release branch、Issue、secret providerがそれぞれどこか
- bootstrapとvalidationの入口になるcommand（`mise install`、test / lint / buildのentry point等）
- 作業開始の約束: Issue番号だけのbranch → 最初のmeaningful commit → push → すぐPR、という流れ。詳細は [`github-delivery`](./skills/github-delivery/SKILL.md) へのpointerにする
- aude-skillsの版確認・更新は [`skill-selection`](./skills/skill-selection/SKILL.md) へroutingする。
- userへ判断を返す条件は [`engineering-decisions`](./skills/engineering-decisions/SKILL.md) にある、というpointer
- 文章を残す前には [`writing-discipline`](https://github.com/rebuildup/writing-skills/blob/15b4c08/skills/writing-discipline/SKILL.md) を使う、というpointer
- 2D視覚成果物・UIを新規設計または大きく再構成するprojectでは、導入済みで実fileが存在する [`design-discipline`](https://github.com/rebuildup/design-skills/blob/v0.7.0/skills/design-discipline/SKILL.md) を配置・実装の前に読む短い条件付きpointerを置く（`design-skills` から `--gitignore` 導入し、固定が必要な場合のみ公開tagへpinする。未導入ならdangling pointerを置かない。既存の細部修正・確定済みCSS修正や文章のみのtaskには発火させない）
- コードの初回実装・追加・変更では、既存の責務・階層を先に調べ、[`code-naming`](./skills/code-naming/SKILL.md) と [`system-quality`](./skills/system-quality/SKILL.md) に従い影響範囲を同じ変更で整合する、というpointer
- GUIを伴い得るデバッグ・動作確認では、導入済みの [`debug-execution`](./skills/debug-execution/SKILL.md) へ短いpointerを置く。実行経路を選ぶ場面だけ発火させる。root contract に **実機確認必須でも前面デバッグへのfallbackは禁止。既定外GUI手段・実入力は現interactionの個別明示承認が必要。認定済み既定経路がなければBLOCKED/NOT_RUN** と明記する。macOS native GUIでは導入済み公式 `cua-driver` を唯一の既定GUI経路として指す。起動前のhard timeout保証を必須とし、必要な検証は省略・PASS扱いしない。既存project・委譲先にも適用する。
- agent-managed executionがoperatorの対話環境へ干渉し得るhostでは、[`non-interference-execution`](./skills/non-interference-execution/SKILL.md) へのpointerを条件なしで置く。GUIデバッグの有無に関係なく全実行経路へ適用し、実行経路の認定状態は環境側のevidenceとして別管理する。
- 復旧の入口: 会話履歴ではなくIssue / PR / branch / checkpointから再開する。詳細は [`agent-recovery`](./skills/agent-recovery/SKILL.md)
- top-level agent委譲を行うprojectでは、`templates/agent-routing/` のroute契約と起動CLIをproject-localにmaterializeする。runtime / provider を同じroot contractへ直接hardcodeせず、task roleと設定ファイルへのpointerだけを記す。無断provider fallbackやnative subagent置換を禁止する境界も指す
- worktreeを使うprojectでは、作成・削除時の処理の入口（`mise run worktree:setup` / `worktree:teardown`）。aude-skillsの `scripts/worktree/`、`.config/wt.toml` を写して調整する（[`worktree-workflow`](./skills/worktree-workflow/SKILL.md)）
- 下のhouse ruleのうち、そのprojectに該当するもの
- 能力ごとの担当表：採用したSkill（外部Skillを含む）と使う場面。手動起動のSkillはpathも書く

### House rule

profileやSkillに正本がない、このorganization共通の約束です。該当するものをroot contractへ転記してください。

- 言語: source code（identifier、comment、developer向けlogを含む）とcommit messageは英語、internal documentation・Issue・PR・review discussionは日本語。localization resourceは例外です。
- commit messageの形式: `<work-prefix>: <ごく短いtitle>`
- JavaScript / TypeScriptのpackage managerはBun。具体的な非互換がある場合だけ別のものを使います。
- text searchは `rg` / `rg --files`
- 一時出力は物理project rootの `.tmp/` 配下に限定し、drive root・Desktop・home直下・未認可領域へ書き込まない。通常の操作は既存tool/CLI/API/project taskを使い、不要な単発scriptを作らない。hostの共通pre-tool guardを通常操作に適用し、拒否を別toolで迂回しない。詳細は [temporary artifacts](https://github.com/rebuildup/aude-skills/blob/0d907534fca6595d3bb1c178dbc569fcf001211f/skills/onboarding/references/temporary-artifacts.md)。root contractへ転記する場合は、project-localへ導入済みの `.agents/skills/onboarding/references/temporary-artifacts.md` を参照するようリンクを置き換えます。
- 新しいscriptを `.py` で追加しない。projectの言語かshellを使います。TypeScript projectではscriptもTypeScriptで書き、JavaScriptはtoolがTypeScriptを受け付けない等の技術的な理由がある時だけ使います。
- 新しいcontainer definitionは `Containerfile`
- project固有のruleを、global設定・home directory・agentの私的memoryにだけ置かない。repositoryに残します。

## 5. 完了を確認する

次を実際に確かめてから完了としてください。確かめられなかった項目は、理由とあわせて報告します。

- fresh cloneから、root contractを入口に必要なSkillへたどり着ける
- documentedなbootstrap / validation commandが実際に通る（可能ならfresh sandboxかCIで）
- 2つ以上のworkerを同時に動かしても、port / DB / build outputなどのmutable stateが衝突しない設計になっている
- delivery設定がprofileどおりになっている、またはずれがblockerとして明示されている
- secretがrepository・checkpoint・agent resultに入らない
- 外部Skillが `--gitignore` と `skills-lock.json` で管理され、fresh cloneで `bunx skills install --frozen-lockfile`（または `--copy` 済み）によりSkillが揃う
- `single` の能力ごとに担当が1つで、外部packのrouterが入っていない
- コード変更時、今回追加した部分と影響する既存部分の責務・名前・階層が整合し、今回生んだ負債を先送りしていない
- [`system-quality`](./skills/system-quality/SKILL.md)の要求保存・適用範囲・既存違反の処理・改善比較・再導入拒否を、実成果物と証拠で確認した。必須の未成立条件を説明で相殺しない
- README / AGENTS / Skills / ADRの間に矛盾がない
- `evals/` 等、policyを検査する仕組みがprojectにあれば通っている

最後に、変更したもの、変更不要と判断したもの、profileからdeviateした点とその理由、残っている制約やblockerを短く報告してください。
