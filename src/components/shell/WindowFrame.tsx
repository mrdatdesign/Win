import React, { useRef, useState } from 'react';
import { Minus, Square, Copy, X } from 'lucide-react';
import { WindowState } from '../../os/types';
import { useOS } from '../../os/osContext';
import { AppIcon } from './WinIcons';

interface WindowFrameProps {
  win: WindowState;
  children: React.ReactNode;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({ win, children }) => {
  const {
    activeWindowId,
    focusWindow,
    closeWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    snapWindow,
    updateWindowBounds,
  } = useOS();

  const isActive = activeWindowId === win.id;
  const [snapPreview, setSnapPreview] = useState<'left' | 'right' | 'full' | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    mode: 'move' | 'resize-e' | 'resize-s' | 'resize-se' | 'resize-w';
  } | null>(null);

  if (win.minimized) return null;

  const beginInteraction = (
    e: React.PointerEvent,
    mode: 'move' | 'resize-e' | 'resize-s' | 'resize-se' | 'resize-w',
  ) => {
    if (e.button !== 0) return;
    if (mode === 'move' && win.maximized) return;
    e.stopPropagation();
    focusWindow(win.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      origW: win.width,
      origH: win.height,
      mode,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const vw = window.innerWidth;
    const vh = window.innerHeight - 48;

    if (d.mode === 'move') {
      const nextX = Math.max(-win.width + 120, Math.min(vw - 120, d.origX + dx));
      const nextY = Math.max(0, Math.min(vh - 36, d.origY + dy));
      updateWindowBounds(win.id, { x: nextX, y: nextY });

      if (e.clientY <= 10) setSnapPreview('full');
      else if (e.clientX <= 12) setSnapPreview('left');
      else if (e.clientX >= vw - 12) setSnapPreview('right');
      else setSnapPreview(null);
      return;
    }

    if (d.mode === 'resize-e' || d.mode === 'resize-se') {
      const w = Math.max(win.minWidth, Math.min(vw - d.origX, d.origW + dx));
      const h = d.mode === 'resize-se' ? Math.max(win.minHeight, Math.min(vh - d.origY, d.origH + dy)) : d.origH;
      updateWindowBounds(win.id, { width: w, height: h });
    } else if (d.mode === 'resize-s') {
      const h = Math.max(win.minHeight, Math.min(vh - d.origY, d.origH + dy));
      updateWindowBounds(win.id, { height: h });
    } else if (d.mode === 'resize-w') {
      const w = Math.max(win.minWidth, d.origW - dx);
      const x = d.origX + (d.origW - w);
      updateWindowBounds(win.id, { x, width: w });
    }
  };

  const handlePointerUp = () => {
    const d = dragRef.current;
    if (d?.mode === 'move' && snapPreview) {
      snapWindow(win.id, snapPreview);
    }
    setSnapPreview(null);
    dragRef.current = null;
  };

  const frameStyle: React.CSSProperties = win.maximized
    ? { top: 0, left: 0, right: 0, bottom: 48, zIndex: win.zIndex }
    : {
        top: win.y,
        left: win.x,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
      };

  return (
    <>
      {snapPreview && (
        <div
          className="fixed bg-blue-500/20 border-2 border-blue-400/70 rounded-xl pointer-events-none transition-all duration-100"
          style={{
            zIndex: win.zIndex - 1,
            top: 6,
            bottom: 54,
            left: snapPreview === 'right' ? 'calc(50% + 4px)' : 6,
            right: snapPreview === 'left' ? 'calc(50% + 4px)' : 6,
          }}
        />
      )}

      <div
        role="dialog"
        aria-label={win.title}
        onPointerDown={() => {
          if (!isActive) focusWindow(win.id);
        }}
        style={frameStyle}
        className={`fixed flex flex-col overflow-hidden animate-win-open ${
          win.maximized ? 'rounded-none' : 'rounded-xl'
        } ${
          isActive
            ? 'shadow-[0_22px_60px_rgba(0,0,0,0.34)] ring-1 ring-slate-900/15 dark:ring-white/15'
            : 'shadow-[0_10px_30px_rgba(0,0,0,0.18)] ring-1 ring-slate-900/10 dark:ring-white/10'
        } bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100`}
      >
        {/* Title Bar */}
        <div
          onPointerDown={(e) => beginInteraction(e, 'move')}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onDoubleClick={() => toggleMaximizeWindow(win.id)}
          className={`h-9 shrink-0 flex items-center justify-between pl-3 pr-0 select-none ${
            isActive
              ? 'bg-slate-100/95 dark:bg-slate-800/95'
              : 'bg-slate-100/70 dark:bg-slate-900/90 text-slate-500 dark:text-slate-400'
          } border-b border-slate-200/80 dark:border-slate-700/70`}
        >
          <div className="flex items-center gap-2 min-w-0 pr-2">
            <AppIcon appId={win.appId} className="w-4 h-4 shrink-0" />
            <span className="text-xs font-medium truncate">{win.title}</span>
          </div>

          <div
            className="flex items-center h-full shrink-0"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => minimizeWindow(win.id)}
              title="Thu nhỏ"
              className="w-11 h-full flex items-center justify-center hover:bg-slate-200/90 dark:hover:bg-slate-700/80 transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleMaximizeWindow(win.id)}
              title={win.maximized ? 'Khôi phục' : 'Phóng to'}
              className="w-11 h-full flex items-center justify-center hover:bg-slate-200/90 dark:hover:bg-slate-700/80 transition-colors"
            >
              {win.maximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => closeWindow(win.id)}
              title="Đóng"
              className="w-11 h-full flex items-center justify-center hover:bg-red-600 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Window Content */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
          {children}
        </div>

        {/* Resize handles */}
        {!win.maximized && (
          <>
            <div
              onPointerDown={(e) => beginInteraction(e, 'resize-e')}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="absolute top-2 bottom-2 right-0 w-1.5 cursor-ew-resize"
            />
            <div
              onPointerDown={(e) => beginInteraction(e, 'resize-w')}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="absolute top-2 bottom-2 left-0 w-1.5 cursor-ew-resize"
            />
            <div
              onPointerDown={(e) => beginInteraction(e, 'resize-s')}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="absolute left-2 right-2 bottom-0 h-1.5 cursor-ns-resize"
            />
            <div
              onPointerDown={(e) => beginInteraction(e, 'resize-se')}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="absolute right-0 bottom-0 w-3.5 h-3.5 cursor-nwse-resize"
            />
          </>
        )}
      </div>
    </>
  );
};
