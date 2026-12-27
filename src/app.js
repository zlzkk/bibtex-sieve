const sampleCites = String.raw`We follow \citet{river2024} and
compare two routes \citep{path2025}.
% \cite{oldnotes} was removed.`;
const sampleBib = String.raw`@inproceedings{river2024,
  title = {Mapping a {River} on Foot},
  author = {Lake, Robin},
  crossref = {walks2024},
  file = {local/field-notes.pdf}
}
@book{path2025,
  title = {A Path through Town},
  author = {Lane, Alex},
  year = 2025
}
@proceedings{walks2024,
  title = {Walking Maps},
  year = 2024
}
@misc{oldnotes,
  title = {Unused notes}
}`;
let view = 'bib';
function render() {
  const mode = $('mode').value;
  $('input').disabled = mode === 'all';
  $('input').placeholder = mode === 'keys' ? 'river2024, path2025' :
    t('Paste LaTeX or drop TeX / AUX files…','粘贴 LaTeX 或拖入 TeX / AUX 文件…');
  $('saveLabel').textContent = t('Download .bib','下载 .bib');
  $('output').hidden = view !== 'bib';
  $('report').hidden = view !== 'keys';
  $('summary').replaceChildren();
  $('report').replaceChildren();
  $('warning').hidden = true;
  $('output').value = '';
  setActions(false);
  let result;
  try {
    result = sieve($('library').value, $('input').value, {mode,strip:$('strip').checked});
  } catch (error) {
    const [kind,line] = error.message.split(':');
    const reason = {
      unclosed:t('Unclosed record','条目未闭合'),key:t('Invalid key','键名无效'),field:t('Invalid field','字段无效')
    }[kind] || t('Invalid BibTeX','BibTeX 格式错误');
    $('warning').textContent = reason + t(' near library line ','，文献库行号约为 ') + (line || '?');
    $('warning').hidden = false;
    status(t('Check library','请检查文献库'),true);
    return;
  }
  const {text,kept,total,dependencies,unused,missing,removed,skipped,duplicates,conflicts} = result;
  for (const [count,label] of [
    [kept.length+' / '+total,t('Entries kept','保留条目')],
    [dependencies.length,t('Linked entries','依赖条目')],
    [removed,t('Fields stripped','清理字段')]
  ]) {
    const stat = make('div','','stat');
    stat.append(make('strong',String(count)),make('span',label));
    $('summary').append(stat);
  }
  const messages = [];
  const list = array => array.slice(0,10).join(', ') + (array.length>10 ? ' …' : '');
  if (conflicts.length) messages.push(t('Resolve duplicate keys before export — ','请先处理重复键名 — ')+list(conflicts));
  if (missing.length) messages.push(t('Missing from library — ','文献库中缺失 — ')+list(missing));
  if (skipped.length) messages.push(t('Check manually — ','请人工核对 — ')+list(skipped));
  if ($('library').value.trim() && !total) messages.push(t('No entries found in the library.','未找到有效的文献条目。'));
  $('warning').hidden = messages.length === 0;
  $('warning').textContent = messages.join('\n');
  $('output').value = text;
  $('output').placeholder = t('Matching entries will appear here…','匹配到的条目会显示在这里…');
  for (const [label,keys] of [
    [t('Missing','缺失'),missing],[t('Duplicate','重复'),duplicates],
    [t('Kept','保留'),kept],[t('Linked','依赖'),dependencies],[t('Unused','未使用'),unused]
  ]) {
    $('report').append(make('h3',label+' · '+keys.length),make('p',keys.join(', ') || '—'));
  }
  status(conflicts.length ? t('Export paused','暂停导出') :
    (missing.length || skipped.length) ? t('Partial result','结果不完整') :
    t(unused.length + (unused.length === 1 ? ' unused entry' : ' unused entries'),`${unused.length} 条未使用`),!!messages.length);
  setActions(!!text);
}
const cancelTeX = filesFor('texPick','.tex,.ltx,.aux,.txt',files=>{
  $('input').value = files.map(file=>file.text).join('\n');
  $('mode').value = files.every(file=>file.name.toLowerCase().endsWith('.txt')) ? 'keys' : 'tex';
  render();
},100);
const cancelBib = filesFor('bibPick','.bib,.bibtex,.txt',files=>{
  $('library').value = files.map(file=>file.text).join('\n\n');
  render();
},100);
$('input').oninput = () => { cancelTeX(); render(); };
$('library').oninput = () => { cancelBib(); render(); };
$('mode').onchange = render;
$('strip').onchange = render;
const selectTab = tabGroup('tabs',value=>{view=value;render();});
function load(input,library) {
  cancelTeX(); cancelBib();
  $('input').value = input;
  $('library').value = library;
  $('mode').value = 'tex';
  $('strip').checked = true;
  selectTab('bib');
}
outputActions(()=>$('output').value, ()=>'references.bib');
setup({
  sample() { load(sampleCites,sampleBib); },
  clear() { load('',''); $('input').focus(); },
  render
});
