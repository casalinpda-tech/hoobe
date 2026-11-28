/* ============================================================
   象棋引擎 engine.js
   棋盤座標：索引 = 列*9 + 行，列 0 在最上方（黑方底線），列 9 在最下方（紅方底線）
   棋子編碼： type | (side<<3)    side: 0=紅 1=黑
   ============================================================ */
(function (global) {
  'use strict';

  var RED = 0, BLACK = 1;
  var K = 1, A = 2, B = 3, N = 4, R = 5, C = 6, P = 7;
  var VAL = [0, 10000, 220, 220, 430, 900, 460, 100];
  var MATE = 30000, INF = 1e9;

  var CHARS = [
    { 1: '帥', 2: '仕', 3: '相', 4: '馬', 5: '車', 6: '炮', 7: '兵' },
    { 1: '將', 2: '士', 3: '象', 4: '馬', 5: '車', 6: '炮', 7: '卒' }
  ];
  var CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  /* ---------- 棋盤 ---------- */
  var INIT_FEN = [
    'rnbakabnr',
    '.........',
    '.c.....c.',
    'p.p.p.p.p',
    '.........',
    '.........',
    'P.P.P.P.P',
    '.C.....C.',
    '.........',
    'RNBAKABNR'
  ];
  var LETTER = { k: K, a: A, b: B, n: N, r: R, c: C, p: P };

  function newBoard() {
    var bd = new Array(90).fill(0);
    for (var r = 0; r < 10; r++) {
      var row = INIT_FEN[r];
      for (var c = 0; c < 9; c++) {
        var ch = row[c];
        if (ch === '.') continue;
        var side = ch === ch.toUpperCase() ? RED : BLACK;
        bd[r * 9 + c] = LETTER[ch.toLowerCase()] | (side << 3);
      }
    }
    return bd;
  }
  function cloneBoard(bd) { return bd.slice(); }

  function typeOf(p) { return p & 7; }
  function sideOf(p) { return p >> 3; }
  function onBoard(r, c) { return r >= 0 && r < 10 && c >= 0 && c < 9; }
  function inPalace(side, r, c) {
    if (c < 3 || c > 5) return false;
    return side === RED ? (r >= 7 && r <= 9) : (r >= 0 && r <= 2);
  }

  /* ---------- 走法產生 ---------- */
  function genMoves(bd, side) {
    var mv = [];
    for (var i = 0; i < 90; i++) {
      var p = bd[i];
      if (!p || (p >> 3) !== side) continue;
      var t = p & 7, r = (i / 9) | 0, c = i % 9, j, rr, cc, q;
      switch (t) {
        case R: {
          var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for (var d = 0; d < 4; d++) {
            rr = r + dirs[d][0]; cc = c + dirs[d][1];
            while (onBoard(rr, cc)) {
              q = bd[rr * 9 + cc];
              if (!q) mv.push((i << 7) | (rr * 9 + cc));
              else { if ((q >> 3) !== side) mv.push((i << 7) | (rr * 9 + cc)); break; }
              rr += dirs[d][0]; cc += dirs[d][1];
            }
          }
          break;
        }
        case C: {
          var cd = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for (var e = 0; e < 4; e++) {
            rr = r + cd[e][0]; cc = c + cd[e][1];
            var screen = false;
            while (onBoard(rr, cc)) {
              q = bd[rr * 9 + cc];
              if (!screen) {
                if (!q) mv.push((i << 7) | (rr * 9 + cc));
                else screen = true;
              } else if (q) {
                if ((q >> 3) !== side) mv.push((i << 7) | (rr * 9 + cc));
                break;
              }
              rr += cd[e][0]; cc += cd[e][1];
            }
          }
          break;
        }
        case N: {
          var nm = [[-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0],
                    [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1]];
          for (var k = 0; k < 8; k++) {
            rr = r + nm[k][0]; cc = c + nm[k][1];
            if (!onBoard(rr, cc)) continue;
            if (bd[(r + nm[k][2]) * 9 + (c + nm[k][3])]) continue; // 塞馬腿
            q = bd[rr * 9 + cc];
            if (!q || (q >> 3) !== side) mv.push((i << 7) | (rr * 9 + cc));
          }
          break;
        }
        case B: {
          var bm = [[-2, -2], [-2, 2], [2, -2], [2, 2]];
          for (var b = 0; b < 4; b++) {
            rr = r + bm[b][0]; cc = c + bm[b][1];
            if (!onBoard(rr, cc)) continue;
            if (side === RED ? rr < 5 : rr > 4) continue;  // 不過河
            if (bd[(r + bm[b][0] / 2) * 9 + (c + bm[b][1] / 2)]) continue; // 塞象眼
            q = bd[rr * 9 + cc];
            if (!q || (q >> 3) !== side) mv.push((i << 7) | (rr * 9 + cc));
          }
          break;
        }
        case A: {
          var am = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
          for (var a = 0; a < 4; a++) {
            rr = r + am[a][0]; cc = c + am[a][1];
            if (!inPalace(side, rr, cc)) continue;
            q = bd[rr * 9 + cc];
            if (!q || (q >> 3) !== side) mv.push((i << 7) | (rr * 9 + cc));
          }
          break;
        }
        case K: {
          var km = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for (var m = 0; m < 4; m++) {
            rr = r + km[m][0]; cc = c + km[m][1];
            if (!inPalace(side, rr, cc)) continue;
            q = bd[rr * 9 + cc];
            if (!q || (q >> 3) !== side) mv.push((i << 7) | (rr * 9 + cc));
          }
          break;
        }
        case P: {
          var fwd = side === RED ? -1 : 1;
          rr = r + fwd;
          if (onBoard(rr, c)) {
            q = bd[rr * 9 + c];
            if (!q || (q >> 3) !== side) mv.push((i << 7) | (rr * 9 + c));
          }
          var crossed = side === RED ? r <= 4 : r >= 5;
          if (crossed) {
            for (var s = -1; s <= 1; s += 2) {
              cc = c + s;
              if (!onBoard(r, cc)) continue;
              q = bd[r * 9 + cc];
              if (!q || (q >> 3) !== side) mv.push((i << 7) | (r * 9 + cc));
            }
          }
          break;
        }
      }
    }
    return mv;
  }

  function genCaptures(bd, side) {
    var all = genMoves(bd, side), out = [];
    for (var i = 0; i < all.length; i++) {
      if (bd[all[i] & 127]) out.push(all[i]);
    }
    return out;
  }

  /* ---------- 攻擊判定 ---------- */
  function findKing(bd, side) {
    var target = K | (side << 3);
    for (var i = 0; i < 90; i++) if (bd[i] === target) return i;
    return -1;
  }

  function isAttacked(bd, sq, bySide) {
    if (sq < 0) return true;
    var r = (sq / 9) | 0, c = sq % 9, i, q, rr, cc;
    // 車 / 炮 / 將帥對臉
    var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (var d = 0; d < 4; d++) {
      rr = r + dirs[d][0]; cc = c + dirs[d][1];
      var first = -1;
      while (onBoard(rr, cc)) {
        q = bd[rr * 9 + cc];
        if (q) { first = rr * 9 + cc; break; }
        rr += dirs[d][0]; cc += dirs[d][1];
      }
      if (first < 0) continue;
      var fq = bd[first], ft = fq & 7;
      if ((fq >> 3) === bySide) {
        if (ft === R) return true;
        if (ft === K && dirs[d][1] === 0) return true; // 將帥同線對臉
      }
      // 炮：越過第一個子找第二個子
      rr += dirs[d][0]; cc += dirs[d][1];
      while (onBoard(rr, cc)) {
        q = bd[rr * 9 + cc];
        if (q) {
          if ((q >> 3) === bySide && (q & 7) === C) return true;
          break;
        }
        rr += dirs[d][0]; cc += dirs[d][1];
      }
    }
    // 馬
    var hs = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
    for (var h = 0; h < 8; h++) {
      var hr = r + hs[h][0], hc = c + hs[h][1];
      if (!onBoard(hr, hc)) continue;
      q = bd[hr * 9 + hc];
      if (!q || (q >> 3) !== bySide || (q & 7) !== N) continue;
      var lr, lc;
      if (Math.abs(hs[h][0]) === 2) { lr = hr - hs[h][0] / 2; lc = hc; }
      else { lr = hr; lc = hc - hs[h][1] / 2; }
      if (!bd[lr * 9 + lc]) return true;
    }
    // 兵/卒
    if (bySide === RED) {
      if (onBoard(r + 1, c) && bd[(r + 1) * 9 + c] === (P | (RED << 3))) return true;
      if (onBoard(r, c - 1) && bd[r * 9 + c - 1] === (P | (RED << 3)) && r <= 4) return true;
      if (onBoard(r, c + 1) && bd[r * 9 + c + 1] === (P | (RED << 3)) && r <= 4) return true;
    } else {
      if (onBoard(r - 1, c) && bd[(r - 1) * 9 + c] === (P | (BLACK << 3))) return true;
      if (onBoard(r, c - 1) && bd[r * 9 + c - 1] === (P | (BLACK << 3)) && r >= 5) return true;
      if (onBoard(r, c + 1) && bd[r * 9 + c + 1] === (P | (BLACK << 3)) && r >= 5) return true;
    }
    return false;
  }

  function inCheck(bd, side) {
    return isAttacked(bd, findKing(bd, side), side ^ 1);
  }

  function makeMove(bd, mv) {
    var from = mv >> 7, to = mv & 127;
    var cap = bd[to];
    bd[to] = bd[from];
    bd[from] = 0;
    return cap;
  }
  function undoMove(bd, mv, cap) {
    var from = mv >> 7, to = mv & 127;
    bd[from] = bd[to];
    bd[to] = cap;
  }

  function legalMoves(bd, side) {
    var raw = genMoves(bd, side), out = [];
    for (var i = 0; i < raw.length; i++) {
      var cap = makeMove(bd, raw[i]);
      if (!isAttacked(bd, findKing(bd, side), side ^ 1)) out.push(raw[i]);
      undoMove(bd, raw[i], cap);
    }
    return out;
  }

  function isLegal(bd, side, mv) {
    var cap = makeMove(bd, mv);
    var ok = !isAttacked(bd, findKing(bd, side), side ^ 1);
    undoMove(bd, mv, cap);
    return ok;
  }

  /* ---------- 局面評估 ---------- */
  var PST_P = [
    120, 130, 120, 140, 150, 140, 120, 130, 120,
    100, 110, 100, 120, 135, 120, 100, 110, 100,
     80,  90,  80, 100, 110, 100,  80,  90,  80,
     60,  70,  60,  80,  95,  80,  60,  70,  60,
     45,  55,  45,  70,  80,  70,  45,  55,  45,
     20,  25,  20,  32,  38,  32,  20,  25,  20,
     10,  12,  10,  16,  20,  16,  10,  12,  10,
      8,  10,   8,  12,  14,  12,   8,  10,   8,
      5,   6,   5,   8,   9,   8,   5,   6,   5,
      5,   5,   5,   5,   5,   5,   5,   5,   5
  ];
  var PST_N = [
      0,  4,  8, 10, 10, 10,  8,  4,  0,
      4,  8, 16, 20, 20, 20, 16,  8,  4,
      8, 12, 20, 24, 24, 24, 20, 12,  8,
     10, 16, 20, 26, 26, 26, 20, 16, 10,
     10, 16, 20, 26, 26, 26, 20, 16, 10,
      8, 12, 18, 22, 22, 22, 18, 12,  8,
      4,  8, 14, 16, 16, 16, 14,  8,  4,
      2,  4,  8, 10, 10, 10,  8,  4,  2,
     -2,  0,  4,  6,  6,  6,  4,  0, -2,
     -4, -2,  0,  2,  2,  2,  0, -2, -4
  ];
  var PST_R = [
     10, 12, 14, 16, 16, 16, 14, 12, 10,
     10, 14, 16, 18, 20, 18, 16, 14, 10,
      8, 12, 14, 16, 18, 16, 14, 12,  8,
      8, 12, 14, 16, 18, 16, 14, 12,  8,
      8, 12, 14, 16, 18, 16, 14, 12,  8,
      6, 10, 12, 14, 16, 14, 12, 10,  6,
      4,  8, 10, 12, 14, 12, 10,  8,  4,
      4,  6,  8, 10, 12, 10,  8,  6,  4,
      2,  4,  6,  8, 10,  8,  6,  4,  2,
      0,  2,  4,  6,  8,  6,  4,  2,  0
  ];
  var PST_C = [
      2,  2,  4,  6,  8,  6,  4,  2,  2,
      2,  4,  6,  8, 10,  8,  6,  4,  2,
      4,  6,  8, 10, 12, 10,  8,  6,  4,
      4,  6,  8, 10, 12, 10,  8,  6,  4,
      4,  6,  8, 10, 12, 10,  8,  6,  4,
      4,  6,  8, 10, 12, 10,  8,  6,  4,
      2,  4,  6,  8, 10,  8,  6,  4,  2,
      2,  4,  6,  8, 10,  8,  6,  4,  2,
      0,  2,  4,  6,  8,  6,  4,  2,  0,
      0,  0,  2,  4,  6,  4,  2,  0,  0
  ];
  var PST = [null, null, null, null, PST_N, PST_R, PST_C, PST_P];

  function evaluate(bd) {
    var s = 0;
    for (var i = 0; i < 90; i++) {
      var p = bd[i];
      if (!p) continue;
      var t = p & 7, side = p >> 3;
      var v = VAL[t];
      var pst = PST[t];
      if (pst) {
        var idx = side === RED ? i : (9 - ((i / 9) | 0)) * 9 + (i % 9);
        v += pst[idx];
      }
      s += side === RED ? v : -v;
    }
    return s;
  }

  /* ---------- 搜尋 ---------- */
  var nodes = 0, deadline = 0, aborted = false;
  var killer = [];

  function outOfTime() {
    if (aborted) return true;
    if ((nodes & 2047) === 0 && Date.now() > deadline) aborted = true;
    return aborted;
  }

  function orderMoves(bd, moves) {
    var scored = [];
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i], to = m & 127, from = m >> 7;
      var victim = bd[to], attacker = bd[from];
      var sc = 0;
      if (victim) sc = 1000 + VAL[victim & 7] * 10 - VAL[attacker & 7];
      if (scored.length > 0 || true) scored.push([sc, m]);
    }
    scored.sort(function (a, b) { return b[0] - a[0]; });
    var out = new Array(moves.length);
    for (var j = 0; j < scored.length; j++) out[j] = scored[j][1];
    return out;
  }

  function quiesce(bd, side, alpha, beta, qd, ply) {
    if (outOfTime()) return 0;
    nodes++;
    var stand = side === RED ? evaluate(bd) : -evaluate(bd);
    if (qd <= 0) return stand;
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    var caps = orderMoves(bd, genCaptures(bd, side));
    for (var i = 0; i < caps.length; i++) {
      var mv = caps[i];
      var cap = makeMove(bd, mv);
      if (isAttacked(bd, findKing(bd, side), side ^ 1)) { undoMove(bd, mv, cap); continue; }
      var sc = -quiesce(bd, side ^ 1, -beta, -alpha, qd - 1, ply + 1);
      undoMove(bd, mv, cap);
      if (aborted) return alpha;
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function search(bd, side, depth, alpha, beta, ply) {
    if (outOfTime()) return 0;
    nodes++;
    if (depth <= 0) return quiesce(bd, side, alpha, beta, 4, ply);

    var moves = orderMoves(bd, genMoves(bd, side));
    var legal = 0, best = -INF;
    for (var i = 0; i < moves.length; i++) {
      var mv = moves[i];
      var cap = makeMove(bd, mv);
      if (isAttacked(bd, findKing(bd, side), side ^ 1)) { undoMove(bd, mv, cap); continue; }
      legal++;
      var sc = -search(bd, side ^ 1, depth - 1, -beta, -alpha, ply + 1);
      undoMove(bd, mv, cap);
      if (aborted) return best === -INF ? alpha : best;
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    if (legal === 0) return -(MATE - ply);
    return best;
  }

  /* 根節點：回傳最佳走法（迭代加深） */
  function searchRoot(bd, side, maxDepth, timeMs) {
    nodes = 0; aborted = false;
    deadline = Date.now() + (timeMs || 1000);
    var rootMoves = legalMoves(bd, side);
    if (!rootMoves.length) return null;
    var bestMove = rootMoves[0], bestScore = -INF, doneDepth = 0;
    var ordered = rootMoves.slice();
    for (var d = 1; d <= maxDepth; d++) {
      var alpha = -INF, localBest = ordered[0], localScore = -INF;
      var scored = [];
      for (var i = 0; i < ordered.length; i++) {
        var mv = ordered[i];
        var cap = makeMove(bd, mv);
        var sc = -search(bd, side ^ 1, d - 1, -INF, -alpha, 1);
        undoMove(bd, mv, cap);
        if (aborted) break;
        scored.push([sc, mv]);
        if (sc > localScore) { localScore = sc; localBest = mv; }
        if (sc > alpha) alpha = sc;
      }
      if (aborted) break;
      bestMove = localBest; bestScore = localScore; doneDepth = d;
      scored.sort(function (a, b) { return b[0] - a[0]; });
      ordered = scored.map(function (x) { return x[1]; });
      if (Math.abs(bestScore) > MATE - 1000) break;
      if (Date.now() > deadline) break;
    }
    return { move: bestMove, score: bestScore, depth: doneDepth, nodes: nodes };
  }

  /* 分析：評估每一個合法走法（教學模式用），回傳由走子方角度計分 */
  function analyze(bd, side, depth, timeMs) {
    nodes = 0; aborted = false;
    deadline = Date.now() + (timeMs || 1200);
    var moves = legalMoves(bd, side), out = [];
    for (var i = 0; i < moves.length; i++) {
      var mv = moves[i];
      var cap = makeMove(bd, mv);
      var sc = -search(bd, side ^ 1, depth - 1, -INF, INF, 1);
      undoMove(bd, mv, cap);
      if (aborted) break;
      out.push({ move: mv, score: sc });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return { moves: out, nodes: nodes, depth: depth };
  }

  /* ---------- 中文棋譜 ---------- */
  function fileNum(side, col) { return side === RED ? 9 - col : col + 1; }
  function numStr(side, n) { return side === RED ? CN[n] : String(n); }

  function moveToChinese(bd, mv) {
    var from = mv >> 7, to = mv & 127;
    var p = bd[from];
    if (!p) return '';
    var t = p & 7, side = p >> 3;
    var r0 = (from / 9) | 0, c0 = from % 9, r1 = (to / 9) | 0, c1 = to % 9;
    var name = CHARS[side][t];

    // 同線同子 → 前/後
    var same = [];
    for (var r = 0; r < 10; r++) if (bd[r * 9 + c0] === p) same.push(r);
    var prefix = '';
    if (same.length > 1) {
      same.sort(function (a, b) { return a - b; });
      var idx = same.indexOf(r0);
      var order = side === RED ? idx : same.length - 1 - idx; // 0 = 前
      var labels = same.length === 2 ? ['前', '後'] :
        (same.length === 3 ? ['前', '中', '後'] :
          ['前', '二', '三', '四', '五', '後']);
      prefix = labels[Math.min(order, labels.length - 1)];
    }

    var start = prefix ? prefix + name : name + numStr(side, fileNum(side, c0));
    if (r0 === r1) return start + '平' + numStr(side, fileNum(side, c1));
    var forward = side === RED ? r1 < r0 : r1 > r0;
    var dir = forward ? '進' : '退';
    var v;
    if (t === R || t === C || t === P || t === K) v = Math.abs(r1 - r0);
    else v = fileNum(side, c1);
    return start + dir + numStr(side, v);
  }

  /* ---------- 對外 ---------- */
  var API = {
    RED: RED, BLACK: BLACK, K: K, A: A, B: B, N: N, R: R, C: C, P: P,
    VAL: VAL, CHARS: CHARS, MATE: MATE,
    newBoard: newBoard, cloneBoard: cloneBoard,
    genMoves: genMoves, legalMoves: legalMoves, isLegal: isLegal,
    makeMove: makeMove, undoMove: undoMove,
    inCheck: inCheck, findKing: findKing,
    evaluate: evaluate, searchRoot: searchRoot, analyze: analyze,
    moveToChinese: moveToChinese, typeOf: typeOf, sideOf: sideOf,
    CHINESE_NUM: CN
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  global.XQ = API;
})(typeof window !== 'undefined' ? window : globalThis);
