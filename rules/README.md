# rules/

`guard` (rebuildup/guard) が pre-commit で強制する共通開発規約の機械可読な正本。1 ファイル 1 規約で、カテゴリ directory の下に JSON で配置する。

- 形式契約の正本: https://github.com/rebuildup/guard/blob/main/docs/rule-file-contract.md
- JSON Schema: https://github.com/rebuildup/guard/blob/main/schema/rule-file.schema.json
- v0.1.0 catalog と engine 割当: https://github.com/rebuildup/guard/blob/main/docs/rule-catalog.md

規約ファイルは `schema_version: 1` に適合し、適用条件・拒否条件・正例/反例・例外・engine・影響範囲を持つ。追加・変更は guard の再ビルドを要求せず、次回のローカル検査から有効になる。

規約は必要な意味を保つ最小の構造を維持するための、機械的に反証できる条件に限定する。新しい判定カテゴリは既存条件で表せない実際の反例がある場合にのみ追加する。適合のためだけの階層・名前・例外の追加は認めない。規約の適合は Skill 全体の適合を意味しない。

`guard` は `aude-skills` 全体の番人（機械的強制・監査エンジン）であり、このディレクトリおよび [`guard-rules.md`](../skills/quality-gate/references/guard-rules.md)（[ADR-0038](../docs/adr/ADR-0038.md)）が [code-naming](../skills/code-naming/SKILL.md) を含む全スキルの静的保証規約の単一正本である。衝突する場合は規約ファイルの適用範囲と `exceptions` / `waivers` が優先関係を明示する。個人固有規約は dotfiles、対象 repository 固有規約は各 repository が所有する。
