/* ============================================================
   象棋棋力鑑定 app.js
   ============================================================ */
(function () {
  'use strict';

  var XQ = window.XQ;
  var RED = 0, BLACK = 1;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------- 棋力階級 ---------- */
  var RANKS = {
    10: { name: '滷肉腳', tag: '破鼓眾人搥', desc: '剛學會走子，車馬炮還常撞在一起。' },
    9:  { name: '街口阿伯', desc: '會在騎樓擺棋，懂基本殺法。' },
    8:  { name: '公園常客', desc: '每天報到，開局套路記了幾套。' },
    7:  { name: '巷口棋王', desc: '街坊裡沒對手，開始會算兩步。' },
    6:  { name: '里長伯', desc: '沉穩老練，嗜好是慢慢磨死你。' },
    5:  { name: '業餘棋士', desc: '有在棋會走跳，布局有章法。' },
    4:  { name: '校隊主力', desc: '算度高，該吃就吃，不放過破綻。' },
    3:  { name: '縣市代表', desc: '中局廝殺兇狠，一鬆手就被追殺。' },
    2:  { name: '職業棋手', desc: '每一步都有目的，幾乎不給機會。' },
    1:  { name: '象棋宗師', desc: '街頭傳說。想贏？先看看自己幾斤幾兩。' }
  };

  /* ---------- 各級電腦棋力 ---------- */
  var LEVELS = {
    10: { blunder: 0.42, analyzeDepth: 1, topK: 14, noise: 180, ms: 200 },
    9:  { blunder: 0.30, analyzeDepth: 1, topK: 9,  noise: 120, ms: 200 },
    8:  { blunder: 0.18, analyzeDepth: 2, topK: 7,  noise: 80,  ms: 250 },
    7:  { blunder: 0.10, analyzeDepth: 2, topK: 5,  noise: 55,  ms: 300 },
    6:  { blunder: 0.05, analyzeDepth: 2, topK: 4,  noise: 40,  ms: 350 },
    5:  { blunder: 0.02, analyzeDepth: 2, topK: 3,  noise: 25,  ms: 350 },
    4:  { blunder: 0.00, analyzeDepth: 3, topK: 3,  noise: 15,  ms: 450 },
    3:  { blunder: 0.00, analyzeDepth: 3, topK: 2,  noise: 8,   ms: 550 },
    2:  { blunder: 0.00, depth: 4, topK: 1, noise: 0, ms: 800 },
    1:  { blunder: 0.00, depth: 6, topK: 1, noise: 0, ms: 1500 }
  };

  /* ---------- 對戰對手 ---------- */
  var PERSONAS = [
    { name: '公園阿伯 老李', desc: '每天在樹下擺棋，菸抽得比棋子還多。', lv: [8, 10], w: 1.3, tag: '街頭派' },
    { name: '夜市攤販 阿明', desc: '收攤後最愛殺兩盤，快棋出名。', lv: [8, 10], w: 1.2, tag: '快棋' },
    { name: '退休老師 陳老師', desc: '教了一輩子書，下棋也講究規矩。', lv: [7, 9], w: 1.1, tag: '穩紮穩打' },
    { name: '計程車司機 老張', desc: '跑車三十年，街頭殘局看多了。', lv: [6, 9], w: 1.1, tag: '老江湖' },
    { name: '里長伯', desc: '服務選民之餘，棋力意外地硬。', lv: [5, 8], w: 1.0, tag: '地方仕紳' },
    { name: '大學生 小郭', desc: '社團練了兩年，開局背得比你熟。', lv: [4, 7], w: 0.9, tag: '學院派' },
    { name: '象棋教室 助教', desc: '專門陪練，出手不留情。', lv: [3, 6], w: 0.7, tag: '職業陪練' },
    { name: '神秘高手', desc: '不說話，只靜靜坐下來擺子。', lv: [1, 4], w: 0.45, tag: '深不可測' }
  ];

  /* ---------- 狀態 ---------- */
  var S = {
    mode: 'teach',
    board: null, ids: null, nextId: 1,
    turn: RED, ply: 0,
    history: [],
    sel: -1, targets: [],
    over: false, result: null,
    thinking: false,
    hintOn: true, sound: true,
    gender: 'male',
    analysis: null,
    lastMove: null,
    coach: null,
    captured: [[], []],
    battle: { persona: null, level: 8, streak: 0, wins: 0, losses: 0, hintUsed: false },
    rank: { certified: 0, testing: null },
    posCounts: {},
    noCapture: 0,
    undoLeft: 0,
    evalCp: 0
  };

  var pieceEls = new Map();
  var gridEl, piecesLayer, marksLayer, boardEl;

  /* ---------- 存檔 ---------- */
  function loadSave() {
    try {
      var raw = localStorage.getItem('xq.save.v1');
      if (!raw) return;
      var o = JSON.parse(raw);
      S.rank.certified = o.certified || 0;
      S.battle.wins = o.wins || 0;
      S.battle.losses = o.losses || 0;
      S.battle.streak = o.streak || 0;
      if (o.gender === 'female' || o.gender === 'male') S.gender = o.gender;
    } catch (e) { /* 忽略 */ }
  }
  function saveGame() {
    try {
      localStorage.setItem('xq.save.v1', JSON.stringify({
        certified: S.rank.certified,
        wins: S.battle.wins,
        losses: S.battle.losses,
        streak: S.battle.streak,
        gender: S.gender
      }));
    } catch (e) { /* 忽略 */ }
  }

  /* ---------- 版面尺寸 ---------- */
  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var wide = vw > 1180;
    var availH = vh - (wide ? 130 : 440);
    var availW = wide ? vw - 520 : vw - 70;
    var cell = Math.min(availH / 10.24, availW / 9.24);
    cell = Math.max(38, Math.min(132, cell));
    var st = document.documentElement.style;
    st.setProperty('--cell', cell.toFixed(1) + 'px');
    st.setProperty('--piece', (cell * 0.86).toFixed(1) + 'px');
    st.setProperty('--edge', (cell * 0.62).toFixed(1) + 'px');
  }

  /* ---------- 畫棋盤線 ---------- */
  function drawBoardSvg() {
    var s = $('#boardSvg');
    var st = 'stroke="rgba(255,228,184,.42)" stroke-width="2.2" stroke-linecap="round"';
    var p = [];
    p.push('<rect x="5" y="5" width="790" height="890" rx="6" fill="none" stroke="rgba(255,224,172,.30)" stroke-width="3"/>');
    for (var r = 0; r < 10; r++) {
      var y = r * 100;
      p.push('<line x1="0" y1="' + y + '" x2="800" y2="' + y + '" ' + st + '/>');
    }
    p.push('<line x1="0" y1="0" x2="0" y2="900" ' + st + '/>');
    p.push('<line x1="800" y1="0" x2="800" y2="900" ' + st + '/>');
    for (var c = 1; c < 8; c++) {
      var x = c * 100;
      p.push('<line x1="' + x + '" y1="0" x2="' + x + '" y2="400" ' + st + '/>');
      p.push('<line x1="' + x + '" y1="500" x2="' + x + '" y2="900" ' + st + '/>');
    }
    // 九宮
    p.push('<line x1="300" y1="0" x2="500" y2="200" ' + st + '/>');
    p.push('<line x1="500" y1="0" x2="300" y2="200" ' + st + '/>');
    p.push('<line x1="300" y1="700" x2="500" y2="900" ' + st + '/>');
    p.push('<line x1="500" y1="700" x2="300" y2="900" ' + st + '/>');
    // 楚河漢界
    var riverStyle = 'fill="rgba(255,232,192,.30)" font-family="KaiTi,DFKai-SB,標楷體,serif" font-size="46" letter-spacing="10"';
    p.push('<text x="330" y="466" text-anchor="middle" ' + riverStyle + '>楚河</text>');
    p.push('<text x="470" y="466" text-anchor="middle" ' + riverStyle + '>漢界</text>');
    // 兵炮位小記號
    var marks = [[1, 2], [7, 2], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3],
                 [0, 6], [2, 6], [4, 6], [6, 6], [8, 6], [1, 7], [7, 7]];
    marks.forEach(function (m) {
      var x = m[0] * 100, y = m[1] * 100, d = 9;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) {
        if (m[0] === 0 && k[0] < 0) return;
        if (m[0] === 8 && k[0] > 0) return;
        p.push('<path d="M' + (x + k[0] * d) + ',' + (y + k[1] * d) +
          ' L' + (x + k[0] * d) + ',' + (y + k[1] * (d - 5)) +
          ' M' + (x + k[0] * d) + ',' + (y + k[1] * d) +
          ' L' + (x + k[0] * (d - 5)) + ',' + (y + k[1] * d) + '" ' +
          'stroke="rgba(255,228,184,.35)" stroke-width="1.8" fill="none"/>');
      });
    });
    s.innerHTML = p.join('');
  }

  /* ---------- 開局 ---------- */
  function resetBoard() {
    S.seq = (S.seq || 0) + 1;
    S.board = XQ.newBoard();
    S.ids = new Array(90).fill(0);
    var id = 1;
    for (var i = 0; i < 90; i++) if (S.board[i]) S.ids[i] = id++;
    S.nextId = id;
    S.turn = RED; S.ply = 0; S.history = [];
    S.sel = -1; S.targets = [];
    S.over = false; S.result = null; S.thinking = false;
    S.analysis = null; S.lastMove = null; S.coach = null;
    S.captured = [[], []];
    S.posCounts = {}; S.noCapture = 0; S.evalCp = 0;
    pieceEls.forEach(function (el) { el.remove(); });
    pieceEls.clear();
    marksLayer.innerHTML = '';
  }

  /* ---------- 棋步 ---------- */
  function pushMove(mv) {
    var from = mv >> 7, to = mv & 127;
    var cap = S.board[to], capId = S.ids[to];
    var entry = {
      mv: mv, from: from, to: to, side: S.turn,
      cap: cap, capId: capId,
      notation: XQ.moveToChinese(S.board, mv),
      boardBefore: S.board.slice(), idsBefore: S.ids.slice(),
      noCaptureBefore: S.noCapture
    };
    XQ.makeMove(S.board, mv);
    S.ids[to] = S.ids[from]; S.ids[from] = 0;
    if (cap) S.captured[S.turn].push(cap);
    S.noCapture = cap ? 0 : S.noCapture + 1;
    S.lastMove = { from: from, to: to };
    S.history.push(entry);
    S.ply++;
    S.turn ^= 1;
    S.sel = -1; S.targets = [];
    var key = S.board.join(',') + '|' + S.turn;
    S.posCounts[key] = (S.posCounts[key] || 0) + 1;
    return entry;
  }

  function popMove() {
    var e = S.history.pop();
    if (!e) return null;
    S.board = e.boardBefore.slice();
    S.ids = e.idsBefore.slice();
    if (e.cap) S.captured[e.side].pop();
    S.noCapture = e.noCaptureBefore;
    S.turn = e.side;
    S.ply--;
    S.lastMove = S.history.length
      ? { from: S.history[S.history.length - 1].from, to: S.history[S.history.length - 1].to }
      : null;
    S.sel = -1; S.targets = []; S.over = false; S.result = null;
    return e;
  }

  /* ---------- 勝負判定 ---------- */
  function gameResult() {
    var legal = XQ.legalMoves(S.board, S.turn);
    if (legal.length === 0) {
      return {
        winner: S.turn === RED ? BLACK : RED,
        reason: XQ.inCheck(S.board, S.turn) ? 'checkmate' : 'stalemate',
        loser: S.turn
      };
    }
    if (S.noCapture >= 120) return { winner: 'draw', reason: 'fifty' };
    var key = S.board.join(',') + '|' + S.turn;
    if ((S.posCounts[key] || 0) >= 3) return { winner: 'draw', reason: 'repetition' };
    return null;
  }

  /* ---------- 電腦選步 ---------- */
  function pickAIMove(bd, side, level) {
    var cfg = LEVELS[level] || LEVELS[8];
    var legal = XQ.legalMoves(bd, side);
    if (!legal.length) return null;
    if (Math.random() < cfg.blunder) {
      return legal[(Math.random() * legal.length) | 0];
    }
    if (cfg.analyzeDepth) {
      var a = XQ.analyze(bd, side, cfg.analyzeDepth, cfg.ms);
      if (!a.moves.length) return legal[0];
      var pool = a.moves.slice(0, cfg.topK);
      var best = pool[0], bestSc = -1e9;
      for (var i = 0; i < pool.length; i++) {
        var sc = pool[i].score + (Math.random() * 2 - 1) * cfg.noise;
        if (sc > bestSc) { bestSc = sc; best = pool[i]; }
      }
      return best.move;
    }
    var r = XQ.searchRoot(bd, side, cfg.depth, cfg.ms);
    return r ? r.move : legal[0];
  }

  /* ---------- 評估條 ---------- */
  function setEval(cp) {
    S.evalCp = cp;
    var v = Math.max(-900, Math.min(900, cp)) / 100;
    var pct = Math.min(50, Math.abs(v) / 8 * 50);
    var fill = $('#evalFill');
    fill.style.left = v >= 0 ? '50%' : (50 - pct) + '%';
    fill.style.width = pct + '%';
    fill.style.background = v >= 0
      ? 'linear-gradient(90deg, rgba(232,196,124,.5), rgba(255,226,160,.95))'
      : 'linear-gradient(90deg, rgba(120,160,190,.85), rgba(90,125,155,.5))';
    $('#evalNum').textContent = (v >= 0 ? '+' : '') + v.toFixed(1);
  }

  /* ---------- 棋子繪製 ---------- */
  function pctCol(c) { return c * 100 / 8 + '%'; }
  function pctRow(r) { return r * 100 / 9 + '%'; }

  function renderPieces() {
    var seen = new Set();
    for (var i = 0; i < 90; i++) {
      var p = S.board[i];
      if (!p) continue;
      var id = S.ids[i];
      seen.add(id);
      var el = pieceEls.get(id);
      var side = p >> 3;
      if (!el) {
        el = document.createElement('div');
        el.className = 'piece spawn';
        el.dataset.id = String(id);
        var g = document.createElement('span');
        g.className = 'glyph';
        g.textContent = XQ.CHARS[side][p & 7];
        el.appendChild(g);
        el.style.left = pctCol(i % 9);
        el.style.top = pctRow((i / 9) | 0);
        piecesLayer.appendChild(el);
        pieceEls.set(id, el);
        (function (node) { requestAnimationFrame(function () { node.classList.remove('spawn'); }); })(el);
      }
      el.style.left = pctCol(i % 9);
      el.style.top = pctRow((i / 9) | 0);
      el.classList.toggle('red', side === RED);
      el.classList.toggle('black', side === BLACK);
      el.classList.toggle('selected', S.sel === i);
      var isKing = (p & 7) === XQ.K;
      el.classList.toggle('checked', isKing && S.turn === side && XQ.inCheck(S.board, side));
    }
    pieceEls.forEach(function (el, id) {
      if (!seen.has(id)) {
        el.classList.add('captured');
        pieceEls.delete(id);
        setTimeout(function () { el.remove(); }, 320);
      }
    });
  }

  /* ---------- 標記與提示箭頭 ---------- */
  function markEl(cls, sq) {
    var d = document.createElement('div');
    d.className = cls;
    d.style.left = pctCol(sq % 9);
    d.style.top = pctRow((sq / 9) | 0);
    return d;
  }

  function arrowSvg(mv) {
    var from = mv >> 7, to = mv & 127;
    var x1 = (from % 9) * 100, y1 = ((from / 9) | 0) * 100;
    var x2 = (to % 9) * 100, y2 = ((to / 9) | 0) * 100;
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ex = x2 - dx / len * 30, ey = y2 - dy / len * 30;
    return '<svg class="board-svg" viewBox="0 0 800 900" style="position:absolute;inset:0;pointer-events:none">' +
      '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + ex + '" y2="' + ey + '"' +
      ' stroke="rgba(255,214,140,.9)" stroke-width="7" stroke-linecap="round"' +
      ' stroke-dasharray="16 14" class="hint-arrow"/>' +
      '<circle cx="' + x2 + '" cy="' + y2 + '" r="27" fill="none" stroke="rgba(255,214,140,.6)" stroke-width="3"/>' +
      '<circle cx="' + x1 + '" cy="' + y1 + '" r="9" fill="rgba(255,214,140,.9)"/>' +
      '</svg>';
  }

  function renderMarks() {
    marksLayer.innerHTML = '';
    if (S.lastMove) {
      marksLayer.appendChild(markEl('lastmark', S.lastMove.from));
      marksLayer.appendChild(markEl('lastmark', S.lastMove.to));
    }
    S.targets.forEach(function (t) {
      marksLayer.appendChild(markEl(S.board[t] ? 'cap-ring' : 'dot', t));
    });
    if (S.hintOn && S.analysis && S.analysis.moves.length && !S.over && S.turn === RED) {
      marksLayer.insertAdjacentHTML('beforeend', arrowSvg(S.analysis.moves[0].move));
    }
  }

  /* ---------- 面板 ---------- */
  function renderStatus() {
    var dot = $('#turnDot'), txt = $('#turnText'), think = $('#thinking');
    dot.classList.toggle('black', S.turn === BLACK);
    if (S.over) {
      txt.textContent = '本局結束';
    } else if (S.thinking) {
      txt.textContent = '對手思考中';
    } else if (S.turn === RED) {
      txt.textContent = '輪到你走（紅方）';
    } else {
      txt.textContent = '黑方應手';
    }
    think.hidden = !S.thinking;
  }

  function renderHistory() {
    var list = $('#historyList');
    $('#plyCount').textContent = S.history.length + ' 手';
    if (!S.history.length) {
      list.innerHTML = '<div class="history-empty">還沒有走棋</div>';
      return;
    }
    var html = '';
    for (var i = 0; i < S.history.length; i += 2) {
      var r = S.history[i], b = S.history[i + 1];
      var cur = (i + (b ? 2 : 1)) === S.history.length ? ' hist-cur' : '';
      html += '<div class="hist-row' + cur + '">' +
        '<span class="hist-no">' + (i / 2 + 1) + '.</span>' +
        '<span class="hist-red">' + r.notation + '</span>' +
        '<span class="hist-black">' + (b ? b.notation : '') + '</span>' +
        '</div>';
    }
    list.innerHTML = html;
    list.scrollTop = list.scrollHeight;
  }

  function renderCaptured() {
    var red = $('#capRed'), black = $('#capBlack');
    function chips(arr) {
      if (!arr.length) return '<span style="color:#6f6049;font-size:11.5px">—</span>';
      return arr.map(function (p) {
        var side = p >> 3;
        return '<span class="cap-chip ' + (side === RED ? 'red' : 'black') + '">' +
          XQ.CHARS[side][p & 7] + '</span>';
      }).join('');
    }
    red.innerHTML = chips(S.captured[RED]);
    black.innerHTML = chips(S.captured[BLACK]);
  }

  function renderCoach() {
    var box = $('#suggestBox');
    if (!S.coach) {
      $('#gradeBadge').className = 'grade-badge idle';
      $('#gradeBadge').textContent = '—';
      $('#gradeScore').textContent = '等待你的第一步';
      $('#gradeSub').textContent = '每一步都會替你打分';
      $('#coachText').textContent = '紅方先行。點一下棋子，會亮出可以走的位置。';
    } else {
      var c = S.coach;
      $('#gradeBadge').className = 'grade-badge ' + c.grade.cls;
      $('#gradeBadge').textContent = c.grade.label;
      $('#gradeScore').textContent = c.grade.score + ' 分';
      $('#gradeSub').textContent = c.delta <= 20
        ? '與引擎首選同步'
        : '與首選差 ' + (c.delta / 100).toFixed(2) + ' 分';

      var t = [];
      t.push('<span class="coach-label">上一手</span>');
      t.push('<b>' + c.notation + '</b>');
      if (c.captureName) t.push('吃掉對手的<b>' + c.captureName + '</b>。');
      if (c.check) t.push('<b>將軍！</b>');
      t.push(c.comment);
      if (c.bestNote) t.push(c.bestNote);
      if (c.threat) t.push('<span class="warn">' + c.threat + '</span>');
      $('#coachText').innerHTML = t.join(' ');
    }

    if (S.analysis && S.analysis.moves.length) {
      var html = '<div class="suggest-title">本手建議</div>';
      var top = S.analysis.moves.slice(0, 3);
      top.forEach(function (m, i) {
        var sc = m.score / 100;
        html += '<div class="suggest-item' + (i === 0 ? ' top' : '') + '">' +
          '<span class="suggest-rank">' + (i + 1) + '</span>' +
          '<span class="suggest-move">' + XQ.moveToChinese(S.board, m.move) + '</span>' +
          '<span class="suggest-score ' + (sc >= 0 ? 'pos' : 'neg') + '">' +
          (sc >= 0 ? '+' : '') + sc.toFixed(2) + '</span></div>';
      });
      box.innerHTML = html;
    } else {
      box.innerHTML = '';
    }
  }

  function renderAll() {
    renderPieces();
    renderMarks();
    renderStatus();
    renderHistory();
    renderCaptured();
    if (S.mode === 'teach') renderCoach();
  }

  /* ---------- 提示 / 分析 ---------- */
  function startTurnAnalysis() {
    if (S.mode !== 'teach' || S.over || S.turn !== RED) { renderStatus(); return; }
    S.analysis = null;
    var seq = S.seq;
    $('#turnText').textContent = '教練分析中…';
    setTimeout(function () {
      if (seq !== S.seq || S.over || S.turn !== RED || S.mode !== 'teach') return;
      var a = XQ.analyze(S.board, RED, 3, 1500);
      if (!a.moves.length) return;
      S.analysis = a;
      setEval(a.moves[0].score);
      renderMarks();
      renderCoach();
      renderStatus();
    }, 30);
  }

  /* ---------- 評分 ---------- */
  function makeGrade(delta, best) {
    var score = Math.round(100 * Math.exp(-Math.max(0, delta) / 450));
    var cls, label, comment;
    if (delta <= 20) {
      cls = 'brilliant'; label = '妙手';
      comment = '這步與引擎首選一致，走得漂亮。';
    } else if (delta <= 60) {
      cls = 'good'; label = '好棋';
      comment = '很接近首選，方向正確。';
    } else if (delta <= 150) {
      cls = 'ok'; label = '可行';
      comment = '可以走，但還有更積極的選擇。';
    } else if (delta <= 350) {
      cls = 'doubt'; label = '疑問手';
      comment = '這步有點鬆，先手可能被對手拿走。';
    } else {
      cls = 'blunder'; label = '敗著';
      comment = '這步恐怕要吃虧，建議退一步重想。';
    }
    return { cls: cls, label: label, score: score, delta: delta, comment: comment, best: best };
  }

  function pieceName(p) {
    if (!p) return '';
    return XQ.CHARS[p >> 3][p & 7];
  }

  function buildCoach(opts) {
    var grade = opts.grade;
    var best = S.analysis || opts.analysis;
    var bestNote = '';
    if (grade.delta > 60 && best && best.moves.length) {
      bestNote = '引擎首選是 <b>' + XQ.moveToChinese(opts.bdBefore, best.moves[0].move) +
        '</b>（' + (best.moves[0].score >= 0 ? '+' : '') + (best.moves[0].score / 100).toFixed(2) + '）。';
    }
    var threat = '';
    if (!opts.check && !opts.mated) {
      var rep = XQ.analyze(S.board, BLACK, 2, 450);
      var bestCap = null, bestQuiet = null;
      for (var i = 0; i < rep.moves.length; i++) {
        var m = rep.moves[i], victim = S.board[m.move & 127];
        if (victim) { if (!bestCap) bestCap = m; }
        else if (!bestQuiet) bestQuiet = m;
      }
      if (bestCap) {
        var victim2 = S.board[bestCap.move & 127];
        var gain = XQ.VAL[victim2 & 7];
        var margin = bestQuiet ? bestCap.score - bestQuiet.score : 300;
        if (gain >= 220 && margin > 60) {
          threat = '注意：對手可以走 <b>' + XQ.moveToChinese(S.board, bestCap.move) +
            '</b>，吃掉你的' + pieceName(victim2) + '。';
        }
      }
    }
    return {
      grade: grade,
      notation: opts.notation,
      delta: grade.delta,
      captureName: opts.captureName,
      check: opts.check,
      comment: grade.comment,
      bestNote: bestNote,
      threat: threat
    };
  }

  /* ---------- 音效 ---------- */
  var audioCtx = null, master = null;
  function audio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      master = audioCtx.createGain();
      master.gain.value = 1.6;
      master.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') { try { audioCtx.resume(); } catch (e) { } }
    return audioCtx;
  }
  function beep(freq, dur, type, gain) {
    if (!S.sound) return;
    try {
      var ctx = audio();
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'triangle';
      o.frequency.value = freq;
      g.gain.value = gain || 0.11;
      o.connect(g); g.connect(master);
      var t = ctx.currentTime;
      o.start(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.stop(t + dur + 0.02);
    } catch (e) { /* 無聲環境 */ }
  }
  function thud(gain) {
    if (!S.sound) return;
    try {
      var ctx = audio();
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.16);
      g.gain.value = gain || 0.22;
      o.connect(g); g.connect(master);
      var t = ctx.currentTime;
      o.start(t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.stop(t + 0.2);
    } catch (e) { }
  }

  /* 將軍配音：玩家執紅，紅方將軍用玩家選的音色，黑方將軍用另一種 */
  var VOICES = {};
  function initVoices() {
    try {
      VOICES.male = new Audio('voices/jiangjun_male.mp3');
      VOICES.female = new Audio('voices/jiangjun_female.mp3');
      VOICES.male.preload = 'auto';
      VOICES.female.preload = 'auto';
      VOICES.male.volume = 1;
      VOICES.female.volume = 1;
    } catch (e) { /* 忽略 */ }
  }
  function playJiangjun(bySide) {
    if (!S.sound) return;
    var g = (bySide === RED) ? S.gender : (S.gender === 'male' ? 'female' : 'male');
    var a = VOICES[g];
    if (!a) return;
    try {
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () { });
    } catch (e) { }
  }

  function soundMove(capture) {
    if (capture) {
      thud(0.26);
      beep(260, 0.09, 'sawtooth', 0.10);
    } else {
      beep(520, 0.07, 'triangle', 0.10);
      beep(780, 0.04, 'sine', 0.05);
    }
  }
  function soundCheck(bySide) {
    beep(940, 0.11, 'square', 0.10);
    setTimeout(function () { beep(1260, 0.16, 'square', 0.085); }, 95);
    setTimeout(function () { playJiangjun(bySide); }, 150);
  }
  function flashCheck() {
    var el = $('#checkFlash');
    if (!el) return;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }
  function soundWin() {
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { beep(f, 0.22, 'triangle', 0.12); }, i * 110);
    });
  }
  function soundLose() {
    [392, 330, 262].forEach(function (f, i) {
      setTimeout(function () { beep(f, 0.28, 'sine', 0.11); }, i * 150);
    });
  }

  /* ---------- 音色選擇 ---------- */
  function setGender(g, announce) {
    S.gender = (g === 'female') ? 'female' : 'male';
    saveGame();
    $$('#genderSeg .seg-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.gender === S.gender);
    });
    $$('#genderPick .pick-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.g === S.gender);
    });
    if (announce) playJiangjun(RED);
  }

  /* ---------- 頂欄滑出 / 全螢幕 ---------- */
  var hdrTimer = null, hdrOpenedAt = 0;
  function initHeader() {
    var bar = $('#topbar'), tab = $('#topTab'), zone = $('#topZone');
    function open() {
      clearTimeout(hdrTimer);
      hdrOpenedAt = Date.now();
      document.body.classList.add('header-open');
    }
    function closeSoon(ms) {
      clearTimeout(hdrTimer);
      hdrTimer = setTimeout(function () { document.body.classList.remove('header-open'); }, ms == null ? 480 : ms);
    }
    [zone, tab, bar].forEach(function (el) { el.addEventListener('mouseenter', open); });
    tab.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    bar.addEventListener('mouseleave', function () { closeSoon(480); });
    document.addEventListener('click', function (e) {
      if (Date.now() - hdrOpenedAt < 400) return;
      if (bar.contains(e.target) || tab.contains(e.target)) return;
      closeSoon(0);
    });
    document.addEventListener('touchstart', function (e) {
      if (Date.now() - hdrOpenedAt < 400) return;
      if (bar.contains(e.target) || tab.contains(e.target)) return;
      closeSoon(0);
    }, { passive: true });
  }

  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function syncFullBtn() {
    var b = $('#btnFull');
    if (b) b.textContent = isFullscreen() ? '視窗' : '全螢幕';
  }
  function toggleFullscreen() {
    try {
      if (!isFullscreen()) {
        var el = document.documentElement;
        var req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) { var p = req.call(el); if (p && p.catch) p.catch(function () { }); }
      } else {
        var ex = document.exitFullscreen || document.webkitExitFullscreen;
        if (ex) ex.call(document);
      }
    } catch (e) { }
  }

  /* ---------- 玩家走棋 ---------- */
  function onSquare(i) {
    if (S.over || S.thinking || S.turn !== RED) return;
    var p = S.board[i];
    if (S.sel >= 0) {
      for (var k = 0; k < S.targets.length; k++) {
        if (S.targets[k] === i) {
          doHumanMove((S.sel << 7) | i);
          return;
        }
      }
    }
    if (p && (p >> 3) === RED) {
      S.sel = i;
      S.targets = [];
      var ms = XQ.genMoves(S.board, RED);
      for (var j = 0; j < ms.length; j++) {
        if ((ms[j] >> 7) === i && XQ.isLegal(S.board, RED, ms[j])) S.targets.push(ms[j] & 127);
      }
      beep(620, 0.04, 'sine', 0.02);
      renderPieces(); renderMarks();
    } else {
      S.sel = -1; S.targets = [];
      renderPieces(); renderMarks();
    }
  }

  function doHumanMove(mv) {
    var bdBefore = S.board.slice();
    var from = mv >> 7, to = mv & 127;
    var victim = S.board[to];
    var notation = XQ.moveToChinese(S.board, mv);

    var grade = null, analysis = S.analysis;
    if (S.mode === 'teach') {
      var arr = (analysis && analysis.moves.length) ? analysis.moves
        : XQ.analyze(bdBefore, RED, 3, 1500).moves;
      var best = arr[0];
      var played = null;
      for (var i = 0; i < arr.length; i++) if (arr[i].move === mv) { played = arr[i]; break; }
      var playedScore = played ? played.score : best.score - 800;
      var delta = Math.max(0, best.score - playedScore);
      grade = makeGrade(delta, best);
      S.analysis = null;
    }

    pushMove(mv);
    soundMove(!!victim);

    var check = XQ.inCheck(S.board, BLACK);
    if (check) { soundCheck(RED); flashCheck(); }

    if (S.mode === 'teach') {
      S.coach = buildCoach({
        grade: grade, notation: notation,
        captureName: victim ? pieceName(victim) : '',
        check: check, bdBefore: bdBefore, analysis: analysis
      });
      setEval(XQ.evaluate(S.board));
    }

    afterMove();
  }

  /* ---------- 電腦走棋 ---------- */
  function currentLevel() {
    if (S.mode === 'battle') return S.battle.level;
    if (S.mode === 'rank') return S.rank.testing || 10;
    return 8;
  }

  function aiTurn() {
    if (S.over) return;
    S.thinking = true;
    var seq = S.seq;
    renderStatus();
    setTimeout(function () {
      if (seq !== S.seq) return;
      if (S.over) { S.thinking = false; return; }
      var mv = pickAIMove(S.board, S.turn, currentLevel());
      S.thinking = false;
      if (!mv) { afterMove(); return; }
      var cap = S.board[mv & 127];
      pushMove(mv);
      soundMove(!!cap);
      if (XQ.inCheck(S.board, RED)) { soundCheck(BLACK); flashCheck(); }
      if (S.mode === 'teach') setEval(XQ.evaluate(S.board));
      afterMove();
    }, 200);
  }

  function afterMove() {
    renderAll();
    var res = gameResult();
    if (res) { finishGame(res); return; }
    if (S.turn === RED) {
      if (S.mode === 'teach') startTurnAnalysis();
      else { setEval(XQ.evaluate(S.board)); renderStatus(); }
    } else {
      aiTurn();
    }
  }

  /* ---------- 結束 ---------- */
  function finishGame(res) {
    if (S.over) return;
    S.over = true;
    S.result = res;
    S.thinking = false;
    S.sel = -1; S.targets = [];
    var won = res.winner === RED, draw = res.winner === 'draw';
    if (S.mode === 'battle') {
      S.battle.streak = won ? S.battle.streak + 1 : 0;
      if (won) S.battle.wins++; else if (!draw) S.battle.losses++;
      saveGame();
      renderBattlePanel();
    } else if (S.mode === 'rank' && won) {
      S.rank.certified = S.rank.testing;
      saveGame();
    }
    var seq = S.seq;
    renderAll();
    setTimeout(function () {
      if (seq === S.seq) showResult(res);
    }, 420);
  }

  function showResult(res) {
    var won = res.winner === RED;
    var draw = res.winner === 'draw';
    var title, body = [], actions = [];

    if (S.mode === 'teach') {
      title = draw ? '和棋' : (won ? '漂亮，贏了！' : '這局被將死了');
      if (won) body.push('<p class="big">你把教練將死了。可以挑戰「對戰模式」，看看外面的世界。</p>');
      else if (draw) body.push('<p class="big">雙方都沒能突破，算和棋。</p>');
      else body.push('<p class="big">輸棋是最快的學習。按「悔棋」退回關鍵那一步，再試一次。</p>');
      body.push('<p>本局共 ' + Math.ceil(S.history.length / 2) + ' 回合。' +
        (S.rank.certified ? '' : '教學模式的好處是可以無限悔棋，盡量試。') + '</p>');
      actions.push({ label: '再來一局', primary: true, onClick: function () { startGame('teach'); } });
      actions.push({ label: '去對戰', onClick: function () { setMode('battle'); } });
      if (won) soundWin(); else if (!draw) soundLose();
    } else if (S.mode === 'battle') {
      var p = S.battle.persona;
      var lv = S.battle.level;

      title = draw ? '和棋收場' : (won ? '贏了！' : '這局輸了');
      body.push('<p class="big">對手：' + p.name + '　<span class="win-badge ' + (won ? 'w' : 'l') + '">' +
        (draw ? '和' : (won ? '勝' : '負')) + '</span></p>');
      body.push('<p>他的真實棋力是 <b>第 ' + lv + ' 級（' + RANKS[lv].name + '）</b>。' +
        (won && lv <= 4 ? '這一場算是踢到鐵板還踢贏了，不容易。' : '') + '</p>');
      if (!won && !draw && lv <= 4) {
        body.push('<p>遇到硬底子了。這種對手本來就是設計來電人的，' +
          '輸得片甲不留也正常，換一個軟一點的再練。</p>');
      }
      if (S.battle.streak >= 3) body.push('<p><b>連勝 ' + S.battle.streak + ' 場</b>，氣勢不錯。</p>');
      body.push('<p style="color:#9d8a6d;font-size:12.5px">對戰模式多數是軟柿子，但連勝越多，越容易遇到高手。</p>');

      actions.push({ label: '再戰一場', primary: true, onClick: function () { startGame('battle'); } });
      actions.push({ label: '回教學模式', onClick: function () { setMode('teach'); } });
      if (won) soundWin(); else if (!draw) soundLose();
    } else {
      var lvl = S.rank.testing;
      if (won) {
        title = '通過第 ' + lvl + ' 級！';
        body.push('<p class="big">你現在是 <b>第 ' + lvl + ' 級・' + RANKS[lvl].name + '</b>' +
          (RANKS[lvl].tag ? '（' + RANKS[lvl].tag + '）' : '') + '。</p>');
        if (lvl > 1) body.push('<p>下一關：第 ' + (lvl - 1) + ' 級 ' + RANKS[lvl - 1].name + '——' + RANKS[lvl - 1].desc + '</p>');
        else body.push('<p>十級走完，你已經是宗師。這條路沒有幾個人走完。</p>');
        actions.push({ label: lvl > 1 ? '挑戰第 ' + (lvl - 1) + ' 級' : '再下一盤', primary: true, onClick: function () { startGame('rank'); } });
        actions.push({ label: '回教學模式', onClick: function () { setMode('teach'); } });
        soundWin();
      } else {
        title = draw ? '和棋，不算過關' : '第 ' + lvl + ' 級這關沒過';
        body.push('<p class="big">對手是 <b>第 ' + lvl + ' 級・' + RANKS[lvl].name + '</b>。</p>');
        body.push('<p>' + (draw ? '和棋不算通過，再來一次。' : '輸了不掉級，只是這一關還沒過。') +
          '想練功可以回教學模式，教練會一步步告訴你哪裡吃虧。</p>');
        actions.push({ label: '再挑戰一次', primary: true, onClick: function () { startGame('rank'); } });
        actions.push({ label: '回教學模式', onClick: function () { setMode('teach'); } });
        soundLose();
      }
      renderRankPanel();
    }
    showModal(title, body.join(''), actions);
  }

  /* ---------- 悔棋 ---------- */
  function undo() {
    if (!S.history.length) { notify('還沒有走棋，沒得悔。'); return; }
    if (S.mode === 'rank') { notify('棋力鑑定模式不能悔棋，這樣才算數。'); return; }
    if (S.mode === 'battle') {
      if (S.over) { notify('本局已結束，開新局吧。'); return; }
      if (S.battle.hintUsed && S.undoLeft <= 0) { notify('本局悔棋用完了。'); return; }
      if (S.undoLeft <= 0) { notify('對戰模式每局只能悔棋一次。'); return; }
      S.undoLeft--;
    }
    var n = 1;
    if (S.mode === 'teach') {
      n = (S.history.length >= 2 && S.history[S.history.length - 1].side === BLACK) ? 2 : 1;
    } else {
      n = (S.history[S.history.length - 1].side === BLACK && S.history.length >= 2) ? 2 : 1;
    }
    for (var i = 0; i < n; i++) popMove();
    S.coach = null;
    S.analysis = null;
    S.thinking = false;
    hideModal();
    renderAll();
    setEval(XQ.evaluate(S.board));
    if (S.mode === 'teach') startTurnAnalysis();
    else renderStatus();
    beep(300, 0.06, 'sine', 0.03);
  }

  /* ---------- 模式 ---------- */
  function setMode(mode) {
    if (mode === S.mode && S.board && !S.over) { /* 同模式仍允許按 */ }
    S.mode = mode;
    $('#app').dataset.mode = mode;
    var labels = { teach: '教學模式', battle: '對戰模式', rank: '棋力鑑定' };
    $('#tabMode').textContent = labels[mode] || '選單';
    $$('.mode-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.mode === mode); });
    hideModal();
    if (mode === 'battle') { S.battle.streak = 0; }
    startGame(mode);
  }

  function startGame(mode) {
    hideModal();
    resetBoard();
    S.coach = null;
    S.undoLeft = 1;
    S.battle.hintUsed = false;

    if (mode === 'teach') {
      $('#captionInfo').textContent = '你執紅棋 · 對手：教練（第 8 級）';
      $('#coachText').textContent = '紅方先行。點一下棋子，會亮出可以走的位置。';
    } else if (mode === 'battle') {
      var p = pickPersona();
      S.battle.persona = p.persona;
      S.battle.level = p.level;
      renderBattlePanel();
      $('#captionInfo').textContent = '你執紅棋 · 對手：' + p.persona.name;
    } else {
      var next = S.rank.certified ? S.rank.certified - 1 : 10;
      if (next < 1) {
        S.rank.testing = 1;
        $('#captionInfo').textContent = '十級已全部通過';
        renderRankPanel();
        renderAll();
        notify('你已經通過第 1 級，象棋宗師。可以盡情下棋了。');
        return;
      }
      S.rank.testing = next;
      $('#captionInfo').textContent = '你執紅棋 · 鑑定關卡：第 ' + next + ' 級 ' + RANKS[next].name;
      renderRankPanel();
    }

    renderAll();
    setEval(0);
    renderStatus();
    if (mode === 'teach') startTurnAnalysis();
  }

  function pickPersona() {
    var boost = Math.min(0.55, S.battle.streak * 0.13);
    var pool = [], total = 0;
    PERSONAS.forEach(function (p) {
      var w = p.w;
      if (p.lv[1] <= 4) w *= (1 + boost * 4);
      if (p.lv[0] >= 8) w *= (1 - boost * 0.55);
      w = Math.max(0.08, w);
      pool.push({ p: p, w: w });
      total += w;
    });
    var r = Math.random() * total;
    for (var i = 0; i < pool.length; i++) {
      r -= pool[i].w;
      if (r <= 0) {
        var p = pool[i].p;
        var lv = p.lv[0] + Math.floor(Math.random() * (p.lv[1] - p.lv[0] + 1));
        return { persona: p, level: lv };
      }
    }
    var last = PERSONAS[0];
    return { persona: last, level: last.lv[0] };
  }

  /* ---------- 面板：對戰 ---------- */
  function renderBattlePanel() {
    var p = S.battle.persona;
    if (!p) return;
    $('#oppName').textContent = p.name;
    $('#oppDesc').textContent = p.desc;
    var tag = '<span class="tag">' + p.tag + '</span><span class="tag">棋力未知</span>';
    if (S.battle.level <= 4) tag += '<span class="tag warn">看起來不好惹</span>';
    $('#oppTags').innerHTML = tag;
    $('#statWins').textContent = S.battle.wins;
    $('#statLosses').textContent = S.battle.losses;
    $('#statStreak').textContent = S.battle.streak;
  }

  /* ---------- 面板：鑑定 ---------- */
  function renderRankPanel() {
    var cert = S.rank.certified;
    var seal = $('#rankSeal'), title = $('#rankTitle'), sub = $('#rankSub');
    if (cert) {
      seal.textContent = cert;
      seal.classList.remove('locked');
      title.textContent = '第 ' + cert + ' 級・' + RANKS[cert].name;
      sub.textContent = RANKS[cert].tag ? RANKS[cert].tag + '　' + RANKS[cert].desc : RANKS[cert].desc;
    } else {
      seal.textContent = '未';
      seal.classList.add('locked');
      title.textContent = '尚未鑑定';
      sub.textContent = '從第 10 級開始，打贏就往上爬。';
    }
    var html = '';
    for (var lv = 10; lv >= 1; lv--) {
      var done = cert && lv >= cert;
      var now = S.rank.testing === lv && !S.over && S.mode === 'rank';
      var cls = done ? 'done' : (now ? 'now' : '');
      var st = done ? '已通過' : (now ? '挑戰中' : '未解鎖');
      if (!cert && lv === 10 && !now) st = '起點';
      html += '<div class="ladder-row ' + cls + '">' +
        '<span class="lv">' + lv + ' 級</span>' +
        '<span class="nm">' + RANKS[lv].name + '</span>' +
        '<span class="st">' + st + '</span></div>';
    }
    $('#rankLadder').innerHTML = html;
    var btn = $('#rankBtn');
    if (cert === 1) { btn.textContent = '已達頂峰'; btn.disabled = true; }
    else {
      btn.disabled = false;
      var next = cert ? cert - 1 : 10;
      btn.textContent = (S.rank.testing === next && !S.over) ? '重新開始本局' : '挑戰第 ' + next + ' 級';
    }
  }

  /* ---------- 彈窗 ---------- */
  var modalActions = [];
  function showModal(title, bodyHtml, actions, opts) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = bodyHtml;
    modalActions = actions || [];
    var wrap = $('#modalActions');
    wrap.innerHTML = '';
    modalActions.forEach(function (a, i) {
      var b = document.createElement('button');
      b.className = 'modal-btn' + (a.primary ? ' primary' : '');
      b.textContent = a.label;
      b.onclick = function () { a.onClick(); };
      wrap.appendChild(b);
    });
    $('#modal').hidden = false;
    if (opts && opts.autoClose) {
      setTimeout(hideModal, opts.autoClose);
    }
  }
  function hideModal() { $('#modal').hidden = true; }

  function notify(msg) {
    showModal('提醒', '<p>' + msg + '</p>', [{ label: '知道了', primary: true, onClick: hideModal }]);
  }

  /* ---------- 說明 ---------- */
  function showHelp(first) {
    var body = '' +
      '<p class="big">三種模式，三種玩法。</p>' +
      '<ul>' +
      '<li><b>教學模式</b>：你走完一步，教練立刻替這步打分（妙手／好棋／可行／疑問手／敗著），' +
      '並列出引擎推薦的前三名走法。可以無限悔棋，專門用來練手感。</li>' +
      '<li><b>對戰模式</b>：程式隨機安排對手，多數是軟柿子，讓你連勝建立信心；' +
      '但連勝越多，越可能遇到硬底子，輸到片甲不留也別意外。</li>' +
      '<li><b>棋力鑑定</b>：十級制。第 10 級最弱（滷肉腳，破鼓眾人搥），第 1 級最強（象棋宗師）。' +
      '打贏目前關卡才能往上爬，輸了不掉級。</li>' +
      '</ul>' +
      '<p><b>操作</b>：點棋子 → 點亮起的位置。Ctrl+Z 悔棋，F 全螢幕，Esc 取消選取。<br>' +
      '上方選單平時收起來，滑鼠移到畫面最上緣（或點上方的小標籤）就會滑出；' +
      '右側面板可選男聲／女聲，將軍時會喊給你聽。</p>' +
      '<p><b>規則提醒</b>：馬走日（有馬腿）、象走田（有象眼、不過河）、炮隔一子吃、' +
      '將帥不能對臉、被將軍必須解將。</p>' +
      (first
        ? '<p><b>先選你的音色</b>（點一下可試聽）：</p>' +
          '<div class="gender-pick" id="genderPick">' +
          '<button class="pick-btn' + (S.gender === 'male' ? ' active' : '') + '" data-g="male">男聲</button>' +
          '<button class="pick-btn' + (S.gender === 'female' ? ' active' : '') + '" data-g="female">女聲</button>' +
          '</div>' +
          '<p style="color:#9d8a6d;font-size:12.5px">之後可從右側面板或上方選單隨時更改。這份說明也能從上方選單再打開。</p>'
        : '');
    showModal('象棋棋力鑑定', body, [{ label: first ? '開始下棋' : '關閉', primary: true, onClick: hideModal }]);
    if (first) {
      $$('#genderPick .pick-btn').forEach(function (b) {
        b.addEventListener('click', function () { setGender(b.dataset.g, true); });
      });
    }
  }

  /* ---------- 綁事件 ---------- */
  function bindEvents() {
    gridEl.addEventListener('click', function (e) {
      var rect = gridEl.getBoundingClientRect();
      var c = Math.round((e.clientX - rect.left) / rect.width * 8);
      var r = Math.round((e.clientY - rect.top) / rect.height * 9);
      if (c < 0 || c > 8 || r < 0 || r > 9) return;
      onSquare(r * 9 + c);
    });

    $$('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.dataset.mode); });
    });

    $('#btnUndo').addEventListener('click', undo);
    $('#btnNew').addEventListener('click', function () { startGame(S.mode); });
    $('#btnHelp').addEventListener('click', function () { showHelp(false); });
    $('#btnHint').addEventListener('click', function () {
      if (S.mode === 'teach') {
        S.hintOn = !S.hintOn;
        $('#btnHint').classList.toggle('off', !S.hintOn);
        $('#hintToggle').checked = S.hintOn;
        renderMarks();
      } else if (S.mode === 'battle') {
        if (S.battle.hintUsed) { notify('本局提示已經用過了。'); return; }
        if (S.turn !== RED || S.over) { notify('現在不是你的回合。'); return; }
        S.battle.hintUsed = true;
        var a = XQ.analyze(S.board, RED, 2, 600);
        if (a.moves.length) {
          S.analysis = a;
          S.hintOn = true;
          renderMarks();
          notify('建議走 <b>' + XQ.moveToChinese(S.board, a.moves[0].move) + '</b>（金線所示）。');
        }
      } else {
        notify('棋力鑑定模式不提供提示，這樣級數才算自己的。');
      }
    });
    $('#btnSound').addEventListener('click', function () {
      S.sound = !S.sound;
      $('#btnSound').classList.toggle('off', !S.sound);
      if (S.sound) beep(660, 0.08, 'sine', 0.04);
    });
    $('#hintToggle').addEventListener('change', function (e) {
      S.hintOn = e.target.checked;
      $('#btnHint').classList.toggle('off', !S.hintOn);
      renderMarks();
    });
    $('#rankBtn').addEventListener('click', function () {
      if (S.rank.certified === 1) return;
      setMode('rank');
    });

    $$('#genderSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () { setGender(b.dataset.gender, true); });
    });
    $('#btnFull').addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', function () { syncFullBtn(); setTimeout(layout, 90); });
    document.addEventListener('webkitfullscreenchange', function () { syncFullBtn(); setTimeout(layout, 90); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('#modal').hidden) { hideModal(); return; }
        S.sel = -1; S.targets = []; renderPieces(); renderMarks();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      }
      if (!e.ctrlKey && !e.metaKey && (e.key === 'f' || e.key === 'F')) {
        toggleFullscreen();
      }
    });
  }

  /* ---------- 啟動 ---------- */
  function boot() {
    boardEl = $('#board');
    gridEl = $('#grid');
    piecesLayer = $('#piecesLayer');
    marksLayer = $('#marksLayer');

    layout();
    drawBoardSvg();
    loadSave();
    initVoices();
    initHeader();
    syncFullBtn();
    setGender(S.gender, false);
    bindEvents();
    window.addEventListener('resize', layout);

    setMode('teach');

    var seen = false;
    try { seen = localStorage.getItem('xq.intro') === '1'; } catch (e) { }
    if (!seen) {
      setTimeout(function () { showHelp(true); }, 350);
      try { localStorage.setItem('xq.intro', '1'); } catch (e) { }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* 供外部測試/除錯使用（不影響遊戲） */
  window.__xq = {
    get state() { return S; },
    XQ: XQ,
    voices: VOICES,
    startGame: startGame,
    setMode: setMode,
    finishGame: finishGame,
    renderAll: renderAll
  };
})();
