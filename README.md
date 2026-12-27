# BibTeX Sieve

**[Open the app](https://zlzkk.github.io/bibtex-sieve/?lang=en)** · [简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/zlzkk/bibtex-sieve/archive/refs/heads/main.zip)

Extract a small `.bib` file from a large library using citations in LaTeX, AUX files or a list of keys. See missing and duplicate keys, keep linked entries and remove selected library-only fields.

![ Two citations select three records including one linked proceedings volume ](docs/preview.png)

To work offline, unzip the download and open `index.html` in a modern browser. The page processes your input locally, with no install, upload or external scripts.

## Why linked entries matter

Suppose your paper contains `\cite{river2024}`. The following library contains three records.

```bibtex
@inproceedings{river2024,
  title = {Mapping a River on Foot},
  crossref = {walks2024},
  file = {local/notes.pdf}
}
@proceedings{walks2024, title = {Walking Maps}, year = 2024}
@misc{unused, title = {An unrelated note}}
```

The result includes **river2024** and **walks2024**. The local file path and the unused entry disappear. Disable field cleanup to keep the attachment information.

## Using a project

1. Open all relevant `.tex` or `.aux` files together. Alternatively, select **Key list** and paste keys separated by commas or whitespace.
2. Open the `.bib` files in the library box. Each box accepts up to 100 UTF-8 files totaling 5 MiB. A new import replaces that box.
3. Check **Key report**. Missing keys produce a partial result. Duplicate selected keys block export until resolved.
4. Copy the BibTeX or download `references.bib`. The original library stays untouched.

## What is kept

- Understands common `\cite`, natbib, biblatex and AUX commands. `\nocite{*}` and **All entries** keep all keyed records.
- Follows literal `crossref`, `xref`, `xdata`, `entryset` and `related` values recursively. Keeps `@string` and `@preamble` when exporting entries. Drops `@comment` and text between records.
- Optional field cleanup removes `file`, `files`, `local-url`, `bdsk-file-1`, `bdsk-file-2`, `groups`, `annote` and `owner`. Other fields may still contain personal information.

Scanning is case-sensitive. The tool does not expand TeX macros, resolve aliases or load files referenced by `\input`. For custom citation commands, try a compiled AUX file or a key list.

## Development

Import `src/engine.mjs` for the standalone functions. After editing `src/`, run these commands in the repository root with Node.js 20 or newer. No packages are required.

```sh
node --test
node build.mjs
```

The build inlines the sources into `index.html`. Edit the files in `src/` to keep your changes across builds.

[MIT](LICENSE) © 2026 [zlzkk](https://github.com/zlzkk)
