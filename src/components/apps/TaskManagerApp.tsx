import React, { useEffect, useState } from 'react';
import { useOS } from '../../os/osContext';
import { AppIcon } from '../shell/WinIcons';

export const TaskManagerApp: React.FC = () => {
  const { windows, closeWindow, network } = useOS();
  const [tab, setTab] = useState<'processes' | 'performance'>('processes');
  const [cpuHist, setCpuHist] = useState<number[]>(() => Array(24).fill(8));
  const [ramHist, setRamHist] = useState<number[]>(() => Array(24).fill(32));

  useEffect(() => {
    const id = window.setInterval(() => {
      const baseCpu = Math.min(85, 6 + windows.length * 4 + (Math.random() * 6 - 3));
      const baseRam = Math.min(92, 28 + windows.length * 5.5 + (Math.random() * 2 - 1));
      setCpuHist((prev) => [...prev.slice(1), Math.max(2, Math.round(baseCpu))]);
      setRamHist((prev) => [...prev.slice(1), Math.max(15, Math.round(baseRam))]);
    }, 1000);
    return () => window.clearInterval(id);
  }, [windows.length]);

  const cpuNow = cpuHist[cpuHist.length - 1];
  const ramNow = ramHist[ramHist.length - 1];

  const makePath = (vals: number[]) =>
    vals
      .map((v, i) => `${(i / (vals.length - 1)) * 100},${100 - v}`)
      .join(' ');

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <div className="flex items-center gap-1 px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0">
        <button
          type="button"
          onClick={() => setTab('processes')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
            tab === 'processes' ? 'bg-blue-600 text-white' : 'hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          Tiến trình ({windows.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('performance')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
            tab === 'performance' ? 'bg-blue-600 text-white' : 'hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          Hiệu năng
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {tab === 'processes' ? (
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="text-left px-3.5 py-2.5 font-medium">Ứng dụng</th>
                  <th className="text-left px-3.5 py-2.5 font-medium">Tập tin thực thi</th>
                  <th className="text-right px-3.5 py-2.5 font-medium">Bộ nhớ ước tính</th>
                  <th className="text-right px-3.5 py-2.5 font-medium">Tác vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {windows.map((w, idx) => (
                  <tr key={w.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <AppIcon appId={w.appId} className="w-4 h-4 shrink-0" />
                        <span className="font-medium truncate max-w-[220px]">{w.title}</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-500">{w.appId}.exe</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                      {Math.round(38 + (idx % 4) * 19 + (w.appId === 'browser' ? 140 : 0))} MB
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => closeWindow(w.id)}
                        className="px-2.5 py-1 rounded border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-medium"
                      >
                        Kết thúc
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold">CPU (WinWeb Sandbox)</span>
                <span className="text-2xl font-semibold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {cpuNow}%
                </span>
              </div>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-32 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                <polyline
                  points={`0,100 ${makePath(cpuHist)} 100,100`}
                  fill="rgba(37, 99, 235, 0.16)"
                />
                <polyline
                  points={makePath(cpuHist)}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold">Bộ nhớ (RAM)</span>
                <span className="text-2xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {ramNow}%
                </span>
              </div>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-32 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                <polyline
                  points={`0,100 ${makePath(ramHist)} 100,100`}
                  fill="rgba(16, 185, 129, 0.16)"
                />
                <polyline
                  points={makePath(ramHist)}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 md:col-span-2 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold">Bộ điều hợp mạng: {network.adapter}</div>
                <div className="text-slate-500 mt-0.5">{network.gateway}</div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="font-semibold">
                  {network.wifiEnabled && network.online ? 'Trực tuyến' : 'Ngoại tuyến'}
                </div>
                <div className="text-slate-500">
                  Độ trễ: {network.latencyMs >= 0 ? `${network.latencyMs} ms` : 'N/A'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
