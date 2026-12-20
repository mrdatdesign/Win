export type AppId =
  | 'browser'
  | 'exerunner'
  | 'explorer'
  | 'cmd'
  | 'notepad'
  | 'calc'
  | 'paint'
  | 'taskmgr'
  | 'minesweeper'
  | 'snake'
  | 'settings'
  | 'installer';

export type FileKind = 'text' | 'exe' | 'com' | 'dll' | 'wexe' | 'html' | 'image' | 'other';

export interface VFileNode {
  type: 'file';
  name: string;
  path: string;
  size: number;
  updatedAt: string;
  kind: FileKind;
  content?: string; // text content for txt/html/wexe/dataURL images
  appLaunchId?: AppId; // if built-in executable maps to a GUI app
  hasBinary?: boolean; // binary stored in runtime binaryStore or base64 below
  binaryBase64?: string; // small binaries (<120KB) persisted in localStorage
  description?: string;
}

export interface VFolderNode {
  type: 'folder';
  name: string;
  path: string;
  updatedAt: string;
  children: Record<string, VNode>;
}

export type VNode = VFileNode | VFolderNode;

export interface WindowLaunchPayload {
  filePath?: string;
  url?: string;
  autoRun?: boolean;
  initialQuery?: string;
}

export interface WindowState {
  id: string;
  appId: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  snapped?: 'left' | 'right' | null;
  prevBounds?: { x: number; y: number; width: number; height: number };
  payload?: WindowLaunchPayload;
  startedAt: number;
}

export interface NetworkState {
  wifiEnabled: boolean;
  online: boolean;
  latencyMs: number;
  gateway: string;
  adapter: string;
  lastChecked: string | null;
  checking: boolean;
}

export type WallpaperId = 'bloom' | 'night' | 'alpine';

export interface DesktopSettings {
  theme: 'light' | 'dark';
  wallpaper: WallpaperId;
  brightness: number; // 40..100
  soundEnabled: boolean;
  iconSize: 'medium' | 'small' | 'large';
}

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  time: string;
}

export interface AppDefinition {
  id: AppId;
  title: string;
  exeName: string;
  exePath: string;
  description: string;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  desktopShortcut: boolean;
  pinnedStart: boolean;
  pinnedTaskbar: boolean;
  allowMultiple?: boolean;
}
