const board = Array.from({ length: 4 }, () => Array(4).fill(0));
let score = 0;
let previousState = null;
let gameOver = false;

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

function renderBoard() {
  tilesElement.replaceChildren();

  for (let row = 0; row < board.length; row++) {
    for (let column = 0; column < board[row].length; column++) {
      const value = board[row][column];
      if (value === 0) {
        continue;
      }
      const tile = document.createElement('div');
      tile.className = `tile tile-${value}`;
      tile.textContent = value;
      tile.style.setProperty('--row', row);
      tile.style.setProperty('--column', column);
      tile.setAttribute('aria-label', `Строка ${row + 1}, столбец ${column + 1}: ${value}`);
      tilesElement.append(tile);
    }
  }
  scoreElement.textContent = score;
  undoButton.disabled = previousState === null || gameOver;
  gameOverElement.hidden = !gameOver;
  document.getElementById('final-score').textContent = score;
}

function mergeLine(line) {
  let numbers = line.filter(value => value !== 0);
  let merged = true;
  let points = 0;
  while (merged) {
    merged = false;
    const next = [];
    for (let index = 0; index < numbers.length; index++) {
      if (index + 1 < numbers.length && numbers[index] === numbers[index + 1]) {
        const value = numbers[index] * 2;
        next.push(value);
        points += value;
        index++;
        merged = true;
      } else {
        next.push(numbers[index]);
      }
    }
    numbers = next;
  }
  while (numbers.length < line.length) {
    numbers.push(0);
  }
  return { numbers, points };
}

function moveTiles(direction) {
  if (gameOver) {
    return false;
  }
  const savedState = { board: board.map(row => row.slice()), score };
  let gainedPoints = 0;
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
    addRandomTiles(1 + Math.floor(Math.random() * 2));
  }
  gameOver = !hasAvailableMoves();
  renderBoard();
  return changed;
}

function addRandomTiles(count) {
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
  }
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
  for (const row of board) {
    row.fill(0);
  }
  score = 0;
  previousState = null;
  gameOver = false;
  addRandomTiles(1 + Math.floor(Math.random() * 3));
  renderBoard();
}

function undoMove() {
  if (previousState === null || gameOver) {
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

createGrid();
startNewGame();
undoButton.addEventListener('click', undoMove);
document.getElementById('new-game').addEventListener('click', startNewGame);
document.getElementById('restart').addEventListener('click', startNewGame);
document.addEventListener('keydown', handleKeyDown);
