import React from 'react';
import { FolderPlus, FilePlus, RefreshCw, Terminal, Upload, Settings } from 'lucide-react';

interface ContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
  onRefresh: () => void;
  onNewFolder: () => void;
  onNewTextFile: () => void;
  onUploadExe: () => void;
  onOpenCmd: () => void;
  onOpenSettings: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  onClose,
  onRefresh,
  onNewFolder,
  onNewTextFile,
  onUploadExe,
  onOpenCmd,
  onOpenSettings,
}) => {
  const safeX = Math.min(x, window.innerWidth - 230);
  const safeY = Math.min(y, window.innerHeight - 290);

  const items = [
    { label: 'Làm mới Desktop', icon: RefreshCw, action: onRefresh },
    { label: 'Thư mục mới', icon: FolderPlus, action: onNewFolder },
    { label: 'Tập tin văn bản mới', icon: FilePlus, action: onNewTextFile },
    { label: 'Nhập file .EXE từ máy', icon: Upload, action: onUploadExe },
    { label: 'Mở Terminal (CMD)', icon: Terminal, action: onOpenCmd },
    { label: 'Cá nhân hóa & Mạng', icon: Settings, action: onOpenSettings },
  ];

  return (
    <div
      style={{ left: safeX, top: safeY }}
      onClick={(e) => e.stopPropagation()}
      className="fixed w-56 rounded-xl border border-white/45 dark:border-white/15 win-glass-light dark:win-glass-dark shadow-[0_14px_38px_rgba(0,0,0,0.28)] py-1.5 z-[9500] text-slate-900 dark:text-slate-100 animate-win-fade"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            onClick={() => {
              item.action();
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium hover:bg-blue-600 hover:text-white transition-colors text-left"
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};
