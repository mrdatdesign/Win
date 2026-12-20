import React, { useEffect, useRef, useState } from 'react';
import { Download, Eraser, Minus, Pencil, Square, Circle, Trash2 } from 'lucide-react';

type Tool = 'pencil' | 'eraser' | 'line' | 'rect' | 'circle';

const COLORS = ['#0f172a', '#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#ffffff'];

export const PaintApp: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>('pencil');
  const [color, setColor] = useState('#0f172a');
  const [size, setSize] = useState(4);
  const drawingRef = useRef(false);
  const startRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const snapshotRef = useRef<ImageData | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getPos(e);
    drawingRef.current = true;
    startRef.current = pos;
    snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (tool === 'pencil' || tool === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pos = getPos(e);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = tool === 'eraser' ? size * 3 : size;
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;

    if (tool === 'pencil' || tool === 'eraser') {
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      return;
    }

    if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
    }
    const { x: sx, y: sy } = startRef.current;
    ctx.beginPath();
    if (tool === 'line') {
      ctx.moveTo(sx, sy);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    } else if (tool === 'rect') {
      ctx.strokeRect(sx, sy, pos.x - sx, pos.y - sy);
    } else if (tool === 'circle') {
      const rx = Math.abs(pos.x - sx) / 2;
      const ry = Math.abs(pos.y - sy) / 2;
      ctx.ellipse((sx + pos.x) / 2, (sy + pos.y) / 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  const onUp = () => {
    drawingRef.current = false;
    snapshotRef.current = null;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'winweb_paint.png';
    a.click();
  };

  return (
    <div className="flex flex-col h-full bg-slate-100 dark:bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-1">
          {[
            { id: 'pencil' as const, icon: Pencil, title: 'Bút vẽ' },
            { id: 'eraser' as const, icon: Eraser, title: 'Tẩy' },
            { id: 'line' as const, icon: Minus, title: 'Đường thẳng' },
            { id: 'rect' as const, icon: Square, title: 'Hình chữ nhật' },
            { id: 'circle' as const, icon: Circle, title: 'Hình elip' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                title={t.title}
                onClick={() => setTool(t.id)}
                className={`p-2 rounded-lg transition-colors ${
                  tool === t.id
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                if (tool === 'eraser') setTool('pencil');
              }}
              style={{ backgroundColor: c }}
              className={`w-6 h-6 rounded-full border ${
                color === c ? 'ring-2 ring-blue-500 ring-offset-1' : 'border-slate-300 dark:border-slate-600'
              }`}
              title={c}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="range"
            min={1}
            max={20}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-20 accent-blue-600"
            title={`Cỡ nét: ${size}px`}
          />
          <button
            type="button"
            onClick={clearCanvas}
            title="Xóa toàn bộ"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={exportPng}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Lưu PNG</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={900}
          height={540}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          className="max-w-full max-h-full bg-white rounded shadow-md cursor-crosshair touch-none"
        />
      </div>
    </div>
  );
};
