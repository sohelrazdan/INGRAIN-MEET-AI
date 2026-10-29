import React, { useState } from 'react';
import {
  FileText,
  Search,
  Calendar,
  Clock,
  Globe,
  Trash2,
  Download,
  ChevronRight,
  Bot,
  Mic,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileDown,
} from 'lucide-react';
import { MeetingRecord } from '../types/meeting';

interface MeetingListProps {
  meetings: MeetingRecord[];
  onSelectMeeting: (meeting: MeetingRecord) => void;
  onDeleteMeeting: (meetingId: string) => void;
  onNewMeetingClick: () => void;
}

export const MeetingList: React.FC<MeetingListProps> = ({
  meetings,
  onSelectMeeting,
  onDeleteMeeting,
  onNewMeetingClick,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const filteredMeetings = meetings.filter((m) => {
    const matchesSearch =
      m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.mom?.meetingTitle && m.mom.meetingTitle.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (m.detectedLanguage && m.detectedLanguage.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (m.transcript?.fullText && m.transcript.fullText.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (languageFilter === 'all') return true;
    const lang = (m.detectedLanguage || m.targetLanguage || '').toLowerCase();
    if (languageFilter === 'hi') return lang.includes('hindi') || lang.includes('hinglish');
    if (languageFilter === 'mr') return lang.includes('marathi');
    if (languageFilter === 'en') return lang.includes('english');
    return true;
  });

  const getSourceIcon = (sourceType: MeetingRecord['sourceType']) => {
    switch (sourceType) {
      case 'bot_join':
        return <Bot className="w-3.5 h-3.5 text-zinc-600" />;
      case 'live_recording':
        return <Mic className="w-3.5 h-3.5 text-rose-500" />;
      default:
        return <Upload className="w-3.5 h-3.5 text-blue-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters Bar */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search meetings, topics, attendees..."
            className="w-full text-xs pl-9 pr-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all"
          />
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center space-x-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All Dialects' },
            { id: 'en', label: 'English' },
            { id: 'hi', label: 'Hindi / Hinglish' },
            { id: 'mr', label: 'मराठी (Marathi)' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setLanguageFilter(tab.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                languageFilter === tab.id
                  ? 'bg-zinc-900 text-white shadow-2xs'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Meeting Cards List */}
      {filteredMeetings.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-500 mx-auto mb-3">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-zinc-900 mb-1">No Meetings Found</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mb-5">
            {searchQuery
              ? `No meetings match "${searchQuery}". Try clearing search.`
              : 'Upload a recording or start a live meeting session to generate your first Minutes of Meeting.'}
          </p>
          <button
            onClick={onNewMeetingClick}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold rounded-lg transition-colors shadow-xs"
          >
            Start New Meeting Note
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredMeetings.map((meeting) => {
            const actionCount = meeting.mom?.actionItems?.length || 0;
            const decisionCount = meeting.mom?.decisionsTaken?.length || 0;

            return (
              <div
                key={meeting.id}
                className="bg-white rounded-xl border border-zinc-200 hover:border-zinc-400 p-5 transition-all shadow-xs group"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 cursor-pointer" onClick={() => onSelectMeeting(meeting)}>
                    <div className="flex items-center space-x-2 mb-1.5">
                      <span className="flex items-center space-x-1 text-[11px] font-semibold text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200">
                        {getSourceIcon(meeting.sourceType)}
                        <span className="capitalize">{meeting.sourceType.replace('_', ' ')}</span>
                      </span>

                      <span className="text-[11px] font-semibold text-zinc-700 bg-zinc-50 px-2 py-0.5 rounded border border-zinc-200">
                        {meeting.detectedLanguage || 'English'}
                      </span>

                      {meeting.status === 'processing' && (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center space-x-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                          <span>Processing</span>
                        </span>
                      )}

                      {meeting.status === 'failed' && (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          Error
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-zinc-900 group-hover:text-black tracking-tight mb-1">
                      {meeting.mom?.meetingTitle || meeting.title}
                    </h3>

                    <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed mb-3">
                      {meeting.mom?.executiveSummary || meeting.transcript?.fullText?.slice(0, 160) || 'Architectural coordination session'}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-500">
                      <span className="flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{meeting.mom?.date || meeting.date}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Clock className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{meeting.mom?.duration || meeting.duration}</span>
                      </span>
                      <span className="text-zinc-600 font-semibold bg-zinc-50 px-2 py-0.5 rounded border border-zinc-200 text-[11px]">
                        {actionCount} Action {actionCount === 1 ? 'Item' : 'Items'}
                      </span>
                      <span className="text-zinc-600 font-semibold bg-zinc-50 px-2 py-0.5 rounded border border-zinc-200 text-[11px]">
                        {decisionCount} Decisions
                      </span>
                    </div>
                  </div>

                  {/* Actions Column */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-3 sm:pt-0 border-zinc-100 gap-2 shrink-0">
                    <button
                      onClick={() => onSelectMeeting(meeting)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors shadow-2xs"
                    >
                      <span>Open MOM</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center space-x-2">
                      <a
                        href={`/api/meetings/${meeting.id}/export/docx`}
                        download
                        title="Download Word (.docx)"
                        className="p-1.5 text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 rounded-md transition-colors"
                      >
                        <FileDown className="w-4 h-4" />
                      </a>

                      {deleteConfirmId === meeting.id ? (
                        <div className="flex items-center space-x-1 bg-rose-50 px-2 py-1 rounded-md border border-rose-200">
                          <button
                            onClick={() => onDeleteMeeting(meeting.id)}
                            className="text-[10px] font-bold text-rose-700 hover:text-rose-900"
                          >
                            Confirm Delete
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(null)}
                            className="text-[10px] text-zinc-500 hover:text-zinc-700 ml-1"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirmId(meeting.id)}
                          title="Delete Meeting"
                          className="p-1.5 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
