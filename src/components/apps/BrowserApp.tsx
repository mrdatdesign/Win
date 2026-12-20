import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Code2,
  Globe,
  Home,
  Lock,
  Plus,
  RotateCw,
  Search,
  Star,
  WifiOff,
  X,
} from 'lucide-react';
import { useOS } from '../../os/osContext';
import { WindowLaunchPayload } from '../../os/types';
import { formatBytes } from '../../os/vfs';

interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
}

interface FetchResponseData {
  url: string;
  finalUrl: string;
  resolvedIp?: string;
  status: number;
  statusText: string;
  contentType: string;
  kind: 'html' | 'json' | 'text' | 'image';
  title: string;
  sizeBytes: number;
  latencyMs: number;
  headers: Record<string, string>;
  body: string;
  rawSource: string;
}

interface BrowserTab {
  id: string;
  title: string;
  url: string; // 'edge://newtab' | 'edge://search?q=...' | 'http(s)://...' | 'local://...'
  history: string[];
  historyIndex: number;
  loading: boolean;
  error: string | null;
  pageData: FetchResponseData | null;
  searchData: { query: string; source: string; results: SearchResultItem[]; error?: string } | null;
  localHtml?: string;
}

const BOOKMARKS = [
  { name: 'Wikipedia VI', url: 'https://vi.wikipedia.org/wiki/Windows_11' },
  { name: 'Example.com', url: 'https://example.com' },
  { name: 'Hacker News', url: 'https://news.ycombinator.com' },
  { name: 'W3C', url: 'https://www.w3.org' },
  { name: 'HTTPBin JSON', url: 'https://httpbin.org/get' },
  { name: 'MDN Docs', url: 'https://developer.mozilla.org/en-US/' },
];

function createEmptyTab(initialUrl = 'edge://newtab'): BrowserTab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'Tab mới',
    url: initialUrl,
    history: [initialUrl],
    historyIndex: 0,
    loading: false,
    error: null,
    pageData: null,
    searchData: null,
  };
}

function isLikelyUrl(input: string): boolean {
  const s = input.trim();
  if (/^https?:\/\//i.test(s) || /^edge:\/\//i.test(s)) return true;
  if (/\s/.test(s)) return false;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(s);
}

interface BrowserAppProps {
  payload?: WindowLaunchPayload;
}

export const BrowserApp: React.FC<BrowserAppProps> = ({ payload }) => {
  const { network, checkNetwork, readNode, toggleWifi } = useOS();
  const [tabs, setTabs] = useState<BrowserTab[]>(() => [createEmptyTab()]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const [addressInput, setAddressInput] = useState('');
  const [showInspector, setShowInspector] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'network' | 'source'>('network');
  const [favorites, setFavorites] = useState(BOOKMARKS);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const updateTab = useCallback((id: string, patch: Partial<BrowserTab>) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const loadTarget = useCallback(
    async (tabId: string, rawInput: string, pushHistory = true) => {
      const target = rawInput.trim();
      if (!target || target === 'edge://newtab') {
        setTabs((prev) =>
          prev.map((t) => {
            if (t.id !== tabId) return t;
            const history = pushHistory
              ? [...t.history.slice(0, t.historyIndex + 1), 'edge://newtab']
              : t.history;
            return {
              ...t,
              title: 'Tab mới',
              url: 'edge://newtab',
              history,
              historyIndex: pushHistory ? history.length - 1 : t.historyIndex,
              loading: false,
              error: null,
              pageData: null,
              searchData: null,
              localHtml: undefined,
            };
          }),
        );
        setAddressInput('');
        return;
      }

      if (!network.wifiEnabled) {
        updateTab(tabId, {
          url: target,
          title: 'Không có mạng',
          loading: false,
          error: 'Wi-Fi đang tắt. Hãy bật Wi-Fi trên Taskbar hoặc nhấn nút bên dưới.',
          pageData: null,
          searchData: null,
        });
        setAddressInput(target);
        return;
      }

      // Search query if not URL
      if (!isLikelyUrl(target)) {
        const searchUrl = `edge://search?q=${encodeURIComponent(target)}`;
        setAddressInput(target);
        setTabs((prev) =>
          prev.map((t) => {
            if (t.id !== tabId) return t;
            const history = pushHistory
              ? [...t.history.slice(0, t.historyIndex + 1), searchUrl]
              : t.history;
            return {
              ...t,
              title: `Tìm: ${target}`,
              url: searchUrl,
              history,
              historyIndex: pushHistory ? history.length - 1 : t.historyIndex,
              loading: true,
              error: null,
              pageData: null,
              searchData: null,
              localHtml: undefined,
            };
          }),
        );
        try {
          const res = await fetch(`/api/browser/search?q=${encodeURIComponent(target)}`);
          const data = (await res.json()) as {
            query: string;
            source: string;
            results: SearchResultItem[];
            error?: string;
          };
          updateTab(tabId, { loading: false, searchData: data });
        } catch {
          updateTab(tabId, {
            loading: false,
            error: 'Không thể kết nối dịch vụ tìm kiếm.',
          });
        }
        return;
      }

      // Real URL fetch via backend proxy
      const normalizedUrl = /^https?:\/\//i.test(target) ? target : `https://${target}`;
      setAddressInput(normalizedUrl);
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== tabId) return t;
          const history = pushHistory
            ? [...t.history.slice(0, t.historyIndex + 1), normalizedUrl]
            : t.history;
          return {
            ...t,
            title: new URL(normalizedUrl).hostname,
            url: normalizedUrl,
            history,
            historyIndex: pushHistory ? history.length - 1 : t.historyIndex,
            loading: true,
            error: null,
            pageData: null,
            searchData: null,
            localHtml: undefined,
          };
        }),
      );

      try {
        const res = await fetch(`/api/browser/fetch?url=${encodeURIComponent(normalizedUrl)}`);
        const data = (await res.json()) as FetchResponseData & { error?: string };
        if (!res.ok || data.error) {
          updateTab(tabId, {
            loading: false,
            error: data.error || `Lỗi HTTP ${res.status}`,
            title: 'Lỗi tải trang',
          });
          return;
        }
        updateTab(tabId, {
          loading: false,
          url: data.finalUrl,
          title: data.title || new URL(data.finalUrl).hostname,
          pageData: data,
          error: null,
        });
        setAddressInput(data.finalUrl);
      } catch {
        updateTab(tabId, {
          loading: false,
          error: 'Không thể tải trang web từ máy chủ. Vui lòng kiểm tra URL hoặc kết nối mạng.',
          title: 'Lỗi kết nối',
        });
      }
    },
    [network.wifiEnabled, updateTab],
  );

  // Open initial payload (local HTML file or URL)
  useEffect(() => {
    if (payload?.filePath) {
      const node = readNode(payload.filePath);
      if (node && node.type === 'file' && node.content) {
        updateTab(activeTab.id, {
          title: node.name,
          url: `local://${node.path}`,
          localHtml: node.content,
          loading: false,
          error: null,
          pageData: null,
          searchData: null,
        });
        setAddressInput(`local://${node.path}`);
      }
    } else if (payload?.url) {
      void loadTarget(activeTab.id, payload.url, true);
    }
    // Run only once when window opens with payload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen to link click navigation messages from this window's sandboxed iframe
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
      const data = e.data as { type?: string; url?: string } | null;
      if (data && data.type === 'winweb-navigate' && typeof data.url === 'string' && /^https?:\/\//i.test(data.url)) {
        void loadTarget(activeTabId, data.url, true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activeTabId, loadTarget]);

  const handleSelectTab = (tab: BrowserTab) => {
    setActiveTabId(tab.id);
    setAddressInput(
      tab.url === 'edge://newtab'
        ? ''
        : tab.url.startsWith('edge://search?q=')
          ? decodeURIComponent(tab.url.slice('edge://search?q='.length))
          : tab.url,
    );
  };

  const handleNewTab = () => {
    const tab = createEmptyTab();
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(tab.id);
    setAddressInput('');
  };

  const handleCloseTab = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      const fresh = createEmptyTab();
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      setAddressInput('');
      return;
    }
    const idx = tabs.findIndex((t) => t.id === id);
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeTabId === id) {
      const pick = next[Math.max(0, idx - 1)];
      handleSelectTab(pick);
    }
  };

  const goBack = () => {
    if (activeTab.historyIndex <= 0) return;
    const nextIdx = activeTab.historyIndex - 1;
    const nextUrl = activeTab.history[nextIdx];
    updateTab(activeTab.id, { historyIndex: nextIdx });
    if (nextUrl.startsWith('edge://search?q=')) {
      void loadTarget(activeTab.id, decodeURIComponent(nextUrl.slice(16)), false);
    } else {
      void loadTarget(activeTab.id, nextUrl, false);
    }
  };

  const goForward = () => {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const nextUrl = activeTab.history[nextIdx];
    updateTab(activeTab.id, { historyIndex: nextIdx });
    if (nextUrl.startsWith('edge://search?q=')) {
      void loadTarget(activeTab.id, decodeURIComponent(nextUrl.slice(16)), false);
    } else {
      void loadTarget(activeTab.id, nextUrl, false);
    }
  };

  const reloadTab = () => {
    if (activeTab.url.startsWith('edge://search?q=')) {
      void loadTarget(activeTab.id, decodeURIComponent(activeTab.url.slice(16)), false);
    } else {
      void loadTarget(activeTab.id, activeTab.url, false);
    }
  };

  const toggleBookmark = () => {
    if (!activeTab.url.startsWith('http')) return;
    const exists = favorites.some((f) => f.url === activeTab.url);
    if (exists) {
      setFavorites((prev) => prev.filter((f) => f.url !== activeTab.url));
    } else {
      setFavorites((prev) => [{ name: activeTab.title.slice(0, 20), url: activeTab.url }, ...prev].slice(0, 12));
    }
  };

  const isBookmarked = favorites.some((f) => f.url === activeTab.url);

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      {/* Tab Strip */}
      <div className="flex items-center gap-1 px-2 pt-1.5 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 overflow-x-auto shrink-0">
        {tabs.map((tab) => {
          const active = tab.id === activeTab.id;
          return (
            <div
              key={tab.id}
              onClick={() => handleSelectTab(tab)}
              className={`group flex items-center gap-2 h-8 px-3 rounded-t-lg text-xs cursor-pointer max-w-[210px] min-w-[110px] transition-colors ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium border border-b-0 border-slate-200 dark:border-slate-800'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
              <span className="truncate flex-1">{tab.title}</span>
              <button
                type="button"
                onClick={(e) => handleCloseTab(tab.id, e)}
                className="p-0.5 rounded hover:bg-slate-300/70 dark:hover:bg-slate-700"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          onClick={handleNewTab}
          title="Mở tab mới"
          className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 shrink-0 mb-0.5"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Bar */}
      <div className="flex items-center gap-1.5 px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <button
          type="button"
          onClick={goBack}
          disabled={activeTab.historyIndex <= 0}
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors"
          title="Quay lại"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={goForward}
          disabled={activeTab.historyIndex >= activeTab.history.length - 1}
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors"
          title="Tiến tới"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={reloadTab}
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Tải lại"
        >
          <RotateCw className={`w-4 h-4 ${activeTab.loading ? 'animate-spin text-blue-600' : ''}`} />
        </button>
        <button
          type="button"
          onClick={() => void loadTarget(activeTab.id, 'edge://newtab', true)}
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Trang chủ"
        >
          <Home className="w-4 h-4" />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadTarget(activeTab.id, addressInput, true);
          }}
          className="flex-1 flex items-center h-8 px-3 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-slate-900 transition-colors"
        >
          {activeTab.url.startsWith('https://') ? (
            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mr-2 shrink-0" />
          ) : (
            <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
          )}
          <input
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder="Nhập URL (vd: wikipedia.org) hoặc từ khóa tìm kiếm..."
            className="w-full bg-transparent text-xs focus:outline-none select-text"
          />
          {activeTab.url.startsWith('http') && (
            <button
              type="button"
              onClick={toggleBookmark}
              title={isBookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu trang'}
              className="ml-2 p-0.5"
            >
              <Star
                className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`}
              />
            </button>
          )}
        </form>

        <button
          type="button"
          onClick={() => setShowInspector((v) => !v)}
          title="DevTools / Network Inspector"
          className={`p-1.5 rounded-md transition-colors ${
            showInspector
              ? 'bg-blue-600 text-white'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Code2 className="w-4 h-4" />
        </button>
      </div>

      {/* Bookmarks Bar */}
      <div className="flex items-center gap-1 px-3 py-1 bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 overflow-x-auto shrink-0">
        {favorites.map((bm) => (
          <button
            key={bm.url}
            type="button"
            onClick={() => void loadTarget(activeTab.id, bm.url, true)}
            className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
          >
            {bm.name}
          </button>
        ))}
      </div>

      {/* Viewport + Optional DevTools */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className="flex-1 min-w-0 h-full overflow-auto relative bg-white dark:bg-slate-900">
          {!network.wifiEnabled && activeTab.url !== 'edge://newtab' && !activeTab.localHtml ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4">
              <WifiOff className="w-12 h-12 text-slate-400" />
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">Không có kết nối Internet</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                  Wi-Fi trong hệ điều hành giả lập đang tắt. Bật lại để truy cập web thật.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  toggleWifi();
                  window.setTimeout(() => reloadTab(), 500);
                }}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
              >
                Bật Wi-Fi &amp; thử lại
              </button>
            </div>
          ) : activeTab.loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-500">
              <RotateCw className="w-7 h-7 animate-spin text-blue-600" />
              <p className="text-sm">Đang tải trang qua mạng HTTPS...</p>
            </div>
          ) : activeTab.error ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4">
              <Globe className="w-11 h-11 text-slate-400" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold">Không thể truy cập trang web</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">{activeTab.error}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={reloadTab}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                >
                  Thử lại
                </button>
                <button
                  type="button"
                  onClick={() => void checkNetwork()}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                >
                  Kiểm tra mạng
                </button>
              </div>
            </div>
          ) : activeTab.localHtml ? (
            <iframe
              title={activeTab.title}
              sandbox="allow-scripts allow-forms"
              srcDoc={activeTab.localHtml}
              className="w-full h-full border-0 bg-white"
            />
          ) : activeTab.url === 'edge://newtab' ? (
            <div className="min-h-full flex flex-col items-center justify-center p-8 bg-gradient-to-b from-sky-50/70 to-white dark:from-slate-900 dark:to-slate-950">
              <div className="w-full max-w-xl space-y-8">
                <div className="text-center space-y-2">
                  <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    WinWeb Edge
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {network.wifiEnabled && network.online
                      ? `Kết nối trực tuyến · Độ trễ ${network.latencyMs >= 0 ? `${network.latencyMs}ms` : 'ổn định'} · HTTPS Proxy`
                      : 'Chế độ ngoại tuyến — bật Wi-Fi để lướt web thật'}
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadTarget(activeTab.id, addressInput, true);
                  }}
                  className="flex items-center h-12 px-4 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm focus-within:ring-2 focus-within:ring-blue-500/40"
                >
                  <Search className="w-4 h-4 text-slate-400 mr-3 shrink-0" />
                  <input
                    type="text"
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    placeholder="Tìm kiếm trên web hoặc nhập địa chỉ website..."
                    className="w-full bg-transparent text-sm focus:outline-none select-text"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shrink-0 transition-colors"
                  >
                    Đi tới
                  </button>
                </form>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {BOOKMARKS.map((bm) => (
                    <button
                      key={bm.url}
                      type="button"
                      onClick={() => void loadTarget(activeTab.id, bm.url, true)}
                      className="flex flex-col items-start p-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 hover:border-blue-500 dark:hover:border-blue-400 text-left transition-colors"
                    >
                      <span className="text-xs font-semibold">{bm.name}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate w-full mt-0.5 font-mono">
                        {bm.url.replace(/^https?:\/\//, '')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : activeTab.searchData ? (
            <div className="max-w-3xl mx-auto p-6 space-y-5 select-text">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-base font-semibold">
                  Kết quả cho &ldquo;{activeTab.searchData.query}&rdquo;
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Nguồn: {activeTab.searchData.source} · {activeTab.searchData.results.length} kết quả
                </p>
              </div>
              {activeTab.searchData.error && (
                <p className="text-sm text-amber-600 dark:text-amber-400">{activeTab.searchData.error}</p>
              )}
              <div className="space-y-5">
                {activeTab.searchData.results.map((item) => (
                  <div key={item.url} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => void loadTarget(activeTab.id, item.url, true)}
                      className="text-left text-blue-700 dark:text-blue-400 hover:underline text-base font-medium block"
                    >
                      {item.title}
                    </button>
                    <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 truncate">
                      {item.url}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.snippet}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab.pageData ? (
            activeTab.pageData.kind === 'html' ? (
              <iframe
                ref={iframeRef}
                title={activeTab.title}
                sandbox="allow-scripts allow-forms"
                srcDoc={activeTab.pageData.body}
                className="w-full h-full border-0 bg-white"
              />
            ) : activeTab.pageData.kind === 'image' ? (
              <div className="h-full flex items-center justify-center p-6 bg-slate-100 dark:bg-slate-950">
                <img
                  src={activeTab.pageData.body}
                  alt={activeTab.title}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain rounded shadow"
                />
              </div>
            ) : (
              <pre className="p-4 text-xs font-mono whitespace-pre-wrap break-words select-text leading-relaxed">
                {activeTab.pageData.kind === 'json'
                  ? (() => {
                      try {
                        return JSON.stringify(JSON.parse(activeTab.pageData.body), null, 2);
                      } catch {
                        return activeTab.pageData.body;
                      }
                    })()
                  : activeTab.pageData.body}
              </pre>
            )
          ) : null}
        </div>

        {/* DevTools / Network Inspector Sidebar */}
        {showInspector && (
          <div className="w-80 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col">
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setInspectorTab('network')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    inspectorTab === 'network'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  Mạng
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('source')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    inspectorTab === 'source'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  Mã nguồn
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowInspector(false)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-3 text-[11px] font-mono select-text">
              {!activeTab.pageData ? (
                <div className="text-slate-500 font-sans">
                  Mở một trang web HTTP/HTTPS để xem trạng thái HTTP, độ trễ và mã nguồn.
                </div>
              ) : inspectorTab === 'network' ? (
                <div className="space-y-3">
                  <div className="space-y-1 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Status:</span>
                      <span className="tabular-nums font-semibold">
                        {activeTab.pageData.status} {activeTab.pageData.statusText}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Latency:</span>
                      <span className="tabular-nums">{activeTab.pageData.latencyMs} ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Size:</span>
                      <span className="tabular-nums">{formatBytes(activeTab.pageData.sizeBytes)}</span>
                    </div>
                    {activeTab.pageData.resolvedIp && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Remote IP:</span>
                        <span className="tabular-nums">{activeTab.pageData.resolvedIp}</span>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-sans font-semibold text-slate-600 dark:text-slate-300">
                      Response Headers
                    </div>
                    {Object.entries(activeTab.pageData.headers).map(([k, v]) => (
                      <div key={k} className="break-all">
                        <span className="text-blue-600 dark:text-blue-400">{k}:</span> {v}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap break-all leading-relaxed text-[10px]">
                  {activeTab.pageData.rawSource || 'Không có dữ liệu văn bản.'}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
