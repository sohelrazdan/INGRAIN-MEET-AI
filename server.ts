/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { MeetingRecord } from './src/types/meeting';
import { db } from './src/db/database';
import {
  transcribeAudio,
  generateMinutesOfMeeting,
  getSystemAiStatus,
} from './src/services/aiService';
import {
  parseMeetingUrl,
  dispatchMeetingBot,
  stopMeetingBot,
} from './src/services/vexaBotService';
import { generateDocxBuffer } from './src/utils/docxExport';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Setup persistent data directories
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Multer storage for uploaded recordings
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e6);
    const ext = path.extname(file.originalname) || '.webm';
    cb(null, `rec-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB limit
});

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// --- API ROUTES ---

// Health & Self-Hosted AI Engine Status
app.get('/api/health', async (_req: Request, res: Response) => {
  const aiStatus = await getSystemAiStatus();
  res.json({
    status: 'ok',
    service: 'INGRAIN MEET AI (Self-Hosted)',
    version: '2.0.0',
    database: 'SQLite WAL',
    aiStatus,
    timestamp: new Date().toISOString(),
  });
});

// System Diagnostics & GPU/Ollama Status
app.get('/api/system/status', async (_req: Request, res: Response) => {
  const status = await getSystemAiStatus();
  res.json({
    success: true,
    ...status,
    activeBotSession: db.getActiveBotSession(),
  });
});

// List all meetings from SQLite
app.get('/api/meetings', (_req: Request, res: Response) => {
  const meetings = db.getAllMeetings();
  res.json({ success: true, meetings });
});

// Get single meeting by ID
app.get('/api/meetings/:id', (req: Request, res: Response) => {
  const meeting = db.getMeetingById(req.params.id);
  if (!meeting) {
    res.status(404).json({ success: false, error: 'Meeting record not found.' });
    return;
  }
  res.json({ success: true, meeting });
});

// Update meeting title or editable MOM
app.put('/api/meetings/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const meeting = db.getMeetingById(id);
  if (!meeting) {
    res.status(404).json({ success: false, error: 'Meeting not found.' });
    return;
  }

  const { title, mom } = req.body;
  if (title) meeting.title = title;
  if (mom) meeting.mom = mom;

  db.updateMeeting(meeting);
  res.json({ success: true, meeting });
});

// Delete meeting and associated audio file
app.delete('/api/meetings/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const meeting = db.getMeetingById(id);
  if (!meeting) {
    res.status(404).json({ success: false, error: 'Meeting not found.' });
    return;
  }

  if (meeting.filePath && fs.existsSync(meeting.filePath)) {
    try {
      fs.unlinkSync(meeting.filePath);
    } catch (e) {
      console.warn('Could not delete audio file:', e);
    }
  }

  db.deleteMeeting(id);
  res.json({ success: true, message: 'Meeting deleted successfully.' });
});

// Regenerate MOM with custom instruction / language via Ollama
app.post('/api/meetings/:id/regenerate', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { targetLanguage = 'en', customInstruction } = req.body;

  const meeting = db.getMeetingById(id);
  if (!meeting) {
    res.status(404).json({ success: false, error: 'Meeting not found.' });
    return;
  }

  const transcriptText = meeting.transcript?.fullText;
  if (!transcriptText) {
    res.status(400).json({ success: false, error: 'Meeting has no transcript to regenerate from.' });
    return;
  }

  try {
    const { mom } = await generateMinutesOfMeeting({
      transcriptText,
      meetingTitle: meeting.title,
      targetLanguage,
      customInstruction,
    });

    meeting.mom = mom;
    meeting.targetLanguage = targetLanguage;
    db.updateMeeting(meeting);

    res.json({ success: true, meeting });
  } catch (err: any) {
    console.error('[INGRAIN MEET AI] Error regenerating MOM:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to regenerate MOM' });
  }
});

// Upload meeting audio or video file (Whisper STT -> Ollama MOM)
app.post('/api/meetings/upload', upload.single('recording'), async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ success: false, error: 'No audio or video file was provided.' });
    return;
  }

  if (file.size === 0) {
    res.status(400).json({ success: false, error: 'Uploaded recording is empty (0 bytes).' });
    return;
  }

  const meetingTitle = req.body.title?.trim() || path.parse(file.originalname).name || 'Ingrain Project Coordination';
  const targetLanguage = req.body.targetLanguage || 'en';
  const meetingId = 'meet-' + Date.now().toString(36);

  try {
    // 1. Transcribe with Whisper
    const stt = await transcribeAudio({
      filePath: file.path,
      originalFileName: file.originalname,
      fileMimeType: file.mimetype,
      targetLanguage,
    });

    // 2. Generate MOM with Ollama
    const momResult = await generateMinutesOfMeeting({
      transcriptText: stt.transcriptText,
      meetingTitle,
      targetLanguage,
    });

    const newMeeting: MeetingRecord = {
      id: meetingId,
      title: meetingTitle,
      createdAt: new Date().toISOString(),
      date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: momResult.mom.duration || '25 mins',
      sourceType: 'upload',
      originalFileName: file.originalname,
      fileMimeType: file.mimetype,
      fileSize: file.size,
      filePath: file.path,
      status: 'ready',
      detectedLanguage: stt.detectedLanguage,
      targetLanguage,
      transcript: {
        fullText: stt.transcriptText,
        segments: stt.segments,
      },
      mom: momResult.mom,
    };

    db.insertMeeting(newMeeting);
    res.json({ success: true, meetingId, meeting: newMeeting });
  } catch (err: any) {
    console.error('[INGRAIN MEET AI] Error processing upload:', err);
    res.status(500).json({ success: false, error: err.message || 'Error processing audio file with Whisper/Ollama' });
  }
});

// Live microphone recording upload (Whisper STT -> Ollama MOM)
app.post('/api/meetings/live', upload.single('recording'), async (req: Request, res: Response) => {
  const file = req.file;
  const { title, duration, targetLanguage = 'en', participantConsent } = req.body;

  if (participantConsent !== 'true' && participantConsent !== true) {
    res.status(400).json({ success: false, error: 'Participant consent confirmation is required before recording.' });
    return;
  }

  if (!file || file.size === 0) {
    res.status(400).json({ success: false, error: 'Recorded audio data is empty. Verify microphone capture.' });
    return;
  }

  const meetingTitle = title?.trim() || 'Ingrain Live Architectural Session';
  const meetingId = 'meet-live-' + Date.now().toString(36);

  try {
    // 1. Transcribe live audio with Whisper
    const stt = await transcribeAudio({
      filePath: file.path,
      originalFileName: 'live_mic_recording.webm',
      fileMimeType: file.mimetype || 'audio/webm',
      targetLanguage,
    });

    // 2. Generate MOM with Ollama
    const momResult = await generateMinutesOfMeeting({
      transcriptText: stt.transcriptText,
      meetingTitle,
      targetLanguage,
    });

    const newMeeting: MeetingRecord = {
      id: meetingId,
      title: meetingTitle,
      createdAt: new Date().toISOString(),
      date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: duration || momResult.mom.duration || '15 mins',
      sourceType: 'live_recording',
      originalFileName: 'live_mic_recording.webm',
      fileMimeType: file.mimetype || 'audio/webm',
      fileSize: file.size,
      filePath: file.path,
      status: 'ready',
      detectedLanguage: stt.detectedLanguage,
      targetLanguage,
      transcript: {
        fullText: stt.transcriptText,
        segments: stt.segments,
      },
      mom: momResult.mom,
    };

    db.insertMeeting(newMeeting);
    res.json({ success: true, meetingId, meeting: newMeeting });
  } catch (err: any) {
    console.error('[INGRAIN MEET AI] Error processing live recording:', err);
    res.status(500).json({ success: false, error: err.message || 'Error transcribing live recording' });
  }
});

// Process pasted text transcript or preset
app.post('/api/meetings/process-transcript', async (req: Request, res: Response) => {
  const { title, transcriptText, targetLanguage = 'en' } = req.body;
  if (!transcriptText || !transcriptText.trim()) {
    res.status(400).json({ success: false, error: 'Transcript text is required' });
    return;
  }

  const meetingTitle = title?.trim() || 'Ingrain Architectural Coordination';
  const meetingId = 'meet-' + Date.now().toString(36);

  try {
    const momResult = await generateMinutesOfMeeting({
      transcriptText,
      meetingTitle,
      targetLanguage,
    });

    const record: MeetingRecord = {
      id: meetingId,
      title: meetingTitle,
      createdAt: new Date().toISOString(),
      date: momResult.mom.date || new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: momResult.mom.duration || '30 mins',
      sourceType: 'upload',
      status: 'ready',
      detectedLanguage: momResult.mom.detectedLanguage || 'Multilingual',
      targetLanguage,
      transcript: { fullText: transcriptText },
      mom: momResult.mom,
    };

    db.insertMeeting(record);
    res.json({ success: true, meeting: record });
  } catch (err: any) {
    console.error('[INGRAIN MEET AI] Error processing transcript:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to generate MOM' });
  }
});

// Parse meeting URL for platform badges and validation
app.post('/api/bot/parse-url', (req: Request, res: Response) => {
  const { url } = req.body;
  const parsed = parseMeetingUrl(url || '');
  res.json({ success: true, ...parsed });
});

// Dispatch Meeting Bot (Google Meet / Teams / Zoom)
app.post('/api/bot/join', async (req: Request, res: Response) => {
  const { meetingUrl, meetingTitle, botName, passcode, targetLanguage = 'en', participantConsent } = req.body;

  try {
    const session = await dispatchMeetingBot({
      meetingUrl,
      meetingTitle,
      botName,
      passcode,
      targetLanguage,
      participantConsent: Boolean(participantConsent),
    });

    res.json({
      success: true,
      session,
      message: `Bot dispatched as "${session.botName}" to ${session.platform.toUpperCase()}.`,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Stop Meeting Bot and generate MOM
app.post('/api/bot/:id/stop', async (req: Request, res: Response) => {
  try {
    const result = await stopMeetingBot(req.params.id);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get Bot Session Status
app.get('/api/bot/:id/status', (req: Request, res: Response) => {
  const session = db.getBotSession(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, error: 'Bot session not found.' });
    return;
  }
  res.json({ success: true, session });
});

// Get Active Bot Session
app.get('/api/bot/active', (_req: Request, res: Response) => {
  const activeSession = db.getActiveBotSession();
  res.json({ success: true, activeSession });
});

// Export Word (.docx)
app.get('/api/meetings/:id/export/docx', async (req: Request, res: Response) => {
  const { id } = req.params;
  const meeting = db.getMeetingById(id);
  if (!meeting || !meeting.mom) {
    res.status(404).send('Meeting or MOM not found.');
    return;
  }

  try {
    const buffer = await generateDocxBuffer(meeting.mom);
    const sanitizedTitle = (meeting.mom.meetingTitle || 'Meeting_MOM').replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="Ingrain_MOM_${sanitizedTitle}.docx"`);
    res.send(buffer);
  } catch (err) {
    console.error('Error generating DOCX:', err);
    res.status(500).send('Error generating DOCX document');
  }
});

// Explicit 404 handler for unmatched API routes to prevent falling into Vite SPA index.html
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: `API route ${req.method} ${req.originalUrl} not found`,
  });
});

// Dedicated Express error handler for API routes
app.use((err: any, req: Request, res: Response, next: any) => {
  if (req.originalUrl.startsWith('/api/')) {
    console.error(`[INGRAIN MEET AI] Server error on ${req.method} ${req.originalUrl}:`, err);
    if (!res.headersSent) {
      res.status(err.status || 500).json({
        success: false,
        error: err.message || 'Server error occurred while processing API request',
      });
    }
    return;
  }
  next(err);
});

// Vite middleware in dev or static files in production
async function startServer() {
  const isHmrDisabled = process.env.DISABLE_HMR === 'true';

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isHmrDisabled ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  server.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`[INGRAIN MEET AI] Self-hosted server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[INGRAIN MEET AI] Failed to start server:', err);
});
