import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { APP_REGISTRY } from './appsRegistry';
import { bytesToBase64 } from './peParser';
import {
  AppId,
  DesktopSettings,
  NetworkState,
  ToastItem,
  VFileNode,
  VFolderNode,
  VNode,
  WallpaperId,
  WindowLaunchPayload,
  WindowState,
} from './types';
import {
  cloneDrives,
  createInitialVfs,
  detectFileKind,
  getBinaryForFile,
  getNode,
  loadVfs,
  normalizePath,
  parentPath,
  runtimeBinaryStore,
  saveVfs,
  splitPath,
  VFS_STORAGE_KEY,
} from './vfs';

export const WALLPAPERS: Record<WallpaperId, { name: string; src: string; defaultTheme: 'light' | 'dark' }> = {
  bloom: {
    name: 'Bloom Sáng',
    src: '/src/assets/images/win_wallpaper_bloom_1797805932703.jpg',
    defaultTheme: 'light',
  },
  night: {
    name: 'Bloom Đêm',
    src: '/src/assets/images/win_wallpaper_night_1797805932359.jpg',
    defaultTheme: 'dark',
  },
  alpine: {
    name: 'Hồ Núi Tuyết',
    src: '/src/assets/images/win_wallpaper_alpine_1797805934072.jpg',
    defaultTheme: 'light',
  },
};

const SETTINGS_STORAGE_KEY = 'winweb11_settings_v1';

const DEFAULT_SETTINGS: DesktopSettings = {
  theme: 'light',
  wallpaper: 'bloom',
  brightness: 100,
  soundEnabled: true,
  iconSize: 'medium',
};

function loadSettings(): DesktopSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<DesktopSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface OSContextValue {
  windows: WindowState[];
  activeWindowId: string | null;
  openApp: (appId: AppId, payload?: WindowLaunchPayload, customTitle?: string) => void;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximizeWindow: (id: string) => void;
  snapWindow: (id: string, side: 'left' | 'right' | 'full') => void;
  focusWindow: (id: string) => void;
  updateWindowBounds: (id: string, bounds: Partial<Pick<WindowState, 'x' | 'y' | 'width' | 'height'>>) => void;
  showDesktop: () => void;

  drives: Record<string, VFolderNode>;
  readNode: (path: string) => VNode | null;
  createFolder: (parentDir: string, name: string) => boolean;
  writeTextFile: (folderPath: string, name: string, content: string, kind?: VFileNode['kind']) => VFileNode | null;
  writeBinaryFile: (folderPath: string, name: string, bytes: Uint8Array, description?: string) => VFileNode | null;
  deleteNode: (path: string) => boolean;
  renameNode: (path: string, newName: string) => boolean;
  uploadRealFiles: (files: FileList | File[], targetFolder?: string) => Promise<VFileNode[]>;
  downloadVirtualFile: (path: string) => void;
  openVirtualFile: (path: string) => void;
  resetOsData: () => void;

  network: NetworkState;
  toggleWifi: () => void;
  checkNetwork: () => Promise<void>;

  settings: DesktopSettings;
  updateSettings: (patch: Partial<DesktopSettings>) => void;

  locked: boolean;
  setLocked: (v: boolean) => void;

  startMenuOpen: boolean;
  setStartMenuOpen: (v: boolean) => void;
  quickSettingsOpen: boolean;
  setQuickSettingsOpen: (v: boolean) => void;

  toasts: ToastItem[];
  notify: (title: string, message: string) => void;
  dismissToast: (id: string) => void;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
  const zCounterRef = useRef(20);

  const [drives, setDrives] = useState<Record<string, VFolderNode>>(() => loadVfs());
  const [settings, setSettings] = useState<DesktopSettings>(() => loadSettings());
  const [locked, setLocked] = useState(false);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [network, setNetwork] = useState<NetworkState>({
    wifiEnabled: true,
    online: true,
    latencyMs: 0,
    gateway: 'WinWeb Virtual NAT',
    adapter: 'Realtek Virtual GbE / Wi-Fi 6E',
    lastChecked: null,
    checking: false,
  });

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Persist VFS
  useEffect(() => {
    saveVfs(drives);
  }, [drives]);

  const notify = useCallback((title: string, message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setToasts((prev) => [...prev.slice(-3), { id, title, message, time }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const checkNetwork = useCallback(async () => {
    setNetwork((prev) => ({ ...prev, checking: true }));
    try {
      const res = await fetch('/api/network/status');
      if (res.ok) {
        const data = (await res.json()) as {
          online: boolean;
          latencyMs: number;
          gateway: string;
          adapter: string;
        };
        setNetwork((prev) => ({
          ...prev,
          online: prev.wifiEnabled ? data.online : false,
          latencyMs: data.latencyMs,
          gateway: data.gateway,
          adapter: data.adapter,
          lastChecked: new Date().toLocaleTimeString('vi-VN'),
          checking: false,
        }));
      } else {
        setNetwork((prev) => ({
          ...prev,
          online: false,
          latencyMs: -1,
          lastChecked: new Date().toLocaleTimeString('vi-VN'),
          checking: false,
        }));
      }
    } catch {
      setNetwork((prev) => ({
        ...prev,
        online: false,
        latencyMs: -1,
        lastChecked: new Date().toLocaleTimeString('vi-VN'),
        checking: false,
      }));
    }
  }, []);

  useEffect(() => {
    void checkNetwork();
    const timer = window.setInterval(() => {
      void checkNetwork();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [checkNetwork]);

  const toggleWifi = useCallback(() => {
    setNetwork((prev) => {
      const nextWifi = !prev.wifiEnabled;
      notify(
        nextWifi ? 'Đã bật Wi-Fi' : 'Đã tắt Wi-Fi',
        nextWifi ? 'Đang khôi phục kết nối mạng thực...' : 'Trình duyệt và lệnh mạng đã tạm ngắt.',
      );
      return {
        ...prev,
        wifiEnabled: nextWifi,
        online: nextWifi ? true : false,
      };
    });
    window.setTimeout(() => {
      void checkNetwork();
    }, 300);
  }, [checkNetwork, notify]);

  const focusWindow = useCallback((id: string) => {
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, zIndex: nextZ, minimized: false } : w)),
    );
    setActiveWindowId(id);
    setStartMenuOpen(false);
    setQuickSettingsOpen(false);
  }, []);

  const openApp = useCallback(
    (appId: AppId, payload?: WindowLaunchPayload, customTitle?: string) => {
      const def = APP_REGISTRY[appId];
      if (!def) return;
      setStartMenuOpen(false);
      setQuickSettingsOpen(false);

      setWindows((prev) => {
        if (!def.allowMultiple) {
          const existing = prev.find((w) => w.appId === appId);
          if (existing) {
            zCounterRef.current += 1;
            setActiveWindowId(existing.id);
            return prev.map((w) =>
              w.id === existing.id
                ? {
                    ...w,
                    minimized: false,
                    zIndex: zCounterRef.current,
                    payload: payload ?? w.payload,
                    title: customTitle ?? w.title,
                  }
                : w,
            );
          }
        }

        const vw = Math.max(window.innerWidth || 1280, 760);
        const vh = Math.max((window.innerHeight || 760) - 48, 480);
        const width = Math.min(def.defaultWidth, vw - 40);
        const height = Math.min(def.defaultHeight, vh - 32);
        const cascade = (prev.length % 6) * 28;
        const x = Math.max(16, Math.min(vw - width - 16, Math.round((vw - width) / 2) + cascade - 40));
        const y = Math.max(16, Math.min(vh - height - 16, Math.round((vh - height) / 2) + cascade - 20));

        zCounterRef.current += 1;
        const id = `${appId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        setActiveWindowId(id);
        const newWin: WindowState = {
          id,
          appId,
          title: customTitle || def.title,
          x,
          y,
          width,
          height,
          minWidth: Math.min(def.minWidth, vw - 24),
          minHeight: Math.min(def.minHeight, vh - 24),
          zIndex: zCounterRef.current,
          minimized: false,
          maximized: false,
          snapped: null,
          payload,
          startedAt: Date.now(),
        };
        return [...prev, newWin];
      });
    },
    [],
  );

  const closeWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const next = prev.filter((w) => w.id !== id);
      const top = [...next].filter((w) => !w.minimized).sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId(top ? top.id : null);
      return next;
    });
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, minimized: true } : w));
      const top = [...next].filter((w) => !w.minimized).sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId(top ? top.id : null);
      return next;
    });
  }, []);

  const toggleMaximizeWindow = useCallback((id: string) => {
    setWindows((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        if (w.maximized) {
          const b = w.prevBounds || { x: 80, y: 60, width: 900, height: 580 };
          return { ...w, maximized: false, snapped: null, ...b };
        }
        return {
          ...w,
          maximized: true,
          snapped: null,
          prevBounds: { x: w.x, y: w.y, width: w.width, height: w.height },
        };
      }),
    );
  }, []);

  const snapWindow = useCallback((id: string, side: 'left' | 'right' | 'full') => {
    const vw = window.innerWidth;
    const vh = window.innerHeight - 48;
    setWindows((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        if (side === 'full') {
          return {
            ...w,
            maximized: true,
            snapped: null,
            prevBounds: w.prevBounds || { x: w.x, y: w.y, width: w.width, height: w.height },
          };
        }
        const half = Math.floor(vw / 2);
        return {
          ...w,
          maximized: false,
          snapped: side,
          prevBounds: w.prevBounds || { x: w.x, y: w.y, width: w.width, height: w.height },
          x: side === 'left' ? 0 : half,
          y: 0,
          width: side === 'left' ? half : vw - half,
          height: vh,
        };
      }),
    );
  }, []);

  const updateWindowBounds = useCallback(
    (id: string, bounds: Partial<Pick<WindowState, 'x' | 'y' | 'width' | 'height'>>) => {
      setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, ...bounds } : w)));
    },
    [],
  );

  const showDesktop = useCallback(() => {
    setWindows((prev) => {
      const anyVisible = prev.some((w) => !w.minimized);
      return prev.map((w) => ({ ...w, minimized: anyVisible }));
    });
    setStartMenuOpen(false);
    setQuickSettingsOpen(false);
  }, []);

  // VFS actions
  const readNode = useCallback((path: string): VNode | null => getNode(drives, path), [drives]);

  const createFolder = useCallback((parentDir: string, name: string): boolean => {
    const clean = name.trim().replace(/[\\/:*?"<>|]/g, '');
    if (!clean) return false;
    let ok = false;
    setDrives((prev) => {
      const next = cloneDrives(prev);
      const target = getNode(next, parentDir);
      if (!target || target.type !== 'folder') return prev;
      if (target.children[clean]) return prev;
      const base = normalizePath(parentDir);
      const fullPath = `${base.endsWith('\\') ? base : base + '\\'}${clean}`;
      target.children[clean] = {
        type: 'folder',
        name: clean,
        path: fullPath,
        updatedAt: new Date().toISOString(),
        children: {},
      };
      ok = true;
      return next;
    });
    return ok;
  }, []);

  const writeTextFile = useCallback(
    (folderPath: string, name: string, content: string, kind?: VFileNode['kind']): VFileNode | null => {
      const clean = name.trim().replace(/[\\/:*?"<>|]/g, '');
      if (!clean) return null;
      const base = normalizePath(folderPath);
      const fullPath = `${base.endsWith('\\') ? base : base + '\\'}${clean}`;
      const node: VFileNode = {
        type: 'file',
        name: clean,
        path: fullPath,
        size: new TextEncoder().encode(content).byteLength,
        updatedAt: new Date().toISOString(),
        kind: kind || detectFileKind(clean),
        content,
      };
      setDrives((prev) => {
        const next = cloneDrives(prev);
        const parent = getNode(next, base);
        if (!parent || parent.type !== 'folder') return prev;
        parent.children[clean] = node;
        return next;
      });
      return node;
    },
    [],
  );

  const writeBinaryFile = useCallback(
    (folderPath: string, name: string, bytes: Uint8Array, description?: string): VFileNode | null => {
      const clean = name.trim().replace(/[\\/:*?"<>|]/g, '');
      if (!clean) return null;
      const base = normalizePath(folderPath);
      const fullPath = `${base.endsWith('\\') ? base : base + '\\'}${clean}`;
      runtimeBinaryStore.set(fullPath, bytes);
      const persistBase64 = bytes.byteLength <= 120 * 1024 ? bytesToBase64(bytes) : undefined;
      const node: VFileNode = {
        type: 'file',
        name: clean,
        path: fullPath,
        size: bytes.byteLength,
        updatedAt: new Date().toISOString(),
        kind: detectFileKind(clean),
        hasBinary: true,
        binaryBase64: persistBase64,
        description,
      };
      setDrives((prev) => {
        const next = cloneDrives(prev);
        const parent = getNode(next, base);
        if (!parent || parent.type !== 'folder') return prev;
        parent.children[clean] = node;
        return next;
      });
      return node;
    },
    [],
  );

  const deleteNode = useCallback((path: string): boolean => {
    const norm = normalizePath(path);
    const { parts } = splitPath(norm);
    if (parts.length === 0) return false;
    const pDir = parentPath(norm);
    const name = parts[parts.length - 1];
    runtimeBinaryStore.delete(norm);
    let removed = false;
    setDrives((prev) => {
      const next = cloneDrives(prev);
      const parent = getNode(next, pDir);
      if (!parent || parent.type !== 'folder' || !parent.children[name]) return prev;
      delete parent.children[name];
      removed = true;
      return next;
    });
    return removed;
  }, []);

  const renameNode = useCallback((path: string, newName: string): boolean => {
    const clean = newName.trim().replace(/[\\/:*?"<>|]/g, '');
    if (!clean) return false;
    const norm = normalizePath(path);
    const { parts } = splitPath(norm);
    if (parts.length === 0) return false;
    const pDir = parentPath(norm);
    const oldName = parts[parts.length - 1];
    let ok = false;
    setDrives((prev) => {
      const next = cloneDrives(prev);
      const parent = getNode(next, pDir);
      if (!parent || parent.type !== 'folder') return prev;
      const item = parent.children[oldName];
      if (!item || parent.children[clean]) return prev;
      const newPath = `${pDir.endsWith('\\') ? pDir : pDir + '\\'}${clean}`;
      const mem = runtimeBinaryStore.get(norm);
      if (mem) {
        runtimeBinaryStore.set(newPath, mem);
        runtimeBinaryStore.delete(norm);
      }
      delete parent.children[oldName];
      const updated: VNode =
        item.type === 'file'
          ? { ...item, name: clean, path: newPath, kind: detectFileKind(clean), updatedAt: new Date().toISOString() }
          : { ...item, name: clean, path: newPath, updatedAt: new Date().toISOString() };
      parent.children[clean] = updated;
      ok = true;
      return next;
    });
    return ok;
  }, []);

  const uploadRealFiles = useCallback(
    async (files: FileList | File[], targetFolder = 'C:\\Users\\Admin\\Downloads'): Promise<VFileNode[]> => {
      const arr = Array.from(files);
      const added: VFileNode[] = [];
      for (const file of arr) {
        const kind = detectFileKind(file.name);
        if (kind === 'text' || kind === 'html' || kind === 'wexe') {
          const text = await file.text();
          const created = writeTextFile(targetFolder, file.name, text, kind);
          if (created) added.push(created);
        } else {
          const buf = await file.arrayBuffer();
          const bytes = new Uint8Array(buf);
          const created = writeBinaryFile(
            targetFolder,
            file.name,
            bytes,
            `Tải lên từ máy tính (${file.name})`,
          );
          if (created) added.push(created);
        }
      }
      if (added.length > 0) {
        notify(
          `Đã nhập ${added.length} tập tin`,
          `Lưu tại ${targetFolder}. Double-click để mở hoặc chạy.`,
        );
      }
      return added;
    },
    [notify, writeBinaryFile, writeTextFile],
  );

  const downloadVirtualFile = useCallback(
    (path: string) => {
      const node = getNode(drives, path);
      if (!node || node.type !== 'file') return;
      const bytes = getBinaryForFile(node);
      if (!bytes) {
        notify('Không thể tải xuống', 'Tập tin không có dữ liệu nội dung.');
        return;
      }
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = node.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    [drives, notify],
  );

  const openVirtualFile = useCallback(
    (path: string) => {
      const node = getNode(drives, path);
      if (!node) {
        notify('Không tìm thấy tệp', path);
        return;
      }
      if (node.type === 'folder') {
        openApp('explorer', { filePath: node.path });
        return;
      }
      if (node.appLaunchId) {
        openApp(node.appLaunchId);
        return;
      }
      if (node.kind === 'exe' || node.kind === 'com' || node.kind === 'dll' || node.kind === 'wexe') {
        openApp('exerunner', { filePath: node.path, autoRun: true }, `${node.name} — EXE Runner`);
        return;
      }
      if (node.kind === 'html') {
        openApp('browser', { filePath: node.path });
        return;
      }
      if (node.kind === 'text') {
        openApp('notepad', { filePath: node.path }, `${node.name} — Notepad`);
        return;
      }
      openApp('exerunner', { filePath: node.path, autoRun: false }, `${node.name} — Inspector`);
    },
    [drives, notify, openApp],
  );

  const updateSettings = useCallback((patch: Partial<DesktopSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetOsData = useCallback(() => {
    localStorage.removeItem(VFS_STORAGE_KEY);
    localStorage.removeItem(SETTINGS_STORAGE_KEY);
    runtimeBinaryStore.clear();
    setDrives(createInitialVfs());
    setSettings(DEFAULT_SETTINGS);
    setWindows([]);
    setActiveWindowId(null);
    notify('Đã khôi phục hệ thống', 'Ổ đĩa ảo và cài đặt đã về mặc định.');
  }, [notify]);

  return (
    <OSContext.Provider
      value={{
        windows,
        activeWindowId,
        openApp,
        closeWindow,
        minimizeWindow,
        toggleMaximizeWindow,
        snapWindow,
        focusWindow,
        updateWindowBounds,
        showDesktop,
        drives,
        readNode,
        createFolder,
        writeTextFile,
        writeBinaryFile,
        deleteNode,
        renameNode,
        uploadRealFiles,
        downloadVirtualFile,
        openVirtualFile,
        resetOsData,
        network,
        toggleWifi,
        checkNetwork,
        settings,
        updateSettings,
        locked,
        setLocked,
        startMenuOpen,
        setStartMenuOpen,
        quickSettingsOpen,
        setQuickSettingsOpen,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
    </OSContext.Provider>
  );
};

export function useOS(): OSContextValue {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used inside OSProvider');
  return ctx;
}
