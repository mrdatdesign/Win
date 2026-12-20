import React, { useState } from 'react';
import { Delete } from 'lucide-react';

export const CalcApp: React.FC = () => {
  const [display, setDisplay] = useState('0');
  const [prev, setPrev] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [resetNext, setResetNext] = useState(false);
  const [expr, setExpr] = useState('');

  const inputDigit = (d: string) => {
    if (resetNext || display === '0') {
      setDisplay(d === '.' ? '0.' : d);
      setResetNext(false);
      return;
    }
    if (d === '.' && display.includes('.')) return;
    setDisplay(display + d);
  };

  const compute = (a: number, b: number, operator: string): number => {
    switch (operator) {
      case '+': return a + b;
      case '-': return a - b;
      case '×': return a * b;
      case '÷': return b === 0 ? NaN : a / b;
      default: return b;
    }
  };

  const chooseOp = (nextOp: string) => {
    const val = parseFloat(display);
    if (Number.isNaN(val)) return;
    if (prev !== null && op && !resetNext) {
      const r = compute(prev, val, op);
      setDisplay(Number.isNaN(r) ? 'Lỗi' : String(Number(r.toPrecision(12))));
      setPrev(r);
      setExpr(`${Number(r.toPrecision(12))} ${nextOp}`);
    } else {
      setPrev(val);
      setExpr(`${val} ${nextOp}`);
    }
    setOp(nextOp);
    setResetNext(true);
  };

  const equals = () => {
    if (prev === null || !op) return;
    const val = parseFloat(display);
    const r = compute(prev, val, op);
    setExpr(`${prev} ${op} ${val} =`);
    setDisplay(Number.isNaN(r) ? 'Lỗi' : String(Number(r.toPrecision(12))));
    setPrev(null);
    setOp(null);
    setResetNext(true);
  };

  const clearAll = () => {
    setDisplay('0');
    setPrev(null);
    setOp(null);
    setExpr('');
    setResetNext(false);
  };

  const unary = (fn: (n: number) => number, label: string) => {
    const val = parseFloat(display);
    if (Number.isNaN(val)) return;
    const r = fn(val);
    setExpr(`${label}(${val})`);
    setDisplay(Number.isNaN(r) ? 'Lỗi' : String(Number(r.toPrecision(12))));
    setResetNext(true);
  };

  const btnBase = 'h-12 rounded-lg text-sm font-medium transition-colors flex items-center justify-center';
  const numBtn = `${btnBase} bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700/80`;
  const opBtn = `${btnBase} bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-700/80 border border-slate-200/60 dark:border-slate-700/60`;

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-900 p-3 text-slate-900 dark:text-slate-100 select-none">
      <div className="flex-1 flex flex-col justify-end text-right px-2 pb-3 min-h-[100px]">
        <div className="text-xs text-slate-500 dark:text-slate-400 h-5 font-mono tabular-nums truncate">
          {expr}
        </div>
        <div className="text-4xl font-semibold font-mono tabular-nums truncate">{display}</div>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <button type="button" onClick={() => unary((n) => n / 100, '%')} className={opBtn}>%</button>
        <button type="button" onClick={() => setDisplay('0')} className={opBtn}>CE</button>
        <button type="button" onClick={clearAll} className={opBtn}>C</button>
        <button
          type="button"
          onClick={() => setDisplay((d) => (d.length > 1 ? d.slice(0, -1) : '0'))}
          className={opBtn}
          aria-label="Xóa một số"
        >
          <Delete className="w-4 h-4" />
        </button>

        <button type="button" onClick={() => unary((n) => 1 / n, '1/')} className={opBtn}>1/x</button>
        <button type="button" onClick={() => unary((n) => n * n, 'sqr')} className={opBtn}>x²</button>
        <button type="button" onClick={() => unary((n) => Math.sqrt(n), '√')} className={opBtn}>√x</button>
        <button type="button" onClick={() => chooseOp('÷')} className={opBtn}>÷</button>

        <button type="button" onClick={() => inputDigit('7')} className={numBtn}>7</button>
        <button type="button" onClick={() => inputDigit('8')} className={numBtn}>8</button>
        <button type="button" onClick={() => inputDigit('9')} className={numBtn}>9</button>
        <button type="button" onClick={() => chooseOp('×')} className={opBtn}>×</button>

        <button type="button" onClick={() => inputDigit('4')} className={numBtn}>4</button>
        <button type="button" onClick={() => inputDigit('5')} className={numBtn}>5</button>
        <button type="button" onClick={() => inputDigit('6')} className={numBtn}>6</button>
        <button type="button" onClick={() => chooseOp('-')} className={opBtn}>−</button>

        <button type="button" onClick={() => inputDigit('1')} className={numBtn}>1</button>
        <button type="button" onClick={() => inputDigit('2')} className={numBtn}>2</button>
        <button type="button" onClick={() => inputDigit('3')} className={numBtn}>3</button>
        <button type="button" onClick={() => chooseOp('+')} className={opBtn}>+</button>

        <button type="button" onClick={() => unary((n) => -n, '-')} className={numBtn}>±</button>
        <button type="button" onClick={() => inputDigit('0')} className={numBtn}>0</button>
        <button type="button" onClick={() => inputDigit('.')} className={numBtn}>.</button>
        <button
          type="button"
          onClick={equals}
          className={`${btnBase} bg-blue-600 hover:bg-blue-700 text-white font-semibold`}
        >
          =
        </button>
      </div>
    </div>
  );
};
