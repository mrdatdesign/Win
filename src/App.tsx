/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Lock, Upload, X } from 'lucide-react';
import { APP_LIST } from './os/appsRegistry';
import { OSProvider, useOS, WALLPAPERS } from './os/osContext';
import { WindowState } from './os/types';
import { ContextMenu } from './components/shell/ContextMenu';
import { QuickSettings } from './components/shell/QuickSettings';
import { StartMenu } from './components/shell/StartMenu';
import { Taskbar } from './components/shell/Taskbar';
import { WindowFrame } from './components/shell/WindowFrame';
import { AppIcon, FileTypeIcon, FolderIcon } from './components/shell/WinIcons';
import { BrowserApp } from './components/apps/BrowserApp';
import { CalcApp } from './components/apps/CalcApp';
import { CmdApp } from './components/apps/CmdApp';
import { ExeRunnerApp } from './components/apps/ExeRunnerApp';
import { ExplorerApp } from './components/apps/ExplorerApp';
import { MinesweeperApp, SnakeApp } from './components/apps/GamesApps';
import { InstallerDemoApp } from './components/apps/InstallerDemoApp';
import { NotepadApp } from './components/apps/NotepadApp';
import { PaintApp } from './components/apps/PaintApp';
import { SettingsApp } from './components/apps/SettingsApp';
import { TaskManagerApp } from './components/apps/TaskManagerApp';

const WindowContent: React.FC<{ win: WindowState }> = ({ win }) => {
  const { closeWindow } = useOS();
  switch (win.appId) {
    case 'browser':
      return <BrowserApp payload={win.payload} />;
    case 'exerunner':
      return <ExeRunnerApp payload={win.payload} />;
    case 'explorer':
      return <ExplorerApp payload={win.payload} />;
    case 'cmd':
      return <CmdApp />;
    case 'notepad':
      return <NotepadApp payload={win.payload} />;
    case 'calc':
      return <CalcApp />;
    case 'paint':
      return <PaintApp />;
    case 'taskmgr':
      return <TaskManagerApp />;
    case 'minesweeper':
      return <MinesweeperApp />;
    case 'snake':
      return <SnakeApp />;
    case 'settings':
      return <SettingsApp />;
    case 'installer':
      return <InstallerDemoApp onClose={() => closeWindow(win.id)} />;
  }
};

const LockScreen: React.FC = () => {
  const { locked, setLocked, settings } = useOS();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!locked) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [locked]);

  if (!locked) return null;

  return (
    <div
      onClick={() => setLocked(false)}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center text-white cursor-pointer select-none animate-win-fade"
      style={{
        backgroundImage: `url(${WALLPAPERS[settings.wallpaper].src})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-sm" />
      <div className="relative z-10 text-center space-y-2 drop-shadow-lg">
        <div className="text-7xl font-semibold tabular-nums tracking-tight">
          {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="text-lg font-medium opacity-95">
          {now.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
        <div className="pt-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-sm font-medium">
          <Lock className="w-4 h-4" />
          <span>Nhấn vào màn hình để mở khóa</span>
        </div>
      </div>
    </div>
  );
};

const DesktopShell: React.FC = () => {
  const {
    windows,
    openApp,
    readNode,
    createFolder,
    writeTextFile,
    uploadRealFiles,
    openVirtualFile,
    settings,
    setStartMenuOpen,
    setQuickSettingsOpen,
    toasts,
    dismissToast,
    notify,
  } = useOS();

  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [dragOverlay, setDragOverlay] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const desktopFolder = readNode('C:\\Users\\Admin\\Desktop');
  const desktopFiles =
    desktopFolder && desktopFolder.type === 'folder' ? Object.values(desktopFolder.children) : [];

  const shortcutApps = APP_LIST.filter((a) => a.desktopShortcut);

  const handleDropOnDesktop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverlay(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const added = await uploadRealFiles(e.dataTransfer.files, 'C:\\Users\\Admin\\Desktop');
      if (added.length === 1 && (added[0].kind === 'exe' || added[0].kind === 'com' || added[0].kind === 'dll')) {
        openVirtualFile(added[0].path);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-slate-900"
      style={{
        backgroundImage: `url(${WALLPAPERS[settings.wallpaper].src})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
      onClick={() => {
        setSelectedIcon(null);
        setCtxMenu(null);
        setStartMenuOpen(false);
        setQuickSettingsOpen(false);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        setStartMenuOpen(false);
        setQuickSettingsOpen(false);
        setCtxMenu({ x: e.clientX, y: e.clientY });
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOverlay(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOverlay(false);
      }}
      onDrop={(e) => void handleDropOnDesktop(e)}
    >
      {/* Hidden input for uploading real .exe files from desktop context menu */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files && e.target.files.length > 0) {
            const added = await uploadRealFiles(e.target.files, 'C:\\Users\\Admin\\Desktop');
            if (added[0] && (added[0].kind === 'exe' || added[0].kind === 'com')) {
              openVirtualFile(added[0].path);
            }
          }
          e.target.value = '';
        }}
      />

      {/* Desktop Icons Grid */}
      <div className="fixed top-3 left-3 bottom-14 grid grid-flow-col grid-rows-[repeat(auto-fill,96px)] gap-1.5 content-start items-start z-10">
        {shortcutApps.map((app) => {
          const id = `app:${app.id}`;
          const active = selectedIcon === id;
          return (
            <button
              key={id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIcon(id);
                setCtxMenu(null);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                openApp(app.id);
              }}
              className={`w-[86px] flex flex-col items-center gap-1.5 px-1.5 py-2 rounded-lg transition-colors border ${
                active
                  ? 'bg-white/25 border-white/40 backdrop-blur-sm'
                  : 'border-transparent hover:bg-white/15'
              }`}
            >
              <AppIcon appId={app.id} className="w-10 h-10 drop-shadow-md" />
              <span className="text-[11px] font-medium text-white text-center leading-tight line-clamp-2 win-icon-shadow">
                {app.title}
              </span>
            </button>
          );
        })}

        {desktopFiles.map((node) => {
          const id = `file:${node.path}`;
          const active = selectedIcon === id;
          return (
            <button
              key={id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIcon(id);
                setCtxMenu(null);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                openVirtualFile(node.path);
              }}
              className={`w-[86px] flex flex-col items-center gap-1.5 px-1.5 py-2 rounded-lg transition-colors border ${
                active
                  ? 'bg-white/25 border-white/40 backdrop-blur-sm'
                  : 'border-transparent hover:bg-white/15'
              }`}
            >
              {node.type === 'folder' ? (
                <FolderIcon className="w-10 h-10 drop-shadow-md" />
              ) : (
                <FileTypeIcon kind={node.kind} className="w-10 h-10 drop-shadow-md" />
              )}
              <span className="text-[11px] font-medium text-white text-center leading-tight line-clamp-2 win-icon-shadow break-all">
                {node.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Rendered Open Windows */}
      {windows.map((win) => (
        <WindowFrame key={win.id} win={win}>
          <WindowContent win={win} />
        </WindowFrame>
      ))}

      {/* Drag & drop overlay for real .exe upload */}
      {dragOverlay && (
        <div className="fixed inset-0 bg-blue-900/35 backdrop-blur-sm z-[9800] flex items-center justify-center pointer-events-none">
          <div className="px-8 py-6 rounded-2xl bg-white/95 dark:bg-slate-900/95 shadow-2xl border border-blue-500 flex flex-col items-center gap-2 text-slate-900 dark:text-white">
            <Upload className="w-8 h-8 text-blue-600" />
            <div className="text-base font-semibold">Thả tập tin vào Desktop</div>
            <div className="text-xs text-slate-500">Hỗ trợ nhập &amp; phân tích file .EXE, .COM, .DLL, .TXT, .HTML</div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-16 right-3 z-[9400] flex flex-col gap-2 w-72 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto p-3 rounded-xl border border-white/40 dark:border-white/15 win-glass-light dark:win-glass-dark shadow-lg text-slate-900 dark:text-slate-100 animate-win-menu"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-semibold">{t.title}</div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
              {t.message}
            </div>
          </div>
        ))}
      </div>

      {/* Brightness dim overlay */}
      {settings.brightness < 100 && (
        <div
          className="fixed inset-0 bg-black pointer-events-none z-[9700]"
          style={{ opacity: ((100 - settings.brightness) / 100) * 0.72 }}
        />
      )}

      {/* Menus & Shell */}
      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          onClose={() => setCtxMenu(null)}
          onRefresh={() => notify('Đã làm mới', 'Màn hình nền đã cập nhật.')}
          onNewFolder={() => {
            const name = `Thu muc ${Date.now().toString().slice(-3)}`;
            createFolder('C:\\Users\\Admin\\Desktop', name);
            notify('Đã tạo thư mục', `C:\\Users\\Admin\\Desktop\\${name}`);
          }}
          onNewTextFile={() => {
            const name = `ghi_chu_${Date.now().toString().slice(-3)}.txt`;
            writeTextFile('C:\\Users\\Admin\\Desktop', name, '');
            notify('Đã tạo tập tin mới', `C:\\Users\\Admin\\Desktop\\${name}`);
          }}
          onUploadExe={() => fileInputRef.current?.click()}
          onOpenCmd={() => openApp('cmd')}
          onOpenSettings={() => openApp('settings')}
        />
      )}

      <StartMenu />
      <QuickSettings />
      <Taskbar />
      <LockScreen />
    </div>
  );
};

export default function App() {
  return (
    <OSProvider>
      <DesktopShell />
    </OSProvider>
  );
}
