const board = Array.from({ length: 4 }, () => Array(4).fill(0));
let score = 0;
let previousState = null;
let gameOver = false;
let resultSaved = false;
let leadersOpen = false;
let records = [];
let animationTimer = null;
let animating = false;

const gridElement = document.getElementById('grid');
const tilesElement = document.getElementById('tiles');
const scoreElement = document.getElementById('score');

const undoButton = document.getElementById('undo');
const gameOverElement = document.getElementById('game-over');

function createGrid() {
  gridElement.replaceChildren();
  for (let row = 0; row < board.length; row++) {
    for (let column = 0; column < board[row].length; column++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      gridElement.append(cell);
    }
  }
}

function renderBoard(newCells = [], mergedCells = []) {
  tilesElement.replaceChildren();

  for (let row = 0; row < board.length; row++) {
    for (let column = 0; column < board[row].length; column++) {
      const value = board[row][column];
      if (value === 0) {
        continue;
      }
      const tile = document.createElement('div');
      tile.className = `tile tile-${value}`;
      const face = document.createElement('span');
      face.className = 'tile-face';
      face.textContent = value;
      if (newCells.some(cell => cell.row === row && cell.column === column)) {
        face.classList.add('appear');
      }
      if (mergedCells.some(cell => cell.row === row && cell.column === column)) {
        face.classList.add('merge');
      }
      tile.append(face);
      tile.style.setProperty('--tile-hue', (Math.log2(value) * 37 + 300) % 360);
      tile.dataset.digits = String(value).length;
      tile.style.setProperty('--number-size', `${Math.min(44, 115 / String(value).length)}cqw`);
      tile.style.setProperty('--row', row);
      tile.style.setProperty('--column', column);
      tile.setAttribute('aria-label', `Строка ${row + 1}, столбец ${column + 1}: ${value}`);
      tilesElement.append(tile);
    }
  }
  scoreElement.textContent = score;
  undoButton.disabled = previousState === null || gameOver;
  gameOverElement.hidden = !gameOver;
  boardElement.style.setProperty('touch-action', gameOver ? 'pan-y' : 'none');
  document.getElementById('final-score').textContent = score;
  document.getElementById('result-form').hidden = resultSaved;
  document.getElementById('saved-message').hidden = !resultSaved;
  saveSession();
}

function mergeLine(line) {
  let numbers = [];
  for (let index = 0; index < line.length; index++) {
    if (line[index] !== 0) {
      numbers.push({ value: line[index], sources: [index] });
    }
  }
  let merged = true;
  let points = 0;
  while (merged) {
    merged = false;
    const next = [];
    for (let index = 0; index < numbers.length; index++) {
      if (index + 1 < numbers.length && numbers[index].value === numbers[index + 1].value) {
        const value = numbers[index].value * 2;
        next.push({ value, sources: [...numbers[index].sources, ...numbers[index + 1].sources] });
        points += value;
        index++;
        merged = true;
      } else {
        next.push(numbers[index]);
      }
    }
    numbers = next;
  }
  const sources = numbers.map(number => number.sources);
  const values = numbers.map(number => number.value);
  while (values.length < line.length) {
    values.push(0);
  }
  return { numbers: values, points, sources };
}

function moveTiles(direction) {
  if (gameOver || leadersOpen || animating) {
    return false;
  }
  const savedState = { board: board.map(row => row.slice()), score };
  let gainedPoints = 0;
  const movements = [];
  const mergedCells = [];
  const vertical = direction === 'up' || direction === 'down';
  const reversed = direction === 'right' || direction === 'down';
  let changed = false;

  for (let index = 0; index < board.length; index++) {
    const line = [];
    for (let position = 0; position < board.length; position++) {
      line.push(vertical ? board[position][index] : board[index][position]);
    }
    if (reversed) {
      line.reverse();
    }
    const mergedLine = mergeLine(line);
    const result = mergedLine.numbers;
    gainedPoints += mergedLine.points;
    for (let target = 0; target < mergedLine.sources.length; target++) {
      const targetPosition = reversed ? board.length - 1 - target : target;
      const row = vertical ? targetPosition : index;
      const column = vertical ? index : targetPosition;
      if (mergedLine.sources[target].length > 1) {
        mergedCells.push({ row, column });
      }
      for (const source of mergedLine.sources[target]) {
        const sourcePosition = reversed ? board.length - 1 - source : source;
        movements.push({
          fromRow: vertical ? sourcePosition : index,
          fromColumn: vertical ? index : sourcePosition,
          row,
          column
        });
      }
    }
    if (reversed) {
      result.reverse();
    }
    for (let position = 0; position < board.length; position++) {
      const row = vertical ? position : index;
      const column = vertical ? index : position;

      if (board[row][column] !== result[position]) {
        changed = true;
      }

      board[row][column] = result[position];
    }
  }
  if (changed) {
    previousState = savedState;
    score += gainedPoints;
    const newCells = addRandomTiles(1 + Math.floor(Math.random() * 2));
    gameOver = !hasAvailableMoves();
    saveSession();
    animateMove(movements, newCells, mergedCells);
  } else {
    gameOver = !hasAvailableMoves();
    renderBoard();
  }
  return changed;
}

function stopAnimation() {
  clearTimeout(animationTimer);
  animationTimer = null;
  animating = false;
}

function animateMove(movements, newCells, mergedCells) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    renderBoard();
    return;
  }
  animating = true;
  undoButton.disabled = true;
  for (const tile of tilesElement.children) {
    const row = Number(tile.style.getPropertyValue('--row'));
    const column = Number(tile.style.getPropertyValue('--column'));
    const movement = movements.find(item => item.fromRow === row && item.fromColumn === column);
    if (movement) {
      tile.style.setProperty('--row', movement.row);
      tile.style.setProperty('--column', movement.column);
    }
  }
  animationTimer = setTimeout(() => {
    animating = false;
    animationTimer = null;
    renderBoard(newCells, mergedCells);
  }, 180);
}

function addRandomTiles(count) {
  const newCells = [];
  const emptyCells = [];
  for (let row = 0; row < board.length; row++) {
    for (let column = 0; column < board[row].length; column++) {
      if (board[row][column] === 0) {
        emptyCells.push({ row, column });
      }
    }
  }
  for (let index = 0; index < count && emptyCells.length > 0; index++) {
    const randomIndex = Math.floor(Math.random() * emptyCells.length);
    const cell = emptyCells.splice(randomIndex, 1)[0];
    board[cell.row][cell.column] = Math.random() < 0.5 ? 2 : 4;
    newCells.push(cell);
  }
  return newCells;
}

function hasAvailableMoves() {
  for (let row = 0; row < board.length; row++) {
    for (let column = 0; column < board[row].length; column++) {
      const value = board[row][column];
      if (value === 0 ||
          (column < board.length - 1 && value === board[row][column + 1]) ||
          (row < board.length - 1 && value === board[row + 1][column])) {
        return true;
      }
    }
  }
  return false;
}

function startNewGame() {
  stopAnimation();
  swipeStart = null;
  for (const row of board) {
    row.fill(0);
  }
  score = 0;
  previousState = null;
  gameOver = false;
  resultSaved = false;
  document.getElementById('player-name').value = '';
  document.getElementById('name-error').textContent = '';
  addRandomTiles(1 + Math.floor(Math.random() * 3));
  renderBoard();
}

function undoMove() {
  if (previousState === null || gameOver || leadersOpen || animating) {
    return;
  }
  for (let row = 0; row < board.length; row++) {
    board[row] = previousState.board[row].slice();
  }
  score = previousState.score;
  previousState = null;
  renderBoard();
}

function handleKeyDown(event) {
  if (leadersOpen || gameOver || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName) || event.target?.isContentEditable) {
    return;
  }
  const directions = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down'
  };
  const direction = directions[event.key];
  if (!direction || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  event.preventDefault();
  moveTiles(direction);
}

function readStorage(key) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? null : JSON.parse(value);
  } catch {
    document.getElementById('storage-message').textContent = 'Сохранение недоступно или повреждено. Игра продолжит работать без гарантии сохранения.';
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    document.getElementById('storage-message').textContent = 'Браузер не разрешил сохранение. Данные могут пропасть после закрытия страницы.';
    return false;
  }
}

function saveSession() {
  writeStorage('2048-session', { board, score, previousState, resultSaved });
}

function validBoard(value) {
  return Array.isArray(value) && value.length === 4 && value.every(row =>
    Array.isArray(row) && row.length === 4 && row.every(number =>
      Number.isSafeInteger(number) && (number === 0 || (number >= 2 && Number.isInteger(Math.log2(number))))));
}

function validState(value) {
  return value && validBoard(value.board) && Number.isSafeInteger(value.score) && value.score >= 0;
}

function restoreSession() {
  const session = readStorage('2048-session');
  if (!validState(session) || !session.board.flat().some(value => value !== 0)) {
    return false;
  }
  for (let row = 0; row < board.length; row++) {
    board[row] = session.board[row].slice();
  }
  score = session.score;
  previousState = validState(session.previousState) ? session.previousState : null;
  gameOver = !hasAvailableMoves();
  resultSaved = gameOver && session.resultSaved === true;
  renderBoard();
  return true;
}

function loadRecords() {
  const savedRecords = readStorage('2048-records');
  if (Array.isArray(savedRecords)) {
    records = savedRecords.filter(record => record && typeof record.name === 'string' &&
      record.name.trim().length > 0 && record.name.length <= 30 &&
      Number.isSafeInteger(record.score) && record.score >= 0 &&
      typeof record.date === 'string' && Number.isFinite(Date.parse(record.date)));
  }
  records.sort((first, second) => second.score - first.score || Date.parse(first.date) - Date.parse(second.date));
  records = records.slice(0, 10);
}

function renderRecords() {
  const body = document.getElementById('records');
  body.replaceChildren();
  for (const record of records) {
    const row = document.createElement('tr');
    for (const value of [record.name, record.score, new Date(record.date).toLocaleDateString('ru-RU')]) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }
    body.append(row);
  }
  document.getElementById('empty-records').hidden = records.length > 0;
}

function saveResult(event) {
  event.preventDefault();
  if (!gameOver || resultSaved) {
    return;
  }
  const name = document.getElementById('player-name').value.trim();
  const error = document.getElementById('name-error');
  if (name.length === 0 || name.length > 30) {
    error.textContent = 'Введите имя от 1 до 30 символов.';
    return;
  }
  const nextRecords = [...records, { name, score, date: new Date().toISOString() }];
  nextRecords.sort((first, second) => second.score - first.score || Date.parse(first.date) - Date.parse(second.date));
  if (!writeStorage('2048-records', nextRecords.slice(0, 10))) {
    error.textContent = 'Не удалось сохранить результат. Проверьте разрешения браузера.';
    return;
  }
  records = nextRecords.slice(0, 10);
  resultSaved = true;
  error.textContent = '';
  renderRecords();
  renderBoard();
}

function toggleLeaders(open) {
  swipeStart = null;
  leadersOpen = open;
  document.getElementById('leaderboard').hidden = !open;
  document.getElementById('play-area').hidden = open;
  document.getElementById('show-leaders').setAttribute('aria-expanded', String(open));
  document.getElementById(open ? 'close-leaders' : 'show-leaders').focus();
}

let swipeStart = null;
const boardElement = document.querySelector('.board');
boardElement.addEventListener('pointerdown', event => {
  if (gameOver || leadersOpen || event.isPrimary === false || event.button !== 0 || event.target.closest('button, input, form')) {
    return;
  }
  swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  boardElement.setPointerCapture(event.pointerId);
});
boardElement.addEventListener('pointerup', event => {
  if (!swipeStart || event.pointerId !== swipeStart.id) {
    return;
  }
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) {
    return;
  }
  moveTiles(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
boardElement.addEventListener('pointercancel', () => { swipeStart = null; });
boardElement.addEventListener('lostpointercapture', () => { swipeStart = null; });

createGrid();
loadRecords();
renderRecords();
if (!restoreSession()) {
  startNewGame();
}
undoButton.addEventListener('click', undoMove);
document.getElementById('new-game').addEventListener('click', startNewGame);
document.getElementById('restart').addEventListener('click', startNewGame);
document.getElementById('result-form').addEventListener('submit', saveResult);
document.getElementById('show-leaders').addEventListener('click', () => toggleLeaders(true));
document.getElementById('close-leaders').addEventListener('click', () => toggleLeaders(false));
document.addEventListener('keydown', handleKeyDown);
