# rules/

`guard` (rebuildup/guard) が pre-commit で強制する共通開発規約の機械可読な正本。1 ファイル 1 規約で、カテゴリ directory の下に JSON で配置する。

- 形式契約の正本: https://github.com/rebuildup/guard/blob/release-0-1-0/docs/rule-file-contract.md
- JSON Schema: https://github.com/rebuildup/guard/blob/release-0-1-0/schema/rule-file.schema.json
- v0.1.0 catalog と engine 割当: https://github.com/rebuildup/guard/blob/release-0-1-0/docs/rule-catalog.md

規約ファイルは `schema_version: 1` に適合し、適用条件・拒否条件・正例/反例・例外・engine・影響範囲を持つ。追加・変更は guard の再ビルドを要求せず、次回のローカル検査から有効になる。

これらの規約は [code-naming](../skills/code-naming/SKILL.md) の厳格化であり、衝突する場合は規約ファイルの適用範囲と `exceptions` が優先関係を明示する。個人固有規約は dotfiles、対象 repository 固有規約は各 repository が所有する。
