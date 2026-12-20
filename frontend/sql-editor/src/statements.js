/* Statement splitting and detection for PostgreSQL scripts.
 * Understands '…' strings (and E'…' escapes), "quoted" identifiers, $tag$ dollar quotes,
 * -- line comments and nested block comments, so semicolons inside them don't split. */

// Returns [{ text, from, to, end }]: `from`/`to` bound the statement without surrounding
// whitespace or its semicolon, `end` is just past the semicolon (or the end of the text).
export function splitStatements(src) {
  const out = [];
  let i = 0;
  let start = 0;
  const n = src.length;
  const push = (endPos, semi) => {
    const raw = src.slice(start, endPos);
    const body = stripComments(raw).trim();
    if (body) {
      const lead = raw.length - raw.replace(/^\s+/, '').length;
      const trail = raw.length - raw.replace(/\s+$/, '').length;
      const from = start + lead;
      const to = endPos - trail;
      out.push({ text: src.slice(from, to), from, to, end: semi ? endPos + 1 : endPos });
    }
  };
  while (i < n) {
    const c = src[i];
    const nx = src[i + 1];
    if (c === '-' && nx === '-') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && nx === '*') {
      let depth = 1; i += 2;
      while (i < n && depth) {
        if (src[i] === '/' && src[i + 1] === '*') { depth++; i += 2; } else if (src[i] === '*' && src[i + 1] === '/') { depth--; i += 2; } else i++;
      }
      continue;
    }
    if (c === "'") {
      const esc = i > 0 && /[eE]/.test(src[i - 1]) && !/[\w$]/.test(src[i - 2] || '');
      i++;
      while (i < n) {
        if (esc && src[i] === '\\') { i += 2; continue; }
        if (src[i] === "'") { if (src[i + 1] === "'") { i += 2; continue; } break; }
        i++;
      }
      i++; continue;
    }
    if (c === '"') { i++; while (i < n && !(src[i] === '"' && src[i + 1] !== '"')) i += src[i] === '"' ? 2 : 1; i++; continue; }
    if (c === '$') {
      const m = /^\$([A-Za-z_][\w]*)?\$/.exec(src.slice(i, i + 64));
      if (m && !/[\w]/.test(src[i - 1] || '')) {
        const tag = m[0];
        const close = src.indexOf(tag, i + tag.length);
        i = close < 0 ? n : close + tag.length;
        continue;
      }
    }
    if (c === ';') { push(i, true); start = i + 1; }
    i++;
  }
  if (start < n) push(n, false);
  return out;
}

export function stripComments(s) {
  return s.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ');
}
function stripLiterals(s) {
  return stripComments(s).replace(/\$([A-Za-z_]\w*)?\$[\s\S]*?\$\1\$/g, "''").replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, 'x');
}

const MULTI = new Set(['CREATE', 'ALTER', 'DROP', 'COMMENT', 'GRANT', 'REVOKE', 'REFRESH', 'TRUNCATE']);
const SKIP = new Set(['OR', 'REPLACE', 'UNIQUE', 'TEMP', 'TEMPORARY', 'UNLOGGED', 'MATERIALIZED', 'GLOBAL', 'LOCAL', 'IF', 'NOT', 'EXISTS', 'CONCURRENTLY', 'RECURSIVE', 'TRUSTED', 'PROCEDURAL', 'DEFAULT', 'ON']);
const READ = new Set(['SELECT', 'WITH', 'SHOW', 'EXPLAIN', 'VALUES', 'TABLE', 'FETCH']);
const WRITE = new Set(['INSERT', 'UPDATE', 'DELETE', 'MERGE', 'COPY', 'CALL', 'DO']);
const TX = new Set(['BEGIN', 'START', 'COMMIT', 'ROLLBACK', 'SAVEPOINT', 'RELEASE', 'END', 'ABORT']);

// { verb: 'CREATE INDEX', category: 'read' | 'write' | 'ddl' | 'tx' | 'other' }
export function statementKind(text) {
  const words = stripLiterals(text).trim().split(/[\s(;]+/).filter(Boolean).map(w => w.toUpperCase());
  if (!words.length) return null;
  const first = words[0];
  let verb = first;
  if (MULTI.has(first)) {
    const rest = words.slice(1).filter(w => !SKIP.has(w));
    if (first === 'CREATE' && words.includes('MATERIALIZED')) verb = 'CREATE MATERIALIZED VIEW';
    else if (rest[0]) verb = first + ' ' + rest[0];
    if (first === 'TRUNCATE') verb = 'TRUNCATE';
  }
  if (first === 'WITH') {
    const main = words.find((w, idx) => idx > 0 && (WRITE.has(w) || w === 'SELECT') && /^[A-Z]+$/.test(w));
    const dml = words.slice(1).filter(w => ['INSERT', 'UPDATE', 'DELETE', 'MERGE'].includes(w)).pop();
    verb = dml ? 'WITH … ' + dml : 'WITH … ' + (main || 'SELECT');
  }
  let category = 'other';
  if (READ.has(first) && !verb.includes('INSERT') && !verb.includes('UPDATE') && !verb.includes('DELETE') && !verb.includes('MERGE')) category = 'read';
  else if (WRITE.has(first) || first === 'WITH') category = 'write';
  else if (TX.has(first)) category = 'tx';
  else if (MULTI.has(first) || ['VACUUM', 'ANALYZE', 'REINDEX', 'CLUSTER', 'SET', 'RESET'].includes(first)) category = 'ddl';
  if (first === 'EXPLAIN' && words.includes('ANALYZE') && words.some(w => ['INSERT', 'UPDATE', 'DELETE', 'MERGE'].includes(w))) category = 'write';
  return { verb, category };
}

// UPDATE/DELETE without a WHERE clause changes every row: return a warning, else null.
export function unsafeWrite(text) {
  const plain = stripLiterals(text);
  const k = statementKind(text);
  if (!k) return null;
  const verb = k.verb.replace('WITH … ', '');
  if ((verb === 'UPDATE' || verb === 'DELETE') && !/\bwhere\b/i.test(plain) && !/\bwhere\s+current\s+of\b/i.test(plain)) {
    return `${verb} without WHERE changes every row in the table.`;
  }
  return null;
}
