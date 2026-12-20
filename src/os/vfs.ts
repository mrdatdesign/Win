import { FileKind, VFileNode, VFolderNode, VNode } from './types';
import { base64ToBytes, buildSamplePeBinary, bytesToBase64 } from './peParser';
import { ASM_PRESETS, assembleMiniCom } from './dosVm';

export const VFS_STORAGE_KEY = 'winweb11_vfs_v1';

// In-memory store for uploaded real binary files (handles arbitrarily large .exe files)
export const runtimeBinaryStore = new Map<string, Uint8Array>();

export function detectFileKind(name: string): FileKind {
  const lower = name.toLowerCase();
  if (lower.endsWith('.exe')) return 'exe';
  if (lower.endsWith('.com')) return 'com';
  if (lower.endsWith('.dll')) return 'dll';
  if (lower.endsWith('.wexe')) return 'wexe';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp')) return 'image';
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.log') || lower.endsWith('.json') || lower.endsWith('.asm')) {
    return 'text';
  }
  return 'other';
}

export function normalizePath(raw: string): string {
  let p = raw.replace(/\//g, '\\').trim();
  if (!p) return 'C:\\';
  // Ensure drive letter uppercase
  if (/^[a-z]:/i.test(p)) {
    p = p[0].toUpperCase() + ':' + p.slice(2);
  }
  if (/^[A-Z]:$/.test(p)) return p + '\\';
  p = p.replace(/\\+/g, '\\');
  if (p.length > 3 && p.endsWith('\\')) p = p.slice(0, -1);
  return p;
}

export function splitPath(path: string): { drive: string; parts: string[] } {
  const norm = normalizePath(path);
  const drive = norm.slice(0, 2); // e.g. "C:"
  const rest = norm.slice(3);
  const parts = rest ? rest.split('\\').filter(Boolean) : [];
  return { drive, parts };
}

export function parentPath(path: string): string {
  const { drive, parts } = splitPath(path);
  if (parts.length <= 1) return `${drive}\\`;
  return `${drive}\\${parts.slice(0, -1).join('\\')}`;
}

export function createInitialVfs(): Record<string, VFolderNode> {
  const now = new Date().toISOString();

  // Build real sample PE binaries
  const helloAsm = assembleMiniCom(ASM_PRESETS[0].code).bytes;
  const counterAsm = assembleMiniCom(ASM_PRESETS[1].code).bytes;
  const bannerAsm = assembleMiniCom(ASM_PRESETS[2].code).bytes;
  const sampleWinPe = buildSamplePeBinary({
    subsystem: 'gui',
    dosMessage: 'This program cannot be run in DOS mode.',
    is64Bit: true,
    dlls: ['KERNEL32.dll', 'USER32.dll', 'GDI32.dll', 'ADVAPI32.dll'],
    embeddedStrings: ['WinWeb Sample GUI Application', 'MainWindowClass', 'MessageBoxW', 'RegisterClassExW'],
  });
  const installerPe = buildSamplePeBinary({
    subsystem: 'gui',
    dosMessage: 'WinWeb Installer requires Windows GUI.',
    is64Bit: false,
    dlls: ['KERNEL32.dll', 'USER32.dll', 'SHELL32.dll', 'COMCTL32.dll'],
    embeddedStrings: ['WinWeb Setup Wizard', 'C:\\Program Files\\AsciiStudio', 'Extracting files...'],
  });

  const makeFile = (
    folderPath: string,
    name: string,
    kind: FileKind,
    extra: Partial<VFileNode> = {},
  ): VFileNode => {
    const path = `${folderPath.endsWith('\\') ? folderPath : folderPath + '\\'}${name}`;
    return {
      type: 'file',
      name,
      path,
      size: extra.size ?? (extra.content ? extra.content.length : 1024),
      updatedAt: now,
      kind,
      ...extra,
    };
  };

  const makeFolder = (path: string, name: string, children: VNode[] = []): VFolderNode => {
    const map: Record<string, VNode> = {};
    for (const c of children) map[c.name] = c;
    return { type: 'folder', name, path, updatedAt: now, children: map };
  };

  const desktopPath = 'C:\\Users\\Admin\\Desktop';
  const docsPath = 'C:\\Users\\Admin\\Documents';
  const downloadsPath = 'C:\\Users\\Admin\\Downloads';
  const samplesPath = 'C:\\Program Files\\Samples';

  const cDrive = makeFolder('C:\\', 'Local Disk (C:)', [
    makeFolder('C:\\Users', 'Users', [
      makeFolder('C:\\Users\\Admin', 'Admin', [
        makeFolder(desktopPath, 'Desktop', [
          makeFile(desktopPath, 'Huong_Dan_WinWeb.txt', 'text', {
            content: `CHÀO MỪNG ĐẾN VỚI WINWEB 11\n` +
              `==============================\n\n` +
              `1. KẾT NỐI MẠNG & TRÌNH DUYỆT WEB\n` +
              `   - Mở "Trình duyệt Edge" (msedge.exe) để lướt web thật.\n` +
              `   - Có thể gõ từ khóa tìm kiếm hoặc URL (vd: wikipedia.org, example.com, news.ycombinator.com).\n` +
              `   - Bật/tắt Wi-Fi ở góc phải thanh Taskbar.\n\n` +
              `2. CHẠY & PHÂN TÍCH FILE .EXE\n` +
              `   - Kéo thả bất kỳ file .exe / .com / .dll nào từ máy tính thật vào Desktop hoặc File Explorer.\n` +
              `   - Double-click để mở bằng WinWeb EXE Runner (phân tích PE header, DLL, chuỗi, Hex viewer và chạy thử 16-bit DOS stub / .COM VM).\n` +
              `   - Bạn cũng có thể tự viết và biên dịch file .COM chạy thật ngay trong tab "Tạo .EXE"!\n\n` +
              `3. CÁC TẬP TIN MẪU CÓ SẴN\n` +
              `   - C:\\Users\\Admin\\Desktop\\hello_winweb.com (chạy thật trên máy ảo x86)\n` +
              `   - C:\\Users\\Admin\\Desktop\\sample_win64.exe (file PE 64-bit chuẩn)\n` +
              `   - C:\\Program Files\\Samples\\demo_installer.exe (trình cài đặt mẫu)\n`,
          }),
          makeFile(desktopPath, 'hello_winweb.com', 'com', {
            size: helloAsm.byteLength,
            hasBinary: true,
            binaryBase64: bytesToBase64(helloAsm),
            description: 'Chương trình DOS 16-bit Hello World chạy trực tiếp trên x86 VM.',
          }),
          makeFile(desktopPath, 'sample_win64.exe', 'exe', {
            size: sampleWinPe.byteLength,
            hasBinary: true,
            binaryBase64: bytesToBase64(sampleWinPe),
            description: 'Tập tin PE32+ (x64) chuẩn để phân tích header & chạy DOS stub.',
          }),
        ]),
        makeFolder(docsPath, 'Documents', [
          makeFile(docsPath, 'Ghi_Chu.txt', 'text', {
            content: 'Mẹo: Mở Command Prompt (cmd.exe) và thử gõ:\n  ping wikipedia.org\n  curl https://example.com\n  dir\n  run C:\\Users\\Admin\\Desktop\\hello_winweb.com\n',
          }),
          makeFile(docsPath, 'demo_page.html', 'html', {
            content: `<!doctype html>\n<html lang="vi"><head><meta charset="utf-8"><title>Trang HTML nội bộ</title></head><body style="font-family:sans-serif;padding:24px;"><h1>Xin chào từ ổ C:\\Users\\Admin\\Documents!</h1><p>Bạn có thể chỉnh sửa file này bằng Notepad và mở xem trực tiếp bằng Edge.</p></body></html>`,
          }),
        ]),
        makeFolder(downloadsPath, 'Downloads', [
          makeFile(downloadsPath, 'counter_loop.com', 'com', {
            size: counterAsm.byteLength,
            hasBinary: true,
            binaryBase64: bytesToBase64(counterAsm),
            description: 'Chương trình x86 vòng lặp đếm 0..9.',
          }),
          makeFile(downloadsPath, 'ascii_banner.com', 'com', {
            size: bannerAsm.byteLength,
            hasBinary: true,
            binaryBase64: bytesToBase64(bannerAsm),
            description: 'Chương trình x86 xuất khung ASCII.',
          }),
        ]),
      ]),
    ]),
    makeFolder('C:\\Program Files', 'Program Files', [
      makeFolder('C:\\Program Files\\WinWeb Browser', 'WinWeb Browser', [
        makeFile('C:\\Program Files\\WinWeb Browser', 'msedge.exe', 'exe', {
          size: 4280320,
          appLaunchId: 'browser',
          description: 'WinWeb Edge Browser',
        }),
      ]),
      makeFolder('C:\\Program Files\\Accessories', 'Accessories', [
        makeFile('C:\\Program Files\\Accessories', 'paint.exe', 'exe', {
          size: 1642496,
          appLaunchId: 'paint',
          description: 'WinWeb Paint',
        }),
      ]),
      makeFolder('C:\\Program Files\\Games', 'Games', [
        makeFile('C:\\Program Files\\Games', 'minesweeper.exe', 'exe', {
          size: 742400,
          appLaunchId: 'minesweeper',
          description: 'Dò mìn Windows',
        }),
        makeFile('C:\\Program Files\\Games', 'snake.exe', 'exe', {
          size: 524288,
          appLaunchId: 'snake',
          description: 'Rắn săn mồi',
        }),
      ]),
      makeFolder(samplesPath, 'Samples', [
        makeFile(samplesPath, 'demo_installer.exe', 'exe', {
          size: installerPe.byteLength,
          appLaunchId: 'installer',
          hasBinary: true,
          binaryBase64: bytesToBase64(installerPe),
          description: 'Trình cài đặt ứng dụng mẫu WinWeb.',
        }),
        makeFile(samplesPath, 'sample_win64.exe', 'exe', {
          size: sampleWinPe.byteLength,
          hasBinary: true,
          binaryBase64: bytesToBase64(sampleWinPe),
          description: 'PE32+ (x64) sample executable.',
        }),
      ]),
    ]),
    makeFolder('C:\\Windows', 'Windows', [
      makeFolder('C:\\Windows\\System32', 'System32', [
        makeFile('C:\\Windows\\System32', 'cmd.exe', 'exe', { size: 323584, appLaunchId: 'cmd' }),
        makeFile('C:\\Windows\\System32', 'notepad.exe', 'exe', { size: 215040, appLaunchId: 'notepad' }),
        makeFile('C:\\Windows\\System32', 'calc.exe', 'exe', { size: 460800, appLaunchId: 'calc' }),
        makeFile('C:\\Windows\\System32', 'explorer.exe', 'exe', { size: 5120000, appLaunchId: 'explorer' }),
        makeFile('C:\\Windows\\System32', 'taskmgr.exe', 'exe', { size: 1245184, appLaunchId: 'taskmgr' }),
        makeFile('C:\\Windows\\System32', 'exerunner.exe', 'exe', { size: 892928, appLaunchId: 'exerunner' }),
        makeFile('C:\\Windows\\System32', 'settings.exe', 'exe', { size: 950272, appLaunchId: 'settings' }),
      ]),
    ]),
  ]);

  const dDrive = makeFolder('D:\\', 'Data (D:)', [
    makeFolder('D:\\Projects', 'Projects', [
      makeFile('D:\\Projects', 'README.txt', 'text', {
        content: 'Ổ D:\\ dùng để lưu trữ dự án, tài liệu hoặc file .exe bạn tải lên.\n',
      }),
    ]),
  ]);

  return { 'C:': cDrive, 'D:': dDrive };
}

export function loadVfs(): Record<string, VFolderNode> {
  try {
    const raw = localStorage.getItem(VFS_STORAGE_KEY);
    if (!raw) return createInitialVfs();
    const parsed = JSON.parse(raw) as Record<string, VFolderNode>;
    if (parsed && parsed['C:']) return parsed;
  } catch {
    // ignore corrupt storage
  }
  return createInitialVfs();
}

export function saveVfs(drives: Record<string, VFolderNode>): void {
  try {
    localStorage.setItem(VFS_STORAGE_KEY, JSON.stringify(drives));
  } catch {
    // localStorage quota exceeded (large binary kept in memory)
  }
}

export function getNode(drives: Record<string, VFolderNode>, path: string): VNode | null {
  const { drive, parts } = splitPath(path);
  let cur: VNode | undefined = drives[drive];
  if (!cur) return null;
  for (const part of parts) {
    if (cur.type !== 'folder') return null;
    cur = cur.children[part];
    if (!cur) return null;
  }
  return cur;
}

export function getBinaryForFile(file: VFileNode): Uint8Array | null {
  const mem = runtimeBinaryStore.get(file.path);
  if (mem) return mem;
  if (file.binaryBase64) {
    try {
      const bytes = base64ToBytes(file.binaryBase64);
      runtimeBinaryStore.set(file.path, bytes);
      return bytes;
    } catch {
      return null;
    }
  }
  if (file.content !== undefined) {
    return new TextEncoder().encode(file.content);
  }
  return null;
}

export function cloneDrives(drives: Record<string, VFolderNode>): Record<string, VFolderNode> {
  return JSON.parse(JSON.stringify(drives)) as Record<string, VFolderNode>;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function searchVfs(drives: Record<string, VFolderNode>, query: string, limit = 16): VNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: VNode[] = [];
  const walk = (node: VNode) => {
    if (results.length >= limit) return;
    if (node.name.toLowerCase().includes(q)) {
      results.push(node);
    }
    if (node.type === 'folder') {
      for (const child of Object.values(node.children)) {
        walk(child);
        if (results.length >= limit) return;
      }
    }
  };
  for (const d of Object.values(drives)) walk(d);
  return results;
}
