# ftlc

Offline compiler, auditor, and inspector for Mozilla Fluent (`.ftl`) translation resources — bundled with [`i18n`](../../../README.md).

`ftlc` compiles human-readable `.ftl` files into compact, checksummed `.ftlb` binary ASTs (skipping text lexing/parsing at startup while preserving 100% of Fluent semantics), runs CI translation completeness audits, and can emit embeddable Fero byte modules for single-binary or `js-wasm32` apps.

## Installation

```sh
fero install i18n
```

Or run directly from the crate repository:

```sh
fero run --bin ftlc -- --help
```

## Subcommands

### `compile`

Compiles a single `.ftl` file or a directory of locales (supporting both `locales/zh-CN.ftl` and `locales/zh-CN/*.ftl`, merging multiple files per locale into one `.ftlb`).

```sh
# Compile a directory of locales into dist/*.ftlb and fail on syntax or audit issues
ftlc compile locales/ -o dist/ --strict --audit en-US

# Compile a single file
ftlc compile locales/zh-CN.ftl -o dist/zh-CN.ftlb

# Also emit an embeddable Fero module (`pub const ..._FTLB: &[u8]` + `load_embedded`)
ftlc compile locales/ -o dist/ --emit-fr src/embedded_i18n.fr
```

| Flag | Description |
| :--- | :--- |
| `-o, --output <PATH>` | Output `.ftlb` file (single-file mode) or output directory (directory mode). |
| `--strict` | Fail with a non-zero exit code on any FTL syntax diagnostic. |
| `--audit <LOCALE>` | Audit all compiled locales against `<LOCALE>` and fail on missing keys/attributes/variables or broken references. |
| `--emit-fr <FILE.fr>` | Generate a Fero module containing compiled `.ftlb` byte constants and a `load_embedded(&mut Catalog)` helper. |

### `audit`

Audits `.ftl` and/or `.ftlb` resources in a directory against a base locale (CI-ready exit status).

```sh
ftlc audit locales/ --base en-US
```

### `inspect`

Verifies the `FTLB` v1 header and FNV-1a checksum and lists all terms, messages, attributes, and `$variable` placeholders stored inside a compiled `.ftlb` file.

```sh
ftlc inspect dist/en-US.ftlb
```
