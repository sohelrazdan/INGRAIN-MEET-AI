/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Link,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Square,
  RefreshCw,
  Clock,
  Sparkles,
  ExternalLink,
  Radio,
  Sliders,
  Check,
  Terminal,
} from 'lucide-react';
import { MeetingRecord } from '../types/meeting';
import { safeFetchJson } from '../utils/apiClient';

interface JoinMeetingViewProps {
  onMeetingCreated: (meeting: MeetingRecord) => void;
  onRequestConsent: (onConsentGranted: () => void) => void;
}

interface ActiveBotSession {
  id: string;
  platform: 'google_meet' | 'zoom' | 'teams' | 'other';
  meetingUrl: string;
  meetingTitle: string;
  botName: string;
  status: 'idle' | 'initializing' | 'joining' | 'waiting_host_approval' | 'in_call' | 'transcribing' | 'completed' | 'failed' | 'stopped';
  statusDetail: string;
  startedAt: string;
  endedAt?: string;
  meetingRecordId?: string;
}

export const JoinMeetingView: React.FC<JoinMeetingViewProps> = ({
  onMeetingCreated,
  onRequestConsent,
}) => {
  const [meetingUrl, setMeetingUrl] = useState('');
  const [meetingTitle, setMeetingTitle] = useState('');
  const [botName, setBotName] = useState('INGRAIN MEET AI Bot');
  const [passcode, setPasscode] = useState('');
  const [targetLanguage, setTargetLanguage] = useState<'en' | 'hi' | 'mr' | 'auto'>('en');
  const [participantConsent, setParticipantConsent] = useState(false);

  // Platform detection state
  const [platformInfo, setPlatformInfo] = useState<{
    platform: string;
    meetingId: string;
    platformName: string;
    isValid: boolean;
    setupNotice?: string;
  } | null>(null);

  // Active bot session state
  const [activeSession, setActiveSession] = useState<ActiveBotSession | null>(null);
  const [isDispatching, setIsDispatching] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [callDurationSeconds, setCallDurationSeconds] = useState(0);

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Poll for existing active bot session on mount
  useEffect(() => {
    checkActiveSession();
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  // Timer for active call
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (activeSession && activeSession.status === 'in_call') {
      timer = setInterval(() => {
        const start = new Date(activeSession.startedAt).getTime();
        const diff = Math.max(0, Math.floor((Date.now() - start) / 1000));
        setCallDurationSeconds(diff);
      }, 1000);
    } else {
      setCallDurationSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeSession?.status, activeSession?.startedAt]);

  const checkActiveSession = async () => {
    try {
      const data = await safeFetchJson<{ success: boolean; activeSession: ActiveBotSession | null }>('/api/bot/active');
      if (data.activeSession) {
        setActiveSession(data.activeSession);
        startPolling(data.activeSession.id);
      }
    } catch (e) {
      // Ignore polling errors
    }
  };

  const startPolling = (sessionId: string) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    pollIntervalRef.current = setInterval(async () => {
      try {
        const data = await safeFetchJson<{ success: boolean; session: ActiveBotSession }>(`/api/bot/${sessionId}/status`);
        if (data.session) {
          setActiveSession(data.session);

          // If session concluded, stop polling and check if meeting was generated
          if (data.session.status === 'completed' && data.session.meetingRecordId) {
            clearInterval(pollIntervalRef.current!);
            const meetData = await safeFetchJson<{ success: boolean; meeting: MeetingRecord }>(`/api/meetings/${data.session.meetingRecordId}`);
            if (meetData.meeting) {
              onMeetingCreated(meetData.meeting);
            }
          }
        }
      } catch (err) {
        console.warn('Bot polling notice:', err);
      }
    }, 2500);
  };

  // Instant platform detection as employee pastes meeting URL
  const handleUrlChange = async (url: string) => {
    setMeetingUrl(url);
    setError(null);

    if (!url.trim()) {
      setPlatformInfo(null);
      return;
    }

    try {
      const data = await safeFetchJson<{
        platform: string;
        meetingId: string;
        platformName: string;
        isValid: boolean;
        setupNotice?: string;
      }>('/api/bot/parse-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      setPlatformInfo(data);
    } catch {
      // Local fallback parsing
      if (url.includes('meet.google.com')) {
        setPlatformInfo({
          platform: 'google_meet',
          meetingId: url.split('/').pop() || 'meet-code',
          platformName: 'Google Meet',
          isValid: true,
          setupNotice: 'Native self-hosted Google Meet bot support ready.',
        });
      } else if (url.includes('teams.microsoft.com')) {
        setPlatformInfo({
          platform: 'teams',
          meetingId: 'teams-call',
          platformName: 'Microsoft Teams',
          isValid: true,
          setupNotice: 'Teams bot ready. Requires admission in meeting lobby.',
        });
      } else if (url.includes('zoom.us')) {
        setPlatformInfo({
          platform: 'zoom',
          meetingId: 'zoom-call',
          platformName: 'Zoom',
          isValid: true,
          setupNotice: 'Zoom bot ready. Provide passcode if required.',
        });
      } else {
        setPlatformInfo(null);
      }
    }
  };

  const handleJoinWithBot = async () => {
    if (!meetingUrl.trim()) {
      setError('Please paste a meeting invitation link.');
      return;
    }

    if (!participantConsent) {
      onRequestConsent(() => {
        setParticipantConsent(true);
      });
      return;
    }

    setError(null);
    setStatusMessage(null);
    setIsDispatching(true);

    try {
      const data = await safeFetchJson<{
        success: boolean;
        session: ActiveBotSession;
        message: string;
      }>('/api/bot/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meetingUrl: meetingUrl.trim(),
          meetingTitle: meetingTitle.trim() || `${platformInfo?.platformName || 'Online'} Architecture Coordination`,
          botName: botName.trim() || 'INGRAIN MEET AI Bot',
          passcode: passcode.trim(),
          targetLanguage,
          participantConsent: true,
        }),
      });

      if (data.session) {
        setActiveSession(data.session);
        setStatusMessage(data.message);
        startPolling(data.session.id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch meeting bot');
    } finally {
      setIsDispatching(false);
    }
  };

  const handleStopBot = async () => {
    if (!activeSession) return;
    setIsStopping(true);
    setError(null);

    try {
      const data = await safeFetchJson<{
        success: boolean;
        meeting?: MeetingRecord;
        message: string;
      }>(`/api/bot/${activeSession.id}/stop`, {
        method: 'POST',
      });

      if (data.meeting) {
        onMeetingCreated(data.meeting);
      }
      setActiveSession(null);
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    } catch (err: any) {
      setError(err.message || 'Failed to stop bot session');
    } finally {
      setIsStopping(false);
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Header Info Banner */}
      <div className="bg-white rounded-xl border border-zinc-200 p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-100">
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl font-bold tracking-tight text-zinc-900">Join Online Meeting</h2>
              <span className="text-[11px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-200">
                AI BOT
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Deploy <span className="font-semibold text-zinc-800">INGRAIN MEET AI Bot</span> to Google Meet, Microsoft Teams, or Zoom calls.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-zinc-100 text-zinc-700 text-xs font-medium border border-zinc-200">
              <Terminal className="w-3.5 h-3.5 text-zinc-500" />
              <span>Vexa Engine: Self-Hosted</span>
            </span>
          </div>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start space-x-2 text-red-800 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Meeting Bot Notice</p>
              <p className="mt-0.5 text-red-700">{error}</p>
            </div>
          </div>
        )}

        {/* Status Notification */}
        {statusMessage && !activeSession && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center space-x-2 text-emerald-800 text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* ACTIVE BOT SESSION CARD (If bot is currently running on the Windows server) */}
        {activeSession && (
          <div className="mt-6 bg-zinc-900 text-white rounded-xl p-5 border border-zinc-800 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                  <Radio className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-sm font-bold text-white">{activeSession.meetingTitle}</h3>
                    <span className="text-[10px] bg-emerald-950 text-emerald-300 font-mono px-2 py-0.5 rounded border border-emerald-800 uppercase">
                      {activeSession.platform.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Participant: <span className="text-zinc-200 font-medium">{activeSession.botName}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                {activeSession.status === 'in_call' && (
                  <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 text-xs font-mono">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{formatSeconds(callDurationSeconds)}</span>
                  </div>
                )}
                <button
                  onClick={handleStopBot}
                  disabled={isStopping}
                  className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>{isStopping ? 'Generating MOM...' : 'Stop Bot & Generate MOM'}</span>
                </button>
              </div>
            </div>

            {/* Lifecycle Stages Visualization */}
            <div className="mt-4 pt-1">
              <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                <div
                  className={`p-2 rounded-lg border transition-all ${
                    ['initializing', 'joining', 'waiting_host_approval', 'in_call', 'transcribing', 'completed'].includes(activeSession.status)
                      ? 'bg-zinc-800 border-emerald-500/50 text-emerald-300 font-semibold'
                      : 'bg-zinc-800/40 border-zinc-700/50 text-zinc-500'
                  }`}
                >
                  1. Launching
                </div>

                <div
                  className={`p-2 rounded-lg border transition-all ${
                    activeSession.status === 'waiting_host_approval'
                      ? 'bg-amber-950/40 border-amber-500/60 text-amber-300 font-semibold animate-pulse'
                      : ['in_call', 'transcribing', 'completed'].includes(activeSession.status)
                      ? 'bg-zinc-800 border-emerald-500/50 text-emerald-300 font-semibold'
                      : 'bg-zinc-800/40 border-zinc-700/50 text-zinc-500'
                  }`}
                >
                  2. Waiting Host
                </div>

                <div
                  className={`p-2 rounded-lg border transition-all ${
                    activeSession.status === 'in_call'
                      ? 'bg-emerald-950/40 border-emerald-500 text-emerald-300 font-semibold animate-pulse'
                      : ['transcribing', 'completed'].includes(activeSession.status)
                      ? 'bg-zinc-800 border-emerald-500/50 text-emerald-300 font-semibold'
                      : 'bg-zinc-800/40 border-zinc-700/50 text-zinc-500'
                  }`}
                >
                  3. In Call & Audio
                </div>

                <div
                  className={`p-2 rounded-lg border transition-all ${
                    activeSession.status === 'transcribing'
                      ? 'bg-blue-950/40 border-blue-500 text-blue-300 font-semibold animate-pulse'
                      : activeSession.status === 'completed'
                      ? 'bg-zinc-800 border-emerald-500/50 text-emerald-300 font-semibold'
                      : 'bg-zinc-800/40 border-zinc-700/50 text-zinc-500'
                  }`}
                >
                  4. Whisper + Ollama
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
                <span className="flex items-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span className="font-medium text-zinc-300">{activeSession.statusDetail}</span>
                </span>
                <span className="text-[11px] text-zinc-500">Autonomous Server Process</span>
              </div>
            </div>
          </div>
        )}

        {/* JOIN FORM */}
        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-900 mb-1.5">
              Paste Meeting Invitation Link <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={meetingUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij or Microsoft Teams / Zoom link"
                className="w-full pl-9 pr-3 py-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-zinc-900 focus:border-transparent transition-all font-mono"
              />
              <Link className="w-4 h-4 text-zinc-400 absolute left-3 top-3.5" />
            </div>

            {/* Dynamic Platform Recognition Card */}
            {platformInfo && platformInfo.isValid && (
              <div className="mt-2.5 p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-zinc-900">{platformInfo.platformName}</span>
                  <span className="text-zinc-400">•</span>
                  <span className="font-mono text-zinc-600 bg-zinc-200/70 px-1.5 py-0.5 rounded text-[11px]">
                    ID: {platformInfo.meetingId}
                  </span>
                </div>
                <span className="text-emerald-700 font-medium text-[11px] flex items-center space-x-1">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Verified Platform</span>
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1.5">
                Meeting Title / Project Code
              </label>
              <input
                type="text"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="e.g. Bandra West Villa - MEP Coordination"
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-300 rounded-lg text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-zinc-900 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1.5">
                Bot Participant Display Name
              </label>
              <input
                type="text"
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-300 rounded-lg text-xs sm:text-sm text-zinc-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-zinc-900 transition-all font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1.5">
                MOM Output Language (Ollama)
              </label>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value as any)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-300 rounded-lg text-xs sm:text-sm text-zinc-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-zinc-900 transition-all"
              >
                <option value="en">English (Official Client MOM)</option>
                <option value="hi">Hindi (हिंदी - Devanagari)</option>
                <option value="mr">Marathi (मराठी - Devanagari)</option>
                <option value="auto">Same as Meeting Spoken Language</option>
              </select>
            </div>

            {platformInfo?.platform === 'zoom' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-900 mb-1.5">
                  Zoom Passcode (If required by host)
                </label>
                <input
                  type="text"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Optional meeting passcode"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-300 rounded-lg text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-zinc-900 transition-all font-mono"
                />
              </div>
            )}
          </div>

          {/* Participant Consent Checkbox */}
          <div className="pt-2">
            <label className="flex items-start space-x-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={participantConsent}
                onChange={(e) => setParticipantConsent(e.target.checked)}
                className="mt-0.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
              />
              <span className="text-xs text-zinc-600 leading-relaxed">
                <strong className="text-zinc-900 font-semibold">Participant Consent:</strong> I verify that all meeting participants have consented to the attendance of <span className="font-semibold text-zinc-800">INGRAIN MEET AI Bot</span> in the meeting for official architectural documentation.
              </span>
            </label>
          </div>

          {/* Action Button */}
          <div className="pt-3">
            <button
              onClick={handleJoinWithBot}
              disabled={isDispatching || Boolean(activeSession)}
              className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-2.5 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white rounded-lg text-xs sm:text-sm font-semibold transition-all shadow-xs"
            >
              <Bot className="w-4 h-4 text-emerald-400" />
              <span>{isDispatching ? 'Dispatching Bot to Session...' : 'Join With AI Bot'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Self-Hosted Integration Architecture Guide */}
      <div className="bg-zinc-50 rounded-xl border border-zinc-200 p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Vexa Meeting Bot & Self-Hosted Engine Architecture</span>
        </h3>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-white rounded-lg border border-zinc-200">
            <p className="font-bold text-zinc-900">1. Google Meet (Native)</p>
            <p className="text-zinc-500 mt-1 leading-relaxed text-[11px]">
              Orchestrated via local headless Chromium runner. Bot requests join as a visible attendee. Host approves bot in room; Whisper captures live audio. Zero external cloud API fees.
            </p>
          </div>

          <div className="p-3 bg-white rounded-lg border border-zinc-200">
            <p className="font-bold text-zinc-900">2. Microsoft Teams</p>
            <p className="text-zinc-500 mt-1 leading-relaxed text-[11px]">
              Connects via Vexa Teams runner into meeting lobby. Host admits bot as guest or corporate participant. No paid bot subscription required.
            </p>
          </div>

          <div className="p-3 bg-white rounded-lg border border-zinc-200">
            <p className="font-bold text-zinc-900">3. Zoom Meetings</p>
            <p className="text-zinc-500 mt-1 leading-relaxed text-[11px]">
              Connects using Zoom Meeting Web Client runner. Supports waiting room admittance and passcode authentication without cloud bot subscriptions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
