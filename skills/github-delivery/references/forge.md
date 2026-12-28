# Single canonical forge

## 判定

リポジトリ直下で Node 22.18 以降から `node <skill>/scripts/route.mts` を実行する。未設定は github.com の単一 origin だけ。明示選択はレビュー済みの .config/forge.json 一つを既定ブランチに commit する。

```json
{"mode":"native","repo":"owner/project"}
```

mode は github、sync、native のいずれか。sync は同一 owner/name の GitHub origin と明示リンク済み Source を要求する。native は source.tanstack.com/@owner/project の非 import だけ。切替は別途承認する。ticket で binding を変更してはならない。実行時に origin HEAD の tree と設定の有無・blob を照合する。未取得なら fetch 後に再確認する。複数 remote、push 先相違、未知 host、detached HEAD、remote branch と SHA の不一致、Source の import または権限不明は停止する。現実装の native は sha1 と管理権限を確認できる場合に限定する。

`node <skill>/scripts/route.mts evidence.json pr-ready` は判断補助であり書き込みを実行しない。操作は read、issue-create、issue-edit、pr-draft、pr-ready。evidence は作業用ディレクトリで都度生成し、freeze がないことを確認した場合だけ frozen=false。pr は正本の PR 番号。stack は直前の依存 Issue を照合し、その番号を predecessor に文字列で指定する。CLI で最新の headRefName、headRefOid、baseRefName、baseRefOid と open 状態を照合する。sync の repo 閲覧と GitHub での新規作成は既存 item の証跡なしで判断できる。既存 item の操作は両側の PR を照会し、公式リンクを照合して linked=true、Source 側の PR 番号を mirror に記録する。番号・タイトルだけでは不可。根拠が取れない場合は照合のみ。判断結果を保存して後日再利用しない。main からの新規 Issue は閲覧経路で正本を確認し、以下の手順で権限・作成結果を照合する。

## 実行

- GitHub は従来の gh / API、Actions、repository-settings、review policy を適用する。既存 GitHub 専用の集計・bootstrap・検査を native に実行しない。
- sync は [方向別仕様](https://source.tanstack.com/docs/github-sync-what-syncs) と [PR 仕様](https://source.tanstack.com/docs/github-sync-pull-requests) に従う。現時点の src / MCP は補助閲覧だけ。Source 作成 Issue、非 release PR、bot review、assignee note を GitHub 更新に数えない。release-base PR も対象 branch、author、リンク、両 ref、checks、GitHub read-back が揃うまで保留する。遅延時は両側のイベントと最新 SHA を照合し再送しない。
- native は src repo view、src github-sync status、src agent context で開始する。src issue create に scope、acceptance、dependency を記し、src issue develop N --name N --checkout、git push、src pr create --draft --base release-x-y-z --head N --fixes N の順で進める。src pr view で refs と Draft を読み戻す。レビューと ticket gate 通過後 src pr ready。src pr checks と src run view の実ログを SHA に結ぶ。未報告は未実施。必須保護・レビュー・merge-only 設定の実証なしでは production landing 不可。
- ticket の merge が許される場合だけ src pr merge N --merge --match-head-commit FULL_SHA を使う。親が検証済み base と head の順かを取得後に確認する。release 統合後に Issue を読み、必要なら src issue close と再照会を行い、依存を確認して branch を整理する。release PR は Draft を維持し、scope と SHA を freeze して重い検査を実施する。変更時は再検証する。release → main はその時点の明示承認必須。配布経路から取得・実行できる証拠まで完了にしない。

## Capability matrix

2026-12-28 の [CLI](https://source.tanstack.com/docs/cli) と [CI](https://source.tanstack.com/docs/ci/reference) の仕様と観測を分離する。非公開の隔離試験で production の設定を保証しない。

| 操作 | Source の仕様・確認経路 | 観測と対応範囲 |
|---|---|---|
| 認証・権限・read | auth status、repo view | 認証済み。隔離 repo の明示 binding で src、既存2件の単一 origin で gh と判定。ido-bata/ty-plus PR 1155 は sync off。両対象 repo も off |
| Issue 作成・更新・依存 | issue create/edit、同一 forge の記録 | [試験 Issue](https://source.tanstack.com/@rebuildup/source-proof-370/issues/1) 作成、担当、明示 close 実測。依存・milestone は同等性未確認。欠ける durable field は同一 repo の単一 committed record に限定 |
| PR 作成・Draft・Ready・review | pr create/view/ready/review | [試験 PR](https://source.tanstack.com/@rebuildup/source-proof-370/pull/2) の Draft→Ready 実測。独立 review は未検証 |
| refs・merge commit | pr merge、Git parents | head 135d968cf90c677bf2c4c08fb86b0b0ad033bb30 と merge 862973aee56026356accdeb7cbc66679338d9492 の2親を確認。queue・auto merge 不可 |
| checks・logs・保護 | .source/workflows/、pr checks、run view | checks なし。必須 checks、branch protection、会話解決、guard、routing、review evidence の同等性は未検証。production merge 不可 |
| release・availability | release view、実配布先 | 未検証。公開不可 |
| sync 伝播 | github-sync status、両 forge の read-back | 有効なリンクの実測なし。fixture のみ。Source 経由の書き込み不可 |

公式 source Skill は同名 repo の存在を trigger に src を優先するため、選択後のコマンド参照だけに使う。再配布 license は未確認で同梱しない。vendor setup、global router、AGENTS/CLAUDE の編集、listener、remote execution、transcript upload は既定で無効。login 前に既存 hook と送信先を確認する。machine-local auth または最小 scope の process token を使用する。[MCP](https://source.tanstack.com/docs/mcp) は任意。CLI がなければ検証済みの connector 読み取り範囲に限り、判定不能時は書き込まない。
