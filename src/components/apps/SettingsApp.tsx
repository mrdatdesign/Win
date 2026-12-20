import React, { useState } from 'react';
import { Monitor, RefreshCw, RotateCcw, Wifi } from 'lucide-react';
import { useOS, WALLPAPERS } from '../../os/osContext';
import { WallpaperId } from '../../os/types';

export const SettingsApp: React.FC = () => {
  const { settings, updateSettings, network, toggleWifi, checkNetwork, resetOsData } = useOS();
  const [tab, setTab] = useState<'personal' | 'network' | 'system'>('personal');
  const [pingHost, setPingHost] = useState('example.com');
  const [pingResult, setPingResult] = useState<string | null>(null);
  const [pingLoading, setPingLoading] = useState(false);

  const runPing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pingHost.trim()) return;
    setPingLoading(true);
    setPingResult(null);
    try {
      const r = await fetch(`/api/network/ping?host=${encodeURIComponent(pingHost.trim())}`);
      const d = (await r.json()) as {
        host: string;
        ip: string | null;
        reachable: boolean;
        statusCode: number;
        latencyMs: number;
        error?: string;
      };
      setPingResult(
        d.reachable
          ? `Kết nối thành công đến ${d.host} (${d.ip}) · HTTP ${d.statusCode} · ${d.latencyMs}ms`
          : `Thất bại: ${d.error || 'Không thể kết nối'}`,
      );
    } catch {
      setPingResult('Lỗi khi gửi yêu cầu kiểm tra.');
    } finally {
      setPingLoading(false);
    }
  };

  return (
    <div className="flex h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <aside className="w-52 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-1">
        {[
          { id: 'personal' as const, label: 'Cá nhân hóa', icon: Monitor },
          { id: 'network' as const, label: 'Mạng & Internet', icon: Wifi },
          { id: 'system' as const, label: 'Hệ thống', icon: RotateCcw },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                tab === item.id
                  ? 'bg-blue-600 text-white'
                  : 'hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      <div className="flex-1 overflow-auto p-6 space-y-6">
        {tab === 'personal' ? (
          <>
            <div>
              <h2 className="text-lg font-semibold">Cá nhân hóa màn hình</h2>
              <p className="text-xs text-slate-500 mt-0.5">Chọn hình nền và giao diện sáng/tối.</p>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold">Hình nền Desktop</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(Object.keys(WALLPAPERS) as WallpaperId[]).map((key) => {
                  const wp = WALLPAPERS[key];
                  const active = settings.wallpaper === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => updateSettings({ wallpaper: key, theme: wp.defaultTheme })}
                      className={`rounded-xl overflow-hidden border-2 text-left transition-all ${
                        active ? 'border-blue-600' : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <img
                        src={wp.src}
                        alt={wp.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-24 object-cover"
                      />
                      <div className="px-2.5 py-2 bg-slate-50 dark:bg-slate-800 text-xs font-medium">
                        {wp.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold">Chế độ màu sắc</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`px-4 py-2 rounded-lg text-xs font-medium border ${
                    settings.theme === 'light'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  Chế độ Sáng
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`px-4 py-2 rounded-lg text-xs font-medium border ${
                    settings.theme === 'dark'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  Chế độ Tối
                </button>
              </div>
            </div>
          </>
        ) : tab === 'network' ? (
          <>
            <div>
              <h2 className="text-lg font-semibold">Mạng &amp; Internet</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Kết nối thật qua proxy HTTPS máy chủ — dùng chung cho trình duyệt Edge và lệnh CMD.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold">
                  {network.wifiEnabled && network.online ? 'Đã kết nối Internet' : 'Không có kết nối'}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {network.adapter} · {network.latencyMs >= 0 ? `${network.latencyMs}ms` : 'N/A'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void checkNetwork()}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Kiểm tra lại"
                >
                  <RefreshCw className={`w-4 h-4 ${network.checking ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={toggleWifi}
                  className={`px-4 py-2 rounded-lg text-xs font-medium ${
                    network.wifiEnabled ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                >
                  {network.wifiEnabled ? 'Tắt Wi-Fi' : 'Bật Wi-Fi'}
                </button>
              </div>
            </div>

            <form onSubmit={(e) => void runPing(e)} className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold">Kiểm tra kết nối đến tên miền (Ping HTTPS)</div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={pingHost}
                  onChange={(e) => setPingHost(e.target.value)}
                  placeholder="example.com"
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={pingLoading || !network.wifiEnabled}
                  className="px-4 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium"
                >
                  {pingLoading ? 'Đang thử...' : 'Kiểm tra'}
                </button>
              </div>
              {pingResult && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono select-text">
                  {pingResult}
                </div>
              )}
            </form>
          </>
        ) : (
          <>
            <div>
              <h2 className="text-lg font-semibold">Thông tin hệ thống</h2>
              <p className="text-xs text-slate-500 mt-0.5">Cấu hình máy ảo WinWeb 11.</p>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl text-xs">
              {[
                ['Tên thiết bị', 'WINWEB-PC-01'],
                ['Hệ điều hành', 'WinWeb 11 Pro (Web Edition)'],
                ['Trình chạy .EXE', 'PE32/PE32+ Analyzer + 16-bit x86 DOS VM'],
                ['Lưu trữ ảo', 'C:\\ và D:\\ (localStorage + RAM)'],
              ].map(([k, v]) => (
                <div key={k} className="px-4 py-3 flex justify-between">
                  <span className="text-slate-500">{k}</span>
                  <span className="font-mono font-medium">{v}</span>
                </div>
              ))}
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={resetOsData}
                className="px-4 py-2 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium"
              >
                Khôi phục ổ đĩa ảo và cài đặt về mặc định
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
