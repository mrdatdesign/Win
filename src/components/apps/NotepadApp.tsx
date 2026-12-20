import React, { useEffect, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { useOS } from '../../os/osContext';
import { WindowLaunchPayload } from '../../os/types';
import { parentPath } from '../../os/vfs';

interface NotepadAppProps {
  payload?: WindowLaunchPayload;
}

export const NotepadApp: React.FC<NotepadAppProps> = ({ payload }) => {
  const { readNode, writeTextFile, notify } = useOS();
  const [filePath, setFilePath] = useState(payload?.filePath || 'C:\\Users\\Admin\\Desktop\\ghi_chu_moi.txt');
  const [content, setContent] = useState('');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (payload?.filePath) {
      const node = readNode(payload.filePath);
      if (node && node.type === 'file' && node.content !== undefined) {
        setFilePath(node.path);
        setContent(node.content);
        setDirty(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = () => {
    const cleanPath = filePath.trim() || 'C:\\Users\\Admin\\Desktop\\ghi_chu_moi.txt';
    const parts = cleanPath.split('\\');
    const name = parts[parts.length - 1] || 'ghi_chu.txt';
    const dir = parentPath(cleanPath);
    writeTextFile(dir, name, content);
    setDirty(false);
    notify('Đã lưu tập tin', cleanPath);
  };

  const handleDownload = () => {
    const parts = filePath.split('\\');
    const name = parts[parts.length - 1] || 'note.txt';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const linesCount = content ? content.split(/\r?\n/).length : 1;

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0">
        <input
          type="text"
          value={filePath}
          onChange={(e) => setFilePath(e.target.value)}
          className="flex-1 h-7 px-2.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-1.5 px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Lưu{dirty ? '*' : ''}</span>
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Tải về</span>
        </button>
      </div>

      <textarea
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          setDirty(true);
        }}
        placeholder="Nhập nội dung văn bản..."
        className="flex-1 p-4 bg-white dark:bg-slate-900 font-mono text-sm leading-relaxed resize-none focus:outline-none select-text"
      />

      <div className="h-6 px-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-[11px] text-slate-500 tabular-nums shrink-0">
        <span>{linesCount} dòng · {content.length} ký tự</span>
        <span>UTF-8</span>
      </div>
    </div>
  );
};
