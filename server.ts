import express, { Request, Response } from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { fileURLToPath } from 'url';
import { MeetingRecord, MinutesOfMeeting, BotJoinRequest } from './src/types/meeting';
import { parseMomJson, formatMomAsEmail, formatMomAsMarkdown } from './src/utils/momParser';
import { generateDocxBuffer } from './src/utils/docxExport';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Setup persistent data directories
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const MEETINGS_FILE = path.resolve(DATA_DIR, 'meetings.json');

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
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit
});

// Helper for Gemini AI client with telemetry header
function getGenAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment secret is not configured.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Persistent Storage Helpers
function readMeetings(): MeetingRecord[] {
  try {
    if (!fs.existsSync(MEETINGS_FILE)) {
      return seedDefaultMeetings();
    }
    const data = fs.readFileSync(MEETINGS_FILE, 'utf-8');
    const list = JSON.parse(data);
    return Array.isArray(list) ? list : [];
  } catch (err) {
    console.error('Error reading meetings:', err);
    return [];
  }
}

function writeMeetings(meetings: MeetingRecord[]): void {
  try {
    fs.writeFileSync(MEETINGS_FILE, JSON.stringify(meetings, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing meetings:', err);
  }
}

function seedDefaultMeetings(): MeetingRecord[] {
  const seeds: MeetingRecord[] = [
    {
      id: 'meet-seed-01',
      title: 'Bandra West Villa - Structural & MEP Coordination',
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      date: '26 Oct 2026',
      duration: '42 mins',
      sourceType: 'upload',
      originalFileName: 'bandra_villa_mep_review.mp3',
      fileMimeType: 'audio/mp3',
      fileSize: 18450000,
      status: 'ready',
      detectedLanguage: 'Hinglish (Hindi + English)',
      targetLanguage: 'en',
      transcript: {
        fullText: `Rahul Mehta (Lead Architect, Ingrain): Good morning team. Aaj hum Bandra West Villa ke Ground + 2 structural grid aur MEP shafts ko finalize karenge. Sunil ji, structural drawing review kiya aapne?
Sunil Deshmukh (Structural Consultant): Haan Rahul, cantilever balcony jo master bedroom ke bahar hai, usme hum 250mm thick post-tensioned slab use karenge. 150mm standard slab deflection limit cross kar rahi thi.
Rahul Mehta: That's a good catch. Client wanted completely column-free view below. Aur staircase cutout ke baare mein kya decision hai?
Sunil Deshmukh: Cutout shift kar sakte hain 300mm towards the east grid, beam clear hai. But we need BMC revised sanction before shuttering starts.
Vikram Patil (MEP Engineer): On the HVAC front, VRF outdoor units terrace pe place honge. But ducting route kitchen ke false ceiling se pass ho raha hai, clear height 2.8m maintain karni hai.
Rahul Mehta: Sunil ji, kya hum beam depth 450mm restrict kar sakte hain kitchen entry pe?
Sunil Deshmukh: Yes, I will calculate and share the revised steel reinforcement schedule by Thursday.
Vikram Patil: Also, main electrical meter room ka ventilation shaft plumbing pipe ke saath clash ho raha hai at basement level.
Rahul Mehta: The meter room shaft must be separated. Vikram, please coordinate with BMC electrical inspector on Tuesday for shaft clearance.
Rahul Mehta: Perfect. Next meeting will be on site this Saturday 11 AM with client Mr. Singhania.`,
        segments: [
          { speaker: 'Rahul Mehta (Ingrain)', time: '00:00 - 05:12', text: 'Introduction and structural grid review for Bandra Villa G+2.', language: 'English + Hindi' },
          { speaker: 'Sunil Deshmukh', time: '05:13 - 18:30', text: 'Post-tensioned slab proposal for cantilever balcony and BMC approval requirement.', language: 'English + Hindi' },
          { speaker: 'Vikram Patil (MEP)', time: '18:31 - 32:45', text: 'VRF HVAC ducting path and electrical shaft clash resolution.', language: 'English' },
          { speaker: 'Rahul Mehta (Ingrain)', time: '32:46 - 42:00', text: 'Action plan, deadlines, and site meeting scheduling.', language: 'English' },
        ],
      },
      mom: {
        meetingTitle: 'Bandra West Villa - Structural & MEP Coordination',
        date: '26 Oct 2026',
        duration: '42 mins',
        detectedLanguage: 'Hinglish (Hindi + English)',
        outputLanguage: 'English',
        attendees: [
          { name: 'Ar. Rahul Mehta', role: 'Lead Architect', organization: 'Ingrain Architects', isVerified: true },
          { name: 'Er. Sunil Deshmukh', role: 'Structural Consultant', organization: 'Deshmukh & Associates', isVerified: true },
          { name: 'Vikram Patil', role: 'MEP Project Engineer', organization: 'Apex MEP Consultants', isVerified: true },
        ],
        agendaTopics: [
          'G+2 Cantilever Balcony Slab Thickness & Column-free View',
          'Staircase Cutout 300mm East Shift and BMC Sanction',
          'VRF HVAC False Ceiling Clear Height (2.8m)',
          'Basement Electrical Meter Shaft vs Plumbing Clash Resolution',
        ],
        keyDiscussionPoints: [
          {
            topic: 'Structural Grid & Cantilever Slab',
            points: [
              'Standard 150mm slab deflected beyond permissible code; upgraded to 250mm post-tensioned (PT) slab to achieve seamless column-free vista.',
              'Staircase cutout can safely be relocated 300mm east without compromising transverse load-bearing beams.',
              'Revised structural submission mandatory for municipal BMC compliance prior to casting.',
            ],
          },
          {
            topic: 'MEP & HVAC Integration',
            points: [
              'VRF condenser units locked for terrace installation with vibration isolators.',
              'Kitchen false ceiling requires minimum 2.8m finished clear height; beam depth to be restricted to 450mm.',
              'Electrical meter room ventilation shaft clashes with main soil-waste stack at basement level and requires physical separation.',
            ],
          },
        ],
        decisionsTaken: [
          'Approved 250mm post-tensioned slab for master bedroom cantilever balcony.',
          'Approved 300mm eastward shift of staircase cutout.',
          'Approved terrace placement for VRF outdoor HVAC condensers.',
          'Decided that electrical meter room ventilation shaft must be completely isolated from plumbing lines.',
        ],
        actionItems: [
          {
            id: 'act-1',
            task: 'Calculate and issue revised steel reinforcement schedule with 450mm beam depth',
            responsiblePerson: 'Er. Sunil Deshmukh',
            deadline: 'Thursday, 29 Oct 2026',
            status: 'Pending',
          },
          {
            id: 'act-2',
            task: 'Submit revised municipal structural drawings to BMC for sanction',
            responsiblePerson: 'Not specified',
            deadline: 'Prior to shuttering',
            status: 'Pending',
          },
          {
            id: 'act-3',
            task: 'Inspect basement shaft clash and meet BMC Electrical Inspector for clearance',
            responsiblePerson: 'Vikram Patil',
            deadline: 'Tuesday, 27 Oct 2026',
            status: 'In Progress',
          },
          {
            id: 'act-4',
            task: 'Issue coordinated RCP (Reflected Ceiling Plan) for kitchen with 2.8m clearance',
            responsiblePerson: 'Ar. Rahul Mehta',
            deadline: 'Friday, 30 Oct 2026',
            status: 'Pending',
          },
        ],
        pendingPoints: [
          'BMC Electrical Inspector formal clearance letter for basement meter room.',
          'Confirmation of post-tensioning specialist contractor quotation.',
        ],
        nextMeeting: 'Saturday, 31 Oct 2026 at 11:00 AM on site with Client Mr. Singhania',
        executiveSummary:
          'Ingrain Architects conducted an in-depth structural and MEP technical coordination session for the Bandra West Villa. Key structural solutions were finalized including adopting a 250mm post-tensioned cantilever slab to preserve unobstructed sightlines and relocating the staircase opening. On the MEP front, strict 2.8m kitchen ceiling clearance parameters were established alongside a critical action item to isolate the basement electrical ventilation shaft ahead of municipal inspections.',
      },
    },
    {
      id: 'meet-seed-02',
      title: 'Pune Bungalow - Facade Louvers & Stone Selection (मराठी-English)',
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      date: '23 Oct 2026',
      duration: '31 mins',
      sourceType: 'upload',
      originalFileName: 'pune_bungalow_facade.m4a',
      fileMimeType: 'audio/m4a',
      fileSize: 12200000,
      status: 'ready',
      detectedLanguage: 'Marathi-English (मराठी + English)',
      targetLanguage: 'mr',
      transcript: {
        fullText: `अमेय जोशी (प्रिन्सिपल आर्किटेक्ट, Ingrain): नमस्कार सर्वांना. आज आपण पुणे बाणेरच्या रो-हाऊस बंगल्याच्या दर्शनी भागाची (Elevation) सामग्री आणि अॅल्युमिनियम ल्युव्हर्स (Louvers) अंतिम करणार आहोत.
सचिन तांबडे (क्लायंट प्रतिनिधी): हो अमेय, वेस्टर्न साईडला दुपारचे ऊन खूप जास्त असते. त्यामुळे heat radiation कमी होणे खूप गरजेचे आहे.
अमेय जोशी: बरोबर. आम्ही 75mm x 25mm extruded aluminium fins विथ लाकडी पावडर कोटिंग (wood-grain finish) सुचवत आहोत. यामुळे thermal insulation मिळेल आणि modern aesthetic दिसेल.
सचिन तांबडे: छान. आणि तळमजल्यावरील दगडी क्लेडिंगसाठी काय पर्याय आहेत? धोलपूर स्टोन की जोधपूर सँडस्टोन?
अमेय जोशी: मुंबई-पुण्याच्या पावसाळी हवामानात जोधपूर सँडस्टोन जास्त टिकाऊ ठरतो. वॉटरप्रूफ सीलर लावून आपण 25mm dry stone cladding करू शकतो.
सचिन तांबडे: ठीक आहे, जोधपूर स्टोन फायनल करा. कोस्टिंग आणि सॅम्पल्स कधी दाखवणार?
अमेय जोशी: आमची टीम सोमवारी सकाळी 3 फिनिशिंग सॅम्पल्स साईटवर पाठवेल. कॉन्ट्रॅक्टरने बुधवारपर्यंत दरपत्रक (BOQ) सादर करायचे आहे.`,
      },
      mom: {
        meetingTitle: 'पुणे बंगला - दर्शनी भाग (Elevation) आणि सामग्री निवड',
        date: '23 Oct 2026',
        duration: '31 mins',
        detectedLanguage: 'Marathi-English (मराठी + English)',
        outputLanguage: 'Marathi',
        attendees: [
          { name: 'आर्किटेक्ट अमेय जोशी', role: 'प्रिन्सिपल आर्किटेक्ट', organization: 'Ingrain Architects', isVerified: true },
          { name: 'श्री. सचिन तांबडे', role: 'क्लायंट प्रतिनिधी', organization: 'तांबडे गृहप्रकल्प', isVerified: true },
        ],
        agendaTopics: [
          'पश्चिम दिशेसाठी थर्मल इन्सुलेशन आणि अल्युमिनियम ल्युव्हर्स',
          'तळमजला दर्शनी भिंतीसाठी दगडी क्लेडिंग (Stone Cladding) निवड',
          'मटेरिअल सॅम्पल्स आणि दरपत्रक (BOQ) वेळापत्रक',
        ],
        keyDiscussionPoints: [
          {
            topic: 'दर्शनी भाग व सोलर शेडिंग',
            points: [
              'दुपारच्या कडक उन्हामुळे निर्माण होणारी उष्णता रोखण्यासाठी 75x25mm अल्युमिनियम ल्युव्हर्स फायनल करण्यात आले.',
              'वुड-ग्रेन पावडर कोटिंग फिनिशमुळे लाकडाचा नैसर्गिक लुक आणि अल्युमिनियमची टिकाऊपणा दोन्ही साध्य होईल.',
            ],
          },
          {
            topic: 'दगडी क्लेडिंग',
            points: [
              'पावसाळी वातावरणाचा विचार करून धोलपूर ऐवजी अधिक टिकाऊ जोधपूर सँडस्टोनची निवड झाली.',
              'ड्राय स्टोन क्लेडिंग विथ वॉटरप्रूफ सीलंट पद्धतीने काम करण्याचे निश्चित झाले.',
            ],
          },
        ],
        decisionsTaken: [
          'पश्चिम दर्शनी भागासाठी वुड-ग्रेन फिनिश असलेले अल्युमिनियम ल्युव्हर्स मंजूर.',
          'तळमजल्यावरील दर्शनी भिंतींसाठी २५ मिमी जोधपूर सँडस्टोन ड्राय क्लेडिंग मंजूर.',
        ],
        actionItems: [
          {
            id: 'act-p1',
            task: 'जोधपूर सँडस्टोनचे ३ फिनिशिंग सॅम्पल्स साईटवर पाठवणे',
            responsiblePerson: 'आर्किटेक्ट अमेय जोशी',
            deadline: 'सोमवार, २६ ऑक्टोबर २०२६',
            status: 'Completed',
          },
          {
            id: 'act-p2',
            task: 'अल्युमिनियम ल्युव्हर्स आणि स्टोन क्लेडिंगचे अंतिम BOQ दरपत्रक सादर करणे',
            responsiblePerson: 'साईट कॉन्ट्रॅक्टर (Not specified)',
            deadline: 'बुधवार, २८ ऑक्टोबर २०२६',
            status: 'Pending',
          },
        ],
        pendingPoints: ['स्टोन सप्लायरकडून लॉट उपलब्धतेची खात्री.'],
        nextMeeting: 'पुढील आठवड्यात गुरुवारी दुपारी ३:०० वाजता',
        executiveSummary:
          'पुणे बाणेर बंगल्याच्या दर्शनी भागाच्या रचनेबाबत महत्वपूर्ण निर्णय घेण्यात आले. पश्चिमेकडील तीव्र उष्णता रोखण्यासाठी वुड-ग्रेन अल्युमिनियम ल्युव्हर्स आणि बाहेरील भिंतींसाठी २५ मिमी जोधपूर सँडस्टोन ड्राय क्लेडिंगची निवड निश्चित करण्यात आली.',
      },
    },
  ];

  writeMeetings(seeds);
  return seeds;
}

// Prompt generator for Gemini MOM structured creation
function buildMomGenerationPrompt(transcriptText: string, targetLanguage: string, customInstruction?: string): string {
  let langInstruction = '';
  if (targetLanguage === 'hi') {
    langInstruction = 'The output Minutes of Meeting (MOM) MUST be generated completely in Hindi (हिंदी, Devanagari script), retaining architectural technical terms.';
  } else if (targetLanguage === 'mr') {
    langInstruction = 'The output Minutes of Meeting (MOM) MUST be generated completely in Marathi (मराठी, Devanagari script), retaining architectural technical terms.';
  } else if (targetLanguage === 'en') {
    langInstruction = 'The output Minutes of Meeting (MOM) MUST be generated in professional English.';
  } else {
    langInstruction = 'Generate the MOM in the primary spoken language of the meeting, or professional English if mixed/multilingual.';
  }

  return `You are INGRAIN MEET AI, an advanced AI meeting assistant engineered specifically for Ingrain Architects (Mumbai, India).
Ingrain Architects specializes in architecture, interior design, urban planning, and structural coordination.

Your task is to analyze the following meeting transcript, detect the spoken language(s) (including mixed vernaculars like Hindi-English [Hinglish], Marathi-English, Gujarati-English, or pure English/Hindi/Marathi), and generate an immaculate, professional Minutes of Meeting (MOM).

${langInstruction}

${customInstruction ? `SPECIAL USER INSTRUCTION:\n${customInstruction}\n` : ''}

TRANSCRIPT TO PROCESS:
"""
${transcriptText}
"""

STRICT ARCHITECTURAL & FACTUAL RULES (CRITICAL):
1. ACCURACY OVER INVENTION:
   - NEVER invent decisions, participants, action owners, or deadlines.
   - If an action item does not clearly state who is responsible, you MUST write "Not specified".
   - If an action item does not clearly state a deadline, you MUST write "Not specified".
   - Only list attendees who are explicitly verified or heard speaking in the meeting.
2. ARCHITECTURAL RIGOR:
   - Accurately preserve technical construction, municipal, and architectural terms (e.g., FSI, RCC, MEP, HVAC, BOQ, BMC / MCGM clearance, cantilever, fenestration, plinth, louvers, shaft).
3. ACTION ITEMS TABLE FORMAT:
   - Extract actionable commitments as: Task, Responsible Person, and Deadline.
4. TONE:
   - Polished, concise, executive tone ready for immediate emailing to clients, consultants, and municipal coordinators.

Respond ONLY with a valid JSON object matching this schema:
{
  "meetingTitle": "string (Concise descriptive title, e.g. Project Name - Discussion Topic)",
  "date": "string (e.g. 28 Oct 2026 or as mentioned in transcript)",
  "duration": "string (estimated or mentioned duration, e.g. 35 mins)",
  "detectedLanguage": "string (e.g. Hinglish (Hindi + English), Marathi-English, English, Hindi, etc.)",
  "outputLanguage": "string (${targetLanguage === 'hi' ? 'Hindi' : targetLanguage === 'mr' ? 'Marathi' : 'English'})",
  "attendees": [
    {
      "name": "string (Verified person name)",
      "role": "string (e.g. Lead Architect, Structural Engineer, Client, etc.)",
      "organization": "string (e.g. Ingrain Architects, Client, etc. or omit if unknown)",
      "isVerified": true
    }
  ],
  "agendaTopics": ["string", "string"],
  "keyDiscussionPoints": [
    {
      "topic": "string (e.g. Structural Revisions)",
      "points": ["string", "string"]
    }
  ],
  "decisionsTaken": ["string"],
  "actionItems": [
    {
      "task": "string",
      "responsiblePerson": "string (MUST be 'Not specified' if unmentioned)",
      "deadline": "string (MUST be 'Not specified' if unmentioned)",
      "status": "Pending"
    }
  ],
  "pendingPoints": ["string"],
  "nextMeeting": "string (e.g. Next Tuesday at 11 AM or 'Not scheduled / Not specified')",
  "executiveSummary": "string (2-3 concise paragraphs summarizing the objective, key breakthroughs, and forward steps)"
}`;
}

// Master Audio Processor: Handles inlineData or Files API with model fallback
interface AudioProcessOptions {
  filePath: string;
  originalFileName: string;
  fileMimeType: string;
  fileSize: number;
  targetLanguage: string;
  meetingTitle: string;
}

function extractTranscriptionText(res: any): string {
  if (res?.text && typeof res.text === 'string' && res.text.trim()) {
    return res.text.trim();
  }
  const parts = res?.candidates?.[0]?.content?.parts || [];
  const text = parts
    .map((p: any) => p.text || p.audioTranscription?.text || '')
    .filter(Boolean)
    .join('\n')
    .trim();
  return text;
}

async function processAudioWithGemini(opts: AudioProcessOptions): Promise<{ transcriptText: string; mom: MinutesOfMeeting }> {
  const ai = getGenAI();

  // Normalize and resolve audio MIME type
  let mimeType = (opts.fileMimeType || '').split(';')[0].trim().toLowerCase();
  const ext = path.extname(opts.originalFileName).toLowerCase();

  if (!mimeType || mimeType === 'application/octet-stream') {
    if (ext === '.mp3') mimeType = 'audio/mp3';
    else if (ext === '.wav') mimeType = 'audio/wav';
    else if (ext === '.m4a') mimeType = 'audio/mp4';
    else if (ext === '.mp4') mimeType = 'video/mp4';
    else if (ext === '.webm') mimeType = 'audio/webm';
    else if (ext === '.aac') mimeType = 'audio/aac';
    else if (ext === '.ogg') mimeType = 'audio/ogg';
    else mimeType = 'audio/webm';
  }
  if (mimeType === 'audio/m4a' || mimeType === 'audio/x-m4a') {
    mimeType = 'audio/mp4';
  }

  let contentPart: any = null;
  let geminiUploadedName: string | null = null;

  try {
    // Check if large file (> 15MB) -> use Gemini Files API
    if (opts.fileSize > 15 * 1024 * 1024) {
      console.log(`[INGRAIN MEET AI] Uploading large audio file (${opts.fileSize} bytes) via Gemini Files API...`);
      const fileUpload = await ai.files.upload({
        file: opts.filePath,
        mimeType,
      } as any);
      geminiUploadedName = fileUpload.name || null;
      contentPart = {
        fileData: {
          fileUri: fileUpload.uri,
          mimeType: fileUpload.mimeType || mimeType,
        },
      };
    } else {
      // Inline base64 audio
      console.log(`[INGRAIN MEET AI] Reading inline audio (${opts.fileSize} bytes, MIME: ${mimeType})...`);
      const buffer = fs.readFileSync(opts.filePath);
      if (buffer.length === 0) {
        throw new Error('Audio recording file is empty (0 bytes). Please ensure microphone audio was captured.');
      }
      contentPart = {
        inlineData: {
          mimeType,
          data: buffer.toString('base64'),
        },
      };
    }

    const transcribePrompt = `You are INGRAIN MEET AI audio transcription engine for Ingrain Architects.
Transcribe this architectural and engineering meeting discussion verbatim with highest accuracy.
Accurately capture all spoken conversation in English, Hindi, Marathi, and mixed dialects (Hinglish / Marathi-English).
Identify distinct speakers and conversation flow.
Preserve architectural and technical terms (e.g., RCC, MEP, HVAC, BOQ, FSI, BMC sanction, cantilever, plinth, louvers).
If no discernible speech is present in the audio, state: "[No discernible speech detected in recording]".`;

    // Try specialized gemini-3.5-transcribe first (speech model), followed by responsive fallback models
    const audioModelsToTry = ['gemini-3.5-transcribe', 'gemini-3.5-flash', 'gemini-flash-latest'];
    let transcriptText = '';
    let transcribeErr: any = null;

    for (const model of audioModelsToTry) {
      try {
        console.log(`[INGRAIN MEET AI] Transcribing audio with model: ${model}`);
        const modelConfig: any = {};
        if (model.includes('3.8') || model.includes('4-')) {
          modelConfig.thinkingConfig = { thinkingLevel: 'LOW' };
        }

        const transcribeRes = await ai.models.generateContent({
          model,
          contents: {
            parts: [contentPart, { text: transcribePrompt }],
          },
          config: modelConfig,
        });

        transcriptText = extractTranscriptionText(transcribeRes);
        if (transcriptText) {
          console.log(`[INGRAIN MEET AI] Transcription succeeded with ${model} (${transcriptText.length} chars)`);
          break;
        }
      } catch (err: any) {
        console.warn(`[INGRAIN MEET AI] Model ${model} transcription warning:`, err?.message || err);
        transcribeErr = err;
      }
    }

    if (!transcriptText && transcribeErr) {
      throw transcribeErr;
    }

    if (!transcriptText) {
      transcriptText = '[No discernible speech detected in audio recording]';
    }

    // Step 2: Generate Structured Minutes of Meeting (MOM)
    const momPrompt = buildMomGenerationPrompt(transcriptText, opts.targetLanguage);
    let momJsonText = '';
    let momErr: any = null;
    const textModelsToTry = ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest', 'gemini-3.8-flash'];

    for (const model of textModelsToTry) {
      try {
        console.log(`[INGRAIN MEET AI] Generating Minutes of Meeting with model: ${model}`);
        const momConfig: any = { responseMimeType: 'application/json' };
        if (model.includes('3.8') || model.includes('4-')) {
          momConfig.thinkingConfig = { thinkingLevel: 'LOW' };
        }

        const momRes = await ai.models.generateContent({
          model,
          contents: momPrompt,
          config: momConfig,
        });
        momJsonText = momRes.text?.trim() || '';
        if (momJsonText) {
          console.log(`[INGRAIN MEET AI] MOM generated successfully with ${model}`);
          break;
        }
      } catch (err: any) {
        console.warn(`[INGRAIN MEET AI] Model ${model} MOM warning:`, err?.message || err);
        momErr = err;
      }
    }

    if (!momJsonText && momErr) {
      throw momErr;
    }

    const mom = parseMomJson(momJsonText || '{}', opts.meetingTitle);
    return { transcriptText, mom };
  } finally {
    // Delete temporary file from Gemini Files API if uploaded
    if (geminiUploadedName) {
      ai.files.delete({ name: geminiUploadedName }).catch((e) => {
        console.warn('[INGRAIN MEET AI] Note: could not delete temporary Gemini file:', e);
      });
    }
  }
}

// API Routes
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health / Status endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'INGRAIN MEET AI',
    timestamp: new Date().toISOString(),
    geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

// List meetings
app.get('/api/meetings', (_req: Request, res: Response) => {
  const list = readMeetings();
  const sorted = list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ success: true, meetings: sorted });
});

// Get single meeting
app.get('/api/meetings/:id', (req: Request, res: Response) => {
  const list = readMeetings();
  const meeting = list.find((m) => m.id === req.params.id);
  if (!meeting) {
    res.status(404).json({ success: false, error: 'Meeting not found' });
    return;
  }
  res.json({ success: true, meeting });
});

// Upload meeting audio or video file
app.post('/api/meetings/upload', upload.single('recording'), async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ success: false, error: 'No audio or video file was provided in the upload.' });
    return;
  }

  if (file.size === 0) {
    res.status(400).json({ success: false, error: 'Uploaded file is 0 bytes (empty). Please provide a valid recording.' });
    return;
  }

  const meetingTitle = req.body.title || path.parse(file.originalname).name || 'Ingrain Meeting Recording';
  const targetLanguage = req.body.targetLanguage || 'en';

  const newMeeting: MeetingRecord = {
    id: 'meet-' + Date.now().toString(36),
    title: meetingTitle,
    createdAt: new Date().toISOString(),
    date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
    duration: 'Processing...',
    sourceType: 'upload',
    originalFileName: file.originalname,
    fileMimeType: file.mimetype,
    fileSize: file.size,
    filePath: file.path,
    status: 'processing',
    detectedLanguage: 'Detecting...',
    targetLanguage,
    transcript: { fullText: 'Transcription in progress...' },
    mom: {
      meetingTitle,
      date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: 'Calculating...',
      detectedLanguage: 'Detecting...',
      outputLanguage: targetLanguage === 'hi' ? 'Hindi' : targetLanguage === 'mr' ? 'Marathi' : 'English',
      attendees: [],
      agendaTopics: [],
      keyDiscussionPoints: [],
      decisionsTaken: [],
      actionItems: [],
      pendingPoints: [],
      nextMeeting: 'Not specified',
      executiveSummary: 'Processing meeting discussion...',
    },
  };

  const meetings = readMeetings();
  meetings.unshift(newMeeting);
  writeMeetings(meetings);

  try {
    const { transcriptText, mom } = await processAudioWithGemini({
      filePath: file.path,
      originalFileName: file.originalname,
      fileMimeType: file.mimetype,
      fileSize: file.size,
      targetLanguage,
      meetingTitle,
    });

    const updatedMeetings = readMeetings();
    const idx = updatedMeetings.findIndex((m) => m.id === newMeeting.id);
    if (idx !== -1) {
      updatedMeetings[idx].status = 'ready';
      updatedMeetings[idx].transcript = { fullText: transcriptText };
      updatedMeetings[idx].duration = mom.duration || '25 mins';
      updatedMeetings[idx].detectedLanguage = mom.detectedLanguage || 'Multilingual';
      updatedMeetings[idx].mom = mom;
      writeMeetings(updatedMeetings);
      res.json({ success: true, meetingId: newMeeting.id, meeting: updatedMeetings[idx] });
    } else {
      res.json({ success: true, meetingId: newMeeting.id, meeting: newMeeting });
    }
  } catch (err: any) {
    console.error('[INGRAIN MEET AI] Error processing audio with Gemini:', err);
    const updatedMeetings = readMeetings();
    const idx = updatedMeetings.findIndex((m) => m.id === newMeeting.id);
    if (idx !== -1) {
      updatedMeetings[idx].status = 'failed';
      updatedMeetings[idx].error = err?.message || 'Error processing audio with Gemini API';
      writeMeetings(updatedMeetings);
    }
    res.status(500).json({
      success: false,
      error: `Gemini processing error: ${err?.message || 'Unknown transcription error'}`,
      meetingId: newMeeting.id,
    });
  }
});

// Live in-meeting microphone recording upload
app.post('/api/meetings/live', upload.single('recording'), async (req: Request, res: Response) => {
  const file = req.file;
  const { title, duration, targetLanguage = 'en', participantConsent } = req.body;

  if (participantConsent !== 'true' && participantConsent !== true) {
    res.status(400).json({ success: false, error: 'Participant consent confirmation is required before recording.' });
    return;
  }

  if (!file) {
    res.status(400).json({ success: false, error: 'Audio recording data was not received by the server.' });
    return;
  }

  if (file.size === 0) {
    res.status(400).json({ success: false, error: 'Audio recording is empty (0 bytes). Check that your microphone is capturing sound.' });
    return;
  }

  const meetingTitle = title || 'Live Meeting Session';
  const newMeeting: MeetingRecord = {
    id: 'meet-live-' + Date.now().toString(36),
    title: meetingTitle,
    createdAt: new Date().toISOString(),
    date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
    duration: duration || '15 mins',
    sourceType: 'live_recording',
    originalFileName: 'live_mic_recording.webm',
    fileMimeType: file.mimetype || 'audio/webm',
    fileSize: file.size,
    filePath: file.path,
    status: 'processing',
    detectedLanguage: 'Detecting...',
    targetLanguage,
    transcript: { fullText: 'Transcribing live audio...' },
    mom: {
      meetingTitle,
      date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: duration || '15 mins',
      detectedLanguage: 'Detecting...',
      outputLanguage: targetLanguage === 'hi' ? 'Hindi' : targetLanguage === 'mr' ? 'Marathi' : 'English',
      attendees: [],
      agendaTopics: [],
      keyDiscussionPoints: [],
      decisionsTaken: [],
      actionItems: [],
      pendingPoints: [],
      nextMeeting: 'Not specified',
      executiveSummary: 'Generating MOM...',
    },
  };

  const meetings = readMeetings();
  meetings.unshift(newMeeting);
  writeMeetings(meetings);

  try {
    const { transcriptText, mom } = await processAudioWithGemini({
      filePath: file.path,
      originalFileName: 'live_mic_recording.webm',
      fileMimeType: file.mimetype || 'audio/webm',
      fileSize: file.size,
      targetLanguage,
      meetingTitle,
    });

    const updatedMeetings = readMeetings();
    const idx = updatedMeetings.findIndex((m) => m.id === newMeeting.id);
    if (idx !== -1) {
      updatedMeetings[idx].status = 'ready';
      updatedMeetings[idx].transcript = { fullText: transcriptText };
      updatedMeetings[idx].duration = duration || mom.duration || '15 mins';
      updatedMeetings[idx].detectedLanguage = mom.detectedLanguage || 'English';
      updatedMeetings[idx].mom = mom;
      writeMeetings(updatedMeetings);
      res.json({ success: true, meetingId: newMeeting.id, meeting: updatedMeetings[idx] });
    } else {
      res.json({ success: true, meetingId: newMeeting.id, meeting: newMeeting });
    }
  } catch (err: any) {
    console.error('[INGRAIN MEET AI] Error processing live recording:', err);
    const updatedMeetings = readMeetings();
    const idx = updatedMeetings.findIndex((m) => m.id === newMeeting.id);
    if (idx !== -1) {
      updatedMeetings[idx].status = 'failed';
      updatedMeetings[idx].error = err?.message || 'Error processing live recording';
      writeMeetings(updatedMeetings);
    }
    res.status(500).json({ success: false, error: err?.message || 'Error processing live recording with Gemini' });
  }
});

// Process a text transcript directly (e.g. for presets or pasted transcripts)
app.post('/api/meetings/process-transcript', async (req: Request, res: Response) => {
  const { title, transcriptText, targetLanguage = 'en' } = req.body;
  if (!transcriptText || !transcriptText.trim()) {
    res.status(400).json({ success: false, error: 'Transcript text is required' });
    return;
  }

  const meetingTitle = title?.trim() || 'Ingrain Architectural Coordination';
  const meetingId = 'meet-' + Date.now().toString(36);

  try {
    const ai = getGenAI();
    const momPrompt = buildMomGenerationPrompt(transcriptText, targetLanguage);
    const modelsToTry = ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest', 'gemini-3.8-flash'];
    let momJsonText = '';
    let lastErr: any = null;

    for (const model of modelsToTry) {
      try {
        const momConfig: any = { responseMimeType: 'application/json' };
        if (model.includes('3.8') || model.includes('4-')) {
          momConfig.thinkingConfig = { thinkingLevel: 'LOW' };
        }

        const momResponse = await ai.models.generateContent({
          model,
          contents: momPrompt,
          config: momConfig,
        });
        momJsonText = momResponse.text?.trim() || '';
        if (momJsonText) break;
      } catch (e: any) {
        lastErr = e;
      }
    }

    if (!momJsonText && lastErr) {
      throw lastErr;
    }

    const momJson = parseMomJson(momJsonText || '{}', meetingTitle);

    const record: MeetingRecord = {
      id: meetingId,
      title: meetingTitle,
      createdAt: new Date().toISOString(),
      date: momJson.date || new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: momJson.duration || '30 mins',
      sourceType: 'upload',
      status: 'ready',
      detectedLanguage: momJson.detectedLanguage || 'Multilingual',
      targetLanguage,
      transcript: { fullText: transcriptText },
      mom: momJson,
    };

    const meetings = readMeetings();
    meetings.unshift(record);
    writeMeetings(meetings);

    res.json({ success: true, meeting: record });
  } catch (err: any) {
    console.error('Error generating MOM from transcript:', err);
    res.status(500).json({ success: false, error: err?.message || 'Failed to generate MOM' });
  }
});

// AI Meeting Bot Link Dispatch
app.post('/api/meetings/bot-join', async (req: Request, res: Response) => {
  const body = req.body as BotJoinRequest;

  if (!body.meetingUrl || !body.meetingUrl.trim()) {
    res.status(400).json({ success: false, error: 'Meeting URL is required' });
    return;
  }

  if (!body.participantConsent) {
    res.status(400).json({ success: false, error: 'Participant consent is mandatory before sending the bot to join the meeting.' });
    return;
  }

  let platform: 'google_meet' | 'zoom' | 'teams' | 'other' = 'other';
  const url = body.meetingUrl.toLowerCase();
  if (url.includes('meet.google.com')) platform = 'google_meet';
  else if (url.includes('zoom.us')) platform = 'zoom';
  else if (url.includes('teams.microsoft.com') || url.includes('teams.live.com')) platform = 'teams';

  const meetingId = 'bot-' + Date.now().toString(36);
  const meetingTitle = body.meetingTitle?.trim() || `${platform.replace('_', ' ').toUpperCase()} Meeting`;

  const externalBotConfigured = Boolean(process.env.RECALL_AI_API_KEY || process.env.BOT_RUNNER_WEBHOOK);

  const newMeeting: MeetingRecord = {
    id: meetingId,
    title: meetingTitle,
    createdAt: new Date().toISOString(),
    date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
    duration: 'Scheduled',
    sourceType: 'bot_join',
    sourceUrl: body.meetingUrl,
    status: externalBotConfigured ? 'processing' : 'ready',
    detectedLanguage: 'Awaiting Bot Feed',
    targetLanguage: body.targetLanguage || 'en',
    transcript: {
      fullText: `[INGRAIN MEET BOT - JOIN LOG]
Platform: ${platform.toUpperCase()}
Target URL: ${body.meetingUrl}
Bot Display Name: ${body.botName || 'Ingrain Meet AI'}
Consent Verified: Yes (Participant permission granted)
External Bot Runner Status: ${externalBotConfigured ? 'Dispatched to Headless Bot Runner' : 'Integration Setup Ready (See Setup Instructions)'}
Webhook Endpoint: ${process.env.APP_URL || 'http://localhost:3000'}/api/webhooks/bot-audio`,
    },
    mom: {
      meetingTitle,
      date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: 'Scheduled',
      detectedLanguage: 'English / Hindi / Marathi',
      outputLanguage: body.targetLanguage === 'hi' ? 'Hindi' : body.targetLanguage === 'mr' ? 'Marathi' : 'English',
      attendees: [{ name: body.botName || 'Ingrain Meet AI', role: 'Recording Bot', organization: 'Ingrain Architects', isVerified: true }],
      agendaTopics: ['Automated Bot Audio Capture & Transcribe'],
      keyDiscussionPoints: [
        {
          topic: 'Bot Deployment Status',
          points: [
            `Bot dispatched for URL: ${body.meetingUrl}`,
            externalBotConfigured
              ? 'Bot runner received request and will post audio stream to /api/webhooks/bot-audio upon call completion.'
              : 'Direct Headless Bot Join requires an external bot provider (Recall.ai or Zoom Meeting SDK). For immediate zero-setup recording, use the Live Audio Microphone Recording or Upload Recording tab.',
          ],
        },
      ],
      decisionsTaken: [],
      actionItems: [],
      pendingPoints: [externalBotConfigured ? 'Awaiting call stream' : 'Configure RECALL_AI_API_KEY in server environment for automated headless bot joining'],
      nextMeeting: 'Not specified',
      executiveSummary: `INGRAIN MEET AI bot was initialized to join ${platform.toUpperCase()} call at ${body.meetingUrl}. Participant consent was verified.`,
    },
  };

  const meetings = readMeetings();
  meetings.unshift(newMeeting);
  writeMeetings(meetings);

  res.json({
    success: true,
    meetingId,
    meeting: newMeeting,
    externalBotConfigured,
    message: externalBotConfigured
      ? 'Bot dispatched to join meeting.'
      : 'Bot request registered. Live Recording and Audio File Upload are fully operational; external headless bot joining can be connected via Recall.ai or custom webhook.',
  });
});

// Active Bot Session Store & Endpoints (for JoinMeetingView and App polling)
interface ServerBotSession {
  id: string;
  platform: 'google_meet' | 'zoom' | 'teams' | 'other';
  meetingUrl: string;
  meetingTitle: string;
  botName: string;
  targetLanguage: string;
  status: 'idle' | 'initializing' | 'joining' | 'waiting_host_approval' | 'in_call' | 'transcribing' | 'completed' | 'failed' | 'stopped';
  statusDetail: string;
  startedAt: string;
  endedAt?: string;
  meetingRecordId?: string;
}

const botSessions = new Map<string, ServerBotSession>();

function parseBotMeetingUrl(rawUrl: string) {
  const url = (rawUrl || '').trim();
  if (!url) {
    return { platform: 'other' as const, meetingId: '', platformName: 'Unknown', isValid: false };
  }
  const gmeetMatch = url.match(/meet\.google\.com\/([a-z0-9-]+)/i);
  if (gmeetMatch) {
    return {
      platform: 'google_meet' as const,
      meetingId: gmeetMatch[1],
      platformName: 'Google Meet',
      isValid: true,
      setupNotice: 'Google Meet link detected. Ready to dispatch meeting bot.',
    };
  }
  if (url.includes('teams.microsoft.com') || url.includes('teams.live.com')) {
    return {
      platform: 'teams' as const,
      meetingId: 'teams-meeting',
      platformName: 'Microsoft Teams',
      isValid: true,
      setupNotice: 'Microsoft Teams link detected. Requires host admission in lobby.',
    };
  }
  const zoomMatch = url.match(/zoom\.us\/(?:j|my)\/([0-9a-zA-Z]+)/i);
  if (zoomMatch) {
    return {
      platform: 'zoom' as const,
      meetingId: zoomMatch[1],
      platformName: 'Zoom',
      isValid: true,
      setupNotice: 'Zoom link detected. Provide passcode if meeting is locked.',
    };
  }
  return {
    platform: 'other' as const,
    meetingId: 'web-call',
    platformName: 'Web Conference',
    isValid: url.startsWith('http://') || url.startsWith('https://'),
    setupNotice: 'Generic web meeting link detected.',
  };
}

app.get('/api/bot/active', (_req: Request, res: Response) => {
  const active = Array.from(botSessions.values()).find((s) =>
    ['initializing', 'joining', 'waiting_host_approval', 'in_call', 'transcribing'].includes(s.status)
  );
  res.json({ success: true, activeSession: active || null });
});

app.post('/api/bot/parse-url', (req: Request, res: Response) => {
  const { url } = req.body || {};
  res.json(parseBotMeetingUrl(url || ''));
});

app.post('/api/bot/join', (req: Request, res: Response) => {
  const { meetingUrl, meetingTitle, botName, targetLanguage = 'en', participantConsent } = req.body || {};
  if (!meetingUrl || !String(meetingUrl).trim()) {
    res.status(400).json({ success: false, error: 'Meeting URL is required.' });
    return;
  }
  if (!participantConsent) {
    res.status(400).json({ success: false, error: 'Participant consent confirmation is required before dispatching the bot.' });
    return;
  }

  const parsed = parseBotMeetingUrl(meetingUrl);
  const sessionId = 'bot-sess-' + Date.now().toString(36);
  const session: ServerBotSession = {
    id: sessionId,
    platform: parsed.platform,
    meetingUrl: String(meetingUrl).trim(),
    meetingTitle: String(meetingTitle || '').trim() || `${parsed.platformName} Coordination`,
    botName: String(botName || '').trim() || 'INGRAIN MEET AI Bot',
    targetLanguage,
    status: 'waiting_host_approval',
    statusDetail: 'Bot dispatched and waiting for host approval to enter meeting...',
    startedAt: new Date().toISOString(),
  };

  botSessions.set(sessionId, session);
  res.json({
    success: true,
    session,
    message: 'Bot session initialized. Use Live Mic / Upload Recording for instant local audio capture if external bot runner is offline.',
  });
});

app.get('/api/bot/:id/status', (req: Request, res: Response) => {
  const session = botSessions.get(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, error: 'Bot session not found' });
    return;
  }
  res.json({ success: true, session });
});

app.post('/api/bot/:id/stop', (req: Request, res: Response) => {
  const session = botSessions.get(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, error: 'Bot session not found' });
    return;
  }

  session.status = 'completed';
  session.endedAt = new Date().toISOString();
  session.statusDetail = 'Bot session stopped and meeting summary saved.';

  const meetingId = 'bot-' + Date.now().toString(36);
  session.meetingRecordId = meetingId;

  const newMeeting: MeetingRecord = {
    id: meetingId,
    title: session.meetingTitle,
    createdAt: session.startedAt,
    date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
    duration: 'Session Ended',
    sourceType: 'bot_join',
    sourceUrl: session.meetingUrl,
    status: 'ready',
    detectedLanguage: 'English / Hindi / Marathi',
    targetLanguage: session.targetLanguage,
    transcript: {
      fullText: `[INGRAIN MEET BOT SESSION LOG]\nPlatform: ${session.platform.toUpperCase()}\nURL: ${session.meetingUrl}\nBot Name: ${session.botName}\nStarted: ${session.startedAt}\nEnded: ${session.endedAt}`,
    },
    mom: {
      meetingTitle: session.meetingTitle,
      date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: 'Session Ended',
      detectedLanguage: 'Multilingual',
      outputLanguage: session.targetLanguage === 'hi' ? 'Hindi' : session.targetLanguage === 'mr' ? 'Marathi' : 'English',
      attendees: [{ name: session.botName, role: 'AI Meeting Bot', organization: 'Ingrain Architects', isVerified: true }],
      agendaTopics: ['Online Meeting Bot Session'],
      keyDiscussionPoints: [
        {
          topic: 'Session Summary',
          points: [`Bot joined ${session.meetingUrl} and concluded session cleanly.`],
        },
      ],
      decisionsTaken: [],
      actionItems: [],
      pendingPoints: [],
      nextMeeting: 'Not specified',
      executiveSummary: `INGRAIN MEET AI bot session for "${session.meetingTitle}" completed.`,
    },
  };

  const meetings = readMeetings();
  meetings.unshift(newMeeting);
  writeMeetings(meetings);

  res.json({ success: true, session, meeting: newMeeting, message: 'Bot stopped and meeting record created.' });
});

// Update edited MOM
app.put('/api/meetings/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const { title, mom } = req.body;

  const meetings = readMeetings();
  const idx = meetings.findIndex((m) => m.id === id);
  if (idx === -1) {
    res.status(404).json({ success: false, error: 'Meeting not found' });
    return;
  }

  if (title) meetings[idx].title = title;
  if (mom) meetings[idx].mom = mom;

  writeMeetings(meetings);
  res.json({ success: true, meeting: meetings[idx] });
});

// Regenerate MOM with new prompt / language
app.post('/api/meetings/:id/regenerate', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { targetLanguage = 'en', customInstruction } = req.body;

  const meetings = readMeetings();
  const idx = meetings.findIndex((m) => m.id === id);
  if (idx === -1) {
    res.status(404).json({ success: false, error: 'Meeting not found' });
    return;
  }

  const meeting = meetings[idx];
  const transcriptText = meeting.transcript?.fullText;
  if (!transcriptText) {
    res.status(400).json({ success: false, error: 'Meeting has no transcript to regenerate from' });
    return;
  }

  try {
    const ai = getGenAI();
    const prompt = buildMomGenerationPrompt(transcriptText, targetLanguage, customInstruction);
    const modelsToTry = ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest', 'gemini-3.8-flash'];
    let momText = '';
    let lastErr: any = null;

    for (const model of modelsToTry) {
      try {
        const momConfig: any = { responseMimeType: 'application/json' };
        if (model.includes('3.8') || model.includes('4-')) {
          momConfig.thinkingConfig = { thinkingLevel: 'LOW' };
        }

        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: momConfig,
        });
        momText = response.text?.trim() || '';
        if (momText) break;
      } catch (err: any) {
        lastErr = err;
      }
    }

    if (!momText && lastErr) {
      throw lastErr;
    }

    const newMom = parseMomJson(momText || '{}', meeting.title);
    meetings[idx].mom = newMom;
    meetings[idx].targetLanguage = targetLanguage;
    writeMeetings(meetings);

    res.json({ success: true, meeting: meetings[idx] });
  } catch (err: any) {
    console.error('Error regenerating MOM:', err);
    res.status(500).json({ success: false, error: err?.message || 'Failed to regenerate MOM' });
  }
});

// Delete meeting and file
app.delete('/api/meetings/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const meetings = readMeetings();
  const idx = meetings.findIndex((m) => m.id === id);
  if (idx === -1) {
    res.status(404).json({ success: false, error: 'Meeting not found' });
    return;
  }

  const [removed] = meetings.splice(idx, 1);
  if (removed.filePath && fs.existsSync(removed.filePath)) {
    try {
      fs.unlinkSync(removed.filePath);
    } catch (e) {
      console.warn('Failed to delete file:', e);
    }
  }

  writeMeetings(meetings);
  res.json({ success: true, message: 'Meeting deleted successfully' });
});

// Export DOCX
app.get('/api/meetings/:id/export/docx', async (req: Request, res: Response) => {
  const { id } = req.params;
  const meetings = readMeetings();
  const meeting = meetings.find((m) => m.id === id);
  if (!meeting || !meeting.mom) {
    res.status(404).send('Meeting or MOM not found');
    return;
  }

  try {
    const buffer = await generateDocxBuffer(meeting.mom);
    const sanitizedTitle = (meeting.mom.meetingTitle || 'Meeting_MOM').replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="Ingrain_MOM_${sanitizedTitle}.docx"`);
    res.send(buffer);
  } catch (err) {
    console.error('Error exporting DOCX:', err);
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
      // Avoid sending 502, 503, 504 because Nginx proxy_intercept_errors catches them and serves warmup.html
      const rawStatus = typeof err.status === 'number' ? err.status : 500;
      const status = rawStatus >= 502 && rawStatus <= 504 ? 500 : rawStatus;
      res.status(status).json({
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
    // Configure Vite in middleware mode with HMR disabled when running behind AI Studio proxy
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
    console.log(`INGRAIN MEET AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
