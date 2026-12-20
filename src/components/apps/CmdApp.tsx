import React, { useEffect, useRef, useState } from 'react';
import { runDos16Vm } from '../../os/dosVm';
import { useOS } from '../../os/osContext';
import { parseExecutableBinary } from '../../os/peParser';
import { formatBytes, getBinaryForFile, normalizePath, parentPath } from '../../os/vfs';

interface CmdLine {
  id: number;
  text: string;
  tone?: 'default' | 'muted' | 'accent' | 'error';
}

export const CmdApp: React.FC = () => {
  const {
    drives,
    readNode,
    createFolder,
    writeTextFile,
    deleteNode,
    openApp,
    openVirtualFile,
    windows,
    closeWindow,
    network,
  } = useOS();

  const [cwd, setCwd] = useState('C:\\Users\\Admin');
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [lines, setLines] = useState<CmdLine[]>([
    { id: 1, text: 'WinWeb 11 Command Prompt [Version 10.0.22631.4169]', tone: 'muted' },
    { id: 2, text: 'Gõ "help" để xem danh sách lệnh (hỗ trợ ping, curl, dir, cd, run file.exe).', tone: 'muted' },
    { id: 3, text: '' },
  ]);

  const idRef = useRef(4);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const print = (text: string, tone: CmdLine['tone'] = 'default') => {
    setLines((prev) => [...prev, { id: idRef.current++, text, tone }]);
  };

  const resolveCmdPath = (raw: string): string => {
    const clean = raw.trim().replace(/^"|"$/g, '');
    if (!clean) return cwd;
    if (/^[a-z]:/i.test(clean)) return normalizePath(clean);
    if (clean === '..') return parentPath(cwd);
    if (clean === '.') return cwd;
    return normalizePath(`${cwd}\\${clean}`);
  };

  const runCommand = async (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    print(`${cwd}>${rawCmd}`, 'accent');
    if (!trimmed) return;

    setHistory((prev) => [...prev.slice(-49), trimmed]);
    setHistIdx(-1);

    const parts = trimmed.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
    const cmd = (parts[0] || '').toLowerCase();
    const args = parts.slice(1).map((a) => a.replace(/^"|"$/g, ''));

    if (cmd === 'cls' || cmd === 'clear') {
      setLines([]);
      return;
    }

    if (cmd === 'help') {
      print('Các lệnh hỗ trợ:');
      print('  dir / ls               Liệt kê thư mục hiện tại');
      print('  cd <thư mục>           Chuyển thư mục (vd: cd Desktop, cd .., cd C:\\)');
      print('  type / cat <file>      Đọc nội dung tập tin văn bản');
      print('  echo <nội dung>        In ra màn hình (hoặc > file.txt để ghi)');
      print('  mkdir <tên>            Tạo thư mục mới');
      print('  del <file>             Xóa tập tin hoặc thư mục');
      print('  ping <host>            Kiểm tra mạng thật (vd: ping example.com)');
      print('  curl <url>             Tải header/nội dung HTTP thật từ Internet');
      print('  ipconfig               Xem cấu hình mạng ảo');
      print('  tasklist               Danh sách tiến trình đang chạy');
      print('  taskkill <appId>       Đóng ứng dụng đang chạy');
      print('  run <file.exe/.com>    Chạy trực tiếp file thực thi trên x86 VM');
      print('  start <app/file>       Mở ứng dụng hoặc tập tin bằng giao diện GUI');
      print('  ver / whoami / date    Thông tin phiên bản hệ thống');
      print('  systeminfo             Tóm tắt cấu hình máy ảo WinWeb 11');
      return;
    }

    if (cmd === 'ver') {
      print('WinWeb 11 [Version 10.0.22631.4169] — Web Desktop Emulator');
      return;
    }

    if (cmd === 'whoami') {
      print('winweb11\\admin');
      return;
    }

    if (cmd === 'hostname') {
      print('WINWEB-PC-01');
      return;
    }

    if (cmd === 'date' || cmd === 'time') {
      print(new Date().toLocaleString('vi-VN'));
      return;
    }

    if (cmd === 'systeminfo') {
      print('Host Name:           WINWEB-PC-01');
      print('OS Name:             WinWeb 11 Pro (Browser Edition)');
      print('System Type:         x64-based / 16-bit x86 Sandbox VM');
      print(`Network Adapter:     ${network.adapter}`);
      print(`Network Status:      ${network.wifiEnabled && network.online ? 'Connected' : 'Disconnected'}`);
      print(`Active Processes:    ${windows.length + 4}`);
      print(`Virtual Drives:      ${Object.keys(drives).join(', ')}`);
      return;
    }

    if (cmd === 'ipconfig') {
      print('Windows IP Configuration');
      print('');
      print(`Wireless LAN adapter Wi-Fi (${network.adapter}):`);
      print(`   Media State . . . . . . : ${network.wifiEnabled ? 'Connected' : 'Media disconnected'}`);
      print(`   Gateway Mode . . . . .  : ${network.gateway}`);
      print(`   Internet Reachability . : ${network.wifiEnabled && network.online ? 'Online' : 'Offline'}`);
      print(`   Measured Latency . . .  : ${network.latencyMs >= 0 ? `${network.latencyMs} ms` : 'N/A'}`);
      return;
    }

    if (cmd === 'dir' || cmd === 'ls') {
      const targetPath = args[0] ? resolveCmdPath(args[0]) : cwd;
      const node = readNode(targetPath);
      if (!node || node.type !== 'folder') {
        print(`Không tìm thấy thư mục: ${targetPath}`, 'error');
        return;
      }
      print(` Directory of ${node.path}`);
      print('');
      const entries = Object.values(node.children).sort((a, b) =>
        a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1,
      );
      for (const item of entries) {
        const tag = item.type === 'folder' ? '<DIR>     ' : formatBytes(item.size).padStart(10, ' ');
        print(`  ${tag}  ${item.name}`);
      }
      print(`  ${entries.length} mục.`);
      return;
    }

    if (cmd === 'cd') {
      if (!args[0]) {
        print(cwd);
        return;
      }
      const next = resolveCmdPath(args[0]);
      const node = readNode(next);
      if (!node || node.type !== 'folder') {
        print(`Hệ thống không tìm thấy đường dẫn: ${args[0]}`, 'error');
        return;
      }
      setCwd(node.path);
      return;
    }

    if (cmd === 'mkdir' || cmd === 'md') {
      if (!args[0]) {
        print('Cú pháp: mkdir <tên thư mục>', 'error');
        return;
      }
      const ok = createFolder(cwd, args[0]);
      print(ok ? `Đã tạo thư mục ${args[0]}` : 'Không thể tạo thư mục (có thể đã tồn tại).', ok ? 'default' : 'error');
      return;
    }

    if (cmd === 'del' || cmd === 'rm') {
      if (!args[0]) {
        print('Cú pháp: del <tên file>', 'error');
        return;
      }
      const ok = deleteNode(resolveCmdPath(args[0]));
      print(ok ? `Đã xóa ${args[0]}` : 'Không tìm thấy tập tin để xóa.', ok ? 'default' : 'error');
      return;
    }

    if (cmd === 'type' || cmd === 'cat') {
      if (!args[0]) {
        print('Cú pháp: type <tên file>', 'error');
        return;
      }
      const node = readNode(resolveCmdPath(args[0]));
      if (!node || node.type !== 'file') {
        print(`Không tìm thấy tệp: ${args[0]}`, 'error');
        return;
      }
      if (node.content !== undefined) {
        for (const line of node.content.split(/\r?\n/)) print(line);
      } else {
        print(`[Tập tin nhị phân ${formatBytes(node.size)}] Dùng "run ${node.name}" để phân tích/chạy.`, 'muted');
      }
      return;
    }

    if (cmd === 'echo') {
      const rest = trimmed.slice(4).trim();
      const redir = rest.match(/^(.*?)>\s*(\S+)$/);
      if (redir) {
        const text = redir[1].trim();
        const fileName = redir[2].trim();
        writeTextFile(cwd, fileName, text + '\n', 'text');
        print(`Đã ghi nội dung vào ${fileName}`);
      } else {
        print(rest);
      }
      return;
    }

    if (cmd === 'tasklist') {
      print('Image Name                 PID     Title');
      print('========================================================');
      print('System                       4     WinWeb Kernel');
      print('explorer.exe               512     Desktop Shell');
      for (let i = 0; i < windows.length; i++) {
        const w = windows[i];
        print(`${(w.appId + '.exe').padEnd(25)} ${String(1024 + i * 32).padStart(4)}     ${w.title}`);
      }
      return;
    }

    if (cmd === 'taskkill') {
      const q = (args[0] || '').toLowerCase().replace('.exe', '');
      const target = windows.find((w) => w.appId.toLowerCase() === q);
      if (!target) {
        print(`Không tìm thấy tiến trình: ${args[0] || ''}`, 'error');
        return;
      }
      closeWindow(target.id);
      print(`Đã đóng tiến trình ${target.appId}.exe`);
      return;
    }

    if (cmd === 'ping') {
      if (!args[0]) {
        print('Cú pháp: ping <tên miền> (vd: ping example.com)', 'error');
        return;
      }
      if (!network.wifiEnabled) {
        print('Ping thất bại: Wi-Fi đang tắt.', 'error');
        return;
      }
      print(`Đang gửi yêu cầu kiểm tra đến ${args[0]}...`, 'muted');
      try {
        const r = await fetch(`/api/network/ping?host=${encodeURIComponent(args[0])}`);
        const d = (await r.json()) as {
          host: string;
          ip: string | null;
          reachable: boolean;
          statusCode: number;
          latencyMs: number;
          error?: string;
        };
        if (d.reachable) {
          print(`Phản hồi từ ${d.ip || d.host}: HTTP=${d.statusCode} thời gian=${d.latencyMs}ms`);
        } else {
          print(`Không thể kết nối: ${d.error || 'Hết thời gian chờ'}`, 'error');
        }
      } catch {
        print('Lỗi khi gọi dịch vụ kiểm tra mạng.', 'error');
      }
      return;
    }

    if (cmd === 'curl') {
      if (!args[0]) {
        print('Cú pháp: curl <https://url>', 'error');
        return;
      }
      if (!network.wifiEnabled) {
        print('curl thất bại: Wi-Fi đang tắt.', 'error');
        return;
      }
      print(`Đang tải ${args[0]}...`, 'muted');
      try {
        const r = await fetch(`/api/browser/fetch?url=${encodeURIComponent(args[0])}`);
        const d = (await r.json()) as {
          status?: number;
          finalUrl?: string;
          sizeBytes?: number;
          latencyMs?: number;
          rawSource?: string;
          error?: string;
        };
        if (!r.ok || d.error) {
          print(`Lỗi: ${d.error || r.status}`, 'error');
          return;
        }
        print(`HTTP ${d.status} · ${d.finalUrl} · ${formatBytes(d.sizeBytes || 0)} · ${d.latencyMs}ms`);
        const preview = (d.rawSource || '').slice(0, 600);
        for (const l of preview.split(/\r?\n/).slice(0, 12)) print(l, 'muted');
      } catch {
        print('Lỗi mạng khi thực thi curl.', 'error');
      }
      return;
    }

    if (cmd === 'run') {
      if (!args[0]) {
        print('Cú pháp: run <đường dẫn file .exe hoặc .com>', 'error');
        return;
      }
      const target = resolveCmdPath(args[0]);
      const node = readNode(target);
      if (!node || node.type !== 'file') {
        print(`Không tìm thấy file: ${target}`, 'error');
        return;
      }
      if (node.appLaunchId) {
        openApp(node.appLaunchId);
        print(`Đã khởi chạy ứng dụng GUI: ${node.name}`);
        return;
      }
      const bytes = getBinaryForFile(node);
      if (!bytes) {
        print('Tập tin không chứa dữ liệu thực thi.', 'error');
        return;
      }
      const info = parseExecutableBinary(bytes, node.name);
      print(`[${node.name}] Định dạng: ${info.format} · Kiến trúc: ${info.architecture}`);
      if (info.format === 'COM-16' || info.isValidMz) {
        const res = runDos16Vm(bytes, info.format !== 'COM-16');
        print(res.output || '(Không có stdout)');
        print(`Exit code: ${res.exitCode} (${res.steps} chu kỳ CPU)`, 'muted');
      } else {
        print('Không phải file thực thi MZ/COM hợp lệ.', 'error');
      }
      return;
    }

    if (cmd === 'start') {
      const target = (args[0] || '').toLowerCase();
      const map: Record<string, Parameters<typeof openApp>[0]> = {
        edge: 'browser',
        browser: 'browser',
        msedge: 'browser',
        'msedge.exe': 'browser',
        notepad: 'notepad',
        'notepad.exe': 'notepad',
        calc: 'calc',
        'calc.exe': 'calc',
        paint: 'paint',
        'paint.exe': 'paint',
        explorer: 'explorer',
        'explorer.exe': 'explorer',
        taskmgr: 'taskmgr',
        'taskmgr.exe': 'taskmgr',
        settings: 'settings',
        'settings.exe': 'settings',
        exerunner: 'exerunner',
        'exerunner.exe': 'exerunner',
        snake: 'snake',
        minesweeper: 'minesweeper',
      };
      if (map[target]) {
        openApp(map[target]);
        print(`Đã mở ${target}`);
        return;
      }
      if (args[0]) {
        openVirtualFile(resolveCmdPath(args[0]));
        return;
      }
      print('Cú pháp: start <edge|notepad|calc|paint|explorer|exerunner|đường dẫn>', 'error');
      return;
    }

    print(`'${cmd}' không phải là lệnh nội bộ hoặc chương trình có thể thực thi. Gõ "help".`, 'error');
  };

  return (
    <div
      className="h-full bg-[#0c0e14] text-slate-100 font-mono text-xs flex flex-col p-3 overflow-hidden"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex-1 overflow-auto space-y-0.5 select-text pr-1">
        {lines.map((line) => (
          <div
            key={line.id}
            className={`whitespace-pre-wrap break-words leading-relaxed ${
              line.tone === 'muted'
                ? 'text-slate-400'
                : line.tone === 'accent'
                  ? 'text-sky-300'
                  : line.tone === 'error'
                    ? 'text-rose-400'
                    : 'text-slate-100'
            }`}
          >
            {line.text || '\u00A0'}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = input;
          setInput('');
          void runCommand(val);
        }}
        className="flex items-center gap-1 pt-2 shrink-0"
      >
        <span className="text-sky-300 shrink-0">{cwd}&gt;</span>
        <input
          ref={inputRef}
          type="text"
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && history.length > 0) {
              e.preventDefault();
              const next = histIdx === -1 ? history.length - 1 : Math.max(0, histIdx - 1);
              setHistIdx(next);
              setInput(history[next]);
            } else if (e.key === 'ArrowDown' && histIdx !== -1) {
              e.preventDefault();
              const next = histIdx + 1;
              if (next >= history.length) {
                setHistIdx(-1);
                setInput('');
              } else {
                setHistIdx(next);
                setInput(history[next]);
              }
            }
          }}
          className="flex-1 bg-transparent focus:outline-none text-slate-100 caret-sky-400"
        />
      </form>
    </div>
  );
};
