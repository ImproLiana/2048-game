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

createGrid();
renderBoard();
