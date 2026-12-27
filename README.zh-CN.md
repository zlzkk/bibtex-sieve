# BibTeX Sieve

**[在线使用](https://zlzkk.github.io/bibtex-sieve/?lang=zh)** · [English](README.md) · [下载离线版](https://github.com/zlzkk/bibtex-sieve/archive/refs/heads/main.zip)

从大型 `.bib` 文献库中提取论文实际引用的条目。支持 LaTeX、AUX 和引用键列表，可发现缺失或重复的键，保留依赖条目，清理本地附件路径。

![ 从两个引用键提取三条文献，包括依赖的会议论文集 ](docs/preview.png)

解压后直接用现代浏览器打开 `index.html`。无需安装或联网。输入内容在本页处理，不会上传到服务器。

## 只引用一篇论文，为什么要保留两条文献

假设正文中有 `\cite{river2024}`，文献库内容如下。

```bibtex
@inproceedings{river2024,
  title = {Mapping a River on Foot},
  crossref = {walks2024},
  file = {local/notes.pdf}
}
@proceedings{walks2024, title = {Walking Maps}, year = 2024}
@misc{unused, title = {An unrelated note}}
```

工具会保留 **river2024** 及其依赖的 **walks2024**，并去掉本地附件路径和未使用的条目。若要保留附件信息，取消勾选字段清理即可。

## 使用方法

1. 一次选择所有相关的 `.tex` 或 `.aux` 文件。也可切换到“键名列表”，粘贴用逗号或空白分隔的引用键。
2. 在下方打开 `.bib` 文件。每个输入框最多接受 100 个 UTF-8 文件，合计不超过 5 MiB。重新导入会替换对应输入框内容。
3. 查看“键名报告”。缺失时只能导出已匹配的部分。入选键重复时暂停导出，直到消除冲突。
4. 复制 BibTeX 或下载 `references.bib`。原文件保持不变。

## 保留规则

- 识别常用 `\cite`、natbib、biblatex 和 AUX 引用命令。`\nocite{*}` 或“保留全部”可选择所有文献条目。
- 递归保留 `crossref`、`xref`、`xdata`、`entryset` 和 `related` 中直接写出的依赖键。导出条目时保留 `@string`、`@preamble`，去除 `@comment` 及条目之间的文字。
- 可选清理字段包括 `file`、`files`、`local-url`、`bdsk-file-1`、`bdsk-file-2`、`groups`、`annote` 和 `owner`。其他字段仍可能包含个人信息。

引用键区分大小写。工具不展开宏，不解析别名，也不会自动读取 `\input` 指向的文件。包含自定义引用命令时，可使用编译生成的 AUX 文件或键名列表。

## 本地开发

可直接导入 `src/engine.mjs` 复用处理逻辑。修改 `src/` 后，在项目根目录运行下列命令。只需 Node.js 20 或更新版本，无需安装依赖。

```sh
node --test
node build.mjs
```

构建命令将源文件内联到 `index.html`。请在 `src/` 中编辑，避免下次构建覆盖手动修改。

[MIT](LICENSE) © 2026 [zlzkk](https://github.com/zlzkk)
