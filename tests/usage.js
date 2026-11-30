#!/usr/bin/env node
/*
 * tests/usage.js — Funktions-Nutzungsanalyse (statisch, ohne Ausführung).
 *
 * Prüft über alle eigenen JS-Dateien des Pakets:
 *   1. welche Funktionen deklariert sind und wo,
 *   2. welche davon im Code referenziert werden (und welche nicht),
 *   3. ob jeder Funktionsaufruf eine Deklaration, einen Global oder ein
 *      Built-in hat (Tippfehler-Erkennung).
 *
 * Cross-File: Funktionen werden über window-Namespaces geteilt
 * (const R = (window.RMX = ...)); der Analyser löst Aliase auf und prüft
 * Namespace-Member global.
 *
 * Exit-Codes: 0 = sauber, 1 = ungenutzte Deklarationen oder undefinierte
 * Aufrufe gefunden (Einträge unten im Report).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKIP_DIRS = new Set(['.git', 'node_modules', 'libs', 'icons', 'vendor', 'tools']);
const SKIP_FILES = new Set(['tests/run.js', 'tests/literature.js', 'tests/usage.js']);

/* ------------------------------------------------------------------ *
 * Dateien finden: alle eigenen .js-Dateien (Code, das im Paket landet)
 * ------------------------------------------------------------------ */
function findJsFiles(dir, base) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? base + '/' + entry.name : entry.name;
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      out.push(...findJsFiles(path.join(dir, entry.name), rel));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      if (SKIP_FILES.has(rel) || rel.startsWith('tests/') || rel.endsWith('.min.js')) continue;
      out.push(rel);
    }
  }
  return out.sort();
}

/* ------------------------------------------------------------------ *
 * Maskierung: Kommentare, Strings und Regex-Literale unwirksam machen,
 * Template-Inhalte entfernen, aber ${...}-Ausdrücke behalten.
 * ------------------------------------------------------------------ */
function mask(src) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], c2 = src[i + 1];
    if (c === '/' && c2 === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && c2 === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; }
      i += 2; out += ' '; continue;
    }
    if (c === '"' || c === "'") { const q = c; i++; while (i < n && src[i] !== q) { if (src[i] === '\\') i++; i++; } i++; out += q + q; continue; }
    if (c === '`') {
      i++; out += '`';
      while (i < n && src[i] !== '`') {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === '$' && src[i + 1] === '{') {
          i += 2; let depth = 1; out += '${';
          while (i < n && depth > 0) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; if (depth > 0) out += src[i]; i++; }
          out += '}'; continue;
        }
        i++;
      }
      i++; out += '`'; continue;
    }
    if (c === '/' && i > 0) {
      const prev = out.replace(/\s+$/, '').slice(-1);
      const afterKeyword = /(?:^|[\n(;,{=:[!&|?+\-*%<>~^]|return|typeof|in|of|case|do|else|new|delete|void)\s*$/.test(out.slice(-12));
      if (afterKeyword || prev === '' || '([{=,:;[!&|?+-*%^<>~'.includes(prev)) {
        let j = i + 1, inClass = false;
        while (j < n && src[j] !== '\n') {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === '[') inClass = true; else if (src[j] === ']') inClass = false;
          else if (src[j] === '/' && !inClass) break;
          j++;
        }
        if (j < n && src[j] === '/') { i = j + 1; while (i < n && /[gimsuy]/.test(src[i])) i++; out += '/x/'; continue; }
      }
    }
    out += c; i++;
  }
  return out;
}

const KEYWORDS = new Set(('if for while switch catch return function typeof new delete void in of do else try var let const class ' +
  'this super extends import export default yield await async case break continue debugger with instanceof').split(' '));

const BUILTINS = new Set(('require module exports __dirname __filename process Buffer global setTimeout setInterval clearTimeout clearInterval ' +
    'Array Boolean Date Error EvalError Function Infinity JSON Map Math NaN Number Object Promise Proxy ' +
  'RangeError ReferenceError RegExp Set String Symbol SyntaxError TypeError URIError WeakMap WeakSet BigInt ' +
  'BigUint64Array Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array Float32Array Float64Array ' +
  'ArrayBuffer SharedArrayBuffer DataView Atomics Reflect globalThis ' +
  'CompressionStream DecompressionStream XMLSerializer Readability JSZip jsPDF PDFLib RelativeTimeFormat ' +
  'ReadableStream WritableStream TransformStream ' +
  'alert atob btoa blur close confirm fetch focus open print prompt queueMicrotask structuredClone ' +
  'decodeURI decodeURIComponent encodeURI encodeURIComponent escape unescape isFinite isNaN parseFloat parseInt ' +
  'createImageBitmap importScripts postMessage ' +
  'clearInterval clearTimeout setInterval setTimeout requestAnimationFrame cancelAnimationFrame requestIdleCallback ' +
  'getComputedStyle matchMedia scrollTo scroll scrollBy ' +
  'console document window navigator location history localStorage sessionStorage crypto performance customElements screen ' +
  'caches indexedDB self top parent frames opener event chrome browser ' +
  'DOMParser FormData Blob File FileReader Image Audio MutationObserver ResizeObserver IntersectionObserver ' +
  'PerformanceObserver TextEncoder TextDecoder AbortController AbortSignal URL URLSearchParams CustomEvent Event EventTarget ' +
  'MessageChannel MessagePort BroadcastChannel Worker WebSocket XMLHttpRequest Headers Request Response ' +
  'addEventListener removeEventListener dispatchEvent createElement createElementNS createTextNode createDocumentFragment ' +
  'getElementById querySelector querySelectorAll appendChild insertBefore removeChild replaceChild cloneNode closest matches ' +
  'contains getAttribute setAttribute removeAttribute hasAttribute dataset classList style innerHTML textContent append ' +
  'prepend remove attachShadow').split(/\s+/));

/* ------------------------------------------------------------------ *
 * Analyse
 * ------------------------------------------------------------------ */
function main() {
  const files = findJsFiles(ROOT, '');
  const fileCode = new Map();
  const fileDeclPos = new Map();     // file -> Set<Position der Namens-Token einer Deklaration>
  const qualDecls = new Set();       // "NS.member" = function ...
  const nsAssign = new Set();        // "NS.member" = <beliebig>
  const nsObjects = new Set();       // "NS.member" = { ... } oder [ ... ]
  const nsRootAlias = new Map();     // lokaler Alias -> window-Root (RMX, RMXLit, ...)
  const locals = new Set();          // const/let/var-Namen und Parameter

  for (const file of files) {
    const code = mask(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    fileCode.set(file, code);
    const pos = new Set(); fileDeclPos.set(file, pos);
    const markG = (m, g) => { const ind = m.indices && m.indices[g]; if (ind) pos.add(ind[0]); };
    const markQual = (m, qualName) => {
      let from = m.index;
      qualName.split('.').forEach(seg => { const at = m.input.indexOf(seg, from); if (at >= 0) { pos.add(at); from = at + seg.length; } });
    };
    let m; let re;
    re = /\b(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/dg; while ((m = re.exec(code))) markG(m, 1);
    re = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/dg;
    while ((m = re.exec(code))) markG(m, 1);
    re = /(?<![\w$])([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*=\s*(?:async\s*)?(?:function\b|\([^()]*\)\s*=>)/dg;
    while ((m = re.exec(code))) { if (m[1].includes('.')) { qualDecls.add(m[1]); markQual(m, m[1]); } else markG(m, 1); }
    re = /\b([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?(?:function\b|\([^()]*\)\s*=>)/dg; while ((m = re.exec(code))) markG(m, 1);
    re = /\bclass\s+([A-Za-z_$][\w$]*)/dg; while ((m = re.exec(code))) markG(m, 1);
    re = /(?<!function\s)(?<![\w$.])([A-Za-z_$][\w$]*)\s*\([^(){}]*\)\s*\{/dg; while ((m = re.exec(code))) { if (!KEYWORDS.has(m[1])) markG(m, 1); }
    re = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g; while ((m = re.exec(code))) locals.add(m[1]);
    re = /\(([^(){}]*)\)\s*(?:=>\s*\{|=>\s*[A-Za-z_$('"]|\{)/g;
    while ((m = re.exec(code))) m[1].split(',').forEach(a => { const nm = a.trim().split(/[=:]/)[0].replace(/^\.\.\./, '').trim(); if (/^[A-Za-z_$][\w$]*$/.test(nm)) locals.add(nm); });
    re = /\{([^{}]*)\}\s*=/g; while ((m = re.exec(code))) m[1].split(',').forEach(x => { const nm = (x.split(':')[1] || x).trim().replace(/=.*$/, '').trim(); if (/^[A-Za-z_$][\w$]*$/.test(nm)) locals.add(nm); });
    re = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\(?\s*(?:window\.)?([A-Za-z_$][\w$]*)\s*=/g;
    while ((m = re.exec(code))) nsRootAlias.set(m[1], m[2]);
    re = /\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g; while ((m = re.exec(code))) nsRootAlias.set(m[1], m[1]);
    re = /\b((?:window\.)?[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]+)+)\s*=(?!=)/g; while ((m = re.exec(code))) nsAssign.add(m[1]);
    re = /\b((?:window\.)?[A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]+)\s*=\s*[{\[]/g;
    while ((m = re.exec(code))) { nsObjects.add(m[1] + '.' + m[2]); nsAssign.add(m[1] + '.' + m[2]); }
  }

  const resolveRoot = (segs) => {
    if (segs[0] === 'window') return segs.length >= 2 ? [segs[1], segs.slice(2)] : null;
    if (nsRootAlias.has(segs[0])) return [nsRootAlias.get(segs[0]), segs.slice(1)];
    return null;
  };
  const rootMembers = new Set(); const rootObjects = new Set();
  for (const k of nsAssign) { const rr = resolveRoot(k.split('.')); if (rr) rootMembers.add(rr[0] + '.' + rr[1].join('.')); }
  for (const k of nsObjects) { const rr = resolveRoot(k.split('.')); if (rr) rootObjects.add(rr[0] + '.' + rr[1].join('.')); }

  // Deklarierte Namen (aus den markierten Positionen)
  const declNames = new Set();
  const declFileOf = new Map(); // name -> [file]
  for (const [file, pos] of fileDeclPos) {
    const code = fileCode.get(file);
    const reI = /\b[A-Za-z_$][\w$]*\b/g; let mm;
    while ((mm = reI.exec(code))) {
      if (pos.has(mm.index)) {
        declNames.add(mm[0]);
        if (!declFileOf.has(mm[0])) declFileOf.set(mm[0], new Set());
        declFileOf.get(mm[0]).add(file);
      }
    }
  }

  const all = [...fileCode.values()].join('\n');
  const counts = new Map(); const plainCalls = new Set(); const qualCallSet = new Set();
  let m2; let re2;
  re2 = /\b[A-Za-z_$][\w$]*\b/g; while ((m2 = re2.exec(all))) counts.set(m2[0], (counts.get(m2[0]) || 0) + 1);
  re2 = /(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g; while ((m2 = re2.exec(all))) plainCalls.add(m2[1]);
  re2 = /\b([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\.([A-Za-z_$][\w$]*)\s*\(/g; while ((m2 = re2.exec(all))) qualCallSet.add(m2[1] + '.' + m2[2]);

  // 1) Undefinierte Aufrufe
  const undefinedCalls = [];
  for (const c of plainCalls) {
    if (KEYWORDS.has(c) || BUILTINS.has(c) || locals.has(c) || declNames.has(c)) continue;
    undefinedCalls.push(c);
  }
  for (const c of qualCallSet) {
    const segs = c.split('.'); const member = segs.pop();
    if (segs[0] === 'this' || locals.has(segs[0]) || KEYWORDS.has(segs[0]) || BUILTINS.has(segs[0]) || BUILTINS.has(segs.join('.'))) continue;
    const rr = resolveRoot(segs);
    if (!rr) continue; // beliebiges lokales Objekt — Member nicht statisch prüfbar
    const objPath = rr[0] + '.' + rr[1].join('.');
    if (rootMembers.has(objPath) || rootObjects.has(objPath)) continue;
    undefinedCalls.push(c);
  }

  // 2) Ungenutzte Deklarationen
  const unused = [];
  for (const [file, pos] of fileDeclPos) {
    const code = fileCode.get(file);
    const reI = /\b[A-Za-z_$][\w$]*\b/g; let mm;
    const declUse = new Map();
    while ((mm = reI.exec(code))) if (pos.has(mm.index)) declUse.set(mm[0], (declUse.get(mm[0]) || 0) + 1);
    for (const [name, declN] of declUse) {
      if (KEYWORDS.has(name) || /^on[A-Za-z]/.test(name)) continue; // Event-Handler-Props
      const uses = (counts.get(name) || 0) - declN;
      if (uses <= 0) unused.push(name + '  (' + file + ')');
    }
  }
  for (const q of qualDecls) {
    if (q.includes('.prototype.') || /\.on\w+$/.test(q)) continue; // Prototypen-Methoden, Event-Handler
    const member = q.split('.').pop();
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const qualN = (all.match(new RegExp(esc, 'g')) || []).length;
    const memberUses = (counts.get(member) || 0) - qualN;
    if (qualN <= 1 && memberUses <= 0) unused.push(q + '  (' + (declFileOf.get(q) ? [...declFileOf.get(q)].join(',') : '?') + ')');
  }

  // 3) Report
  const totalDecl = declFileOf.size;
  console.log('\n=== Funktions-Nutzungsanalyse (tests/usage.js) ===');
  console.log('Dateien: ' + files.length + ', deklarierte Funktionen/Methoden: ' + totalDecl);
  const usedCount = totalDecl - unused.length;
  console.log('verwendet: ' + usedCount + ', ungenutzt: ' + unused.length + ', undefinierte Aufrufe: ' + undefinedCalls.length);
  if (unused.length) {
    console.log('\n--- deklariert, aber nirgends referenziert ---');
    unused.forEach(u => console.log('  ' + u));
  }
  if (undefinedCalls.length) {
    console.log('\n--- aufgerufen, aber nirgends deklariert (kein Global/Built-in) ---');
    undefinedCalls.forEach(u => console.log('  ' + u));
  }
  console.log('');
  if (unused.length || undefinedCalls.length) {
    console.error('usage: FEHLER — ' + unused.length + ' ungenutzte Deklaration(en), ' + undefinedCalls.length + ' undefinierte(r) Aufruf(e)');
    const all = unused.concat(undefinedCalls);
    console.log('::error title=usage: Funde (' + all.length + ')::' + all.slice(0, 60).join(' | ').replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'));
    process.exit(1);
  }
  console.log('usage: OK');
}

main();
