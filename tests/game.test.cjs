const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');

function createElement() {
  const properties = {};
  return {
    children: [],
    value: '',
    dataset: {},
    listeners: {},
    classList: { add() {} },
    style: {
      setProperty(name, value) { properties[name] = String(value); },
      getPropertyValue(name) { return properties[name] || ''; }
    },
    append(child) { this.children.push(child); },
    replaceChildren() { this.children = []; },
    setAttribute() {},
    addEventListener(name, callback) { this.listeners[name] = callback; },
    focus() {},
    setPointerCapture() {}
  };
}

function createGame(storage = {}) {
  const elements = {};
  let timer = null;
  const context = vm.createContext({
    document: {
      getElementById(id) { return elements[id] ||= createElement(); },
      querySelector() { return elements.board ||= createElement(); },
      createElement,
      addEventListener() {}
    },
    localStorage: {
      getItem(key) { return storage[key] ?? null; },
      setItem(key, value) { storage[key] = value; }
    },
    window: { matchMedia() { return { matches: false }; } },
    Math: Object.create(Math),
    setTimeout(callback) { timer = callback; return 1; },
    clearTimeout() { timer = null; }
  });
  context.Math.random = () => 0;
  vm.runInContext(source, context);
  return {
    context,
    elements,
    storage,
    run(code) {
      const result = vm.runInContext(code, context);
      return result === undefined ? undefined : JSON.parse(JSON.stringify(result));
    },
    setBoard(board) {
      this.run(`stopAnimation(); board.splice(0, 4, ...${JSON.stringify(board)}); score = 0; previousState = null; gameOver = false; resultSaved = false; renderBoard();`);
    },
    finishAnimation() {
      const callback = timer;
      timer = null;
      if (callback) callback();
    }
  };
}

function emptyBoard() {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

const fullBoard = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];

function pointer(x, y, id = 1) {
  return { clientX: x, clientY: y, pointerId: id, button: 0, target: { closest() { return false; } } };
}

test('Поле создаётся из 16 клеток', () => {
  const game = createGame();
  assert.equal(game.elements.grid.children.length, 16);
});

test('Начало игры: от 1 до 3 плиток со значением 2 или 4', () => {
  const game = createGame();
  for (const random of [0, 0.4, 0.999]) {
    game.context.Math.random = () => random;
    game.run('startNewGame()');
    const values = game.run('board.flat().filter(Boolean)');
    assert.equal(values.length, 1 + Math.floor(random * 3));
    assert.ok(values.every(value => value === 2 || value === 4));
  }
});

test('Каскады и очки соответствуют примерам задания', () => {
  const game = createGame();
  for (const [input, output, points] of [
    [[4, 4, 4, 4], [16, 0, 0, 0], 32],
    [[16, 16, 2, 2], [32, 4, 0, 0], 36],
    [[2, 2, 2, 2], [8, 0, 0, 0], 16],
    [[4, 4, 8, 0], [16, 0, 0, 0], 24],
    [[0, 2, 0, 2], [4, 0, 0, 0], 4],
    [[2, 4, 8, 16], [2, 4, 8, 16], 0],
    [[0, 0, 0, 0], [0, 0, 0, 0], 0]
  ]) {
    const result = game.run(`mergeLine(${JSON.stringify(input)})`);
    assert.deepEqual(result.numbers, output);
    assert.equal(result.points, points);
  }
});

for (const direction of ['left', 'right', 'up', 'down']) {
  test(`Движение, слияние и отмена: ${direction}`, () => {
    const game = createGame();
    const board = emptyBoard();
    const vertical = direction === 'up' || direction === 'down';
    const reversed = direction === 'right' || direction === 'down';
    for (let index = 0; index < 4; index++) board[vertical ? index : 0][vertical ? 0 : index] = 4;
    game.setBoard(board);
    assert.equal(game.run(`moveTiles('${direction}')`), true);
    assert.equal(game.run('score'), 32);
    const row = vertical && reversed ? 3 : 0;
    const column = !vertical && reversed ? 3 : 0;
    assert.equal(game.run(`board[${row}][${column}]`), 16);
    for (const tile of game.elements.tiles.children) {
      assert.equal(Number(tile.style.getPropertyValue(vertical ? '--row' : '--column')), reversed ? 3 : 0);
    }
    game.finishAnimation();
    game.run('undoMove()');
    assert.deepEqual(game.run('board'), board);
    assert.equal(game.run('score'), 0);
    assert.equal(game.run('previousState'), null);
  });
}

test('После хода появляются 1–2 плитки в разных свободных клетках', () => {
  for (const random of [0, 0.999]) {
    const game = createGame();
    const board = emptyBoard();
    board[1][1] = 8;
    game.setBoard(board);
    game.context.Math.random = () => random;
    game.run("moveTiles('left')");
    const after = game.run('board');
    assert.equal(after[1][0], 8);
    assert.equal(after.flat().filter(Boolean).length, random === 0 ? 2 : 3);
    assert.ok(after.flat().every(value => [0, 2, 4, 8].includes(value)));
  }
});

test('Неизменяющий ход не создаёт плитки и сохраняет возможность отмены', () => {
  const game = createGame();
  game.run("moveTiles('right')");
  game.finishAnimation();
  const board = game.run('board');
  const previous = game.run('previousState');
  assert.equal(game.run("moveTiles('up')"), false);
  assert.deepEqual(game.run('board'), board);
  assert.deepEqual(game.run('previousState'), previous);
});

test('Генерация не перезаписывает занятые клетки', () => {
  const game = createGame();
  const board = fullBoard.map(row => row.slice());
  board[3][3] = 0;
  game.setBoard(board);
  assert.equal(game.run('addRandomTiles(2).length'), 1);
  assert.deepEqual(game.run('board.slice(0, 3)'), board.slice(0, 3));
  assert.equal(game.run('addRandomTiles(2).length'), 0);
});

test('Проигрыш запрещает ход и отмену; 2048 не завершает игру', () => {
  const game = createGame();
  game.setBoard(fullBoard);
  assert.equal(game.run('hasAvailableMoves()'), false);
  game.run("moveTiles('left')");
  assert.equal(game.run('gameOver'), true);
  assert.equal(game.elements['game-over'].hidden, false);
  game.run('undoMove()');
  assert.deepEqual(game.run('board'), fullBoard);
  const board = emptyBoard();
  board[0][0] = 2048;
  game.setBoard(board);
  assert.equal(game.run('hasAvailableMoves()'), true);
  const mergeable = fullBoard.map(row => row.slice());
  mergeable[0][0] = 4;
  game.setBoard(mergeable);
  assert.equal(game.run('hasAvailableMoves()'), true);
});

test('Быстрые ходы заблокированы; перезапуск отменяет старую анимацию', () => {
  const game = createGame();
  game.run("moveTiles('right')");
  const board = game.run('board');
  assert.equal(game.run("moveTiles('down')"), false);
  game.run('undoMove()');
  assert.deepEqual(game.run('board'), board);
  game.run('startNewGame()');
  game.finishAnimation();
  assert.equal(game.run('score'), 0);
  assert.equal(game.run('animating'), false);
  assert.equal(game.run('previousState'), null);
  assert.equal(game.run('board.flat().filter(Boolean).length'), 1);
});

test('При уменьшении движения анимация не задерживает игру', () => {
  const game = createGame();
  game.context.window.matchMedia = () => ({ matches: true });
  game.run("moveTiles('right')");
  assert.equal(game.run('animating'), false);
  assert.equal(game.elements.tiles.children.length, game.run('board.flat().filter(Boolean).length'));
});

test('После повторного открытия восстанавливаются поле, очки и отмена', () => {
  const game = createGame();
  const board = emptyBoard();
  board[0] = [4, 4, 4, 4];
  game.setBoard(board);
  game.run("moveTiles('left')");
  const restored = createGame(game.storage);
  assert.deepEqual(restored.run('board'), game.run('board'));
  assert.equal(restored.run('score'), 32);
  restored.run('undoMove()');
  assert.deepEqual(restored.run('board'), board);
  assert.equal(restored.run('score'), 0);
});

test('Повреждённые сохранения не мешают начать игру', () => {
  for (const value of ['bad JSON', '{}', JSON.stringify({ board: [[3]], score: -1 })]) {
    const game = createGame({ '2048-session': value });
    assert.equal(game.run('score'), 0);
    assert.equal(game.run('board.flat().filter(Boolean).length'), 1);
  }
});

test('Недоступное хранилище не ломает игру и не выдаёт запись за сохранённую', () => {
  const game = createGame();
  game.context.localStorage.setItem = () => { throw new Error('Storage disabled'); };
  game.run('startNewGame()');
  assert.ok(game.elements['storage-message'].textContent);
  game.setBoard(fullBoard);
  game.run("gameOver = true; document.getElementById('player-name').value = 'Лиана'; saveResult({ preventDefault() {} });");
  assert.equal(game.run('resultSaved'), false);
});

test('Имя обязательно; результат сохраняется один раз и переживает обновление', () => {
  const game = createGame();
  game.setBoard(fullBoard);
  game.run("gameOver = true; score = 100; document.getElementById('player-name').value = '  '; saveResult({ preventDefault() {} });");
  assert.equal(game.run('resultSaved'), false);
  game.run("document.getElementById('player-name').value = '<b>Лиана</b>'; saveResult({ preventDefault() {} }); saveResult({ preventDefault() {} });");
  assert.equal(game.run('records.length'), 1);
  assert.equal(game.elements.records.children[0].children[0].textContent, '<b>Лиана</b>');
  const restored = createGame(game.storage);
  assert.equal(restored.run('resultSaved'), true);
  assert.equal(restored.elements['result-form'].hidden, true);
  assert.equal(restored.elements['saved-message'].hidden, false);
});

test('Рекорды сортируются по очкам и ограничиваются десятью строками', () => {
  const records = Array.from({ length: 12 }, (_, score) => ({ name: 'Игрок', score, date: '2026-12-02T10:00:00Z' }));
  records.push({ name: '', score: -1, date: 'bad' });
  const game = createGame({ '2048-records': JSON.stringify(records) });
  assert.equal(game.run('records.length'), 10);
  assert.equal(game.run('records[0].score'), 11);
  assert.equal(game.run('records[9].score'), 2);
});

test('Просмотр рекордов и ввод имени не двигают поле', () => {
  const game = createGame();
  const board = game.run('board');
  game.run('toggleLeaders(true)');
  assert.equal(game.run("moveTiles('right')"), false);
  assert.equal(game.elements['play-area'].hidden, true);
  game.run("toggleLeaders(false); handleKeyDown({ key: 'ArrowRight', target: { tagName: 'INPUT' }, preventDefault() {} });");
  assert.deepEqual(game.run('board'), board);
});

test('Свайп двигает плитки; короткое касание и отмена жеста — нет', () => {
  const game = createGame();
  const listeners = game.elements.board.listeners;
  listeners.pointerdown(pointer(0, 0));
  listeners.pointerup(pointer(10, 5));
  assert.equal(game.run('board[0][0]'), 2);
  listeners.pointerdown(pointer(0, 0));
  listeners.pointercancel();
  listeners.pointerup(pointer(100, 0));
  assert.equal(game.run('board[0][0]'), 2);
  listeners.pointerdown(pointer(0, 0));
  listeners.pointerup(pointer(100, 0));
  assert.equal(game.run('board[0][3]'), 2);
});

test('Новая игра и просмотр рекордов сбрасывают незавершённый свайп', () => {
  const game = createGame();
  const listeners = game.elements.board.listeners;
  listeners.pointerdown(pointer(0, 0));
  game.run('startNewGame()');
  listeners.pointerup(pointer(100, 0));
  assert.equal(game.run('board[0][0]'), 2);
  assert.equal(game.run('previousState'), null);
  listeners.pointerdown(pointer(0, 0));
  game.run('toggleLeaders(true); toggleLeaders(false)');
  listeners.pointerup(pointer(100, 0));
  assert.equal(game.run('previousState'), null);
});

test('Ресурсы страницы и favicon существуют', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of source.matchAll(/getElementById\('([^']+)'\)/g)) assert.ok(ids.includes(match[1]), match[1]);
  assert.match(html, /rel="icon"[^>]+href="img\/favicon.svg"/);
  for (const file of ['css/style.css', 'js/app.js', 'img/favicon.svg']) assert.ok(fs.existsSync(path.join(root, file)));
});
