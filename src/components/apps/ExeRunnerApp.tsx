import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Binary,
  Code2,
  Cpu,
  Download,
  FileCode2,
  Play,
  Save,
  Search,
  Upload,
} from 'lucide-react';
import { ASM_PRESETS, assembleMiniCom, DosVmResult, runDos16Vm } from '../../os/dosVm';
import { useOS } from '../../os/osContext';
import { parseExecutableBinary, PEAnalysis } from '../../os/peParser';
import { WindowLaunchPayload } from '../../os/types';
import { formatBytes, getBinaryForFile } from '../../os/vfs';

type RunnerTab = 'run' | 'pe' | 'strings' | 'hex' | 'compiler';

interface ExeRunnerAppProps {
  payload?: WindowLaunchPayload;
}

export const ExeRunnerApp: React.FC<ExeRunnerAppProps> = ({ payload }) => {
  const { readNode, uploadRealFiles, writeBinaryFile, notify, openApp } = useOS();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<RunnerTab>('run');
  const [fileName, setFileName] = useState<string>('');
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [analysis, setAnalysis] = useState<PEAnalysis | null>(null);
  const [vmResult, setVmResult] = useState<DosVmResult | null>(null);
  const [stringFilter, setStringFilter] = useState('');
  const [hexOffset, setHexOffset] = useState(0);
  const [dragActive, setDragActive] = useState(false);

  // Mini assembler state
  const [asmName, setAsmName] = useState(ASM_PRESETS[0].fileName);
  const [asmCode, setAsmCode] = useState(ASM_PRESETS[0].code);
  const [asmError, setAsmError] = useState<string | null>(null);

  const executeBinary = useCallback((buf: Uint8Array, name: string) => {
    const info = parseExecutableBinary(buf, name);
    setFileName(name);
    setBytes(buf);
    setAnalysis(info);
    setHexOffset(0);

    if (info.format === 'COM-16') {
      const res = runDos16Vm(buf, false);
      setVmResult(res);
    } else if (info.isValidMz) {
      const res = runDos16Vm(buf, true);
      setVmResult(res);
    } else {
      setVmResult(null);
    }
  }, []);

  // Load initial file from payload or default sample
  useEffect(() => {
    const targetPath = payload?.filePath || 'C:\\Users\\Admin\\Desktop\\hello_winweb.com';
    const node = readNode(targetPath);
    if (node && node.type === 'file') {
      const data = getBinaryForFile(node);
      if (data) {
        executeBinary(data, node.name);
        return;
      }
      if (node.appLaunchId) {
        openApp(node.appLaunchId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added = await uploadRealFiles(files, 'C:\\Users\\Admin\\Downloads');
    if (added[0]) {
      const data = getBinaryForFile(added[0]);
      if (data) {
        executeBinary(data, added[0].name);
        setTab('run');
      }
    }
  };

  const loadSample = (path: string) => {
    const node = readNode(path);
    if (node && node.type === 'file') {
      const data = getBinaryForFile(node);
      if (data) {
        executeBinary(data, node.name);
        setTab('run');
      }
    }
  };

  const handleCompileAndRun = () => {
    const res = assembleMiniCom(asmCode);
    if (res.error) {
      setAsmError(res.error);
      return;
    }
    setAsmError(null);
    const outName = asmName.trim().endsWith('.com') || asmName.trim().endsWith('.exe')
      ? asmName.trim()
      : `${asmName.trim() || 'app'}.com`;
    executeBinary(res.bytes, outName);
    setTab('run');
    notify('Biên dịch thành công', `Đã tạo ${outName} (${res.bytes.byteLength} bytes) và chạy trên x86 VM.`);
  };

  const handleSaveToDesktop = () => {
    const res = assembleMiniCom(asmCode);
    if (res.error) {
      setAsmError(res.error);
      return;
    }
    setAsmError(null);
    const outName = asmName.trim().endsWith('.com') || asmName.trim().endsWith('.exe')
      ? asmName.trim()
      : `${asmName.trim() || 'app'}.com`;
    writeBinaryFile('C:\\Users\\Admin\\Desktop', outName, res.bytes, 'Biên dịch từ WinWeb Mini x86 Compiler');
    notify('Đã lưu ra Desktop', `C:\\Users\\Admin\\Desktop\\${outName}`);
  };

  const handleDownloadCurrent = () => {
    if (!bytes || !fileName) return;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filteredStrings = useMemo(() => {
    if (!analysis) return [];
    const q = stringFilter.trim().toLowerCase();
    if (!q) return analysis.strings;
    return analysis.strings.filter((s) => s.toLowerCase().includes(q));
  }, [analysis, stringFilter]);

  const hexRows = useMemo(() => {
    if (!bytes) return [];
    const rows: Array<{ offset: number; hex: string[]; ascii: string }> = [];
    const pageSize = 256;
    const end = Math.min(bytes.byteLength, hexOffset + pageSize);
    for (let i = hexOffset; i < end; i += 16) {
      const hex: string[] = [];
      let ascii = '';
      for (let j = 0; j < 16; j++) {
        if (i + j < bytes.byteLength) {
          const b = bytes[i + j];
          hex.push(b.toString(16).toUpperCase().padStart(2, '0'));
          ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
        } else {
          hex.push('  ');
          ascii += ' ';
        }
      }
      rows.push({ offset: i, hex, ascii });
    }
    return rows;
  }, [bytes, hexOffset]);

  return (
    <div
      className={`flex flex-col h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 relative ${
        dragActive ? 'ring-2 ring-inset ring-blue-500' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        void handleUploadFiles(e.dataTransfer.files);
      }}
    >
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">
            {fileName || 'Chưa chọn tập tin thực thi'}
          </div>
          {analysis && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              {analysis.format} · {analysis.architecture} · {formatBytes(analysis.fileSize)}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".exe,.com,.dll,.wexe,.bin"
            className="hidden"
            onChange={(e) => void handleUploadFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Mở file .EXE từ máy</span>
          </button>
          {bytes && (
            <button
              type="button"
              onClick={handleDownloadCurrent}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải về</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs + Sample Quick Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
          {[
            { id: 'run' as const, label: 'Chạy chương trình', icon: Play },
            { id: 'pe' as const, label: 'Cấu trúc PE', icon: Cpu },
            { id: 'strings' as const, label: 'DLL & Chuỗi', icon: FileCode2 },
            { id: 'hex' as const, label: 'Hex Viewer', icon: Binary },
            { id: 'compiler' as const, label: 'Tạo .EXE (x86)', icon: Code2 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="text-slate-500">Mẫu:</span>
          <button
            type="button"
            onClick={() => loadSample('C:\\Users\\Admin\\Desktop\\hello_winweb.com')}
            className="px-2 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 font-mono text-blue-600 dark:text-blue-400"
          >
            hello.com
          </button>
          <button
            type="button"
            onClick={() => loadSample('C:\\Users\\Admin\\Downloads\\counter_loop.com')}
            className="px-2 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 font-mono text-blue-600 dark:text-blue-400"
          >
            loop.com
          </button>
          <button
            type="button"
            onClick={() => loadSample('C:\\Users\\Admin\\Desktop\\sample_win64.exe')}
            className="px-2 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 font-mono text-blue-600 dark:text-blue-400"
          >
            win64.exe
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-auto p-4">
        {tab === 'compiler' ? (
          <div className="space-y-4 max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Biên dịch Assembly x86 (16-bit Real Mode)</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hỗ trợ: MOV, ADD DL, LOOP, JMP, INC, DEC, PUSH, POP, INT 21h (09h/02h/4Ch), INT 10h, RET, DB.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {ASM_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setAsmName(p.fileName);
                      setAsmCode(p.code);
                      setAsmError(null);
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-medium shrink-0">Tên file đầu ra:</label>
              <input
                type="text"
                value={asmName}
                onChange={(e) => setAsmName(e.target.value)}
                className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono w-56 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <textarea
              value={asmCode}
              onChange={(e) => setAsmCode(e.target.value)}
              spellCheck={false}
              className="w-full h-64 p-3 rounded-lg bg-slate-950 text-sky-100 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/50 select-text"
            />

            {asmError && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {asmError}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCompileAndRun}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Biên dịch &amp; Chạy</span>
              </button>
              <button
                type="button"
                onClick={handleSaveToDesktop}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Lưu ra Desktop</span>
              </button>
            </div>
          </div>
        ) : !bytes || !analysis ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl space-y-3">
            <Upload className="w-10 h-10 text-slate-400" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">Kéo thả file .EXE, .COM hoặc .DLL vào đây</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                Hỗ trợ đọc cấu trúc nhị phân PE32/PE32+ thật, xem Hex/chuỗi/DLL và chạy trực tiếp các file 16-bit .COM hoặc DOS stub.
              </p>
            </div>
          </div>
        ) : tab === 'run' ? (
          <div className="space-y-4">
            {/* Execution console */}
            <div className="rounded-xl bg-slate-950 text-slate-100 border border-slate-800 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900 border-b border-slate-800 text-xs">
                <span className="font-mono text-slate-300">
                  WinWeb x86 Sandbox Console — {fileName}
                </span>
                <button
                  type="button"
                  onClick={() => executeBinary(bytes, fileName)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium"
                >
                  <Play className="w-3 h-3" />
                  <span>Chạy lại</span>
                </button>
              </div>
              <div className="p-4 font-mono text-xs space-y-2 select-text min-h-[160px]">
                <div className="text-slate-400">
                  &gt; Nạp &ldquo;{fileName}&rdquo; ({formatBytes(bytes.byteLength)}) · Định dạng: {analysis.format}
                </div>
                {vmResult ? (
                  <>
                    <div className="text-emerald-300 whitespace-pre-wrap py-2 leading-relaxed">
                      {vmResult.output || '(Không có dữ liệu xuất ra console)'}
                    </div>
                    <div className="text-slate-400 pt-2 border-t border-slate-800/80 tabular-nums">
                      Exit code: {vmResult.exitCode} · Chu kỳ CPU: {vmResult.steps} · {vmResult.haltedReason}
                    </div>
                  </>
                ) : (
                  <div className="text-amber-300 py-2">
                    Tập tin không chứa mã DOS 16-bit / MZ hợp lệ để chạy trên máy ảo x86. Bạn có thể kiểm tra nội dung ở tab Hex Viewer hoặc Chuỗi.
                  </div>
                )}
              </div>
            </div>

            {/* Honest compatibility note for native Win32/Win64 GUI/CLI PE binaries */}
            {analysis.isValidPe && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs space-y-1.5 leading-relaxed">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Thông tin tương thích Windows PE ({analysis.format})
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  Đã thực thi thật đoạn DOS Stub bên trong tệp <span className="font-mono">{fileName}</span>. Do ứng dụng này yêu cầu kernel Windows ({analysis.subsystem}, {analysis.detectedDlls.slice(0, 4).join(', ') || 'Win32 API'}), phần thân Win32/Win64 không thể chạy trực tiếp bên trong trình duyệt web nếu không có lớp Wine/VM đầy đủ. Bạn có thể xem chi tiết Header, Phân vùng, DLL nhập khẩu và Hex dump ở các tab bên cạnh, hoặc chạy ứng dụng .EXE 16-bit (.COM) thật ngay tại đây.
                </p>
              </div>
            )}

            {/* Registers & Trace */}
            {vmResult && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                    Thanh ghi CPU sau thực thi
                  </div>
                  <div className="grid grid-cols-3 gap-px bg-slate-200 dark:bg-slate-800">
                    {Object.entries(vmResult.registers).map(([reg, val]) => (
                      <div
                        key={reg}
                        className="bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between text-xs font-mono tabular-nums"
                      >
                        <span className="text-slate-500">{reg}</span>
                        <span className="font-semibold">
                          0x{val.toString(16).toUpperCase().padStart(4, '0')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                    Nhật ký lệnh thực thi (Trace)
                  </div>
                  <div className="p-3 font-mono text-[11px] max-h-44 overflow-auto space-y-0.5 text-slate-600 dark:text-slate-300 select-text">
                    {vmResult.trace.map((line, idx) => (
                      <div key={idx}>{line}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : tab === 'pe' ? (
          <div className="space-y-5">
            {analysis.warnings.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                {analysis.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                  COFF &amp; Optional Header
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {[
                    ['Định dạng', analysis.format],
                    ['Chữ ký MZ / PE', `${analysis.isValidMz ? 'Hợp lệ' : 'Không'} / ${analysis.isValidPe ? 'Hợp lệ' : 'Không'}`],
                    ['Kiến trúc (Machine)', `${analysis.architecture} ${analysis.machineHex ? `(${analysis.machineHex})` : ''}`],
                    ['Subsystem', analysis.subsystem],
                    ['Entry Point RVA', analysis.entryPointRva !== null ? `0x${analysis.entryPointRva.toString(16).toUpperCase().padStart(8, '0')}` : 'N/A'],
                    ['Image Base', analysis.imageBaseHex || 'N/A'],
                    ['Size of Image', analysis.sizeOfImage !== null ? formatBytes(analysis.sizeOfImage) : 'N/A'],
                    ['Checksum', analysis.checksumHex || 'N/A'],
                    ['OS Version', analysis.osVersion || 'N/A'],
                    ['Thời gian biên dịch', analysis.timestampIso || 'Không có'],
                  ].map(([k, v]) => (
                    <div key={k} className="px-3.5 py-2 flex items-center justify-between gap-4">
                      <span className="text-slate-500 dark:text-slate-400">{k}</span>
                      <span className="font-mono tabular-nums text-right truncate">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                    Cờ đặc tính (Characteristics)
                  </div>
                  <div className="p-3.5 text-xs font-mono text-slate-700 dark:text-slate-300 leading-relaxed">
                    {analysis.characteristicFlags.length > 0
                      ? analysis.characteristicFlags.join(' · ')
                      : 'Không có cờ đặc tính'}
                  </div>
                </div>

                {analysis.dosStubText && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                      Thông điệp DOS Stub
                    </div>
                    <div className="p-3.5 text-xs font-mono select-text">{analysis.dosStubText}</div>
                  </div>
                )}
              </div>
            </div>

            {analysis.sections.length > 0 && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                  Bảng phân vùng ({analysis.sections.length} Sections)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50/70 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="text-left px-3.5 py-2 font-medium">Tên</th>
                        <th className="text-right px-3.5 py-2 font-medium">Virtual Addr</th>
                        <th className="text-right px-3.5 py-2 font-medium">Virtual Size</th>
                        <th className="text-right px-3.5 py-2 font-medium">Raw Size</th>
                        <th className="text-left px-3.5 py-2 font-medium">Quyền</th>
                        <th className="text-right px-3.5 py-2 font-medium">Entropy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                      {analysis.sections.map((sec, i) => (
                        <tr key={`${sec.name}-${i}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-3.5 py-2 font-semibold">{sec.name}</td>
                          <td className="px-3.5 py-2 text-right">
                            0x{sec.virtualAddress.toString(16).toUpperCase().padStart(8, '0')}
                          </td>
                          <td className="px-3.5 py-2 text-right">{sec.virtualSize.toLocaleString()}</td>
                          <td className="px-3.5 py-2 text-right">{sec.rawSize.toLocaleString()}</td>
                          <td className="px-3.5 py-2 text-[11px]">{sec.flags.join(' ')}</td>
                          <td className={`px-3.5 py-2 text-right ${sec.entropy > 7.2 ? 'text-amber-600 dark:text-amber-400 font-semibold' : ''}`}>
                            {sec.entropy.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : tab === 'strings' ? (
          <div className="space-y-4">
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <h3 className="text-xs font-semibold mb-2">
                Thư viện DLL phát hiện ({analysis.detectedDlls.length})
              </h3>
              {analysis.detectedDlls.length === 0 ? (
                <p className="text-xs text-slate-500">Không phát hiện tham chiếu .DLL nào.</p>
              ) : (
                <div className="text-xs font-mono text-slate-700 dark:text-slate-300 leading-relaxed select-text">
                  {analysis.detectedDlls.join(' · ')}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xs font-semibold">Chuỗi ASCII trích xuất ({filteredStrings.length})</h3>
                <div className="relative w-60">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={stringFilter}
                    onChange={(e) => setStringFilter(e.target.value)}
                    placeholder="Lọc chuỗi..."
                    className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:outline-none"
                  />
                </div>
              </div>
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px] max-h-[340px] overflow-auto space-y-1 select-text">
                {filteredStrings.map((s, i) => (
                  <div key={i} className="truncate hover:whitespace-normal hover:bg-slate-200/60 dark:hover:bg-slate-800/60 px-1 rounded">
                    {s}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                Offset: 0x{hexOffset.toString(16).toUpperCase().padStart(8, '0')} / 0x{bytes.byteLength.toString(16).toUpperCase().padStart(8, '0')}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={hexOffset === 0}
                  onClick={() => setHexOffset((o) => Math.max(0, o - 256))}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs disabled:opacity-40"
                >
                  Trang trước
                </button>
                <button
                  type="button"
                  disabled={hexOffset + 256 >= bytes.byteLength}
                  onClick={() => setHexOffset((o) => o + 256)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs disabled:opacity-40"
                >
                  Trang sau
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950 text-slate-200 p-4 font-mono text-xs overflow-x-auto select-text leading-6">
              {hexRows.map((row) => (
                <div key={row.offset} className="flex gap-4 whitespace-pre">
                  <span className="text-sky-400">
                    {row.offset.toString(16).toUpperCase().padStart(8, '0')}
                  </span>
                  <span className="text-slate-100">
                    {row.hex.slice(0, 8).join(' ')}  {row.hex.slice(8).join(' ')}
                  </span>
                  <span className="text-emerald-300">{row.ascii}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {dragActive && (
        <div className="absolute inset-0 bg-blue-600/15 backdrop-blur-[2px] flex items-center justify-center pointer-events-none">
          <div className="px-6 py-4 rounded-xl bg-white dark:bg-slate-900 shadow-lg border border-blue-500 text-sm font-semibold">
            Thả file .EXE / .COM / .DLL để mở ngay
          </div>
        </div>
      )}
    </div>
  );
};
