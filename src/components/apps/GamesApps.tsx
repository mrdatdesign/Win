import React, { useEffect, useRef, useState } from 'react';
import { Flag, RotateCcw } from 'lucide-react';

// --- MINESWEEPER ---
interface Cell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adj: number;
}

const SIZE = 9;
const MINES = 10;

function makeBoard(): Cell[][] {
  const board: Cell[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => ({ mine: false, revealed: false, flagged: false, adj: 0 })),
  );
  let placed = 0;
  while (placed < MINES) {
    const r = Math.floor(Math.random() * SIZE);
    const c = Math.floor(Math.random() * SIZE);
    if (!board[r][c].mine) {
      board[r][c].mine = true;
      placed++;
    }
  }
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c].mine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc].mine) count++;
        }
      }
      board[r][c].adj = count;
    }
  }
  return board;
}

const NUM_COLORS = ['', 'text-blue-600', 'text-emerald-600', 'text-rose-600', 'text-indigo-700', 'text-amber-700', 'text-teal-600', 'text-slate-900', 'text-slate-500'];

export const MinesweeperApp: React.FC = () => {
  const [board, setBoard] = useState<Cell[][]>(() => makeBoard());
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [time, setTime] = useState(0);

  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => setTime((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const reset = () => {
    setBoard(makeBoard());
    setStatus('playing');
    setTime(0);
  };

  const reveal = (r: number, c: number) => {
    if (status !== 'playing') return;
    const next = board.map((row) => row.map((cell) => ({ ...cell })));
    const target = next[r][c];
    if (target.revealed || target.flagged) return;
    if (target.mine) {
      for (const row of next) {
        for (const cell of row) {
          if (cell.mine) cell.revealed = true;
        }
      }
      setBoard(next);
      setStatus('lost');
      return;
    }
    const stack: Array<[number, number]> = [[r, c]];
    while (stack.length) {
      const [cr, cc] = stack.pop()!;
      const cell = next[cr][cc];
      if (cell.revealed || cell.flagged) continue;
      cell.revealed = true;
      if (cell.adj === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !next[nr][nc].revealed) {
              stack.push([nr, nc]);
            }
          }
        }
      }
    }
    setBoard(next);
    const unrevealedSafe = next.flat().filter((cell) => !cell.mine && !cell.revealed).length;
    if (unrevealedSafe === 0) setStatus('won');
  };

  const toggleFlag = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    if (status !== 'playing') return;
    const next = board.map((row) => row.map((cell) => ({ ...cell })));
    if (next[r][c].revealed) return;
    next[r][c].flagged = !next[r][c].flagged;
    setBoard(next);
  };

  const flags = board.flat().filter((cell) => cell.flagged).length;

  return (
    <div className="flex flex-col h-full items-center justify-between p-4 bg-slate-100 dark:bg-slate-900 select-none">
      <div className="w-full max-w-[330px] flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums">
        <span>Mìn: {MINES - flags}</span>
        <button
          type="button"
          onClick={reset}
          className="flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white font-sans font-medium"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{status === 'won' ? 'Thắng!' : status === 'lost' ? 'Thua!' : 'Chơi lại'}</span>
        </button>
        <span>{String(time).padStart(3, '0')}s</span>
      </div>

      <div className="grid grid-cols-9 gap-1 p-2 rounded-xl bg-slate-300 dark:bg-slate-800">
        {board.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => reveal(r, c)}
              onContextMenu={(e) => toggleFlag(e, r, c)}
              className={`w-8 h-8 rounded flex items-center justify-center text-xs font-bold transition-colors ${
                cell.revealed
                  ? cell.mine
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-900'
                  : 'bg-white dark:bg-slate-700 hover:bg-blue-50 dark:hover:bg-slate-600 shadow-sm'
              }`}
            >
              {cell.revealed ? (
                cell.mine ? (
                  '●'
                ) : cell.adj > 0 ? (
                  <span className={NUM_COLORS[cell.adj]}>{cell.adj}</span>
                ) : null
              ) : cell.flagged ? (
                <Flag className="w-3.5 h-3.5 text-rose-500" />
              ) : null}
            </button>
          )),
        )}
      </div>

      <div className="text-[11px] text-slate-500">Chuột trái để mở ô · Chuột phải để cắm cờ</div>
    </div>
  );
};

// --- SNAKE ---
type Pt = { x: number; y: number };
const GRID = 16;

export const SnakeApp: React.FC = () => {
  const [snake, setSnake] = useState<Pt[]>([
    { x: 8, y: 8 },
    { x: 7, y: 8 },
  ]);
  const [food, setFood] = useState<Pt>({ x: 12, y: 8 });
  const [dir, setDir] = useState<Pt>({ x: 1, y: 0 });
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(() => Number(localStorage.getItem('winweb_snake_best') || 0));
  const [gameOver, setGameOver] = useState(false);
  const dirRef = useRef(dir);
  dirRef.current = dir;

  const restart = () => {
    setSnake([{ x: 8, y: 8 }, { x: 7, y: 8 }]);
    setDir({ x: 1, y: 0 });
    setFood({ x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) });
    setScore(0);
    setGameOver(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const cur = dirRef.current;
      if (e.key === 'ArrowUp' && cur.y === 0) setDir({ x: 0, y: -1 });
      else if (e.key === 'ArrowDown' && cur.y === 0) setDir({ x: 0, y: 1 });
      else if (e.key === 'ArrowLeft' && cur.x === 0) setDir({ x: -1, y: 0 });
      else if (e.key === 'ArrowRight' && cur.x === 0) setDir({ x: 1, y: 0 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (gameOver) return;
    const id = window.setInterval(() => {
      setSnake((prev) => {
        const d = dirRef.current;
        const head = {
          x: (prev[0].x + d.x + GRID) % GRID,
          y: (prev[0].y + d.y + GRID) % GRID,
        };
        if (prev.some((p) => p.x === head.x && p.y === head.y)) {
          setGameOver(true);
          return prev;
        }
        const next = [head, ...prev];
        if (head.x === food.x && head.y === food.y) {
          setScore((s) => {
            const ns = s + 10;
            if (ns > best) {
              setBest(ns);
              localStorage.setItem('winweb_snake_best', String(ns));
            }
            return ns;
          });
          setFood({ x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) });
        } else {
          next.pop();
        }
        return next;
      });
    }, 135);
    return () => window.clearInterval(id);
  }, [best, food, gameOver]);

  return (
    <div className="flex flex-col h-full items-center justify-between p-4 bg-slate-950 text-slate-100 select-none">
      <div className="w-full max-w-[360px] flex items-center justify-between text-xs font-mono tabular-nums">
        <span>Điểm: {score}</span>
        <span>Kỷ lục: {best}</span>
        <button
          type="button"
          onClick={restart}
          className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-medium"
        >
          Chơi lại
        </button>
      </div>

      <div
        className="grid bg-slate-900 border border-slate-700 rounded-lg overflow-hidden relative"
        style={{
          gridTemplateColumns: `repeat(${GRID}, 1fr)`,
          width: 352,
          height: 352,
        }}
      >
        {Array.from({ length: GRID * GRID }).map((_, i) => {
          const x = i % GRID;
          const y = Math.floor(i / GRID);
          const isHead = snake[0].x === x && snake[0].y === y;
          const isBody = !isHead && snake.some((p) => p.x === x && p.y === y);
          const isFood = food.x === x && food.y === y;
          return (
            <div
              key={i}
              className={`${
                isHead
                  ? 'bg-emerald-400 rounded-sm'
                  : isBody
                    ? 'bg-emerald-600 rounded-[2px]'
                    : isFood
                      ? 'bg-rose-500 rounded-full scale-75'
                      : 'border-[0.5px] border-slate-800/40'
              }`}
            />
          );
        })}
        {gameOver && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-3">
            <div className="text-lg font-semibold">Kết thúc! Điểm: {score}</div>
            <button
              type="button"
              onClick={restart}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium"
            >
              Chơi ván mới
            </button>
          </div>
        )}
      </div>

      <div className="text-[11px] text-slate-400">Dùng các phím mũi tên ↑ ↓ ← → để điều khiển</div>
    </div>
  );
};
