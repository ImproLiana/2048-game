const board = [
  [2, 0, 0, 0],
  [0, 4, 0, 0],
  [0, 0, 8, 0],
  [0, 0, 0, 16]
];
let score = 0;

const gridElement = document.getElementById('grid');
const tilesElement = document.getElementById('tiles');
const scoreElement = document.getElementById('score');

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
}

function mergeLine(line) {
  let numbers = line.filter(value => value !== 0);
  let merged = true;
  while (merged) {
    merged = false;
    const next = [];
    for (let index = 0; index < numbers.length; index++) {
      if (index + 1 < numbers.length && numbers[index] === numbers[index + 1]) {
        next.push(numbers[index] * 2);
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
  return numbers;
}

function moveTiles(direction) {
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
    const result = mergeLine(line);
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
    renderBoard();
  }
  return changed;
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
renderBoard();
document.addEventListener('keydown', handleKeyDown);
