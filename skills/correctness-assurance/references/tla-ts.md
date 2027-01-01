# TLA-ts — 有限状態と時間的性質のモデル検査

## 選択条件

TLA-ts は TypeScript/JavaScript からモデルを構成し、到達可能な状態と遷移を探索する候補である。必要な保証が、有限状態空間の全到達状態に対する safety、または公平性を前提とした liveness であり、型・静的解析・局所テスト・property testでは網羅できない場合に選択を検討する。

例えば、処理の再試行後に旧attemptの完了通知が届くと新attemptを誤って完了させる、取消と完了が交錯して二重確定する、待機状態が循環して進捗しない、といった故障を対象にする。順序を固定した回帰テストだけでは別の到達経路や循環の不在を保証できない。有限状態グラフに対する網羅的探索なら、その境界内で反例の有無を調べられる。

既存のTLA+/TLC、プロジェクトの状態列挙器等が必要な性質を十分検証できるならそれを使う。通常の決定的な関数、UI、外部I/Oの接続、単一の再現手順で十分な回帰にTLA-tsを追加しない。

## モデルと検証範囲

- property、対象状態・作用、有限境界、実装における遷移の原子性を先に決める。可能なら実装をimportする `*.tla.ts` で必要な遷移だけを公開する。仕様のみをモデル化した場合、実装とのconformanceは別途確かめる。
- 採用版の入力領域・制約を確認する（参照例: [Types and bounds](https://github.com/aidenybai/tla-ts/blob/02de31be63b3f929ce98f95209c09ae1ec0b2e49/packages/website/docs/types-and-bounds.md) と [Limits](https://github.com/aidenybai/tla-ts/blob/02de31be63b3f929ce98f95209c09ae1ec0b2e49/packages/website/docs/limits.md)）。0.0.23では既定の `number` は -3〜3、`string` は空文字・`a`・`b`、配列は長さ3以下であり、parameterを列挙できないexportはskipされ得る。検査対象の境界リテラルと必要な状態・遷移を明示する。
- [Separate models](https://github.com/aidenybai/tla-ts/blob/02de31be63b3f929ce98f95209c09ae1ec0b2e49/packages/website/docs/separate-models.md) が示すように、通常のexported async関数はawaitをまたいでも一つのactionとして実行され得る。実装で割込み可能な境界は別actionとして表現し、実際のasync scheduler・外部I/O・atomicityを検査済みとみなさない。
- [Temporal properties](https://github.com/aidenybai/tla-ts/blob/02de31be63b3f929ce98f95209c09ae1ec0b2e49/packages/website/docs/temporal-properties.md) のfairnessは実システムが保証する場合だけ与える。`@constraint` / `@actionConstraint` による除外、`@view` / `@symmetric` による状態同一視はpropertyを保存する根拠がある場合だけ採用する。制約外の挙動は未検証である。

## 実行と受入

npmパッケージ名は `tla`。必要なprojectだけで採用版を解決し、既存のproject-local toolchain / lockに従って固定する。外部TLA Skillを別途導入せず、共通依存・hook・定期実行・公式GitHub Actionを追加しない。

対象モデルを指定して既存の実行入口からcheckerを呼ぶ（[CLI reference](https://github.com/aidenybai/tla-ts/blob/02de31be63b3f929ce98f95209c09ae1ec0b2e49/packages/website/docs/cli.md)）。検査時に `-frame` でaction・invariant・入力範囲を確認する。TypeScript検査ではdeadlock検出が既定で無効、意図的なthrowが既定で失敗にならないため、必要な性質に応じて `-checkDeadlock` / `-strictThrows` または明示的な不変条件を選ぶ。正当な終了や例外を違反として扱わない。

受入はexit 0ではなく、対象property・探索完了・探索状態数・必要な全actionと入力領域の被覆・警告を照合して判断する。対象のskip/unsupported、根拠のない境界縮小、未完了探索があれば該当propertyは未検証。既知の違反を含むrevisionまたは隔離したnegative controlで検査が実際に失敗することを確認し、反例を実装側の回帰検証へ還元する。違反を隠すためにproperty・制約を変更しない。保証範囲はモデル、実装対応、境界、仮定に限定する。

## 費用と実行段階

[resource-efficiency](https://github.com/rebuildup/aude-skills/blob/main/skills/resource-efficiency/SKILL.md) に従い、最小の対象モデルから実施する。worker数・プロセス全体の実行期限・CPU/RAM・一時出力の上限を実測とhostの空き容量から定める。全ファイル探索・際限のない再試行・無計測の `-workers auto` は避け、`-metadir`・`-teSpecOutDir`（traceファイル不要時は `-noTE`）等の出力設定でモデルごとの作業用データを [project-local .tmp contract](https://github.com/rebuildup/aude-skills/blob/main/skills/onboarding/references/temporary-artifacts.md) 配下に隔離する。期限到達時は子プロセスを含めて停止させ、結論未確定として扱う。比較対象のTLCより高速という報告を、既存テスト全体より高速とは解釈しない。

継続検証が必要になった時だけ [quality-gate](https://github.com/rebuildup/aude-skills/blob/main/skills/quality-gate/SKILL.md) の既存project-local commandと [stage placement](https://github.com/rebuildup/aude-skills/blob/main/skills/quality-gate/references/verification-stage-placement.md) へ統合する。関連propertyの変更に反応する最小十分な検査を選び、重い探索は必要な統合・release段階または明示的な調査へ配置する。必須検証の未実施を成功としない。既存手段と重複する、必要な反例を検出できない、費用が保証価値に見合わない場合は採用・継続しない。
