/*
 * SQL editor for the panel's SQL console, built on CodeMirror 6.
 * Bundled into static/vendor/sql-editor.js (npm run build) and exposed as window.CPEditor.
 *
 * What it adds on top of a plain textarea (MySQL Workbench style):
 *  - PostgreSQL syntax highlighting, bracket matching, auto-closing quotes/brackets
 *  - keyword, type and function completion
 *  - schema-aware completion: schemas, tables/views and columns of the selected database
 *    (after FROM / JOIN tables, after `table.` or `alias.` that table's columns)
 *  - database names after DATABASE, role names after TO / ROLE / USER / OWNER TO
 *  - statement detection: which statement the cursor is in, its kind, and unsafe
 *    UPDATE/DELETE without WHERE
 *  - error markers at the position Postgres reports, search/replace, multi-cursor, format
 */
import { EditorState, Compartment, StateField, StateEffect, RangeSetBuilder } from '@codemirror/state';
import {
  EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection,
  dropCursor, rectangularSelection, crosshairCursor, highlightActiveLine, Decoration, placeholder as cmPlaceholder,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleComment } from '@codemirror/commands';
import { indentOnInput, bracketMatching, syntaxHighlighting, HighlightStyle, indentUnit } from '@codemirror/language';
import {
  autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap, snippetCompletion, startCompletion,
} from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { lintKeymap, setDiagnostics } from '@codemirror/lint';
import { sql, PostgreSQL, keywordCompletionSource, schemaCompletionSource } from '@codemirror/lang-sql';
import { tags as t } from '@lezer/highlight';
import { formatDialect, postgresql } from 'sql-formatter';

import { PG_FUNCTIONS } from './pg-functions.js';
import { splitStatements, statementKind, unsafeWrite } from './statements.js';

// ------------------------------------------------------------------ look
// Colours come from CSS variables in styles.css, so the editor follows light/dark.
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: 'var(--sql-keyword)', fontWeight: '500' },
  { tag: [t.typeName, t.standard(t.name)], color: 'var(--sql-type)' },
  { tag: [t.string, t.special(t.string)], color: 'var(--sql-string)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--sql-number)' },
  { tag: [t.lineComment, t.blockComment, t.comment], color: 'var(--sql-comment)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.name)], color: 'var(--sql-function)' },
  { tag: [t.special(t.name), t.quote], color: 'var(--sql-ident)' },
  { tag: [t.operator, t.punctuation, t.paren, t.bracket, t.separator], color: 'var(--sql-punct)' },
  { tag: t.special(t.variableName), color: 'var(--sql-param)' },
]);

const baseTheme = EditorView.theme({
  '&': { height: '100%', fontSize: '13px', backgroundColor: 'transparent', color: 'var(--text)' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '20px' },
  '.cm-content': { padding: '10px 0', caretColor: 'var(--accent)' },
  '.cm-gutters': { backgroundColor: 'var(--panel-2)', color: 'var(--faint)', border: 'none', borderRight: '1px solid var(--border)' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px', minWidth: '40px' },
  '.cm-activeLine': { backgroundColor: 'var(--editor-active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--editor-active-line)', color: 'var(--text)' },
  '.cm-cursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--editor-selection) !important' },
  '.cm-selectionMatch': { backgroundColor: 'var(--editor-match)' },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--editor-match)', outline: '1px solid var(--accent-line)' },
  '.cm-placeholder': { color: 'var(--faint)' },
  '.cm-current-stmt': { backgroundColor: 'var(--editor-stmt)' },
  '.cm-tooltip': { backgroundColor: 'var(--panel)', border: '1px solid var(--border)', borderRadius: '8px', boxShadow: 'var(--shadow)', overflow: 'hidden' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--mono)', fontSize: '12.5px', maxHeight: '18em', minWidth: '280px' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '3px 10px 3px 6px', lineHeight: '20px' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--accent-soft)', color: 'var(--text)' },
  '.cm-completionDetail': { marginLeft: 'auto', paddingLeft: '18px', color: 'var(--faint)', fontStyle: 'normal', fontSize: '11.5px', fontFamily: 'var(--sans)' },
  '.cm-completionMatchedText': { textDecoration: 'none', color: 'var(--accent)', fontWeight: '600' },
  '.cm-completionInfo': { backgroundColor: 'var(--panel)', border: '1px solid var(--border)', padding: '6px 10px', fontSize: '12px', maxWidth: '360px' },
  '.cm-completionIcon': { opacity: '1', width: '1.4em', color: 'var(--faint)' },
  '.cm-panels': { backgroundColor: 'var(--panel-2)', color: 'var(--text)', borderColor: 'var(--border)' },
  '.cm-panel.cm-search': { padding: '6px 10px', fontFamily: 'var(--sans)', fontSize: '12.5px' },
  '.cm-panel.cm-search input, .cm-panel.cm-search button': { fontSize: '12.5px' },
  '.cm-textfield': { backgroundColor: 'var(--panel)', border: '1px solid var(--border)', borderRadius: '4px', color: 'var(--text)' },
  '.cm-button': { backgroundImage: 'none', backgroundColor: 'var(--panel)', border: '1px solid var(--border)', borderRadius: '4px', color: 'var(--text)' },
  '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy var(--danger)', textUnderlineOffset: '3px' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--danger)' },
  '.cm-tooltip-lint': { fontFamily: 'var(--sans)', fontSize: '12.5px' },
});

// ------------------------------------------------------------------ current statement highlight
const setStmt = StateEffect.define();
const stmtField = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects) if (e.is(setStmt)) return e.value;
    return deco.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});
function stmtDecorations(state, stmt) {
  const b = new RangeSetBuilder();
  if (stmt) {
    const first = state.doc.lineAt(stmt.from).number;
    const last = state.doc.lineAt(Math.max(stmt.from, stmt.to)).number;
    if (last > first || splitStatements(state.doc.toString()).length > 1) {
      for (let n = first; n <= last; n++) b.add(state.doc.line(n).from, state.doc.line(n).from, Decoration.line({ class: 'cm-current-stmt' }));
    }
  }
  return b.finish();
}

// ------------------------------------------------------------------ completion helpers
const fnCompletions = PG_FUNCTIONS.map(([name, detail]) => ({ label: name, type: 'function', detail: detail || 'function', apply: name + '()', boost: -1 }));

function wordBefore(text) {
  const m = /([A-Za-z_]+)\s+$/.exec(text);
  return m ? m[1].toUpperCase() : '';
}

const SNIPPETS = [
  snippetCompletion('SELECT ${columns}\nFROM ${table}\nWHERE ${condition}\nLIMIT ${100};', { label: 'sel', detail: 'SELECT … FROM … WHERE', type: 'text' }),
  snippetCompletion('INSERT INTO ${table} (${columns})\nVALUES (${values})\nRETURNING *;', { label: 'ins', detail: 'INSERT … RETURNING', type: 'text' }),
  snippetCompletion('UPDATE ${table}\nSET ${column} = ${value}\nWHERE ${condition};', { label: 'upd', detail: 'UPDATE … SET … WHERE', type: 'text' }),
  snippetCompletion('DELETE FROM ${table}\nWHERE ${condition};', { label: 'del', detail: 'DELETE … WHERE', type: 'text' }),
  snippetCompletion('CREATE TABLE ${name} (\n  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  ${column} text NOT NULL,\n  created_at timestamptz NOT NULL DEFAULT now()\n);', { label: 'ctab', detail: 'CREATE TABLE', type: 'text' }),
  snippetCompletion('CREATE INDEX CONCURRENTLY ${name} ON ${table} (${column});', { label: 'cidx', detail: 'CREATE INDEX', type: 'text' }),
  snippetCompletion('BEGIN;\n${}\nCOMMIT;', { label: 'tx', detail: 'BEGIN … COMMIT', type: 'text' }),
  snippetCompletion('WITH ${name} AS (\n  ${query}\n)\nSELECT *\nFROM ${name};', { label: 'cte', detail: 'WITH … AS', type: 'text' }),
];

function buildNamespace(catalog) {
  // { schema: { table: [columns] } } with detail text; tables of the default schema
  // are also offered at top level by lang-sql through `defaultSchema`.
  const ns = {};
  for (const s of catalog.schemas || []) {
    const tables = {};
    for (const tb of s.tables || []) {
      tables[tb.name] = {
        self: { label: tb.name, type: tb.kind === 'v' || tb.kind === 'm' ? 'class' : 'type', detail: KIND[tb.kind] || 'table' },
        children: (tb.columns || []).map(c => ({ label: c.name, type: 'property', detail: c.type + (c.pk ? ' · PK' : '') })),
      };
    }
    ns[s.name] = { self: { label: s.name, type: 'namespace', detail: 'schema' }, children: tables };
  }
  return ns;
}
const KIND = { r: 'table', p: 'partitioned table', v: 'view', m: 'materialized view', f: 'foreign table' };

// ------------------------------------------------------------------ public API
function create(parent, opts = {}) {
  const langConf = new Compartment();
  const extraConf = new Compartment();
  const readOnlyConf = new Compartment();
  let catalog = { schemas: [], databases: [], roles: [], functions: [], default_schema: 'public' };
  const listeners = { change: [], cursor: [] };

  function langExtension() {
    const ns = buildNamespace(catalog);
    const conf = { dialect: PostgreSQL, schema: ns, defaultSchema: catalog.default_schema || 'public', upperCaseKeywords: opts.upperCaseKeywords !== false };
    const userFns = (catalog.functions || []).map(f => ({ label: f.name, type: 'function', detail: (f.schema ? f.schema + ' · ' : '') + 'function', apply: f.name + '()' }));
    const dbs = (catalog.databases || []).map(d => ({ label: d, type: 'namespace', detail: 'database' }));
    const roles = (catalog.roles || []).map(r => ({ label: r, type: 'variable', detail: 'role' }));
    const contextual = (ctx) => {
      const word = ctx.matchBefore(/[\w$]*/);
      if (!word || (word.from === word.to && !ctx.explicit)) return null;
      const before = ctx.state.sliceDoc(Math.max(0, word.from - 60), word.from);
      if (/\.\s*$/.test(before)) return null; // qualified names: schema completion handles these
      const prev = wordBefore(before);
      const options = [];
      if (prev === 'DATABASE' || /\\c\s*$/.test(before)) options.push(...dbs);
      if (['TO', 'ROLE', 'USER', 'FROM', 'AUTHORIZATION'].includes(prev) || /OWNER\s+TO\s*$/i.test(before)) options.push(...roles);
      options.push(...userFns, ...fnCompletions);
      if (/^\s*$/.test(ctx.state.doc.lineAt(word.from).text.slice(0, word.from - ctx.state.doc.lineAt(word.from).from))) options.push(...SNIPPETS);
      return { from: word.from, options, validFor: /^[\w$]*$/ };
    };
    return [
      PostgreSQL.language,
      PostgreSQL.language.data.of({ autocomplete: schemaCompletionSource(conf) }),
      PostgreSQL.language.data.of({ autocomplete: keywordCompletionSource(PostgreSQL, conf.upperCaseKeywords) }),
      PostgreSQL.language.data.of({ autocomplete: contextual }),
    ];
  }

  const runKeys = keymap.of([
    { key: 'Mod-Enter', preventDefault: true, run: () => { opts.onRun && opts.onRun('auto'); return true; } },
    { key: 'Shift-Mod-Enter', preventDefault: true, run: () => { opts.onRun && opts.onRun('statement'); return true; } },
    { key: 'Shift-Alt-f', preventDefault: true, run: () => { api.format(); return true; } },
    { key: 'Mod-Shift-f', preventDefault: true, run: () => { api.format(); return true; } },
    { key: 'Mod-/', run: toggleComment },
    { key: 'Ctrl-Space', run: startCompletion },
  ]);

  let stmtTimer = null;
  let hasErrors = false;
  const updates = EditorView.updateListener.of((u) => {
    if (u.docChanged) {
      listeners.change.forEach(f => f(u.state.doc.toString()));
      if (hasErrors) { hasErrors = false; setTimeout(() => api.clearErrors(), 0); }
    }
    if (u.docChanged || u.selectionSet) {
      clearTimeout(stmtTimer);
      stmtTimer = setTimeout(() => {
        const info = api.cursorInfo();
        view.dispatch({ effects: setStmt.of(stmtDecorations(view.state, info.statement)) });
        listeners.cursor.forEach(f => f(info));
      }, 60);
    }
  });

  const state = EditorState.create({
    doc: opts.value || '',
    extensions: [
      lineNumbers(), highlightActiveLineGutter(), highlightSpecialChars(), history(), drawSelection(), dropCursor(),
      EditorState.allowMultipleSelections.of(true), indentOnInput(), indentUnit.of('  '),
      syntaxHighlighting(highlight), bracketMatching(), closeBrackets(),
      autocompletion({ activateOnTyping: true, icons: true, maxRenderedOptions: 80, defaultKeymap: true }),
      rectangularSelection(), crosshairCursor(), highlightActiveLine(), highlightSelectionMatches(),
      stmtField,
      runKeys,
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...completionKeymap, ...lintKeymap, indentWithTab]),
      langConf.of(langExtension()),
      extraConf.of(opts.placeholder ? cmPlaceholder(opts.placeholder) : []),
      readOnlyConf.of(EditorState.readOnly.of(false)),
      baseTheme,
      EditorView.lineWrapping,
      updates,
    ],
  });
  const view = new EditorView({ state, parent });

  const api = {
    view,
    getValue: () => view.state.doc.toString(),
    setValue(text) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text || '' }, selection: { anchor: 0 } });
    },
    focus: () => view.focus(),
    getSelection() {
      const r = view.state.selection.main;
      return { text: view.state.sliceDoc(r.from, r.to), from: r.from, to: r.to };
    },
    statements: () => splitStatements(view.state.doc.toString()),
    cursorInfo() {
      const doc = view.state.doc;
      const pos = view.state.selection.main.head;
      const stmts = splitStatements(doc.toString());
      let statement = null;
      for (const s of stmts) {
        if (pos >= s.from && pos <= s.end) { statement = s; break; }
      }
      if (!statement && stmts.length) statement = stmts.filter(s => s.from <= pos).pop() || stmts[0];
      const line = doc.lineAt(pos);
      return {
        line: line.number, col: pos - line.from + 1, statements: stmts.length,
        statement, kind: statement ? statementKind(statement.text) : null,
        index: statement ? stmts.indexOf(statement) + 1 : 0,
      };
    },
    insert(text) {
      const r = view.state.selection.main;
      view.dispatch({ changes: { from: r.from, to: r.to, insert: text }, selection: { anchor: r.from + text.length }, scrollIntoView: true });
      view.focus();
    },
    select(from, to) { view.dispatch({ selection: { anchor: from, head: to }, scrollIntoView: true }); view.focus(); },
    markError(pos, message) {
      const len = view.state.doc.length;
      const from = Math.max(0, Math.min(len, pos));
      let to = from;
      const m = /^[\w$."]+/.exec(view.state.sliceDoc(from, Math.min(len, from + 80)));
      to = Math.min(len, from + (m ? m[0].length : 1));
      if (to === from && from > 0) return api.markError(from - 1, message);
      view.dispatch(setDiagnostics(view.state, [{ from, to, severity: 'error', message }]));
      hasErrors = true;
      view.dispatch({ selection: { anchor: from }, scrollIntoView: true });
    },
    clearErrors() { view.dispatch(setDiagnostics(view.state, [])); },
    setCatalog(c) {
      catalog = Object.assign({ schemas: [], databases: [], roles: [], functions: [] }, c || {});
      view.dispatch({ effects: langConf.reconfigure(langExtension()) });
    },
    format() {
      const sel = view.state.selection.main;
      const whole = sel.empty;
      const src = whole ? view.state.doc.toString() : view.state.sliceDoc(sel.from, sel.to);
      if (!src.trim()) return false;
      let out;
      try {
        out = formatDialect(src, { dialect: postgresql, keywordCase: 'upper', tabWidth: 2, linesBetweenQueries: 1 });
      } catch (e) {
        if (opts.onFormatError) opts.onFormatError(e);
        return false;
      }
      if (whole) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: out } });
      else view.dispatch({ changes: { from: sel.from, to: sel.to, insert: out } });
      return true;
    },
    onChange(f) { listeners.change.push(f); },
    onCursor(f) { listeners.cursor.push(f); },
    destroy() { view.destroy(); },
  };
  return api;
}

window.CPEditor = { create, splitStatements, statementKind, unsafeWrite };
