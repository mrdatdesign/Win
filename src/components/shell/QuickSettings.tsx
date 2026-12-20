import React from 'react';
import { Moon, RefreshCw, Sun, Volume2, VolumeX, Wifi, WifiOff, Image as ImageIcon } from 'lucide-react';
import { useOS, WALLPAPERS } from '../../os/osContext';
import { WallpaperId } from '../../os/types';

export const QuickSettings: React.FC = () => {
  const {
    quickSettingsOpen,
    network,
    toggleWifi,
    checkNetwork,
    settings,
    updateSettings,
    openApp,
    setQuickSettingsOpen,
  } = useOS();

  if (!quickSettingsOpen) return null;

  const wallpaperKeys: WallpaperId[] = ['bloom', 'night', 'alpine'];
  const cycleWallpaper = () => {
    const idx = wallpaperKeys.indexOf(settings.wallpaper);
    const next = wallpaperKeys[(idx + 1) % wallpaperKeys.length];
    updateSettings({ wallpaper: next, theme: WALLPAPERS[next].defaultTheme });
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed bottom-14 right-3 w-80 rounded-2xl border border-white/45 dark:border-white/15 win-glass-light dark:win-glass-dark shadow-[0_20px_50px_rgba(0,0,0,0.3)] text-slate-900 dark:text-slate-100 z-[9100] p-4 space-y-4 animate-win-menu"
    >
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={toggleWifi}
          className={`flex items-center gap-2.5 px-3 py-3 rounded-xl text-left transition-colors border ${
            network.wifiEnabled
              ? 'bg-blue-600 text-white border-blue-500'
              : 'bg-white/60 dark:bg-slate-800/70 border-slate-300/60 dark:border-white/10'
          }`}
        >
          {network.wifiEnabled ? <Wifi className="w-4 h-4 shrink-0" /> : <WifiOff className="w-4 h-4 shrink-0" />}
          <div className="min-w-0">
            <div className="text-xs font-semibold leading-tight">Wi-Fi</div>
            <div className="text-[10px] opacity-85 truncate">
              {network.wifiEnabled ? (network.online ? 'Đã kết nối' : 'Đang kiểm tra') : 'Đã tắt'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
          className={`flex items-center gap-2.5 px-3 py-3 rounded-xl text-left transition-colors border ${
            settings.theme === 'dark'
              ? 'bg-blue-600 text-white border-blue-500'
              : 'bg-white/60 dark:bg-slate-800/70 border-slate-300/60 dark:border-white/10'
          }`}
        >
          {settings.theme === 'dark' ? <Moon className="w-4 h-4 shrink-0" /> : <Sun className="w-4 h-4 shrink-0" />}
          <div className="min-w-0">
            <div className="text-xs font-semibold leading-tight">Giao diện</div>
            <div className="text-[10px] opacity-85">{settings.theme === 'dark' ? 'Tối' : 'Sáng'}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
          className={`flex items-center gap-2.5 px-3 py-3 rounded-xl text-left transition-colors border ${
            settings.soundEnabled
              ? 'bg-blue-600 text-white border-blue-500'
              : 'bg-white/60 dark:bg-slate-800/70 border-slate-300/60 dark:border-white/10'
          }`}
        >
          {settings.soundEnabled ? <Volume2 className="w-4 h-4 shrink-0" /> : <VolumeX className="w-4 h-4 shrink-0" />}
          <div className="min-w-0">
            <div className="text-xs font-semibold leading-tight">Âm thanh</div>
            <div className="text-[10px] opacity-85">{settings.soundEnabled ? 'Bật' : 'Tắt'}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={cycleWallpaper}
          className="flex items-center gap-2.5 px-3 py-3 rounded-xl text-left bg-white/60 dark:bg-slate-800/70 border border-slate-300/60 dark:border-white/10 hover:bg-white/85 dark:hover:bg-slate-700/80 transition-colors"
        >
          <ImageIcon className="w-4 h-4 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold leading-tight">Hình nền</div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {WALLPAPERS[settings.wallpaper].name}
            </div>
          </div>
        </button>
      </div>

      {/* Brightness slider */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">Độ sáng màn hình</span>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
            {settings.brightness}%
          </span>
        </div>
        <input
          type="range"
          min={40}
          max={100}
          value={settings.brightness}
          onChange={(e) => updateSettings({ brightness: Number(e.target.value) })}
          className="w-full accent-blue-600 cursor-pointer"
        />
      </div>

      {/* Network info row */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-300/50 dark:border-white/10 text-[11px]">
        <div className="min-w-0">
          <div className="font-medium truncate">{network.gateway}</div>
          <div className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {network.wifiEnabled && network.online
              ? `Độ trễ: ${network.latencyMs >= 0 ? `${network.latencyMs}ms` : 'N/A'}`
              : 'Không có kết nối mạng'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void checkNetwork()}
            title="Kiểm tra lại mạng"
            className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${network.checking ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setQuickSettingsOpen(false);
              openApp('settings');
            }}
            className="px-2 py-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 font-medium transition-colors"
          >
            Cài đặt
          </button>
        </div>
      </div>
    </div>
  );
};
