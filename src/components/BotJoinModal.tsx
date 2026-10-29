import React, { useState } from 'react';
import { Bot, Link, ExternalLink, ShieldCheck, CheckCircle2, AlertCircle, Info, Server } from 'lucide-react';
import { MeetingRecord } from '../types/meeting';
import { safeFetchJson } from '../utils/apiClient';

interface BotJoinModalProps {
  onMeetingCreated: (meeting: MeetingRecord) => void;
  onRequestConsent: (onConsentGranted: () => void) => void;
}

export const BotJoinModal: React.FC<BotJoinModalProps> = ({ onMeetingCreated, onRequestConsent }) => {
  const [meetingUrl, setMeetingUrl] = useState('');
  const [meetingTitle, setMeetingTitle] = useState('');
  const [botName, setBotName] = useState('Ingrain Meet AI (Bot)');
  const [passcode, setPasscode] = useState('');
  const [targetLanguage, setTargetLanguage] = useState<'en' | 'hi' | 'mr' | 'auto'>('en');
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<any>(null);

  // Detect platform
  const getPlatformInfo = (url: string) => {
    const clean = url.toLowerCase();
    if (clean.includes('meet.google.com')) {
      return { name: 'Google Meet', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    if (clean.includes('zoom.us')) {
      return { name: 'Zoom Meeting', color: 'bg-blue-50 text-blue-700 border-blue-200' };
    }
    if (clean.includes('teams.microsoft.com') || clean.includes('teams.live.com')) {
      return { name: 'Microsoft Teams', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    }
    if (url.trim().length > 0) {
      return { name: 'Video Call Link', color: 'bg-zinc-100 text-zinc-700 border-zinc-200' };
    }
    return null;
  };

  const platformInfo = getPlatformInfo(meetingUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!meetingUrl.trim()) {
      setError('Please provide a valid meeting link (Google Meet, Zoom, or Teams).');
      return;
    }

    if (!consentConfirmed) {
      setError('Participant consent confirmation is required before dispatching the bot.');
      return;
    }

    setLoading(true);
    try {
      const data = await safeFetchJson<{ success: boolean; meeting?: MeetingRecord; message?: string }>('/api/meetings/bot-join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meetingUrl: meetingUrl.trim(),
          meetingTitle: meetingTitle.trim() || 'Ingrain Project Coordination Call',
          botName: botName.trim(),
          passcode: passcode.trim(),
          targetLanguage,
          participantConsent: true,
        }),
      });

      setSuccessInfo(data);
      if (data.meeting) {
        onMeetingCreated(data.meeting);
      }
    } catch (err: any) {
      setError(err.message || 'Error communicating with bot server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-zinc-200 p-6 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-6">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-zinc-900 tracking-tight">AI Meeting Bot (Link Dispatch)</h2>
            <p className="text-xs text-zinc-500">Send Ingrain AI Bot to Google Meet, Zoom, or Microsoft Teams</p>
          </div>
        </div>

        {platformInfo && (
          <span className={`text-xs px-2.5 py-1 rounded-md border font-semibold ${platformInfo.color}`}>
            {platformInfo.name}
          </span>
        )}
      </div>

      {error && (
        <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start space-x-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Unable to dispatch bot:</span> {error}
          </div>
        </div>
      )}

      {successInfo && (
        <div className="mb-5 p-4 bg-zinc-50 border border-zinc-200 rounded-lg text-xs text-zinc-700 space-y-2">
          <div className="flex items-center space-x-2 text-zinc-900 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Bot Dispatched & Logged Successfully</span>
          </div>
          <p>{successInfo.message}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1.5 flex items-center justify-between">
            <span>Meeting Link (Google Meet, Zoom, Teams)</span>
            <span className="text-[10px] text-zinc-400">e.g. meet.google.com/abc-defg-hij</span>
          </label>
          <div className="relative">
            <input
              type="url"
              required
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/xyz-uvwx-rst"
              className="w-full text-sm pl-9 pr-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all"
            />
            <Link className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Meeting Title / Project Name
            </label>
            <input
              type="text"
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
              placeholder="e.g. Worli Penthouse - Client Material Review"
              className="w-full text-sm px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Bot Display Name
            </label>
            <input
              type="text"
              value={botName}
              onChange={(e) => setBotName(e.target.value)}
              placeholder="Ingrain Meet AI"
              className="w-full text-sm px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Passcode (Optional)
            </label>
            <input
              type="text"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="If required by meeting host"
              className="w-full text-sm px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              MOM Target Language
            </label>
            <select
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value as any)}
              className="w-full text-sm px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all"
            >
              <option value="en">English (Official Client MOM)</option>
              <option value="hi">Hindi (हिंदी - Devanagari)</option>
              <option value="mr">Marathi (मराठी - Devanagari)</option>
              <option value="auto">Same as Spoken Dialect</option>
            </select>
          </div>
        </div>

        {/* Mandatory Consent Checkbox */}
        <div className="bg-zinc-50 border border-zinc-200 p-3.5 rounded-lg">
          <div className="flex items-start space-x-3">
            <input
              type="checkbox"
              id="bot-consent-check"
              checked={consentConfirmed}
              onChange={(e) => setConsentConfirmed(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
            />
            <label htmlFor="bot-consent-check" className="text-xs text-zinc-700 leading-snug cursor-pointer select-none">
              <span className="font-semibold text-zinc-900">Participant Consent:</span> I verify that all meeting participants have agreed to the presence of the AI note-taking bot in the conference room.
            </label>
          </div>
        </div>

        {/* Integration Architecture Disclosure */}
        <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-lg text-[11px] text-zinc-600 space-y-1">
          <div className="flex items-center space-x-1.5 font-semibold text-zinc-800">
            <Server className="w-3.5 h-3.5" />
            <span>Enterprise Meeting Bot Architecture Note</span>
          </div>
          <p>
            Autonomous headless bot joining into Google Meet, Zoom, and MS Teams is orchestrated via bot runner webhooks (<code className="bg-zinc-200/60 px-1 py-0.5 rounded">Recall.ai / Zoom SDK</code>). If an external runner is not connected, use the <strong>Live Meeting Audio</strong> or <strong>Upload Recording</strong> tab for instantaneous zero-config note-taking.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading || !meetingUrl.trim() || !consentConfirmed}
          className="w-full flex items-center justify-center space-x-2 py-2.5 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition-colors shadow-xs"
        >
          {loading ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Connecting & Dispatched...</span>
            </>
          ) : (
            <>
              <Bot className="w-4 h-4" />
              <span>Send Bot to Join Meeting</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
