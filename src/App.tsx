/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Header, AppTab } from './components/Header';
import { JoinMeetingView } from './components/JoinMeetingView';
import { LiveMeetingRecorder } from './components/LiveMeetingRecorder';
import { UploadMeeting } from './components/UploadMeeting';
import { MeetingList } from './components/MeetingList';
import { MeetingDetail } from './components/MeetingDetail';
import { ConsentModal } from './components/ConsentModal';
import { MeetingRecord } from './types/meeting';
import { Bot, Mic, Upload, FileText, Building2, HardDrive, Cpu } from 'lucide-react';
import { safeFetchJson } from './utils/apiClient';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('history');
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [selectedMeeting, setSelectedMeeting] = useState<MeetingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasActiveBot, setHasActiveBot] = useState(false);

  // Consent modal state
  const [consentOpen, setConsentOpen] = useState(false);
  const [pendingConsentAction, setPendingConsentAction] = useState<(() => void) | null>(null);

  const fetchMeetings = async () => {
    try {
      setLoading(true);
      const data = await safeFetchJson<{ success: boolean; meetings: MeetingRecord[] }>('/api/meetings');
      if (data.success && Array.isArray(data.meetings)) {
        setMeetings(data.meetings);
      }
    } catch (err) {
      console.error('Failed to load meetings:', err);
    } finally {
      setLoading(false);
    }
  };

  const checkActiveBot = async () => {
    try {
      const data = await safeFetchJson<{ success: boolean; activeSession: any | null }>('/api/bot/active');
      setHasActiveBot(Boolean(data.activeSession));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    fetchMeetings();
    checkActiveBot();
    const interval = setInterval(checkActiveBot, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleMeetingCreated = (meeting: MeetingRecord) => {
    setMeetings((prev) => [meeting, ...prev.filter((m) => m.id !== meeting.id)]);
    setSelectedMeeting(meeting);
  };

  const handleUpdateMeeting = (updated: MeetingRecord) => {
    setMeetings((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    setSelectedMeeting(updated);
  };

  const handleDeleteMeeting = async (meetingId: string) => {
    try {
      await safeFetchJson(`/api/meetings/${meetingId}`, { method: 'DELETE' });
      setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
      if (selectedMeeting?.id === meetingId) {
        setSelectedMeeting(null);
      }
    } catch (err) {
      console.error('Failed to delete meeting:', err);
    }
  };

  const requestConsent = (callback: () => void) => {
    setPendingConsentAction(() => callback);
    setConsentOpen(true);
  };

  const handleConsentConfirmed = () => {
    if (pendingConsentAction) {
      pendingConsentAction();
      setPendingConsentAction(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col antialiased">
      {/* Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setSelectedMeeting(null);
        }}
        meetingCount={meetings.length}
        hasActiveBot={hasActiveBot}
      />

      {/* Main Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {selectedMeeting ? (
          <MeetingDetail
            meeting={selectedMeeting}
            onBack={() => setSelectedMeeting(null)}
            onUpdateMeeting={handleUpdateMeeting}
          />
        ) : (
          <div className="space-y-8">
            {/* Studio Automation Banner */}
            <div className="no-print bg-white rounded-xl border border-zinc-200 p-6 sm:p-8 shadow-2xs">
              <div className="max-w-3xl">
                <div className="inline-flex items-center space-x-2 text-xs font-semibold text-zinc-600 bg-zinc-100 px-2.5 py-1 rounded-md mb-3 border border-zinc-200">
                  <Building2 className="w-3.5 h-3.5 text-zinc-900" />
                  <span>Ingrain Architects • Self-Hosted Meeting AI</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
                  INGRAIN MEET AI
                </h1>
                <p className="mt-2 text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Self-hosted multilingual meeting note-taking bot and automatic Minutes of Meeting (MOM) generator. Powered by locally hosted <span className="font-semibold text-zinc-900">faster-whisper</span> speech-to-text, <span className="font-semibold text-zinc-900">Ollama (qwen3:4b-instruct)</span>, and persistent SQLite storage on our Windows server.
                </p>

                {/* Dashboard Action Shortcuts - Exactly the 4 main modules */}
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => setActiveTab('join')}
                    className={`inline-flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all shadow-2xs ${
                      activeTab === 'join'
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Join Online Meeting</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('record')}
                    className={`inline-flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all shadow-2xs ${
                      activeTab === 'record'
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Record Meeting</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('upload')}
                    className={`inline-flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all shadow-2xs ${
                      activeTab === 'upload'
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Recording</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('history')}
                    className={`inline-flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all shadow-2xs ${
                      activeTab === 'history'
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Meeting History ({meetings.length})</span>
                  </button>
                </div>
              </div>
            </div>

            {/* View Switching */}
            {activeTab === 'join' && (
              <JoinMeetingView
                onMeetingCreated={handleMeetingCreated}
                onRequestConsent={requestConsent}
              />
            )}

            {activeTab === 'record' && (
              <LiveMeetingRecorder
                onMeetingCreated={handleMeetingCreated}
                onRequestConsent={requestConsent}
              />
            )}

            {activeTab === 'upload' && (
              <UploadMeeting
                onMeetingCreated={handleMeetingCreated}
                onRequestConsent={requestConsent}
              />
            )}

            {activeTab === 'history' && (
              <MeetingList
                meetings={meetings}
                onSelectMeeting={(m) => setSelectedMeeting(m)}
                onDeleteMeeting={handleDeleteMeeting}
                onNewMeetingClick={() => setActiveTab('join')}
              />
            )}
          </div>
        )}
      </main>

      {/* Global Participant Consent Modal */}
      <ConsentModal
        isOpen={consentOpen}
        onClose={() => {
          setConsentOpen(false);
          setPendingConsentAction(null);
        }}
        onConfirm={handleConsentConfirmed}
      />

      {/* Minimal Footer */}
      <footer className="no-print border-t border-zinc-200 bg-white py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-zinc-500 gap-3">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-zinc-800">INGRAIN ARCHITECTS</span>
            <span>•</span>
            <span>INGRAIN MEET AI v2.0 (Self-Hosted)</span>
          </div>
          <div className="flex items-center space-x-3 text-[11px]">
            <span className="flex items-center space-x-1">
              <Cpu className="w-3 h-3 text-zinc-400" />
              <span>Whisper + Ollama (qwen3:4b-instruct)</span>
            </span>
            <span>•</span>
            <span className="flex items-center space-x-1">
              <HardDrive className="w-3 h-3 text-zinc-400" />
              <span>Local SQLite WAL</span>
            </span>
            <span>•</span>
            <a href="mailto:ingrain.mumbai@gmail.com" className="hover:text-zinc-800 underline">
              ingrain.mumbai@gmail.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
