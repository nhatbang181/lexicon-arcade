#!/usr/bin/env node
/**
 * Codemod di trú phản hồi trực tiếp sang Juice Bus (`02-KIEN-TRUC-SKIN-ENGINE.md` §10).
 *
 * Quét `src/games/**` và `src/features/**` (bỏ qua test/fixtures), thay thế:
 *   playSfx / playFoley / sfxEngine.play / emit / clearFxCanvas / haptic / numberPop / screenPunch / celebrate
 * về `juice(...)`, bảo toàn tuyệt đối allowlist hệ thống (`BA-SK-20`):
 *   record_start, record_stop, recordStart, recordStop, countdownEnd, timeup.
 *
 * Dùng:
 *   node scripts/codemod/juice-migrate.mjs --dry
 *   node scripts/codemod/juice-migrate.mjs --apply
 *   node scripts/codemod/juice-migrate.mjs --dry --file V1DailyRun.tsx
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const TARGET_DIRS = ['src/games', 'src/features'];
const TODO_REPORT_PATH = path.join(ROOT, 'docs/skin-studio/bao-cao/CODEMOD-TODO.md');

const SYSTEM_ALLOWLIST = new Set([
  'record_start',
  'record_stop',
  'recordStart',
  'recordStop',
  'countdownEnd',
  'timeup',
]);

const SFX_EVENT_MAP = new Map([
  ['tap', 'ui.tap'],
  ['correct', 'answer.perfect'],
  ['wrong', 'answer.miss'],
  ['flip', 'card.flip'],
  ['page', 'card.flip'],
  ['streak', 'combo.milestone'],
  ['combo', 'combo.milestone'],
  ['highlight', 'answer.reveal'],
  ['reveal', 'answer.reveal'],
  ['tick', 'timer.warn'],
  ['sessionDone', 'session.end'],
  ['goal', 'session.end'],
  ['levelUp', 'level.up'],
  ['levelup', 'level.up'],
]);

const FOLEY_EVENT_MAP = new Map([
  ['keycap', 'ui.tap'],
  ['pageTurn', 'card.flip'],
]);

const HAPTIC_EVENT_MAP = new Map([
  ['tap', 'ui.tap'],
  ['correct', 'answer.perfect'],
  ['wrong', 'answer.miss'],
  ['streak', 'combo.milestone'],
  ['celebrate', 'combo.milestone'],
]);

const LEGACY_CLEANABLE_IMPORTS = new Set([
  'playSfx',
  'playFoley',
  'sfxEngine',
  'emit',
  'clearFxCanvas',
  'haptic',
  'numberPop',
  'screenPunch',
  'celebrate',
  'computeComboRate',
  'getComboAudioRate',
  'useFxTier',
]);

const GLOBAL_CLEANABLE_IMPORTS = new Set(['computeComboRate', 'getComboAudioRate']);

const SAFE_DEAD_LOCAL_NAMES = new Set([
  'rate',
  'comboRate',
  'streakRate',
  'emberCount',
  'count',
  'cx',
  'cy',
  'x',
  'y',
  'anchorX',
  'anchorY',
  'fxX',
  'fxY',
  'xpTarget',
  'comboX',
  'comboY',
  'tierCenterX',
  'tierPopX',
  'tierPopY',
  'burstX',
  'burstY',
  'leftFxX',
  'rightFxX',
  'topFxY',
  'popX',
  'xpPopX',
  'xpPopY',
  'clampedPopX',
  'playCardTop',
  'rect',
  'anchorRect',
  'xpRect',
  'isXpInTopBand',
  'xpPos',
  'comboPos',
  'hitStopDelay',
  'xp',
  'xpDelta',
  'xpGain',
  'nav',
  'did',
  'canTriggerHaptic',
  'pickVisibleRect',
  'hudEl',
]);

function parseArgs(argv = process.argv.slice(2)) {
  const out = { dry: false, apply: false, file: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry') out.dry = true;
    else if (a === '--apply') out.apply = true;
    else if (a === '--file' && argv[i + 1]) {
      out.file = argv[i + 1];
      i += 1;
    }
  }
  if (!out.dry && !out.apply) out.dry = true;
  return out;
}

function isTestFile(rel) {
  return (
    /(?:\.|\/)(?:test|spec)\.[cm]?[jt]sx?$/.test(rel) ||
    rel.includes('__tests__/') ||
    /\/fixtures?\//.test(rel)
  );
}

function walkFiles(relDir) {
  const full = path.join(ROOT, relDir);
  if (!fs.existsSync(full)) return [];
  const out = [];
  const stack = [full];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const next = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        stack.push(next);
      } else {
        const rel = path.relative(ROOT, next).replace(/\\/g, '/');
        if (/\.tsx?$/.test(rel) && !isTestFile(rel)) out.push(rel);
      }
    }
  }
  return out.sort();
}

function parseSource(relPath, text) {
  return ts.createSourceFile(
    relPath,
    text,
    ts.ScriptTarget.Latest,
    true,
    relPath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function lineOf(sf, pos) {
  return sf.getLineAndCharacterOfPosition(pos).line + 1;
}

function getStringLiteralValue(node) {
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  return null;
}

function getCalleeKind(callExpr) {
  const expr = callExpr.expression;
  if (ts.isIdentifier(expr)) {
    const name = expr.text;
    if (
      name === 'playSfx' ||
      name === 'playFoley' ||
      name === 'emit' ||
      name === 'clearFxCanvas' ||
      name === 'haptic' ||
      name === 'numberPop' ||
      name === 'screenPunch' ||
      name === 'celebrate'
    ) {
      return name;
    }
    return null;
  }
  if (ts.isPropertyAccessExpression(expr)) {
    const prop = expr.name.text;
    const objText = expr.expression.getText();
    if (objText === 'sfxEngine' && prop === 'play') return 'sfxEngine.play';
    if (
      prop === 'emit' ||
      prop === 'clearFxCanvas' ||
      prop === 'haptic' ||
      prop === 'numberPop' ||
      prop === 'screenPunch' ||
      prop === 'celebrate'
    ) {
      return prop;
    }
  }
  return null;
}

function isAllowlistedCall(callExpr, kind) {
  if (kind !== 'playSfx' && kind !== 'playFoley' && kind !== 'sfxEngine.play') return false;
  const arg0 = callExpr.arguments[0];
  if (!arg0) return false;
  const lit = getStringLiteralValue(arg0);
  if (lit !== null) return SYSTEM_ALLOWLIST.has(lit);
  const txt = arg0.getText();
  for (const cue of SYSTEM_ALLOWLIST) {
    if (txt.includes(`'${cue}'`) || txt.includes(`"${cue}"`) || txt.includes(`\`${cue}\``)) {
      return true;
    }
  }
  return false;
}

function mapEventExpression(arg0, mapTable) {
  const lit = getStringLiteralValue(arg0);
  if (lit !== null) {
    const mapped = mapTable.get(lit);
    return mapped ? `'${mapped}'` : null;
  }
  if (ts.isConditionalExpression(arg0)) {
    const tMapped = mapEventExpression(arg0.whenTrue, mapTable);
    const fMapped = mapEventExpression(arg0.whenFalse, mapTable);
    if (tMapped && fMapped) {
      return `${arg0.condition.getText()} ? ${tMapped} : ${fMapped}`;
    }
  }
  return null;
}

function readObjectProp(objLiteral, propName) {
  if (!objLiteral || !ts.isObjectLiteralExpression(objLiteral)) return null;
  for (const prop of objLiteral.properties) {
    if (ts.isPropertyAssignment(prop)) {
      const name = ts.isIdentifier(prop.name)
        ? prop.name.text
        : ts.isStringLiteral(prop.name)
          ? prop.name.text
          : null;
      if (name === propName) return prop.initializer;
    } else if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === propName) {
      return prop.name;
    }
  }
  return null;
}

function extractPointFromOpts(optsNode) {
  const xNode = readObjectProp(optsNode, 'x');
  const yNode = readObjectProp(optsNode, 'y');
  if (!xNode || !yNode) return null;
  const xTxt = xNode.getText();
  const yTxt = yNode.getText();
  return xTxt === 'x' && yTxt === 'y' ? '{ x, y }' : `{ x: ${xTxt}, y: ${yTxt} }`;
}

function extractComboFromCall(callExpr, enclosingStmts) {
  const arg0 = callExpr.arguments[0];
  const arg1 = callExpr.arguments[1];

  // From ternary condition: `next.combo >= 3 ? 'streak' : 'correct'`
  if (arg0 && ts.isConditionalExpression(arg0) && ts.isBinaryExpression(arg0.condition)) {
    const leftTxt = arg0.condition.left.getText();
    if (/\b(?:combo|streak)\b/i.test(leftTxt)) {
      return leftTxt;
    }
  }

  // From rate: computeComboRate(expr) or getComboAudioRate(expr)
  const rateInit = readObjectProp(arg1, 'rate');
  if (rateInit && ts.isCallExpression(rateInit)) {
    const fnName = rateInit.expression.getText();
    if ((fnName === 'computeComboRate' || fnName === 'getComboAudioRate') && rateInit.arguments[0]) {
      return rateInit.arguments[0].getText();
    }
  }

  // From rate: rateVar where `const rateVar = computeComboRate(expr)` in same block
  if (rateInit && ts.isIdentifier(rateInit) && Array.isArray(enclosingStmts)) {
    const targetName = rateInit.text;
    for (const stmt of enclosingStmts) {
      if (!ts.isVariableStatement(stmt)) continue;
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.name.text === targetName && decl.initializer && ts.isCallExpression(decl.initializer)) {
          const fnName = decl.initializer.expression.getText();
          if (
            (fnName === 'computeComboRate' ||
              fnName === 'getComboAudioRate' ||
              fnName === 'getStreakMilestoneRate') &&
            decl.initializer.arguments[0]
          ) {
            return decl.initializer.arguments[0].getText();
          }
        }
      }
    }
  }

  return null;
}

function buildJuiceCall(eventExpr, ctxParts) {
  const entries = [];
  if (ctxParts.anchor) entries.push(`anchor: ${ctxParts.anchor}`);
  if (ctxParts.combo) entries.push(`combo: ${ctxParts.combo}`);
  if (ctxParts.label) entries.push(`label: ${ctxParts.label}`);
  if (ctxParts.point) entries.push(`point: ${ctxParts.point}`);
  if (entries.length === 0) return `juice(${eventExpr})`;
  return `juice(${eventExpr}, { ${entries.join(', ')} })`;
}

function findEnclosingStatement(node) {
  let cur = node;
  while (cur) {
    if (
      ts.isExpressionStatement(cur) ||
      ts.isVariableStatement(cur) ||
      ts.isReturnStatement(cur)
    ) {
      return cur;
    }
    cur = cur.parent;
  }
  return null;
}

function getFullStatementRemovalRange(sf, stmt) {
  const text = sf.text;
  let start = stmt.getStart(sf);
  let end = stmt.getEnd();
  // Extend backwards to include leading indentation on the same line
  let lineStart = start;
  while (lineStart > 0 && (text[lineStart - 1] === ' ' || text[lineStart - 1] === '\t')) {
    lineStart -= 1;
  }
  // If statement is alone on its lines, consume trailing newline too
  let lineEnd = end;
  while (lineEnd < text.length && (text[lineEnd] === ' ' || text[lineEnd] === '\t')) {
    lineEnd += 1;
  }
  if (lineStart === 0 || text[lineStart - 1] === '\n' || text[lineStart - 1] === '\r') {
    if (text[lineEnd] === '\r' && text[lineEnd + 1] === '\n') {
      return { start: lineStart, end: lineEnd + 2 };
    }
    if (text[lineEnd] === '\n') {
      return { start: lineStart, end: lineEnd + 1 };
    }
  }
  return { start, end };
}

function applyEdits(text, edits) {
  if (edits.length === 0) return text;
  // Sort by start desc; reject overlaps defensively
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  const filtered = [];
  let minStart = Infinity;
  for (const e of sorted) {
    if (e.end <= minStart) {
      filtered.push(e);
      minStart = e.start;
    }
  }
  let out = text;
  for (const e of filtered) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

function statementContainsOnlyFeedbackCall(stmt) {
  if (ts.isExpressionStatement(stmt)) {
    const expr = stmt.expression;
    if (ts.isCallExpression(expr)) {
      const kind = getCalleeKind(expr);
      if (kind && !isAllowlistedCall(expr, kind)) return { call: expr, kind };
    }
    // void celebrate(...).then(...)
    if (ts.isVoidExpression(expr) && ts.isCallExpression(expr.expression)) {
      let inner = expr.expression;
      while (ts.isCallExpression(inner) && ts.isPropertyAccessExpression(inner.expression)) {
        const sub = inner.expression.expression;
        if (ts.isCallExpression(sub)) {
          const kind = getCalleeKind(sub);
          if (kind === 'celebrate') return { call: sub, kind };
        }
        inner = sub;
      }
    }
    // void import('../../design/fx').then((m) => m.clearFxCanvas()).catch(...)
    if (ts.isVoidExpression(expr) && expr.getText().includes('.clearFxCanvas()')) {
      return { call: null, kind: 'clearFxCanvas' };
    }
  }
  // const did = await fxMod.celebrate(...)
  if (ts.isVariableStatement(stmt) && stmt.declarationList.declarations.length === 1) {
    const decl = stmt.declarationList.declarations[0];
    if (decl.initializer && ts.isAwaitExpression(decl.initializer) && ts.isCallExpression(decl.initializer.expression)) {
      const kind = getCalleeKind(decl.initializer.expression);
      if (kind === 'celebrate') {
        return { call: decl.initializer.expression, kind, assignedVar: ts.isIdentifier(decl.name) ? decl.name.text : null };
      }
    }
  }
  return null;
}

function isSimpleFeedbackIfWrapper(stmt) {
  if (!ts.isIfStatement(stmt) || stmt.elseStatement) return null;
  const body = stmt.thenStatement;
  if (ts.isBlock(body)) {
    if (body.statements.length === 1) {
      const inner = statementContainsOnlyFeedbackCall(body.statements[0]);
      if (inner) return { ...inner, wrapperStmt: stmt };
    }
  } else {
    const inner = statementContainsOnlyFeedbackCall(body);
    if (inner) return { ...inner, wrapperStmt: stmt };
  }
  return null;
}

function getStatementsList(node) {
  if (ts.isBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node) || ts.isSourceFile(node)) {
    return node.statements;
  }
  return null;
}

function hasPrimaryCallInAncestorsOrBlock(node, primaryContainers) {
  let cur = node.parent;
  while (cur) {
    if (primaryContainers.has(cur)) return true;
    // Stop at function boundaries EXCEPT small inline callbacks like scheduleFx/setTimeout/requestAnimationFrame
    if (ts.isArrowFunction(cur) || ts.isFunctionExpression(cur)) {
      const p = cur.parent;
      const isInlineSchedule =
        p &&
        ts.isCallExpression(p) &&
        /^(?:scheduleFx|scheduleEffects|setTimeout|window\.setTimeout|requestAnimationFrame|window\.requestAnimationFrame)$/.test(
          p.expression.getText(),
        );
      if (!isInlineSchedule) break;
    }
    if (ts.isFunctionDeclaration(cur) || ts.isMethodDeclaration(cur)) break;
    cur = cur.parent;
  }
  return false;
}

function pass1TransformCalls(relPath, text) {
  const sf = parseSource(relPath, text);
  const edits = [];
  const changes = [];
  const todos = [];
  let allowlisted = 0;

  // Step 1A: collect all direct feedback calls and identify blocks/branches with primary calls
  const allCalls = [];
  const primaryContainers = new Set();
  const primaryByBlock = new Map(); // block -> array of primary call records

  function markContainerAndBranch(stmt) {
    if (!stmt.parent) return;
    primaryContainers.add(stmt.parent);
    if (ts.isBlock(stmt.parent)) {
      const gp = stmt.parent.parent;
      // If inside `if (...) { playSfx(...) } else { playSfx(...) }`, mark the enclosing block of the `if` too
      if (gp && ts.isIfStatement(gp) && gp.parent) {
        primaryContainers.add(gp.parent);
      }
      // If inside `scheduleFx(..., () => { ... })` or local arrow helper, mark enclosing block too
      if (gp && (ts.isArrowFunction(gp) || ts.isFunctionExpression(gp))) {
        let anc = gp.parent;
        while (anc) {
          if (ts.isBlock(anc)) {
            primaryContainers.add(anc);
            break;
          }
          anc = anc.parent;
        }
      }
    }
  }

  function scan(node) {
    if (ts.isCallExpression(node)) {
      const kind = getCalleeKind(node);
      if (kind) {
        if (isAllowlistedCall(node, kind)) {
          allowlisted += 1;
        } else {
          const rec = {
            call: node,
            kind,
            line: lineOf(sf, node.getStart(sf)),
            stmt: findEnclosingStatement(node),
          };
          allCalls.push(rec);
          if (kind === 'playSfx' || kind === 'playFoley' || kind === 'sfxEngine.play') {
            if (rec.stmt && rec.stmt.parent) {
              const list = primaryByBlock.get(rec.stmt.parent) ?? [];
              list.push(rec);
              primaryByBlock.set(rec.stmt.parent, list);
              markContainerAndBranch(rec.stmt);
            }
          } else if (kind === 'screenPunch' && rec.stmt) {
            markContainerAndBranch(rec.stmt);
          }
        }
      }
    }
    ts.forEachChild(node, scan);
  }
  scan(sf);

  if (allCalls.length === 0) {
    return { text, changes, todos, allowlisted, modified: false };
  }

  // Track which statements are consumed (folded into a primary call or deleted)
  const consumedStmts = new Set();
  const extraCtxByPrimary = new Map(); // primaryCall -> { anchor?, combo?, label?, point? }
  const removedAssignedVars = new Set();

  // Step 1B: for each block containing primary calls, fold adjacent companions (`screenPunch`, `emit`, `numberPop`, `haptic`, `celebrate`)
  for (const [container, primaries] of primaryByBlock.entries()) {
    const stmts = getStatementsList(container);
    if (!stmts) continue;

    // Pair companion statements in the same block with the closest primary call
    const findNearestPrimary = (stmtIdx) => {
      let best = null;
      let bestDist = Infinity;
      for (const p of primaries) {
        const pIdx = stmts.indexOf(p.stmt);
        if (pIdx < 0) continue;
        const dist = Math.abs(pIdx - stmtIdx);
        if (dist < bestDist) {
          bestDist = dist;
          best = p;
        }
      }
      return best;
    };

    stmts.forEach((stmt, idx) => {
      const direct = statementContainsOnlyFeedbackCall(stmt);
      const wrapped = !direct ? isSimpleFeedbackIfWrapper(stmt) : null;
      const info = direct ?? wrapped;
      if (!info) return;
      const { call, kind } = info;
      if (kind === 'playSfx' || kind === 'playFoley' || kind === 'sfxEngine.play') return;

      const primary = findNearestPrimary(idx);
      if (!primary) return;
      const ctx = extraCtxByPrimary.get(primary.call) ?? {};
      extraCtxByPrimary.set(primary.call, ctx);

      if (kind === 'screenPunch' && call) {
        const modeNode = readObjectProp(call.arguments[1], 'mode');
        const modeVal = getStringLiteralValue(modeNode);
        if (modeVal === 'boss') {
          // Keep as dedicated `juice('boss.hit', { anchor })`
          return;
        }
        const anchorNode = call.arguments[0];
        if (anchorNode && !ctx.anchor) {
          ctx.anchor = anchorNode.getText();
        }
        consumedStmts.add(stmt);
        changes.push(`L${lineOf(sf, stmt.getStart(sf))}: fold screenPunch(${modeVal ?? 'default'}) into sibling juice()`);
        return;
      }

      if (kind === 'emit' && call) {
        const particleKind = getStringLiteralValue(call.arguments[0]);
        if (particleKind === 'smoke') {
          // Smoke = combo.break (keep as its own event!)
          return;
        }
        // Only fold point when unconditional sibling (not inside an `if`)
        if (!wrapped && !ctx.point) {
          const pt = extractPointFromOpts(call.arguments[1]);
          if (pt) ctx.point = pt;
        }
        consumedStmts.add(stmt);
        changes.push(`L${lineOf(sf, stmt.getStart(sf))}: merge emit('${particleKind ?? '?'}') into sibling juice()`);
        return;
      }

      if (kind === 'numberPop' && call) {
        if (!wrapped) {
          const labelNode = call.arguments[0];
          if (labelNode && !ctx.label) {
            ctx.label = labelNode.getText();
          }
          if (!ctx.point) {
            const pt = extractPointFromOpts(call.arguments[1]);
            if (pt) ctx.point = pt;
          }
        }
        consumedStmts.add(stmt);
        changes.push(`L${lineOf(sf, stmt.getStart(sf))}: merge numberPop() into sibling juice()`);
        return;
      }

      if (kind === 'haptic') {
        consumedStmts.add(stmt);
        changes.push(`L${lineOf(sf, stmt.getStart(sf))}: remove redundant haptic() (covered by juice)`);
        return;
      }

      if (kind === 'celebrate') {
        consumedStmts.add(stmt);
        if (info.assignedVar) removedAssignedVars.add(info.assignedVar);
        changes.push(`L${lineOf(sf, stmt.getStart(sf))}: remove redundant celebrate() (covered by juice)`);
      }
    });
  }

  // Step 1C: check for `if (did) usedConfettiRef.current = true;` right after removed `const did = await fxMod.celebrate(...)`
  if (removedAssignedVars.size > 0) {
    function scanDidIf(node) {
      if (ts.isIfStatement(node) && !node.elseStatement && ts.isIdentifier(node.expression) && removedAssignedVars.has(node.expression.text)) {
        consumedStmts.add(node);
        changes.push(`L${lineOf(sf, node.getStart(sf))}: remove follow-up branch for removed celebrate() result '${node.expression.text}'`);
      }
      ts.forEachChild(node, scanDidIf);
    }
    scanDidIf(sf);
  }

  // Step 1D: emit edits for consumed statements
  for (const stmt of consumedStmts) {
    const range = getFullStatementRemovalRange(sf, stmt);
    edits.push({ start: range.start, end: range.end, text: '' });
  }

  // Step 1E: emit edits for all non-consumed calls
  for (const rec of allCalls) {
    const { call, kind, line, stmt } = rec;
    if (stmt && consumedStmts.has(stmt)) continue;
    // Also skip if an ancestor statement (like an `if` wrapper) was consumed
    let anc = call.parent;
    let skip = false;
    while (anc) {
      if (consumedStmts.has(anc)) {
        skip = true;
        break;
      }
      anc = anc.parent;
    }
    if (skip) continue;

    // 1. Primary calls: playSfx / playFoley / sfxEngine.play
    if (kind === 'playSfx' || kind === 'playFoley' || kind === 'sfxEngine.play') {
      const table = kind === 'playFoley' ? FOLEY_EVENT_MAP : SFX_EVENT_MAP;
      const mapped = mapEventExpression(call.arguments[0], table);
      if (!mapped) {
        todos.push({
          file: relPath,
          line,
          category: 'unmapped',
          detail: `Không suy luận được sự kiện tự động từ \`${call.getText().slice(0, 80)}\``,
        });
        continue;
      }
      const enclosingStmts = stmt && stmt.parent ? getStatementsList(stmt.parent) : null;
      const ctx = { ...(extraCtxByPrimary.get(call) ?? {}) };
      const combo = extractComboFromCall(call, enclosingStmts);
      if (combo && !ctx.combo) ctx.combo = combo;

      const replacement = buildJuiceCall(mapped, ctx);
      edits.push({ start: call.getStart(sf), end: call.getEnd(), text: replacement });
      changes.push(`L${line}: ${kind}(...) -> ${replacement}`);

      // Record Chặng 4 `reportAnswer` upgrade candidates
      if (mapped.includes("'answer.perfect'") || mapped.includes("'answer.miss'")) {
        todos.push({
          file: relPath,
          line,
          category: 'reportAnswer',
          detail: `Chuyển \`${replacement}\` sang \`reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })\` khi nối Judgement 5 bậc ở Chặng 4`,
        });
      }
      if (mapped.includes("'timer.warn'") && call.getText().includes('rate:')) {
        todos.push({
          file: relPath,
          line,
          category: 'refinement',
          detail: `Kiểm tra \`${replacement}\` (nguyên gốc \`playSfx('tick', { rate })\` dùng cho nhịp đếm sao/đoạn — có thể tinh chỉnh sang \`juice('score.tick')\` ở Chặng 4)`,
        });
      }
      continue;
    }

    // 2. screenPunch
    if (kind === 'screenPunch') {
      const anchorNode = call.arguments[0];
      const modeNode = readObjectProp(call.arguments[1], 'mode');
      const modeVal = getStringLiteralValue(modeNode);
      const anchorText = anchorNode ? anchorNode.getText() : null;
      if (modeVal === 'levelup' && stmt && primaryContainers.has(stmt.parent)) {
        const range = getFullStatementRemovalRange(sf, stmt);
        edits.push({ start: range.start, end: range.end, text: '' });
        changes.push(`L${line}: remove redundant screenPunch(levelup) inside combo.milestone branch`);
        continue;
      }
      let ev = "'answer.miss'";
      if (modeVal === 'boss') ev = "'boss.hit'";
      else if (modeVal === 'levelup') ev = "'combo.milestone'";
      const replacement = buildJuiceCall(ev, anchorText ? { anchor: anchorText } : {});
      edits.push({ start: call.getStart(sf), end: call.getEnd(), text: replacement });
      changes.push(`L${line}: screenPunch(${modeVal ?? 'default'}) -> ${replacement}`);
      if (modeVal !== 'boss') {
        todos.push({
          file: relPath,
          line,
          category: 'dedup',
          detail: `Hàm helper gọi \`${replacement}\` tách khỏi caller — ở Chặng 4 gom \`anchor\` trực tiếp vào \`reportAnswer()\` để tránh bắn đôi`,
        });
      }
      continue;
    }

    // 3. emit
    if (kind === 'emit') {
      const particleKind = getStringLiteralValue(call.arguments[0]);
      const pt = extractPointFromOpts(call.arguments[1]);
      if (particleKind === 'smoke') {
        const replacement = buildJuiceCall("'combo.break'", pt ? { point: pt } : {});
        edits.push({ start: call.getStart(sf), end: call.getEnd(), text: replacement });
        changes.push(`L${line}: emit('smoke') -> ${replacement}`);
        continue;
      }
      if (stmt && hasPrimaryCallInAncestorsOrBlock(stmt, primaryContainers)) {
        const range = getFullStatementRemovalRange(sf, stmt);
        edits.push({ start: range.start, end: range.end, text: '' });
        changes.push(`L${line}: remove redundant emit('${particleKind ?? '?'}') inside primary juice branch`);
        continue;
      }
      // Standalone emit (e.g. V2CollocationForge triggerSparks helper)
      let enclosingFn = call.parent;
      let hasComboParam = false;
      while (enclosingFn) {
        if (ts.isArrowFunction(enclosingFn) || ts.isFunctionExpression(enclosingFn) || ts.isFunctionDeclaration(enclosingFn)) {
          hasComboParam = enclosingFn.parameters.some((p) => ts.isIdentifier(p.name) && p.name.text === 'combo');
          break;
        }
        enclosingFn = enclosingFn.parent;
      }
      const replacement = buildJuiceCall("'score.tick'", {
        combo: hasComboParam ? 'combo' : undefined,
        point: pt ?? undefined,
      });
      edits.push({ start: call.getStart(sf), end: call.getEnd(), text: replacement });
      changes.push(`L${line}: standalone emit('${particleKind ?? '?'}') -> ${replacement}`);
      todos.push({
        file: relPath,
        line,
        category: 'dedup',
        detail: `Helper phát hạt lẻ \`${replacement}\` (nguyên gốc \`emit('${particleKind ?? ''}')\`) — gom vào \`reportAnswer()\` tại caller ở Chặng 4`,
      });
      continue;
    }

    // 4. numberPop
    if (kind === 'numberPop') {
      if (stmt && hasPrimaryCallInAncestorsOrBlock(stmt, primaryContainers)) {
        const range = getFullStatementRemovalRange(sf, stmt);
        edits.push({ start: range.start, end: range.end, text: '' });
        changes.push(`L${line}: remove redundant numberPop() inside primary juice branch`);
        continue;
      }
      const labelNode = call.arguments[0];
      const pt = extractPointFromOpts(call.arguments[1]);
      const replacement = buildJuiceCall("'score.tick'", {
        label: labelNode ? labelNode.getText() : undefined,
        point: pt ?? undefined,
      });
      edits.push({ start: call.getStart(sf), end: call.getEnd(), text: replacement });
      changes.push(`L${line}: standalone numberPop() -> ${replacement}`);
      todos.push({
        file: relPath,
        line,
        category: 'dedup',
        detail: `\`numberPop\` lẻ chuyển tạm thành \`${replacement}\` — kiểm tra nhãn +XP/mốc ở Chặng 4`,
      });
      continue;
    }

    // 5. haptic
    if (kind === 'haptic') {
      const hapticKind = getStringLiteralValue(call.arguments[0]);
      // Special case: standalone `haptic('celebrate')` inside a milestone branch (e.g., R1TfngJudge `if (newCount >= 5)`)
      const isMilestoneHaptic = hapticKind === 'celebrate' || hapticKind === 'streak';
      const inPrimary = stmt && hasPrimaryCallInAncestorsOrBlock(stmt, primaryContainers);
      if (inPrimary && !isMilestoneHaptic) {
        const range = getFullStatementRemovalRange(sf, stmt);
        edits.push({ start: range.start, end: range.end, text: '' });
        changes.push(`L${line}: remove redundant haptic('${hapticKind ?? '?'}') inside primary juice branch`);
        continue;
      }
      const mapped = mapEventExpression(call.arguments[0], HAPTIC_EVENT_MAP) ?? "'ui.tap'";
      const replacement = buildJuiceCall(mapped, {});
      edits.push({ start: call.getStart(sf), end: call.getEnd(), text: replacement });
      changes.push(`L${line}: standalone haptic(${call.arguments[0]?.getText() ?? ''}) -> ${replacement}`);
      continue;
    }

    // 6. celebrate
    if (kind === 'celebrate') {
      const celKind = getStringLiteralValue(call.arguments[0]);
      const ev = celKind === 'bandUp' ? "'level.up'" : "'session.end'";
      const replacement = buildJuiceCall(ev, {});
      edits.push({ start: call.getStart(sf), end: call.getEnd(), text: replacement });
      changes.push(`L${line}: celebrate('${celKind ?? ''}') -> ${replacement}`);
      continue;
    }

    // 7. clearFxCanvas
    if (kind === 'clearFxCanvas') {
      // Check if it's inside `if (...) { void import('../../design/fx').then((m) => m.clearFxCanvas())... }`
      let targetStmt = stmt;
      if (targetStmt && targetStmt.parent && ts.isBlock(targetStmt.parent) && targetStmt.parent.statements.length === 1) {
        const gp = targetStmt.parent.parent;
        if (gp && ts.isIfStatement(gp) && !gp.elseStatement) {
          targetStmt = gp;
        }
      }
      // Also handle `.then((m) => m.clearFxCanvas())` inside an enclosing ExpressionStatement
      let cur = call;
      while (cur && !ts.isExpressionStatement(cur)) cur = cur.parent;
      if (cur && cur.getText().includes("import('../../design/fx')")) {
        targetStmt = cur;
        if (cur.parent && ts.isBlock(cur.parent) && cur.parent.statements.length === 1 && ts.isIfStatement(cur.parent.parent)) {
          targetStmt = cur.parent.parent;
        }
      }
      if (targetStmt) {
        const range = getFullStatementRemovalRange(sf, targetStmt);
        edits.push({ start: range.start, end: range.end, text: '' });
        changes.push(`L${line}: remove clearFxCanvas() (Juice Bus manages canvas lifecycle)`);
        todos.push({
          file: relPath,
          line,
          category: 'cleanup',
          detail: `Đã gỡ \`clearFxCanvas()\` trực tiếp — đảm bảo \`execute.ts\` (r-s3a) dọn hạt khi đổi route/unmount`,
        });
      }
    }
  }

  const nextText = applyEdits(text, edits);
  return { text: nextText, changes, todos, allowlisted, modified: nextText !== text };
}

function countIdentifierRefs(sf, scopeNode, targetName, excludeDeclNode) {
  let count = 0;
  function visit(node) {
    if (node === excludeDeclNode) return;
    if (ts.isIdentifier(node) && node.text === targetName) {
      const parent = node.parent;
      // Ignore property access member name (`obj.x` is NOT a reference to local `x`)
      if (ts.isPropertyAccessExpression(parent) && parent.name === node) return;
      // Ignore object literal property key (`{ x: 1 }` is NOT a reference to local `x`, whereas `{ x }` shorthand IS!)
      if (ts.isPropertyAssignment(parent) && parent.name === node) return;
      // Ignore import/export specifiers and type property signatures
      if (ts.isImportSpecifier(parent) || ts.isPropertySignature(parent) || ts.isBindingElement(parent) && parent.propertyName === node) {
        return;
      }
      // Ignore parameter declaration name itself
      if (ts.isParameter(parent) && parent.name === node) return;
      // Ignore variable declaration name itself
      if (ts.isVariableDeclaration(parent) && parent.name === node) return;
      // Ignore function declaration name itself
      if (ts.isFunctionDeclaration(parent) && parent.name === node) return;
      count += 1;
    }
    ts.forEachChild(node, visit);
  }
  visit(scopeNode);
  return count;
}

function isLegacyDynamicImportStmt(stmt) {
  if (!ts.isVariableStatement(stmt) || stmt.declarationList.declarations.length !== 1) return false;
  const decl = stmt.declarationList.declarations[0];
  if (!decl.initializer || !ts.isAwaitExpression(decl.initializer)) return false;
  const awaited = decl.initializer.expression;
  if (!ts.isCallExpression(awaited) || awaited.expression.getText() !== 'Promise.all') return false;
  const txt = awaited.getText();
  return (
    txt.includes("import('../../core/audio/sfx')") &&
    txt.includes("import('../../design/fx')")
  );
}

function isEmptyScheduledFeedbackStmt(stmt) {
  if (!ts.isExpressionStatement(stmt)) return false;
  const expr = stmt.expression;
  if (!ts.isCallExpression(expr)) return false;
  const fnName = expr.expression.getText();
  if (!/^(?:window\.setTimeout|setTimeout|scheduleFx|scheduleEffects)$/.test(fnName)) return false;
  for (const arg of expr.arguments) {
    if ((ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) && ts.isBlock(arg.body) && arg.body.statements.length === 0) {
      return true;
    }
  }
  return false;
}

function pass2CleanupDeadWrappersAndLocals(relPath, text) {
  let current = text;
  const cleanupNotes = [];

  for (let round = 0; round < 6; round += 1) {
    const sf = parseSource(relPath, current);
    const edits = [];

    function visit(node) {
      // 1. Remove empty `if (...) { }` blocks left after removing emit/numberPop/haptic
      if (ts.isIfStatement(node) && !node.elseStatement && ts.isBlock(node.thenStatement) && node.thenStatement.statements.length === 0) {
        const range = getFullStatementRemovalRange(sf, node);
        edits.push({ start: range.start, end: range.end, text: '' });
        cleanupNotes.push(`L${lineOf(sf, node.getStart(sf))}: remove empty if-wrapper`);
        return;
      }

      // 2. Remove empty `window.setTimeout(() => {}, ...)` / `scheduleFx(..., () => {})`
      if (isEmptyScheduledFeedbackStmt(node)) {
        const range = getFullStatementRemovalRange(sf, node);
        edits.push({ start: range.start, end: range.end, text: '' });
        cleanupNotes.push(`L${lineOf(sf, node.getStart(sf))}: remove empty timer callback`);
        return;
      }

      // 3. Remove unused dynamic import `const [{ playSfx }, fxMod] = await Promise.all(...)`
      if (isLegacyDynamicImportStmt(node)) {
        const scope = node.parent;
        const playSfxRefs = countIdentifierRefs(sf, scope, 'playSfx', node);
        const fxModRefs = countIdentifierRefs(sf, scope, 'fxMod', node);
        if (playSfxRefs === 0 && fxModRefs === 0) {
          const range = getFullStatementRemovalRange(sf, node);
          edits.push({ start: range.start, end: range.end, text: '' });
          cleanupNotes.push(`L${lineOf(sf, node.getStart(sf))}: remove unused dynamic import of sfx/fx`);
          return;
        }
      }

      // 4. Remove unused file-local helper `function canTriggerHaptic()`
      if (ts.isFunctionDeclaration(node) && node.name && SAFE_DEAD_LOCAL_NAMES.has(node.name.text)) {
        const refs = countIdentifierRefs(sf, sf, node.name.text, node);
        if (refs === 0) {
          const range = getFullStatementRemovalRange(sf, node);
          edits.push({ start: range.start, end: range.end, text: '' });
          cleanupNotes.push(`L${lineOf(sf, node.getStart(sf))}: remove unused helper ${node.name.text}()`);
          return;
        }
      }

      // 5. Remove unused `const fx = useFxTier(...)` or feedback-only local variable declarations
      if (ts.isVariableStatement(node) && node.declarationList.declarations.length === 1) {
        const decl = node.declarationList.declarations[0];
        const isUnusedFxTier =
          ts.isIdentifier(decl.name) &&
          decl.name.text === 'fx' &&
          decl.initializer &&
          ts.isCallExpression(decl.initializer) &&
          decl.initializer.expression.getText() === 'useFxTier';
        if (ts.isIdentifier(decl.name) && (SAFE_DEAD_LOCAL_NAMES.has(decl.name.text) || isUnusedFxTier)) {
          const scope = node.parent;
          const refs = countIdentifierRefs(sf, scope, decl.name.text, decl);
          if (refs === 0) {
            const range = getFullStatementRemovalRange(sf, node);
            edits.push({ start: range.start, end: range.end, text: '' });
            cleanupNotes.push(`L${lineOf(sf, node.getStart(sf))}: remove unused feedback local '${decl.name.text}'`);
            return;
          }
        }
        // Destructured `const { fxX, fxY, xpTarget } = resolveFxAnchors();`
        if (ts.isObjectBindingPattern(decl.name) && decl.initializer?.getText() === 'resolveFxAnchors()') {
          const scope = node.parent;
          const usedElems = decl.name.elements.filter((el) => {
            const nm = ts.isIdentifier(el.name) ? el.name.text : null;
            return nm ? countIdentifierRefs(sf, scope, nm, decl) > 0 : true;
          });
          if (usedElems.length === 0) {
            const range = getFullStatementRemovalRange(sf, node);
            edits.push({ start: range.start, end: range.end, text: '' });
            cleanupNotes.push(`L${lineOf(sf, node.getStart(sf))}: remove unused resolveFxAnchors() destructuring`);
            return;
          }
          if (usedElems.length < decl.name.elements.length) {
            const keptText = `{ ${usedElems.map((el) => el.getText()).join(', ')} }`;
            edits.push({ start: decl.name.getStart(sf), end: decl.name.getEnd(), text: keptText });
            cleanupNotes.push(`L${lineOf(sf, node.getStart(sf))}: trim unused bindings in resolveFxAnchors()`);
            return;
          }
        }
      }

      // 6. Prefix now-unused `examMode` / `isExam` parameter (previously only forwarded to playSfx/haptic)
      if (
        (ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
        node.body
      ) {
        for (const param of node.parameters) {
          if (ts.isIdentifier(param.name) && (param.name.text === 'examMode' || param.name.text === 'isExam')) {
            const refs = countIdentifierRefs(sf, node.body, param.name.text, param);
            if (refs === 0) {
              edits.push({ start: param.name.getStart(sf), end: param.name.getEnd(), text: `_${param.name.text}` });
              cleanupNotes.push(`L${lineOf(sf, param.getStart(sf))}: prefix unused param '_${param.name.text}'`);
            }
          } else if (ts.isObjectBindingPattern(param.name)) {
            for (const el of param.name.elements) {
              if (!el.propertyName && ts.isIdentifier(el.name) && (el.name.text === 'examMode' || el.name.text === 'isExam')) {
                const refs = countIdentifierRefs(sf, node.body, el.name.text, el);
                if (refs === 0) {
                  const initPart = el.initializer ? ` = ${el.initializer.getText()}` : '';
                  edits.push({
                    start: el.getStart(sf),
                    end: el.getEnd(),
                    text: `${el.name.text}: _${el.name.text}${initPart}`,
                  });
                  cleanupNotes.push(`L${lineOf(sf, el.getStart(sf))}: prefix unused prop '${el.name.text}: _${el.name.text}'`);
                }
              }
            }
          }
        }
      }

      ts.forEachChild(node, visit);
    }
    visit(sf);

    if (edits.length === 0) break;
    current = applyEdits(current, edits);
  }

  return { text: current, cleanupNotes };
}

function pass3SyncImports(relPath, text) {
  const sf = parseSource(relPath, text);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const edits = [];
  const importNotes = [];

  // Count non-import references for any identifier
  const refCounts = new Map();
  function countAllRefs(node) {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isIdentifier(node)) {
      const parent = node.parent;
      if (ts.isPropertyAccessExpression(parent) && parent.name === node) return;
      if (ts.isPropertyAssignment(parent) && parent.name === node) return;
      if (ts.isPropertySignature(parent) && parent.name === node) return;
      refCounts.set(node.text, (refCounts.get(node.text) ?? 0) + 1);
    }
    ts.forEachChild(node, countAllRefs);
  }
  countAllRefs(sf);

  const needsJuice = (refCounts.get('juice') ?? 0) > 0;
  let alreadyImportsJuice = false;
  let lastImportEnd = 0;

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    lastImportEnd = stmt.getEnd();
    const specText = getStringLiteralValue(stmt.moduleSpecifier) ?? '';
    const clause = stmt.importClause;
    if (!clause) continue;

    if (/\/design\/juice(?:\/index)?$/.test(specText) && clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
      if (clause.namedBindings.elements.some((el) => el.name.text === 'juice')) {
        alreadyImportsJuice = true;
      }
    }

    // Only prune legacy feedback imports (plus combo-rate helpers from any module)
    const isLegacyModule =
      /\/core\/audio\/sfx$/.test(specText) ||
      /\/design\/fx(?:\/|$)/.test(specText) ||
      /\/core\/audio\/foley$/.test(specText);

    if (!clause.namedBindings || !ts.isNamedImports(clause.namedBindings)) continue;

    const elements = clause.namedBindings.elements;
    const kept = [];
    const removed = [];
    for (const el of elements) {
      const localName = el.name.text;
      const eligible = isLegacyModule
        ? LEGACY_CLEANABLE_IMPORTS.has(localName)
        : GLOBAL_CLEANABLE_IMPORTS.has(localName);
      if (eligible && (refCounts.get(localName) ?? 0) === 0) {
        removed.push(localName);
      } else {
        kept.push(el);
      }
    }

    if (removed.length === 0) continue;

    if (kept.length === 0 && !clause.name) {
      const range = getFullStatementRemovalRange(sf, stmt);
      edits.push({ start: range.start, end: range.end, text: '' });
      importNotes.push(`remove unused import { ${removed.join(', ')} } from '${specText}'`);
    } else {
      const keptText = kept.map((el) => el.getText(sf)).join(', ');
      edits.push({
        start: clause.namedBindings.getStart(sf),
        end: clause.namedBindings.getEnd(),
        text: `{ ${keptText} }`,
      });
      importNotes.push(`prune { ${removed.join(', ')} } from '${specText}'`);
    }
  }

  let out = applyEdits(text, edits);

  if (needsJuice && !alreadyImportsJuice) {
    const sf2 = parseSource(relPath, out);
    let insertPos = 0;
    for (const stmt of sf2.statements) {
      if (ts.isImportDeclaration(stmt)) insertPos = stmt.getEnd();
    }
    const fromDir = path.dirname(path.join(ROOT, relPath));
    const juiceTarget = path.join(ROOT, 'src/design/juice');
    let relImport = path.relative(fromDir, juiceTarget).replace(/\\/g, '/');
    if (!relImport.startsWith('.')) relImport = `./${relImport}`;
    const importLine = `import { juice } from '${relImport}';`;
    if (insertPos > 0) {
      out = out.slice(0, insertPos) + eol + importLine + out.slice(insertPos);
    } else {
      out = importLine + eol + out;
    }
    importNotes.push(`add ${importLine}`);
  }

  return { text: out, importNotes };
}

function buildTodoMarkdown(allTodos, summary) {
  const lines = [
    '# CODEMOD-TODO · Di trú Juice Bus sang `reportAnswer()` & tinh chỉnh Chặng 4 (`r-s4-*`)',
    '',
    `> Sinh tự động bởi \`scripts/codemod/juice-migrate.mjs\` · Đã chuyển **${summary.totalChanges}** dòng phản hồi trên **${summary.modifiedFiles}** file (bảo toàn **${summary.allowlisted}** lời gọi thuộc allowlist hệ thống \`BA-SK-20\`).`,
    '',
    '## 1. Hạng mục nối `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` ở Chặng 4',
    '',
    'Codemod đã gom toàn bộ lời gọi phản hồi trực tiếp về `juice(...)` mà **không đụng logic game** để giữ diff sạch. Ở Chặng 4 (`r-s4-*`), khi di trú từng game sang bề mặt nóng (`ChoiceCard`/`GameCard`), worker nâng cấp các điểm chấm đáp án dưới đây sang `reportAnswer(...)` để kích hoạt đủ 5 bậc Judgement (`PERFECT / GREAT / GOOD / NEAR / MISS`):',
    '',
  ];

  const byCategory = {
    reportAnswer: [],
    dedup: [],
    refinement: [],
    cleanup: [],
    unmapped: [],
  };
  for (const t of allTodos) {
    (byCategory[t.category] ?? byCategory.refinement).push(t);
  }

  for (const t of byCategory.reportAnswer) {
    lines.push(`- \`${t.file}:${t.line}\` — ${t.detail}`);
  }

  lines.push(
    '',
    '## 2. Helper tách rời & tinh chỉnh sự kiện ngữ nghĩa (Chặng 4)',
    '',
  );
  for (const t of [...byCategory.dedup, ...byCategory.refinement]) {
    lines.push(`- \`${t.file}:${t.line}\` — ${t.detail}`);
  }

  if (byCategory.cleanup.length > 0) {
    lines.push(
      '',
      '## 3. Dọn canvas khi unmount (xác minh ở `r-s3a` / `execute.ts`)',
      '',
    );
    for (const t of byCategory.cleanup) {
      lines.push(`- \`${t.file}:${t.line}\` — ${t.detail}`);
    }
  }

  if (byCategory.unmapped.length > 0) {
    lines.push('', '## 4. Điểm chưa map tự động (cần xử lý tay)', '');
    for (const t of byCategory.unmapped) {
      lines.push(`- \`${t.file}:${t.line}\` — ${t.detail}`);
    }
  }

  lines.push('');
  return lines.join('\n');
}

function main() {
  const args = parseArgs();
  const files = TARGET_DIRS.flatMap((d) => walkFiles(d)).filter((rel) =>
    args.file ? rel.includes(args.file) : true,
  );

  let modifiedFiles = 0;
  let totalChanges = 0;
  let totalAllowlisted = 0;
  const allTodos = [];

  for (const rel of files) {
    const full = path.join(ROOT, rel);
    const original = fs.readFileSync(full, 'utf8');

    const p1 = pass1TransformCalls(rel, original);
    totalAllowlisted += p1.allowlisted;
    if (!p1.modified) continue;

    const p2 = pass2CleanupDeadWrappersAndLocals(rel, p1.text);
    const p3 = pass3SyncImports(rel, p2.text);

    if (p3.text === original) continue;

    modifiedFiles += 1;
    totalChanges += p1.changes.length;
    allTodos.push(...p1.todos);

    console.log(`\n[${args.apply ? 'APPLY' : 'DRY'}] ${rel} (${p1.changes.length} call changes, ${p2.cleanupNotes.length} cleanups, ${p3.importNotes.length} import edits)`);
    for (const c of p1.changes) console.log(`  - ${c}`);
    for (const c of p2.cleanupNotes) console.log(`  ~ ${c}`);
    for (const c of p3.importNotes) console.log(`  + ${c}`);

    if (args.apply) {
      fs.writeFileSync(full, p3.text, 'utf8');
    }
  }

  console.log(
    `\nSummary (${args.apply ? 'APPLY' : 'DRY'}): ${modifiedFiles} files, ${totalChanges} call migrations, ${totalAllowlisted} allowlisted calls preserved, ${allTodos.length} TODO notes.`,
  );

  if (args.apply && !args.file) {
    fs.mkdirSync(path.dirname(TODO_REPORT_PATH), { recursive: true });
    const md = buildTodoMarkdown(allTodos, {
      modifiedFiles,
      totalChanges,
      allowlisted: totalAllowlisted,
    });
    fs.writeFileSync(TODO_REPORT_PATH, md, 'utf8');
    console.log(`Wrote ${path.relative(ROOT, TODO_REPORT_PATH).replace(/\\/g, '/')}`);
  }
}

main();
