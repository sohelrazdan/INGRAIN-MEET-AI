/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Bot, Mic, Upload, FileText, Server, HardDrive } from 'lucide-react';

export type AppTab = 'join' | 'record' | 'upload' | 'history';

interface HeaderProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  meetingCount: number;
  hasActiveBot?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  meetingCount,
  hasActiveBot,
}) => {
  return (
    <header className="no-print bg-white border-b border-zinc-200 sticky top-0 z-30 shadow-2xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2">
          {/* Logo & Brand */}
          <div
            className="flex items-center space-x-2.5 cursor-pointer shrink-0"
            onClick={() => setActiveTab('history')}
            title="Ingrain Architects - Self-Hosted Meeting AI"
          >
            <div className="w-9 h-9 rounded-lg bg-zinc-900 flex items-center justify-center text-white font-bold tracking-wider text-sm shadow-xs">
              IN
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="text-zinc-900 font-bold text-sm sm:text-base tracking-tight">INGRAIN</span>
                <span className="text-[10px] sm:text-xs bg-zinc-100 text-zinc-800 font-semibold px-1.5 py-0.5 rounded border border-zinc-200">
                  MEET AI
                </span>
                <span className="hidden md:inline-flex items-center text-[10px] bg-emerald-50 text-emerald-700 font-medium px-1.5 py-0.5 rounded border border-emerald-200">
                  Self-Hosted
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-zinc-500 font-medium">
                Whisper STT • Ollama MOM • Local SQLite
              </p>
            </div>
          </div>

          {/* Navigation Tabs - Exactly the 4 main modules */}
          <nav className="flex items-center space-x-1 sm:space-x-1.5 overflow-x-auto py-1">
            <button
              onClick={() => setActiveTab('join')}
              className={`flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'join'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
              <span>Join Online Meeting</span>
              {hasActiveBot && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse ml-0.5" title="Bot Active in Meeting" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('record')}
              className={`flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'record'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Record Meeting</span>
              <span className="inline sm:hidden">Record</span>
            </button>

            <button
              onClick={() => setActiveTab('upload')}
              className={`flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'upload'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <Upload className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Upload Recording</span>
              <span className="inline sm:hidden">Upload</span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'history'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Meeting History</span>
              <span className="inline sm:hidden">History</span>
              <span
                className={`text-[10px] sm:text-xs ml-0.5 sm:ml-1 px-1.5 py-0.2 rounded-full font-bold ${
                  activeTab === 'history' ? 'bg-zinc-700 text-zinc-100' : 'bg-zinc-200 text-zinc-700'
                }`}
              >
                {meetingCount}
              </span>
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
};
