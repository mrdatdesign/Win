import React, { useEffect, useState } from 'react';
import { CheckCircle2, Package } from 'lucide-react';
import { ASM_PRESETS, assembleMiniCom } from '../../os/dosVm';
import { useOS } from '../../os/osContext';

interface InstallerDemoAppProps {
  onClose?: () => void;
}

export const InstallerDemoApp: React.FC<InstallerDemoAppProps> = ({ onClose }) => {
  const { createFolder, writeBinaryFile, openVirtualFile, notify } = useOS();
  const [step, setStep] = useState<'welcome' | 'installing' | 'done'>('welcome');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (step !== 'installing') return;
    const id = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          window.clearInterval(id);
          createFolder('C:\\Program Files', 'AsciiStudio');
          const bytes = assembleMiniCom(ASM_PRESETS[2].code).bytes;
          writeBinaryFile(
            'C:\\Program Files\\AsciiStudio',
            'ascii_studio.com',
            bytes,
            'Cài đặt bởi demo_installer.exe',
          );
          writeBinaryFile(
            'C:\\Users\\Admin\\Desktop',
            'ascii_studio.com',
            bytes,
            'Lối tắt cài đặt bởi demo_installer.exe',
          );
          notify('Cài đặt hoàn tất', 'Đã cài đặt ascii_studio.com vào Program Files và Desktop.');
          setStep('done');
          return 100;
        }
        return p + 10;
      });
    }, 140);
    return () => window.clearInterval(id);
  }, [createFolder, notify, step, writeBinaryFile]);

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <div className="flex-1 flex">
        <div className="w-40 bg-gradient-to-b from-blue-700 to-sky-500 text-white p-5 flex flex-col justify-between shrink-0">
          <Package className="w-10 h-10 opacity-90" />
          <div className="text-xs leading-snug opacity-90">WinWeb Setup Wizard</div>
        </div>

        <div className="flex-1 p-6 flex flex-col justify-center space-y-4">
          {step === 'welcome' ? (
            <>
              <h2 className="text-lg font-semibold">Cài đặt ASCII Studio (Demo)</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Trình cài đặt mẫu này sẽ giải nén chương trình 16-bit x86 <span className="font-mono">ascii_studio.com</span> vào thư mục <span className="font-mono">C:\Program Files\AsciiStudio</span> và tạo tệp chạy ngay trên Desktop.
              </p>
            </>
          ) : step === 'installing' ? (
            <>
              <h2 className="text-base font-semibold">Đang cài đặt tập tin...</h2>
              <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="text-xs font-mono text-slate-500 tabular-nums">
                Đang giải nén C:\Program Files\AsciiStudio\ascii_studio.com ({progress}%)
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-6 h-6" />
                <h2 className="text-lg font-semibold">Cài đặt thành công</h2>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Ứng dụng đã được cài vào ổ C:\ và Desktop. Bạn có thể chạy thử ngay bây giờ.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-end gap-2">
        {step === 'welcome' && (
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => setStep('installing')}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              Cài đặt ngay
            </button>
          </>
        )}
        {step === 'done' && (
          <>
            <button
              type="button"
              onClick={() => {
                openVirtualFile('C:\\Users\\Admin\\Desktop\\ascii_studio.com');
                onClose?.();
              }}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              Chạy ứng dụng
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              Đóng
            </button>
          </>
        )}
      </div>
    </div>
  );
};
