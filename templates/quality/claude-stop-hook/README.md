# Claude Code Stop Hook Adapter

[`harness-enforcement.md`](https://github.com/rebuildup/aude-skills/blob/main/skills/quality-gate/references/harness-enforcement.md) の契約を Claude Code へ適用するための参照テンプレート。

## 構成

- `on-stop.sh`: `CLAUDE_CODE_REMOTE=true` の隔離セッションで `scripts/check.sh` を実行し、失敗時に `exit 2` と stderr ログで差し戻す hook スクリプト
- `settings.example.json`: gate 改ざん防止の `Edit` deny ルール、不可逆コマンドの `Bash` deny ルール、および `Stop` hook 登録例
- `on-stop.test.sh`: `exit 0` / `exit 2` / ローカルスキップ / 上限打ち切り時の `BLOCKED` 出力を検証するテスト

## 導入

1. 対象リポジトリの高速必須チェック（目安 2 分以内）を `scripts/check.sh` として用意し、同じチェックを CI でも条件なし（`if:` なし）で実行する。
2. `on-stop.sh` を `.claude/hooks/on-stop.sh` へコピーし、実行権限を付与する。
3. `settings.example.json` の `hooks.Stop` と `permissions.deny` を対象リポジトリの `.claude/settings.json` へ統合する（`.env` 等、git 管理外の機密ファイルに対する `Read` deny はプロジェクト固有に追加する）。
4. `.tmp/` を `.gitignore` に登録しておく（試行回数・ログは `.tmp/claude-stop-hook/` に保存される）。

## 終了コードと安全策

| 終了コード | 意味 |
| --- | --- |
| `0` | 検証成功（または `CLAUDE_CODE_REMOTE` 未設定・上限到達による停止） |
| `2` | 検証失敗。stderr の末尾ログを返して修正へ差し戻す |
| `1` その他 | Claude Code が hook 自体の故障とみなすため、本スクリプトでは返さない |

- ローカル環境では hooks が OS sandbox の外で動作するため、既定では `CLAUDE_CODE_REMOTE=true` のときのみ実行する。
- 連続失敗回数が上限（既定 3 回、`AUDE_STOP_HOOK_MAX_TRIES` で変更可）を超えた場合は無限ループ防止のため `exit 0` で終了するが、stdout に `BLOCKED` を明示する。[`gate-honesty.md`](https://github.com/rebuildup/aude-skills/blob/main/skills/quality-gate/references/gate-honesty.md) に従い、この終了を PASS と扱わず、CI でマージを確実に阻止すること。

## テスト

```bash
bash templates/quality/claude-stop-hook/on-stop.test.sh
```
