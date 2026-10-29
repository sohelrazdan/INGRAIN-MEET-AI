import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  Copy,
  Printer,
  RefreshCw,
  Save,
  Check,
  Plus,
  Trash2,
  Calendar,
  Clock,
  Globe,
  FileText,
  FileCheck,
  CheckCircle2,
  Users,
  AlertCircle,
  HelpCircle,
  ListTodo,
} from 'lucide-react';
import { MeetingRecord, MinutesOfMeeting, ActionItem, Attendee } from '../types/meeting';
import { formatMomAsEmail, formatMomAsMarkdown } from '../utils/momParser';
import { RegenerateModal } from './RegenerateModal';
import { safeFetchJson } from '../utils/apiClient';

interface MeetingDetailProps {
  meeting: MeetingRecord;
  onBack: () => void;
  onUpdateMeeting: (updated: MeetingRecord) => void;
}

export const MeetingDetail: React.FC<MeetingDetailProps> = ({ meeting, onBack, onUpdateMeeting }) => {
  const [activeTab, setActiveTab] = useState<'mom' | 'transcript'>('mom');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedType, setCopiedType] = useState<'email' | 'md' | 'transcript' | null>(null);
  const [isRegenerateOpen, setIsRegenerateOpen] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Editable local state cloned from meeting.mom
  const [momState, setMomState] = useState<MinutesOfMeeting>(() => {
    return JSON.parse(JSON.stringify(meeting.mom || {}));
  });

  const handleCopy = async (type: 'email' | 'md' | 'transcript') => {
    let text = '';
    if (type === 'email') {
      text = formatMomAsEmail(momState);
    } else if (type === 'md') {
      text = formatMomAsMarkdown(momState);
    } else {
      text = meeting.transcript?.fullText || '';
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2500);
    } catch (e) {
      console.warn('Clipboard write failed:', e);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleSaveChanges = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    setSaveError(null);
    try {
      const data = await safeFetchJson<{ success: boolean; meeting: MeetingRecord }>(`/api/meetings/${meeting.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: momState.meetingTitle,
          mom: momState,
        }),
      });

      onUpdateMeeting(data.meeting);
      setIsEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerate = async (targetLanguage: string, customInstruction?: string) => {
    const data = await safeFetchJson<{ success: boolean; meeting: MeetingRecord }>(`/api/meetings/${meeting.id}/regenerate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetLanguage,
        customInstruction,
      }),
    });

    onUpdateMeeting(data.meeting);
    setMomState(JSON.parse(JSON.stringify(data.meeting.mom)));
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  // Action Items modifications
  const addActionItem = () => {
    const newItem: ActionItem = {
      id: 'act-' + Date.now().toString(36),
      task: 'New actionable task',
      responsiblePerson: 'Not specified',
      deadline: 'Not specified',
      status: 'Pending',
    };
    setMomState((prev) => ({
      ...prev,
      actionItems: [...(prev.actionItems || []), newItem],
    }));
  };

  const updateActionItem = (id: string, field: keyof ActionItem, value: any) => {
    setMomState((prev) => ({
      ...prev,
      actionItems: (prev.actionItems || []).map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  };

  const deleteActionItem = (id: string) => {
    setMomState((prev) => ({
      ...prev,
      actionItems: (prev.actionItems || []).filter((item) => item.id !== id),
    }));
  };

  // Decisions modifications
  const addDecision = () => {
    setMomState((prev) => ({
      ...prev,
      decisionsTaken: [...(prev.decisionsTaken || []), 'New finalized decision'],
    }));
  };

  const updateDecision = (index: number, val: string) => {
    setMomState((prev) => {
      const arr = [...(prev.decisionsTaken || [])];
      arr[index] = val;
      return { ...prev, decisionsTaken: arr };
    });
  };

  const deleteDecision = (index: number) => {
    setMomState((prev) => {
      const arr = [...(prev.decisionsTaken || [])];
      arr.splice(index, 1);
      return { ...prev, decisionsTaken: arr };
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Action Toolbar (Hidden during print) */}
      <div className="no-print bg-white rounded-xl border border-zinc-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBack}
            className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All Meetings</span>
          </button>

          <div className="h-4 w-px bg-zinc-200" />

          {/* View Mode Tabs */}
          <div className="flex items-center space-x-1 bg-zinc-100 p-0.5 rounded-lg">
            <button
              onClick={() => setActiveTab('mom')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                activeTab === 'mom' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Minutes of Meeting (MOM)
            </button>
            <button
              onClick={() => setActiveTab('transcript')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                activeTab === 'transcript' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Verbatim Transcript
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center flex-wrap gap-2">
          {saveSuccess && (
            <span className="text-xs font-semibold text-emerald-600 flex items-center space-x-1 mr-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Saved!</span>
            </span>
          )}

          {saveError && (
            <span className="text-xs font-semibold text-red-600 flex items-center space-x-1 mr-2" title={saveError}>
              <AlertCircle className="w-4 h-4" />
              <span className="max-w-[200px] truncate">{saveError}</span>
            </span>
          )}

          {isEditing ? (
            <button
              onClick={handleSaveChanges}
              disabled={isSaving}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold transition-colors"
            >
              <span>Edit MOM</span>
            </button>
          )}

          <button
            onClick={() => setIsRegenerateOpen(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Regenerate / Translate</span>
          </button>

          <button
            onClick={() => handleCopy('email')}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold transition-colors"
          >
            {copiedType === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedType === 'email' ? 'Copied Email' : 'Copy Text'}</span>
          </button>

          <a
            href={`/api/meetings/${meeting.id}/export/docx`}
            download
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Word (.docx)</span>
          </a>

          <button
            onClick={handlePrintPdf}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>PDF / Print</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {activeTab === 'mom' ? (
        <div className="print-sheet bg-white rounded-xl border border-zinc-200 p-6 sm:p-10 shadow-xs space-y-8">
          {/* Official Letterhead Header for Ingrain Architects */}
          <div className="border-b-2 border-zinc-900 pb-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="flex items-center space-x-3 mb-1">
                  <div className="w-9 h-9 rounded bg-zinc-900 text-white font-bold flex items-center justify-center text-sm">
                    IN
                  </div>
                  <div>
                    <h1 className="text-xl font-bold tracking-tight text-zinc-900">INGRAIN ARCHITECTS</h1>
                    <p className="text-xs text-zinc-500 font-medium">Architecture • Interior Design • Urban Planning | Mumbai</p>
                  </div>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">Contact: ingrain.mumbai@gmail.com • INGRAIN MEET AI</p>
              </div>

              <div className="sm:text-right space-y-1">
                <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-zinc-100 text-zinc-800 px-2.5 py-1 rounded border border-zinc-200">
                  Minutes of Meeting (MOM)
                </span>
                <div className="text-xs text-zinc-500">
                  Document ID: <code className="font-mono text-zinc-700">{meeting.id}</code>
                </div>
              </div>
            </div>
          </div>

          {/* Meeting Title & Meta Attributes */}
          <div className="space-y-3">
            {isEditing ? (
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">Meeting Title</label>
                <input
                  type="text"
                  value={momState.meetingTitle}
                  onChange={(e) => setMomState({ ...momState, meetingTitle: e.target.value })}
                  className="w-full text-base font-bold text-zinc-900 p-2 bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900"
                />
              </div>
            ) : (
              <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
                {momState.meetingTitle || 'Architectural Review & Coordination'}
              </h2>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-600 bg-zinc-50 p-3 rounded-lg border border-zinc-200">
              <div className="flex items-center space-x-1.5">
                <Calendar className="w-4 h-4 text-zinc-400" />
                <span className="font-semibold text-zinc-800">Date:</span>
                {isEditing ? (
                  <input
                    type="text"
                    value={momState.date}
                    onChange={(e) => setMomState({ ...momState, date: e.target.value })}
                    className="p-1 text-xs bg-white border border-zinc-300 rounded"
                  />
                ) : (
                  <span>{momState.date || 'Not specified'}</span>
                )}
              </div>

              <div className="flex items-center space-x-1.5">
                <Clock className="w-4 h-4 text-zinc-400" />
                <span className="font-semibold text-zinc-800">Duration:</span>
                {isEditing ? (
                  <input
                    type="text"
                    value={momState.duration}
                    onChange={(e) => setMomState({ ...momState, duration: e.target.value })}
                    className="p-1 text-xs bg-white border border-zinc-300 rounded"
                  />
                ) : (
                  <span>{momState.duration || 'Not specified'}</span>
                )}
              </div>

              <div className="flex items-center space-x-1.5">
                <Globe className="w-4 h-4 text-zinc-400" />
                <span className="font-semibold text-zinc-800">Spoken Language:</span>
                <span className="bg-white px-2 py-0.5 rounded border border-zinc-200 font-medium">
                  {momState.detectedLanguage || 'English'}
                </span>
              </div>

              <div className="flex items-center space-x-1.5">
                <span className="font-semibold text-zinc-800">Output Language:</span>
                <span className="bg-zinc-900 text-white px-2 py-0.5 rounded text-[11px] font-semibold">
                  {momState.outputLanguage || 'English'}
                </span>
              </div>
            </div>
          </div>

          {/* Section 1: Attendees (Verified Only) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-zinc-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 flex items-center space-x-1.5">
                <Users className="w-3.5 h-3.5 text-zinc-700" />
                <span>1. Attendees (Verified Only)</span>
              </h3>
              <span className="text-[11px] text-zinc-400">Strictly verified participants from audio</span>
            </div>

            {momState.attendees && momState.attendees.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {momState.attendees.map((attendee, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-bold text-zinc-900">{attendee.name}</span>
                        {attendee.isVerified && (
                          <span title="Verified in audio">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        {[attendee.role, attendee.organization].filter(Boolean).join(' • ') || 'Participant'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500 italic bg-zinc-50 p-3 rounded-lg border border-zinc-200">
                Attendees not explicitly introduced or verified in recording.
              </p>
            )}
          </div>

          {/* Section 2: Executive Summary */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 pb-1 border-b border-zinc-100">
              2. Executive Summary
            </h3>
            {isEditing ? (
              <textarea
                rows={4}
                value={momState.executiveSummary}
                onChange={(e) => setMomState({ ...momState, executiveSummary: e.target.value })}
                className="w-full text-xs text-zinc-700 p-3 bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 leading-relaxed"
              />
            ) : (
              <p className="text-xs text-zinc-700 leading-relaxed bg-zinc-50/60 p-4 rounded-lg border border-zinc-200">
                {momState.executiveSummary || 'Summary not available.'}
              </p>
            )}
          </div>

          {/* Section 3: Agenda Topics */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 pb-1 border-b border-zinc-100">
              3. Agenda / Discussion Topics
            </h3>
            {momState.agendaTopics && momState.agendaTopics.length > 0 ? (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-700">
                {momState.agendaTopics.map((topic, i) => (
                  <li key={i} className="flex items-start space-x-2 bg-zinc-50 p-2 rounded border border-zinc-200">
                    <span className="font-bold text-zinc-400">{i + 1}.</span>
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-500 italic">General coordination.</p>
            )}
          </div>

          {/* Section 4: Key Discussion Points */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 pb-1 border-b border-zinc-100">
              4. Key Discussion Points
            </h3>
            {momState.keyDiscussionPoints && momState.keyDiscussionPoints.length > 0 ? (
              <div className="space-y-3">
                {momState.keyDiscussionPoints.map((grp, idx) => (
                  <div key={idx} className="bg-zinc-50 p-4 rounded-lg border border-zinc-200">
                    <h4 className="text-xs font-bold text-zinc-900 mb-2">{grp.topic}</h4>
                    <ul className="space-y-1.5 text-xs text-zinc-700">
                      {(grp.points || []).map((pt, pIdx) => (
                        <li key={pIdx} className="flex items-start space-x-2">
                          <span className="text-zinc-400 mt-0.5">•</span>
                          <span className="leading-relaxed">{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500 italic">None recorded.</p>
            )}
          </div>

          {/* Section 5: Decisions Taken */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-zinc-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>5. Decisions Taken</span>
              </h3>
              {isEditing && (
                <button
                  type="button"
                  onClick={addDecision}
                  className="flex items-center space-x-1 text-xs font-semibold text-zinc-700 hover:text-zinc-900"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Decision</span>
                </button>
              )}
            </div>

            {momState.decisionsTaken && momState.decisionsTaken.length > 0 ? (
              <div className="space-y-2">
                {momState.decisionsTaken.map((dec, i) => (
                  <div
                    key={i}
                    className="p-3 bg-emerald-50/50 border border-emerald-200/80 rounded-lg text-xs text-emerald-950 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start space-x-2.5">
                      <span className="font-bold text-emerald-700 shrink-0">D{i + 1}.</span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={dec}
                          onChange={(e) => updateDecision(i, e.target.value)}
                          className="flex-1 bg-white p-1 text-xs border border-emerald-300 rounded"
                        />
                      ) : (
                        <span className="font-medium leading-relaxed">{dec}</span>
                      )}
                    </div>
                    {isEditing && (
                      <button
                        onClick={() => deleteDecision(i)}
                        className="text-rose-500 hover:text-rose-700 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500 italic bg-zinc-50 p-3 rounded-lg border border-zinc-200">
                No formal binding decisions finalized during this discussion.
              </p>
            )}
          </div>

          {/* Section 6: Action Items in Table Format */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-zinc-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 flex items-center space-x-1.5">
                <ListTodo className="w-3.5 h-3.5 text-zinc-700" />
                <span>6. Action Items (Table Format)</span>
              </h3>
              {isEditing && (
                <button
                  type="button"
                  onClick={addActionItem}
                  className="flex items-center space-x-1 text-xs font-semibold text-zinc-700 hover:text-zinc-900 bg-zinc-100 px-2 py-1 rounded"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Action Row</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto border border-zinc-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900 text-white font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 w-10">#</th>
                    <th className="py-2.5 px-3">Task Description</th>
                    <th className="py-2.5 px-3 w-48">Responsible Person</th>
                    <th className="py-2.5 px-3 w-36">Deadline</th>
                    <th className="py-2.5 px-3 w-28">Status</th>
                    {isEditing && <th className="py-2.5 px-3 w-12 text-center">Del</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {momState.actionItems && momState.actionItems.length > 0 ? (
                    momState.actionItems.map((item, idx) => (
                      <tr key={item.id || idx} className="hover:bg-zinc-50 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-zinc-500">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-medium text-zinc-900">
                          {isEditing ? (
                            <input
                              type="text"
                              value={item.task}
                              onChange={(e) => updateActionItem(item.id, 'task', e.target.value)}
                              className="w-full p-1 bg-white border border-zinc-300 rounded text-xs"
                            />
                          ) : (
                            item.task
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-700 font-semibold">
                          {isEditing ? (
                            <input
                              type="text"
                              value={item.responsiblePerson}
                              onChange={(e) =>
                                updateActionItem(item.id, 'responsiblePerson', e.target.value)
                              }
                              className="w-full p-1 bg-white border border-zinc-300 rounded text-xs"
                            />
                          ) : (
                            <span
                              className={
                                item.responsiblePerson === 'Not specified'
                                  ? 'text-zinc-400 font-normal italic'
                                  : 'text-zinc-900'
                              }
                            >
                              {item.responsiblePerson}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-600">
                          {isEditing ? (
                            <input
                              type="text"
                              value={item.deadline}
                              onChange={(e) => updateActionItem(item.id, 'deadline', e.target.value)}
                              className="w-full p-1 bg-white border border-zinc-300 rounded text-xs"
                            />
                          ) : (
                            <span
                              className={
                                item.deadline === 'Not specified' ? 'text-zinc-400 italic' : 'text-zinc-700'
                              }
                            >
                              {item.deadline}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {isEditing ? (
                            <select
                              value={item.status}
                              onChange={(e) => updateActionItem(item.id, 'status', e.target.value)}
                              className="p-1 bg-white border border-zinc-300 rounded text-xs"
                            >
                              <option value="Pending">Pending</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                            </select>
                          ) : (
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                item.status === 'Completed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.status === 'In Progress'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-zinc-100 text-zinc-700'
                              }`}
                            >
                              {item.status}
                            </span>
                          )}
                        </td>
                        {isEditing && (
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => deleteActionItem(item.id)}
                              className="text-rose-500 hover:text-rose-700 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5 mx-auto" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-zinc-400 italic">
                        No actionable items recorded in this discussion.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 7: Pending Points */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 pb-1 border-b border-zinc-100">
              7. Pending Points / Open Issues
            </h3>
            {momState.pendingPoints && momState.pendingPoints.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-zinc-700">
                {momState.pendingPoints.map((pt, i) => (
                  <li key={i} className="flex items-start space-x-2 bg-zinc-50 p-2.5 rounded border border-zinc-200">
                    <span className="font-bold text-zinc-400">P{i + 1}.</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-500 italic">None pending.</p>
            )}
          </div>

          {/* Section 8: Next Meeting */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 pb-1 border-b border-zinc-100">
              8. Next Meeting / Follow-Up
            </h3>
            {isEditing ? (
              <input
                type="text"
                value={momState.nextMeeting}
                onChange={(e) => setMomState({ ...momState, nextMeeting: e.target.value })}
                className="w-full text-xs p-2 bg-zinc-50 border border-zinc-300 rounded-lg"
              />
            ) : (
              <p className="text-xs text-zinc-800 font-medium bg-zinc-50 p-3 rounded-lg border border-zinc-200">
                {momState.nextMeeting || 'Not scheduled / Not specified'}
              </p>
            )}
          </div>

          {/* Footer Sign-off */}
          <div className="pt-8 border-t border-zinc-200 flex flex-col sm:flex-row items-start sm:items-center justify-between text-[11px] text-zinc-500 gap-2">
            <div>
              <p className="font-bold text-zinc-800">INGRAIN ARCHITECTS</p>
              <p>Prepared automatically via INGRAIN MEET AI</p>
            </div>
            <div className="sm:text-right">
              <p>Confidential & Proprietary</p>
              <p>Email: ingrain.mumbai@gmail.com</p>
            </div>
          </div>
        </div>
      ) : (
        /* Verbatim Transcript Tab */
        <div className="bg-white rounded-xl border border-zinc-200 p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Verbatim Audio Transcript</h3>
              <p className="text-xs text-zinc-500">Full speech capture with speaker separation and multilingual detection</p>
            </div>
            <button
              onClick={() => handleCopy('transcript')}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold transition-colors"
            >
              {copiedType === 'transcript' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedType === 'transcript' ? 'Copied Transcript' : 'Copy Full Transcript'}</span>
            </button>
          </div>

          <div className="bg-zinc-50 p-4 sm:p-6 rounded-xl border border-zinc-200 font-mono text-xs text-zinc-800 whitespace-pre-wrap leading-relaxed max-h-[600px] overflow-y-auto">
            {meeting.transcript?.fullText || 'No transcript text available.'}
          </div>
        </div>
      )}

      {/* Modal for Regenerating MOM in Hindi/Marathi/English */}
      <RegenerateModal
        isOpen={isRegenerateOpen}
        onClose={() => setIsRegenerateOpen(false)}
        onRegenerate={handleRegenerate}
        currentLanguage={momState.outputLanguage || 'English'}
      />
    </div>
  );
};
