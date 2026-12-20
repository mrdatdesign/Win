import React, { useEffect, useState } from 'react';
import { Wifi, WifiOff, Volume2, VolumeX, Search } from 'lucide-react';
import { APP_LIST, APP_REGISTRY } from '../../os/appsRegistry';
import { useOS } from '../../os/osContext';
import { AppId } from '../../os/types';
import { AppIcon, WindowsLogo } from './WinIcons';

export const Taskbar: React.FC = () => {
  const {
    windows,
    activeWindowId,
    openApp,
    focusWindow,
    minimizeWindow,
    showDesktop,
    network,
    settings,
    startMenuOpen,
    setStartMenuOpen,
    quickSettingsOpen,
    setQuickSettingsOpen,
  } = useOS();

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const pinnedIds = APP_LIST.filter((a) => a.pinnedTaskbar).map((a) => a.id);
  const runningExtras = Array.from(
    new Set(windows.map((w) => w.appId).filter((id) => !pinnedIds.includes(id))),
  );
  const iconIds: AppId[] = [...pinnedIds, ...runningExtras];

  const handleAppClick = (appId: AppId) => {
    const matching = windows.filter((w) => w.appId === appId);
    if (matching.length === 0) {
      openApp(appId);
      return;
    }
    const top = [...matching].sort((a, b) => b.zIndex - a.zIndex)[0];
    if (top.id === activeWindowId && !top.minimized) {
      minimizeWindow(top.id);
    } else {
      focusWindow(top.id);
    }
  };

  const timeStr = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

  return (
    <div
      className="fixed bottom-0 left-0 right-0 h-12 z-[9000] flex items-center justify-between px-3 border-t border-white/40 dark:border-white/10 win-glass-light dark:win-glass-dark text-slate-900 dark:text-slate-100"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Left spacer / subtle network latency readout */}
      <div className="hidden md:flex items-center w-44 min-w-0">
        <button
          type="button"
          onClick={() => openApp('settings')}
          className="flex items-center gap-2 px-2 py-1 rounded-md text-xs hover:bg-black/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          title="Kiểm tra kết nối mạng"
        >
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {network.wifiEnabled && network.online ? 'Mạng ổn định' : 'Ngoại tuyến'}
          </span>
          {network.wifiEnabled && network.online && network.latencyMs > 0 && (
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              {network.latencyMs}ms
            </span>
          )}
        </button>
      </div>

      {/* Center: Start + Search + App Icons */}
      <div className="flex items-center gap-1 mx-auto">
        <button
          type="button"
          onClick={() => {
            setStartMenuOpen(!startMenuOpen);
            setQuickSettingsOpen(false);
          }}
          title="Start Menu"
          className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
            startMenuOpen
              ? 'bg-white/80 dark:bg-white/15 shadow-sm'
              : 'hover:bg-white/60 dark:hover:bg-white/10'
          }`}
        >
          <WindowsLogo className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setStartMenuOpen(true);
            setQuickSettingsOpen(false);
          }}
          title="Tìm kiếm ứng dụng và tập tin"
          className="hidden sm:flex items-center gap-2 h-8 px-3 mx-1 rounded-full bg-white/75 dark:bg-slate-800/75 border border-slate-300/60 dark:border-white/10 text-xs text-slate-500 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Tìm kiếm</span>
        </button>

        {iconIds.map((id) => {
          const def = APP_REGISTRY[id];
          const appWins = windows.filter((w) => w.appId === id);
          const isRunning = appWins.length > 0;
          const isFocused = appWins.some((w) => w.id === activeWindowId && !w.minimized);
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleAppClick(id)}
              title={def.title}
              className={`relative w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                isFocused
                  ? 'bg-white/80 dark:bg-white/15 shadow-sm'
                  : 'hover:bg-white/55 dark:hover:bg-white/10'
              }`}
            >
              <AppIcon appId={id} className="w-6 h-6" />
              {isRunning && (
                <span
                  className={`absolute bottom-1 h-0.5 rounded-full transition-all ${
                    isFocused ? 'w-4 bg-blue-600 dark:bg-blue-400' : 'w-1.5 bg-slate-500 dark:bg-slate-400'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Right: System Tray */}
      <div className="flex items-center gap-1 justify-end md:w-44 shrink-0">
        <button
          type="button"
          onClick={() => {
            setQuickSettingsOpen(!quickSettingsOpen);
            setStartMenuOpen(false);
          }}
          title="Mạng, Âm thanh & Cài đặt nhanh"
          className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors ${
            quickSettingsOpen
              ? 'bg-white/80 dark:bg-white/15'
              : 'hover:bg-white/60 dark:hover:bg-white/10'
          }`}
        >
          {network.wifiEnabled && network.online ? (
            <Wifi className="w-4 h-4 text-slate-800 dark:text-slate-100" />
          ) : (
            <WifiOff className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          )}
          {settings.soundEnabled ? (
            <Volume2 className="w-4 h-4 text-slate-800 dark:text-slate-100" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setQuickSettingsOpen(!quickSettingsOpen);
            setStartMenuOpen(false);
          }}
          className="px-2 py-1 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 transition-colors text-right leading-tight whitespace-nowrap shrink-0"
          title="Ngày và giờ"
        >
          <div className="text-[11px] font-medium tabular-nums">{timeStr}</div>
          <div className="text-[10px] text-slate-600 dark:text-slate-400 tabular-nums">{dateStr}</div>
        </button>

        <button
          type="button"
          onClick={showDesktop}
          title="Hiện màn hình nền"
          className="w-2 h-8 ml-1 border-l border-slate-400/40 dark:border-white/15 hover:bg-white/60 dark:hover:bg-white/15 transition-colors rounded-sm"
        />
      </div>
    </div>
  );
};
