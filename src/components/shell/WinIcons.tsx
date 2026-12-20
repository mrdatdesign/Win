import React from 'react';
import { AppId, FileKind } from '../../os/types';

export const WindowsLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <rect x="2" y="2" width="9.3" height="9.3" rx="1.4" fill="#2563EB" />
    <rect x="12.7" y="2" width="9.3" height="9.3" rx="1.4" fill="#3B82F6" />
    <rect x="2" y="12.7" width="9.3" height="9.3" rx="1.4" fill="#1D4ED8" />
    <rect x="12.7" y="12.7" width="9.3" height="9.3" rx="1.4" fill="#60A5FA" />
  </svg>
);

export const AppIcon: React.FC<{ appId: AppId; className?: string }> = ({ appId, className = 'w-8 h-8' }) => {
  switch (appId) {
    case 'browser':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="edgeBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="55%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="20" fill="url(#edgeBg)" />
          <path
            d="M11 26c0-7.5 6.2-13.5 14-13.5 6.2 0 11.4 3.9 13 9.3-2.5-1.9-5.6-2.8-8.8-2.3-4.6.8-7.7 4.7-7.2 8.7.4 3.2 2.9 5.5 6.6 5.5 3.4 0 6.5-1.3 8.8-3.4-1.9 5.8-7.4 10.2-14.1 10.2-6.8 0-12.3-5.2-12.3-14.5z"
            fill="#ffffff"
            fillOpacity="0.92"
          />
          <circle cx="24" cy="25" r="5.2" fill="#0369A1" />
        </svg>
      );
    case 'exerunner':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="4" y="6" width="40" height="36" rx="6" fill="#0F172A" />
          <rect x="4" y="6" width="40" height="9" rx="6" fill="#2563EB" />
          <rect x="4" y="11" width="40" height="4" fill="#2563EB" />
          <circle cx="10.5" cy="10.5" r="1.6" fill="#93C5FD" />
          <circle cx="16" cy="10.5" r="1.6" fill="#BFDBFE" />
          <path d="M19 22l12 7.5-12 7.5V22z" fill="#38BDF8" />
        </svg>
      );
    case 'explorer':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M5 12a4 4 0 014-4h10l4 5h16a4 4 0 014 4v21a4 4 0 01-4 4H9a4 4 0 01-4-4V12z" fill="#F59E0B" />
          <path d="M5 17h38v21a4 4 0 01-4 4H9a4 4 0 01-4-4V17z" fill="#FBBF24" />
          <rect x="13" y="25" width="22" height="10" rx="2.5" fill="#1D4ED8" />
        </svg>
      );
    case 'cmd':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="4" y="7" width="40" height="34" rx="5" fill="#111827" />
          <rect x="4" y="7" width="40" height="7" rx="5" fill="#374151" />
          <rect x="4" y="11" width="40" height="3" fill="#374151" />
          <path d="M12 22l7 5.5-7 5.5" stroke="#E5E7EB" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <line x1="23" y1="33" x2="34" y2="33" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'notepad':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="8" y="6" width="32" height="36" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.5" />
          <rect x="8" y="6" width="32" height="8" rx="4" fill="#0284C7" />
          <rect x="14" y="20" width="20" height="2.8" rx="1.4" fill="#0369A1" opacity="0.7" />
          <rect x="14" y="27" width="16" height="2.8" rx="1.4" fill="#0369A1" opacity="0.55" />
          <rect x="14" y="34" width="18" height="2.8" rx="1.4" fill="#0369A1" opacity="0.45" />
        </svg>
      );
    case 'calc':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="8" y="5" width="32" height="38" rx="5" fill="#334155" />
          <rect x="13" y="10" width="22" height="9" rx="2" fill="#94A3B8" />
          <rect x="13" y="23" width="6" height="5" rx="1.5" fill="#E2E8F0" />
          <rect x="21" y="23" width="6" height="5" rx="1.5" fill="#E2E8F0" />
          <rect x="29" y="23" width="6" height="5" rx="1.5" fill="#38BDF8" />
          <rect x="13" y="30" width="6" height="5" rx="1.5" fill="#E2E8F0" />
          <rect x="21" y="30" width="6" height="5" rx="1.5" fill="#E2E8F0" />
          <rect x="29" y="30" width="6" height="10" rx="1.5" fill="#2563EB" />
          <rect x="13" y="37" width="14" height="3" rx="1.5" fill="#CBD5E1" />
        </svg>
      );
    case 'paint':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M24 6C13.5 6 6 13.7 6 23.2c0 8.8 6.8 14.5 14 14.5h3.5c2 0 3.2 1.7 2.8 3.6-.3 1.4.8 2.7 2.2 2.7C36.8 44 42 36.2 42 26 42 14.2 34.4 6 24 6z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="17" cy="18" r="3.4" fill="#EF4444" />
          <circle cx="25" cy="14" r="3.4" fill="#F59E0B" />
          <circle cx="33" cy="19" r="3.4" fill="#10B981" />
          <circle cx="15" cy="27" r="3.4" fill="#3B82F6" />
        </svg>
      );
    case 'taskmgr':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="5" y="7" width="38" height="34" rx="5" fill="#0F172A" />
          <path d="M10 31h7l4-13 5 18 4-9h8" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    case 'minesweeper':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="6" y="6" width="36" height="36" rx="6" fill="#1E293B" />
          <circle cx="24" cy="25" r="9.5" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.5" />
          <line x1="24" y1="11" x2="24" y2="39" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="10" y1="25" x2="38" y2="25" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="21" cy="22" r="2.6" fill="#EF4444" />
        </svg>
      );
    case 'snake':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="6" y="6" width="36" height="36" rx="6" fill="#064E3B" />
          <path d="M13 33h11v-9h11v-8" stroke="#34D399" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="15" cy="17" r="3.5" fill="#F87171" />
        </svg>
      );
    case 'settings':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="18" fill="#475569" />
          <circle cx="24" cy="24" r="12" fill="#94A3B8" />
          <circle cx="24" cy="24" r="6" fill="#F8FAFC" />
        </svg>
      );
    case 'installer':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M24 6l15 8v20l-15 8-15-8V14l15-8z" fill="#0EA5E9" />
          <path d="M24 6l15 8-15 8-15-8 15-8z" fill="#38BDF8" />
          <path d="M24 22v20l15-8V14l-15 8z" fill="#0284C7" />
        </svg>
      );
  }
};

export const FileTypeIcon: React.FC<{ kind: FileKind; className?: string }> = ({ kind, className = 'w-7 h-7' }) => {
  if (kind === 'exe' || kind === 'com' || kind === 'wexe') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <rect x="4" y="6" width="32" height="28" rx="4" fill={kind === 'com' ? '#0F766E' : kind === 'wexe' ? '#4F46E5' : '#1E3A8A'} />
        <rect x="4" y="6" width="32" height="7" rx="4" fill={kind === 'com' ? '#14B8A6' : kind === 'wexe' ? '#818CF8' : '#3B82F6'} />
        <rect x="4" y="10" width="32" height="3" fill={kind === 'com' ? '#14B8A6' : kind === 'wexe' ? '#818CF8' : '#3B82F6'} />
        <text x="20" y="27" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="monospace">
          {kind === 'com' ? 'COM' : kind === 'wexe' ? 'WEX' : 'EXE'}
        </text>
      </svg>
    );
  }
  if (kind === 'dll') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <rect x="6" y="4" width="28" height="32" rx="4" fill="#334155" />
        <text x="20" y="24" textAnchor="middle" fill="#CBD5E1" fontSize="9" fontWeight="700" fontFamily="monospace">
          DLL
        </text>
      </svg>
    );
  }
  if (kind === 'html') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <rect x="6" y="4" width="28" height="32" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.5" />
        <text x="20" y="24" textAnchor="middle" fill="#0369A1" fontSize="8.5" fontWeight="700" fontFamily="monospace">
          HTML
        </text>
      </svg>
    );
  }
  if (kind === 'text') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <path d="M9 4h16l7 7v25a2 2 0 01-2 2H9a2 2 0 01-2-2V6a2 2 0 012-2z" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
        <path d="M25 4v7h7" fill="#CBD5E1" />
        <rect x="12" y="16" width="15" height="2" rx="1" fill="#64748B" />
        <rect x="12" y="21" width="12" height="2" rx="1" fill="#94A3B8" />
        <rect x="12" y="26" width="14" height="2" rx="1" fill="#94A3B8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M9 4h16l7 7v25a2 2 0 01-2 2H9a2 2 0 01-2-2V6a2 2 0 012-2z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
      <path d="M25 4v7h7" fill="#CBD5E1" />
    </svg>
  );
};

export const FolderIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path d="M4 10a3 3 0 013-3h9l3 4h14a3 3 0 013 3v17a3 3 0 01-3 3H7a3 3 0 01-3-3V10z" fill="#F59E0B" />
    <path d="M4 14h32v17a3 3 0 01-3 3H7a3 3 0 01-3-3V14z" fill="#FBBF24" />
  </svg>
);
