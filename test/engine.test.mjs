import test from 'node:test';
import assert from 'node:assert/strict';
import { citations, parseBibTeX, sieve } from '../src/engine.mjs';

test('multicites, optional arguments, comments and verbatim',() => {
  const found = citations(String.raw`\citet*{x,y}
% \cite{ignore}
\verb|\cite{hidden}|
\parencites(see)(now)[sec. 4]{z}[cf.][4]{w}
\citep[a {]}][p. 6]{x}`);
  assert.deepEqual(found.keys,['x','y','z','w']);
});
test('AUX records from BibTeX and biblatex',() => {
  const found = citations('\\citation{first,second}\n\\abx@aux@cite{0}{third}');
  assert.deepEqual(found.keys,['first','second','third']);
});
test('parses braces, commas, parenthesized entries, quoted strings and macros',() => {
  const data = String.raw`@string{J="A, B"}
@article(example, title="A {literal "quote"} and )",year=2025,journal=J # { C})
@book{other,title={A {B}, C}, author={A. A.}}`;
  const parsed = parseBibTeX(data);
  assert.equal(parsed.length,3);
  assert.equal(parsed[1].fields.length,3);
  assert.equal(parsed[2].fields[0].value,'{A {B}, C}');
  assert.match(sieve(data,'example',{mode:'keys'}).text,/@string/);
});
test('recursively keeps literal dependencies in original order and handles cycles',() => {
  const bib = '@book{b,xdata={c}}\n@inbook{a,crossref="b"}\n@xdata{c,xref={a}}\n@misc{u,title={Unused}}';
  const result = sieve(bib,'\\cite{a}');
  assert.deepEqual(result.dependencies,['b','c']);
  assert.deepEqual(result.unused,['u']);
  assert.ok(result.text.startsWith('@book{b'));
  assert.ok(!result.text.includes('Unused'));
});
test('removes local fields without changing titles or URLs',() => {
  const bib = '@misc{A,file={secret.pdf},title={file = {x}},URL={https://example.com/%20}}';
  const {text,removed} = sieve(bib,'A',{mode:'keys'});
  assert.equal(removed,1);
  assert.ok(!text.includes('secret.pdf'));
  assert.ok(text.includes('title={file = {x}}'));
  assert.ok(text.includes('%20'));
  assert.equal(sieve(bib,'',{mode:'all',strip:false}).text,bib+'\n');
});
test('no wildcard unless explicit and report missing keys',() => {
  const bib = '@article{a}\n@article{b}';
  assert.equal(sieve(bib,'').text,'');
  assert.equal(sieve(bib,'\\nocite{*}').kept.length,2);
  assert.deepEqual(sieve(bib,'\\cite{c,b,c}').missing,['c']);
});
test('disable ambiguous exports and detect bad input',() => {
  const bib = '@misc{a,title={A}} @misc{a,title={B}} @misc{b}';
  assert.equal(sieve(bib,'\\cite{a}').text,'');
  assert.equal(sieve(bib,'\\cite{b}').text,'@misc{b}\n');
  assert.throws(()=>parseBibTeX('\n@article{a,title={bad}'),/unclosed:2/);
  assert.throws(()=>parseBibTeX('@misc{,year=2026}'),/key:1/);
  assert.throws(()=>parseBibTeX('@misc{a,bad}'),/field:1/);
});
test('flags dynamic citation and crossref keys without guessing',() => {
  const result = sieve('@book{a,crossref=myMacro}',String.raw`\cite{a,\macro}`);
  assert.deepEqual(result.skipped,['\\macro','a.crossref']);
});
