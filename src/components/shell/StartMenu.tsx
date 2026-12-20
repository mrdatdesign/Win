import React, { useMemo, useState } from 'react';
import { Lock, RotateCcw, Search, User } from 'lucide-react';
import { APP_LIST } from '../../os/appsRegistry';
import { useOS } from '../../os/osContext';
import { searchVfs } from '../../os/vfs';
import { AppIcon, FileTypeIcon, FolderIcon } from './WinIcons';

export const StartMenu: React.FC = () => {
  const {
    startMenuOpen,
    setStartMenuOpen,
    openApp,
    openVirtualFile,
    drives,
    setLocked,
    resetOsData,
  } = useOS();

  const [query, setQuery] = useState('');

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return APP_LIST.filter((a) => a.pinnedStart);
    return APP_LIST.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.exeName.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q),
    );
  }, [query]);

  const matchingFiles = useMemo(() => {
    if (!query.trim()) return [];
    return searchVfs(drives, query, 6);
  }, [drives, query]);

  if (!startMenuOpen) return null;

  const recentFiles = [
    { name: 'hello_winweb.com', path: 'C:\\Users\\Admin\\Desktop\\hello_winweb.com', subtitle: 'Chương trình 16-bit x86', kind: 'com' as const },
    { name: 'sample_win64.exe', path: 'C:\\Users\\Admin\\Desktop\\sample_win64.exe', subtitle: 'Tập tin PE32+ (64-bit)', kind: 'exe' as const },
    { name: 'Huong_Dan_WinWeb.txt', path: 'C:\\Users\\Admin\\Desktop\\Huong_Dan_WinWeb.txt', subtitle: 'Tài liệu hướng dẫn', kind: 'text' as const },
    { name: 'demo_installer.exe', path: 'C:\\Program Files\\Samples\\demo_installer.exe', subtitle: 'Trình cài đặt mẫu', kind: 'exe' as const },
  ];

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed bottom-14 left-1/2 -translate-x-1/2 w-[calc(100vw-24px)] max-w-[600px] rounded-2xl border border-white/45 dark:border-white/15 win-glass-light dark:win-glass-dark shadow-[0_24px_64px_rgba(0,0,0,0.34)] text-slate-900 dark:text-slate-100 z-[9100] overflow-hidden animate-win-menu"
    >
      <div className="p-5 pb-4 space-y-5">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm ứng dụng, file .exe hoặc tài liệu..."
            className="w-full h-10 pl-10 pr-4 rounded-full bg-white/85 dark:bg-slate-900/75 border border-slate-300/70 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
        </div>

        {/* Pinned Apps */}
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {query.trim() ? 'Kết quả ứng dụng' : 'Đã ghim'}
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {filteredApps.length} mục
            </span>
          </div>

          {filteredApps.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Không tìm thấy ứng dụng phù hợp.
            </div>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {filteredApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => openApp(app.id)}
                  className="flex flex-col items-center gap-1.5 py-2.5 px-1 rounded-xl hover:bg-white/65 dark:hover:bg-white/10 transition-colors"
                >
                  <AppIcon appId={app.id} className="w-8 h-8" />
                  <span className="text-[11px] font-medium text-center leading-tight line-clamp-1">
                    {app.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recommended / Matching files */}
        <div>
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5 px-1">
            {query.trim() ? 'Tập tin trên ổ đĩa ảo' : 'Đề xuất & tập tin mẫu'}
          </h3>
          {query.trim() ? (
            matchingFiles.length === 0 ? (
              <div className="text-xs text-slate-500 px-1 py-2">Không có tập tin nào khớp.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchingFiles.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      openVirtualFile(item.path);
                      setStartMenuOpen(false);
                    }}
                    className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-white/65 dark:hover:bg-white/10 text-left transition-colors"
                  >
                    {item.type === 'folder' ? (
                      <FolderIcon className="w-6 h-6 shrink-0" />
                    ) : (
                      <FileTypeIcon kind={item.kind} className="w-6 h-6 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{item.name}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate font-mono">
                        {item.path}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {recentFiles.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => {
                    openVirtualFile(f.path);
                    setStartMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-white/65 dark:hover:bg-white/10 text-left transition-colors"
                >
                  <FileTypeIcon kind={f.kind} className="w-7 h-7 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{f.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{f.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer user & power actions */}
      <div className="px-6 py-3 flex items-center justify-between bg-slate-900/5 dark:bg-black/25 border-t border-slate-300/50 dark:border-white/10">
        <button
          type="button"
          onClick={() => openApp('settings')}
          className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 transition-colors"
        >
          <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center">
            <User className="w-4 h-4" />
          </div>
          <span className="text-xs font-medium">Admin</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setStartMenuOpen(false);
              setLocked(true);
            }}
            title="Khóa màn hình"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs hover:bg-white/65 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Khóa</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStartMenuOpen(false);
              resetOsData();
            }}
            title="Khôi phục ổ đĩa và cài đặt mặc định"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs hover:bg-white/65 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại</span>
          </button>
        </div>
      </div>
    </div>
  );
};
