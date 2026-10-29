/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { MeetingRecord } from '../types/meeting';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../../data');
const DB_PATH = path.resolve(DATA_DIR, 'ingrain_meet.db');
const LEGACY_JSON = path.resolve(DATA_DIR, 'meetings.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export interface BotSessionRecord {
  id: string;
  platform: 'google_meet' | 'zoom' | 'teams' | 'other';
  meetingUrl: string;
  meetingTitle: string;
  botName: string;
  status: 'idle' | 'initializing' | 'joining' | 'waiting_host_approval' | 'in_call' | 'transcribing' | 'completed' | 'failed' | 'stopped';
  statusDetail: string;
  startedAt: string;
  endedAt?: string;
  audioFilePath?: string;
  meetingRecordId?: string;
  error?: string;
}

class AppDatabase {
  private db: Database.Database;

  constructor() {
    this.db = new Database(DB_PATH);
    this.db.pragma('journal_mode = WAL');
    this.initSchema();
    this.migrateLegacyData();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meetings (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        date TEXT NOT NULL,
        duration TEXT NOT NULL,
        source_type TEXT NOT NULL,
        original_file_name TEXT,
        file_mime_type TEXT,
        file_size INTEGER,
        file_path TEXT,
        status TEXT NOT NULL,
        detected_language TEXT,
        target_language TEXT,
        transcript_json TEXT,
        mom_json TEXT,
        bot_session_id TEXT,
        error TEXT
      );

      CREATE TABLE IF NOT EXISTS bot_sessions (
        id TEXT PRIMARY KEY,
        platform TEXT NOT NULL,
        meeting_url TEXT NOT NULL,
        meeting_title TEXT NOT NULL,
        bot_name TEXT NOT NULL,
        status TEXT NOT NULL,
        status_detail TEXT,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        audio_file_path TEXT,
        meeting_record_id TEXT,
        error TEXT
      );

      CREATE TABLE IF NOT EXISTS system_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_meetings_created_at ON meetings(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_bot_sessions_started_at ON bot_sessions(started_at DESC);
    `);
  }

  private migrateLegacyData() {
    try {
      const count = this.db.prepare('SELECT COUNT(*) as cnt FROM meetings').get() as { cnt: number };
      if (count.cnt === 0 && fs.existsSync(LEGACY_JSON)) {
        const raw = fs.readFileSync(LEGACY_JSON, 'utf-8');
        const legacyList: MeetingRecord[] = JSON.parse(raw);
        if (Array.isArray(legacyList) && legacyList.length > 0) {
          const insert = this.db.prepare(`
            INSERT INTO meetings (
              id, title, created_at, date, duration, source_type,
              original_file_name, file_mime_type, file_size, file_path,
              status, detected_language, target_language, transcript_json,
              mom_json, error
            ) VALUES (
              @id, @title, @created_at, @date, @duration, @source_type,
              @original_file_name, @file_mime_type, @file_size, @file_path,
              @status, @detected_language, @target_language, @transcript_json,
              @mom_json, @error
            )
          `);

          const insertMany = this.db.transaction((items: MeetingRecord[]) => {
            for (const item of items) {
              insert.run({
                id: item.id,
                title: item.title,
                created_at: item.createdAt,
                date: item.date,
                duration: item.duration,
                source_type: item.sourceType,
                original_file_name: item.originalFileName || null,
                file_mime_type: item.fileMimeType || null,
                file_size: item.fileSize || 0,
                file_path: item.filePath || null,
                status: item.status,
                detected_language: item.detectedLanguage || null,
                target_language: item.targetLanguage || 'en',
                transcript_json: JSON.stringify(item.transcript || {}),
                mom_json: JSON.stringify(item.mom || {}),
                error: item.error || null,
              });
            }
          });

          insertMany(legacyList);
          console.log(`[INGRAIN MEET AI SQLite] Successfully migrated ${legacyList.length} legacy meeting records into SQLite.`);
        }
      }
    } catch (err) {
      console.warn('[INGRAIN MEET AI SQLite] Legacy data migration notice:', err);
    }
  }

  // --- Meeting CRUD ---

  public getAllMeetings(): MeetingRecord[] {
    const rows = this.db.prepare('SELECT * FROM meetings ORDER BY created_at DESC').all() as any[];
    return rows.map(this.rowToMeeting);
  }

  public getMeetingById(id: string): MeetingRecord | null {
    const row = this.db.prepare('SELECT * FROM meetings WHERE id = ?').get(id) as any;
    return row ? this.rowToMeeting(row) : null;
  }

  public insertMeeting(meeting: MeetingRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO meetings (
        id, title, created_at, date, duration, source_type,
        original_file_name, file_mime_type, file_size, file_path,
        status, detected_language, target_language, transcript_json,
        mom_json, error
      ) VALUES (
        @id, @title, @created_at, @date, @duration, @source_type,
        @original_file_name, @file_mime_type, @file_size, @file_path,
        @status, @detected_language, @target_language, @transcript_json,
        @mom_json, @error
      )
    `);

    stmt.run({
      id: meeting.id,
      title: meeting.title,
      created_at: meeting.createdAt,
      date: meeting.date,
      duration: meeting.duration,
      source_type: meeting.sourceType,
      original_file_name: meeting.originalFileName || null,
      file_mime_type: meeting.fileMimeType || null,
      file_size: meeting.fileSize || 0,
      file_path: meeting.filePath || null,
      status: meeting.status,
      detected_language: meeting.detectedLanguage || null,
      target_language: meeting.targetLanguage || 'en',
      transcript_json: JSON.stringify(meeting.transcript || {}),
      mom_json: JSON.stringify(meeting.mom || {}),
      error: meeting.error || null,
    });
  }

  public updateMeeting(meeting: MeetingRecord): void {
    const stmt = this.db.prepare(`
      UPDATE meetings SET
        title = @title,
        date = @date,
        duration = @duration,
        status = @status,
        detected_language = @detected_language,
        target_language = @target_language,
        transcript_json = @transcript_json,
        mom_json = @mom_json,
        error = @error
      WHERE id = @id
    `);

    stmt.run({
      id: meeting.id,
      title: meeting.title,
      date: meeting.date,
      duration: meeting.duration,
      status: meeting.status,
      detected_language: meeting.detectedLanguage || null,
      target_language: meeting.targetLanguage || 'en',
      transcript_json: JSON.stringify(meeting.transcript || {}),
      mom_json: JSON.stringify(meeting.mom || {}),
      error: meeting.error || null,
    });
  }

  public deleteMeeting(id: string): boolean {
    const res = this.db.prepare('DELETE FROM meetings WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // --- Bot Session Management ---

  public createBotSession(session: BotSessionRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO bot_sessions (
        id, platform, meeting_url, meeting_title, bot_name,
        status, status_detail, started_at, ended_at, audio_file_path,
        meeting_record_id, error
      ) VALUES (
        @id, @platform, @meeting_url, @meeting_title, @bot_name,
        @status, @status_detail, @started_at, @ended_at, @audio_file_path,
        @meeting_record_id, @error
      )
    `);

    stmt.run({
      id: session.id,
      platform: session.platform,
      meeting_url: session.meetingUrl,
      meeting_title: session.meetingTitle,
      bot_name: session.botName,
      status: session.status,
      status_detail: session.statusDetail || null,
      started_at: session.startedAt,
      ended_at: session.endedAt || null,
      audio_file_path: session.audioFilePath || null,
      meeting_record_id: session.meetingRecordId || null,
      error: session.error || null,
    });
  }

  public updateBotSession(session: Partial<BotSessionRecord> & { id: string }): void {
    const current = this.getBotSession(session.id);
    if (!current) return;

    const updated = { ...current, ...session };
    const stmt = this.db.prepare(`
      UPDATE bot_sessions SET
        status = @status,
        status_detail = @status_detail,
        ended_at = @ended_at,
        audio_file_path = @audio_file_path,
        meeting_record_id = @meeting_record_id,
        error = @error
      WHERE id = @id
    `);

    stmt.run({
      id: updated.id,
      status: updated.status,
      status_detail: updated.statusDetail || null,
      ended_at: updated.endedAt || null,
      audio_file_path: updated.audioFilePath || null,
      meeting_record_id: updated.meetingRecordId || null,
      error: updated.error || null,
    });
  }

  public getBotSession(id: string): BotSessionRecord | null {
    const row = this.db.prepare('SELECT * FROM bot_sessions WHERE id = ?').get(id) as any;
    if (!row) return null;
    return {
      id: row.id,
      platform: row.platform,
      meetingUrl: row.meeting_url,
      meetingTitle: row.meeting_title,
      botName: row.bot_name,
      status: row.status,
      statusDetail: row.status_detail,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      audioFilePath: row.audio_file_path,
      meetingRecordId: row.meeting_record_id,
      error: row.error,
    };
  }

  public getActiveBotSession(): BotSessionRecord | null {
    const row = this.db.prepare(`
      SELECT * FROM bot_sessions
      WHERE status IN ('initializing', 'joining', 'waiting_host_approval', 'in_call', 'transcribing')
      ORDER BY started_at DESC LIMIT 1
    `).get() as any;
    if (!row) return null;
    return {
      id: row.id,
      platform: row.platform,
      meetingUrl: row.meeting_url,
      meetingTitle: row.meeting_title,
      botName: row.bot_name,
      status: row.status,
      statusDetail: row.status_detail,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      audioFilePath: row.audio_file_path,
      meetingRecordId: row.meeting_record_id,
      error: row.error,
    };
  }

  private rowToMeeting(row: any): MeetingRecord {
    let transcript: any = {};
    let mom: any = {};
    try {
      transcript = JSON.parse(row.transcript_json || '{}');
    } catch {
      transcript = { fullText: row.transcript_json || '' };
    }
    try {
      mom = JSON.parse(row.mom_json || '{}');
    } catch {
      mom = {};
    }

    return {
      id: row.id,
      title: row.title,
      createdAt: row.created_at,
      date: row.date,
      duration: row.duration,
      sourceType: row.source_type,
      originalFileName: row.original_file_name,
      fileMimeType: row.file_mime_type,
      fileSize: row.file_size,
      filePath: row.file_path,
      status: row.status,
      detectedLanguage: row.detected_language,
      targetLanguage: row.target_language,
      transcript,
      mom,
      error: row.error,
    };
  }
}

export const db = new AppDatabase();
