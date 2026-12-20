import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Download,
  FilePlus,
  FolderPlus,
  HardDrive,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useOS } from '../../os/osContext';
import { VNode, WindowLaunchPayload } from '../../os/types';
import { formatBytes, parentPath } from '../../os/vfs';
import { FileTypeIcon, FolderIcon } from '../shell/WinIcons';

interface ExplorerAppProps {
  payload?: WindowLaunchPayload;
}

export const ExplorerApp: React.FC<ExplorerAppProps> = ({ payload }) => {
  const {
    drives,
    readNode,
    createFolder,
    writeTextFile,
    deleteNode,
    uploadRealFiles,
    downloadVirtualFile,
    openVirtualFile,
    notify,
  } = useOS();

  const [currentPath, setCurrentPath] = useState(payload?.filePath || 'C:\\Users\\Admin\\Desktop');
  const [history, setHistory] = useState<string[]>([payload?.filePath || 'C:\\Users\\Admin\\Desktop']);
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [newItemMode, setNewItemMode] = useState<'folder' | 'file' | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const navigate = (path: string) => {
    setCurrentPath(path);
    setSelected(null);
    setHistory((prev) => [...prev.slice(-20), path]);
  };

  const currentFolder = readNode(currentPath);

  const items = useMemo<VNode[]>(() => {
    if (!currentFolder || currentFolder.type !== 'folder') return [];
    const list = Object.values(currentFolder.children);
    const q = search.trim().toLowerCase();
    const filtered = q ? list.filter((i) => i.name.toLowerCase().includes(q)) : list;
    return filtered.sort((a, b) =>
      a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1,
    );
  }, [currentFolder, search]);

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newItemName.trim();
    if (!clean) return;
    if (newItemMode === 'folder') {
      const ok = createFolder(currentPath, clean);
      if (!ok) notify('Không thể tạo thư mục', 'Tên thư mục đã tồn tại hoặc không hợp lệ.');
    } else if (newItemMode === 'file') {
      const name = clean.includes('.') ? clean : `${clean}.txt`;
      writeTextFile(currentPath, name, '', undefined);
    }
    setNewItemMode(null);
    setNewItemName('');
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await uploadRealFiles(files, currentPath);
  };

  const quickLinks = [
    { label: 'Desktop', path: 'C:\\Users\\Admin\\Desktop' },
    { label: 'Documents', path: 'C:\\Users\\Admin\\Documents' },
    { label: 'Downloads', path: 'C:\\Users\\Admin\\Downloads' },
    { label: 'Program Files', path: 'C:\\Program Files' },
    { label: 'System32', path: 'C:\\Windows\\System32' },
    { label: 'Ổ C:\\', path: 'C:\\' },
    { label: 'Ổ D:\\', path: 'D:\\' },
  ];

  const selectedNode = selected ? readNode(selected) : null;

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
        void handleUpload(e.dataTransfer.files);
      }}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (history.length > 1) {
              const prev = history[history.length - 2];
              setHistory((h) => h.slice(0, -1));
              setCurrentPath(prev);
              setSelected(null);
            }
          }}
          disabled={history.length <= 1}
          className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-35"
          title="Quay lại"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => navigate(parentPath(currentPath))}
          className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
          title="Lên thư mục cha"
        >
          <ArrowUp className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-[160px] h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center text-xs font-mono truncate">
          {currentPath}
        </div>

        <div className="relative w-44">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm trong thư mục..."
            className="w-full h-8 pl-8 pr-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none"
          />
        </div>
      </div>

      {/* Action Ribbon */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 text-xs shrink-0 overflow-x-auto">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => void handleUpload(e.target.files)}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Nhập file / .EXE</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setNewItemMode('folder');
            setNewItemName('Thu muc moi');
          }}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span>Thư mục mới</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setNewItemMode('file');
            setNewItemName('ghi_chu.txt');
          }}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <FilePlus className="w-3.5 h-3.5" />
          <span>Tệp mới</span>
        </button>
        {selectedNode && selectedNode.type === 'file' && (
          <button
            type="button"
            onClick={() => downloadVirtualFile(selectedNode.path)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải xuống</span>
          </button>
        )}
        {selectedNode && (
          <button
            type="button"
            onClick={() => {
              deleteNode(selectedNode.path);
              setSelected(null);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa</span>
          </button>
        )}
      </div>

      {/* Inline New Item Form */}
      {newItemMode && (
        <form
          onSubmit={handleCreateItem}
          className="flex items-center gap-2 px-3 py-2 bg-blue-50/70 dark:bg-blue-950/30 border-b border-blue-200 dark:border-blue-900 text-xs shrink-0"
        >
          <span className="font-medium">
            {newItemMode === 'folder' ? 'Tên thư mục:' : 'Tên tập tin:'}
          </span>
          <input
            type="text"
            autoFocus
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none w-56"
          />
          <button type="submit" className="px-3 py-1 rounded bg-blue-600 text-white font-medium">
            Tạo
          </button>
          <button
            type="button"
            onClick={() => setNewItemMode(null)}
            className="px-2 py-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
          >
            Hủy
          </button>
        </form>
      )}

      {/* Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-44 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-2 space-y-0.5 overflow-auto">
          {quickLinks.map((ql) => (
            <button
              key={ql.path}
              type="button"
              onClick={() => navigate(ql.path)}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors ${
                currentPath === ql.path
                  ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300 font-semibold'
                  : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
              }`}
            >
              {ql.path.length <= 3 ? (
                <HardDrive className="w-3.5 h-3.5 shrink-0 text-slate-500" />
              ) : (
                <FolderIcon className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">{ql.label}</span>
            </button>
          ))}
        </aside>

        {/* Main File List */}
        <div
          className="flex-1 overflow-auto p-3"
          onClick={() => setSelected(null)}
        >
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 space-y-2">
              <FolderIcon className="w-10 h-10 opacity-60" />
              <div>Thư mục trống. Kéo thả file từ máy tính thật vào đây để thêm.</div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
              {items.map((item) => {
                const isSel = selected === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelected(item.path);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (item.type === 'folder') navigate(item.path);
                      else openVirtualFile(item.path);
                    }}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-colors border ${
                      isSel
                        ? 'bg-blue-600/10 border-blue-500/40'
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    {item.type === 'folder' ? (
                      <FolderIcon className="w-10 h-10" />
                    ) : (
                      <FileTypeIcon kind={item.kind} className="w-10 h-10" />
                    )}
                    <span className="text-xs font-medium break-all line-clamp-2 leading-tight">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                      {item.type === 'folder' ? 'Thư mục' : formatBytes(item.size)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="h-7 px-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-[11px] text-slate-500 shrink-0 tabular-nums">
        <span>{items.length} mục · {Object.keys(drives).length} ổ đĩa ảo</span>
        <span className="truncate max-w-xs">
          {selectedNode ? selectedNode.path : 'Double-click để mở hoặc chạy file .EXE'}
        </span>
      </div>
    </div>
  );
};
