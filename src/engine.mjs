// A lexical scan, never a TeX interpreter. Ranges use original UTF-16 offsets.
const literalEnvs = new Set([
  'verbatim','verbatim*','Verbatim','Verbatim*','BVerbatim','LVerbatim',
  'lstlisting','minted','comment','filecontents','filecontents*','luacode','luacode*'
]);

function lineAtOffset(source) {
  const starts = [0];
  for (const m of source.matchAll(/\r\n?|\n/g)) starts.push(m.index + m[0].length);
  return index => {
    let lo = 0, hi = starts.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (starts[mid] <= index) lo = mid;
      else hi = mid;
    }
    return {line:lo+1,column:index-starts[lo]+1};
  };
}
function afterSpace(source, i) {
  while (i < source.length && /\s/.test(source[i])) i++;
  return i;
}
function groupAt(source, start, open = '{', close = '}') {
  const i = afterSpace(source,start);
  if (source[i] !== open) return null;
  let depth = 1, braces = 0;
  for (let j = i+1; j < source.length; j++) {
    const c = source[j];
    if (c === '\\') { j++; continue; }
    if (open === '[' && c === '{') { braces++; continue; }
    if (open === '[' && c === '}' && braces) { braces--; continue; }
    if (braces) continue;
    if (c === open) depth++;
    if (c === close && --depth === 0) return {value:source.slice(i+1,j),start:i,end:j+1};
  }
  return null;
}

export function scanTeX(source) {
  const locate = lineAtOffset(source);
  const comments = [], warnings = [], literals = [], masked = [];
  let last = 0;
  const hide = (from,to) => {
    masked.push(source.slice(last,from), source.slice(from,to).replace(/[^\r\n]/g,' '));
    last = to;
  };
  const protect = (from,to,name) => {
    literals.push({start:from,end:to,name,...locate(from)});
    hide(from,to);
  };
  const warn = (index, name) => warnings.push({name,...locate(index)});
  const command = /\\([a-zA-Z@]+|[^\r\n])|%/g;
  for (let token; (token = command.exec(source)); ) {
    const start = token.index, name = token[1];
    let pos = command.lastIndex;
    if (!name) {
      while (pos < source.length && !/[\r\n]/.test(source[pos])) pos++;
      comments.push({start,end:pos,raw:source.slice(start,pos),...locate(start)});
      hide(start,pos);
      command.lastIndex = pos;
      continue;
    }
    // A control symbol such as \% or \\ has already been consumed as one token.
    if (name === 'begin') {
      const env = groupAt(source,pos);
      if (!env || !literalEnvs.has(env.value)) continue;
      const safe = env.value.replace('*','\\*');
      const stop = new RegExp('^[ \\t]*\\\\end\\s*\\{'+safe+'\\}', 'gm');
      stop.lastIndex = env.end;
      const closing = stop.exec(source);
      if (!closing) warn(start,env.value);
      command.lastIndex = closing ? stop.lastIndex : source.length;
      protect(start,command.lastIndex,env.value);
    } else if (['url','nolinkurl','path','href'].includes(name)) {
      const target = groupAt(source,pos);
      if (target) {
        protect(start,target.end,name);
        command.lastIndex = target.end;
      } else if (source[afterSpace(source,pos)] === '{') {
        warn(start,name);
        protect(start,source.length,name);
        command.lastIndex = source.length;
      }
    } else if (['verb','Verb','lstinline','mintinline'].includes(name)) {
      if (source[pos] === '*') pos++;
      if (name !== 'verb') {
        const options = groupAt(source,pos,'[',']');
        if (options) pos = options.end;
      }
      if (name === 'mintinline') pos = groupAt(source,pos)?.end ?? pos;
      const delimiter = source[pos];
      let end = -1;
      if (delimiter === '{' && ['lstinline','mintinline'].includes(name)) {
        end = groupAt(source,pos)?.end ?? -1;
      } else if (delimiter && !/\s/.test(delimiter)) {
        let j = pos+1;
        while (j < source.length && !/[\r\n]/.test(source[j]) && source[j] !== delimiter) j++;
        if (source[j] === delimiter) end = j+1;
      }
      if (end < 0) {
        warn(start,name);
        end = pos;
        while (end < source.length && !/[\r\n]/.test(source[end])) end++;
      }
      protect(start,end,name);
      command.lastIndex = end;
    }
  }
  masked.push(source.slice(last));
  return {masked:masked.join(''), comments, warnings, literals};
}


const citationCommands = new Set([
  'cite','citep','citet','citealp','citealt','citeauthor','citeyear','citeyearpar',
  'citefullauthor','citenum','citeurl','citetitle','citedate','citefield','citeonline',
  'citepos','citeasnoun','citeyearnp','citeyearpar','citetextual','cites','nocite',
  'textcite','textcites','parencite','parencites','smartcite','smartcites',
  'autocite','autocites','footcite','footcites','footcitetext','footfullcite',
  'fullcite','supercite','supercites','volcite','pvolcite','fvolcite','tvolcite',
  'notecite','notecites','citeyear*','citation','abx@aux@cite','abx@aux@nocite'
]);

export function citations(text, mode = 'tex') {
  const keys = new Set(), skipped = [];
  let all = mode === 'all';
  function consume(list) {
    for (const item of list) {
      const key = item.trim();
      if (key === '*') all = true;
      else if (key && !/[\s\\{}#]/.test(key)) keys.add(key);
      else if (key) skipped.push(key);
    }
  }
  if (mode === 'keys') consume(text.split(/[\s,]+/));
  if (mode !== 'tex') return {keys:[...keys],all,skipped};
  const {masked,warnings} = scanTeX(text);
  for (const w of warnings) skipped.push(w.name + ' @ ' + w.line);
  for (const command of masked.matchAll(/\\([A-Za-z@]+|[^\r\n])/g)) {
    const name = command[1].toLowerCase();
    if (!citationCommands.has(name)) continue;
    let pos = command.index + command[0].length;
    if (masked[pos] === '*') pos++;
    // Biblatex multicites may begin with two global prenote/postnote groups.
    const multiple = name.endsWith('cites');
    if (multiple) {
      for (let k = 0; k < 2; k++) pos = groupAt(masked,pos,'(',')')?.end ?? pos;
    }
    let consumed = false;
    do {
      for (let k = 0; k < 2; k++) pos = groupAt(masked,pos,'[',']')?.end ?? pos;
      let group = groupAt(masked,pos);
      if (!group) {
        if (!consumed) skipped.push(command[0]);
        break;
      }
      if (name.includes('volcite') || name.startsWith('abx@aux@')) {
        const next = groupAt(masked,group.end);
        if (next) group = next;
      }
      consume(group.value.split(','));
      pos = group.end;
      consumed = true;
    } while (multiple);
  }
  return {keys:[...keys],all,skipped};
}

// Split only on top-level commas. Quoted values can contain braced quotations,
// and braces can contain literal double quotes or parentheses.
function readRecord(source, start, bodyStart, closer, locate) {
  const parts = [];
  let fieldStart = bodyStart, depth = 0, quoted = false;
  for (let p = bodyStart; p < source.length; p++) {
    const c = source[p];
    if (c === '\\') { p++; continue; }
    if (c === '{') { depth++; continue; }
    if (c === '}' && depth > 0) { depth--; continue; }
    if (depth > 0) continue;
    if (c === '"') { quoted = !quoted; continue; }
    if (quoted) continue;
    if (c === ',' || c === closer) {
      parts.push(source.slice(fieldStart,p).trim());
      fieldStart = p+1;
      if (c === closer) return {parts,end:p+1};
    }
  }
  throw new Error('unclosed:'+locate(start).line);
}

export function parseBibTeX(source) {
  const records = [], locate = lineAtOffset(source);
  const pattern = /%[^\r\n]*|@([a-zA-Z][\w-]*)\s*([({])/g;
  for (let head; (head = pattern.exec(source)); ) {
    if (!head[1]) continue;
    const type = head[1].toLowerCase();
    const closer = head[2] === '{' ? '}' : ')';
    const {parts,end} = readRecord(source,head.index,pattern.lastIndex,closer,locate);
    pattern.lastIndex = end;
    const raw = source.slice(head.index,end);
    if (type === 'comment') continue;
    if (type === 'string' || type === 'preamble') {
      records.push({type,raw,meta:true});
      continue;
    }
    const key = parts.shift();
    if (!key || /[\s{}=]/.test(key)) throw new Error('key:'+locate(head.index).line);
    const fields = [];
    for (const field of parts.filter(Boolean)) {
      const pair = /^([^\s=,]+)\s*=\s*([\s\S]+)$/.exec(field);
      if (!pair) throw new Error('field:'+locate(head.index).line);
      fields.push({name:pair[1].toLowerCase(),value:pair[2].trim(),raw:field});
    }
    records.push({type,key,fields,raw,opener:head[0],closer});
  }
  return records;
}

const privateFields = new Set(['file','files','local-url','bdsk-file-1','bdsk-file-2','groups','annote','owner']);
const linkedFields = new Set(['crossref','xref','xdata','entryset','related']);
function literal(value) {
  if (value[0] === '{') {
    const group = groupAt(value,0);
    if (group?.end === value.length) return group.value;
  } else if (/^"[^"]*"$/.test(value)) return value.slice(1,-1);
  return null;
}

export function sieve(bibliography, source, {mode = 'tex',strip = true} = {}) {
  const {keys,all,skipped} = citations(source,mode);
  const records = parseBibTeX(bibliography);
  const lookup = new Map(), duplicates = new Set();
  for (const record of records) {
    if (record.meta) continue;
    if (lookup.has(record.key)) duplicates.add(record.key);
    else lookup.set(record.key,record);
  }
  const requested = new Set(keys);
  const pending = new Set(all ? [...lookup.keys(), ...keys] : keys);
  const kept = new Set(), missing = [], dependencies = [];
  // Set iteration visits appended keys once, even if records link in cycles.
  for (const key of pending) {
    const record = lookup.get(key);
    if (!record) { missing.push(key); continue; }
    kept.add(key);
    if (!all && !requested.has(key)) dependencies.push(key);
    for (const field of record.fields) {
      if (!linkedFields.has(field.name)) continue;
      const value = literal(field.value);
      if (value == null || /[\\{}#]/.test(value)) {
        skipped.push(key + '.' + field.name);
        continue;
      }
      for (const part of value.split(',')) if (part.trim()) pending.add(part.trim());
    }
  }
  const output = [];
  let removed = 0;
  for (const entry of records) {
    if (entry.meta) { if (kept.size) output.push(entry.raw); continue; }
    if (!kept.has(entry.key)) continue;
    const fields = strip ? entry.fields.filter(f=>!privateFields.has(f.name)) : entry.fields;
    if (fields.length === entry.fields.length) output.push(entry.raw);
    else {
      removed += entry.fields.length - fields.length;
      const body = fields.map(f=>'  '+f.raw).join(',\n');
      output.push(entry.opener + entry.key + ',\n' + body + '\n' + entry.closer);
    }
  }
  const conflicts = [...duplicates].filter(key=>kept.has(key));
  return {
    text:conflicts.length ? '' : output.join('\n\n') + (output.length ? '\n' : ''),
    keys,all,kept:[...kept],total:lookup.size,dependencies,missing,
    duplicates:[...duplicates],conflicts,skipped,removed,
    unused:[...lookup.keys()].filter(k=>!kept.has(k))
  };
}
