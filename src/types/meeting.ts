export type SupportedLanguage = 'en' | 'hi' | 'mr' | 'auto';

export interface ActionItem {
  id: string;
  task: string;
  responsiblePerson: string;
  deadline: string;
  status: 'Pending' | 'In Progress' | 'Completed';
}

export interface Attendee {
  name: string;
  role?: string;
  organization?: string;
  isVerified: boolean;
}

export interface MinutesOfMeeting {
  meetingTitle: string;
  date: string;
  duration: string;
  detectedLanguage: string;
  outputLanguage: string;
  attendees: Attendee[];
  agendaTopics: string[];
  keyDiscussionPoints: {
    topic: string;
    points: string[];
  }[];
  decisionsTaken: string[];
  actionItems: ActionItem[];
  pendingPoints: string[];
  nextMeeting: string;
  executiveSummary: string;
}

export interface MeetingRecord {
  id: string;
  title: string;
  createdAt: string;
  date: string;
  duration: string;
  sourceType: 'upload' | 'live_recording' | 'bot_join';
  sourceUrl?: string;
  originalFileName?: string;
  fileMimeType?: string;
  fileSize?: number;
  filePath?: string;
  status: 'processing' | 'ready' | 'failed';
  error?: string;
  detectedLanguage: string;
  targetLanguage: string;
  transcript: {
    fullText: string;
    segments?: {
      speaker?: string;
      time?: string;
      text: string;
      language?: string;
    }[];
  };
  mom: MinutesOfMeeting;
}

export interface BotJoinRequest {
  meetingUrl: string;
  meetingTitle: string;
  platform: 'google_meet' | 'zoom' | 'teams' | 'other';
  passcode?: string;
  botName?: string;
  participantConsent: boolean;
  targetLanguage: string;
}
