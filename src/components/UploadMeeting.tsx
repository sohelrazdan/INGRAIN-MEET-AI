import React, { useState, useRef } from 'react';
import { Upload, FileAudio, CheckCircle2, AlertCircle, Sparkles, Globe, Play, ShieldCheck, ArrowRight } from 'lucide-react';
import { MeetingRecord } from '../types/meeting';
import { safeFetchJson } from '../utils/apiClient';

interface UploadMeetingProps {
  onMeetingCreated: (meeting: MeetingRecord) => void;
  onRequestConsent: (onConsentGranted: () => void) => void;
}

export const UploadMeeting: React.FC<UploadMeetingProps> = ({ onMeetingCreated, onRequestConsent }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [targetLanguage, setTargetLanguage] = useState<'en' | 'hi' | 'mr' | 'auto'>('en');
  const [participantConsent, setParticipantConsent] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressStep, setUploadProgressStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      if (!meetingTitle) {
        setMeetingTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '));
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setSelectedFile(file);
      if (!meetingTitle) {
        setMeetingTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '));
      }
    }
  };

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedFile) {
      setError('Please choose or drop an MP3, WAV, MP4, or M4A file.');
      return;
    }

    if (selectedFile.size === 0) {
      setError('Selected file is 0 bytes (empty). Please choose a valid recording file.');
      return;
    }

    if (!participantConsent) {
      setError('You must confirm participant consent before processing recording.');
      return;
    }

    setIsUploading(true);
    const sizeMb = (selectedFile.size / (1024 * 1024)).toFixed(1);
    setUploadProgressStep(`Uploading recording file (${sizeMb} MB) to secure server...`);

    try {
      const formData = new FormData();
      formData.append('recording', selectedFile);
      formData.append('title', meetingTitle.trim() || selectedFile.name);
      formData.append('targetLanguage', targetLanguage);

      setUploadProgressStep('Transcribing audio with Whisper STT (multilingual)...');

      setUploadProgressStep('Generating Minutes of Meeting with Ollama...');

      const data = await safeFetchJson<{ success: boolean; meeting: MeetingRecord }>('/api/meetings/upload', {
        method: 'POST',
        body: formData,
      });

      if (data.meeting) {
        onMeetingCreated(data.meeting);
      }
    } catch (err: any) {
      console.error('Upload error:', err);
      setError(err.message || 'Error processing recording with Whisper / Ollama');
    } finally {
      setIsUploading(false);
      setUploadProgressStep('');
    }
  };

  // Instant Architectural Test Scenarios (Mumbai / Maharashtra projects)
  const loadArchitecturalPreset = async (presetType: 'hinglish_mep' | 'marathi_facade' | 'english_interior') => {
    setError(null);
    setIsUploading(true);

    let title = '';
    let transcriptText = '';
    let lang = 'en';

    if (presetType === 'hinglish_mep') {
      title = 'Juhu Luxury Penthouse - HVAC & Structural Load (Hinglish)';
      lang = 'en';
      transcriptText = `Ar. Sneha Roy (Principal Architect, Ingrain): Good afternoon team. Aaj hum Juhu luxury penthouse ke structural load aur ceiling air conditioning coordination karenge.
Pravin Shinde (HVAC Consultant): Sneha madam, living room me 4-way cassette units lagane the, lekin jo primary beam jaa rahi hai, uski clear depth 600mm hai. Agar false ceiling 300mm drop karenge, toh clear height 2.7m se kam ho jayegi.
Ar. Sneha Roy: 2.7m is non-negotiable for client Mr. Kapoor. Kya hum low-profile ducted units use kar sakte hain side perimeter pe?
Pravin Shinde: Haan, Daikin ke 200mm slim duct units perfect rahenge. But we need a 40mm drain line core cut through the shear wall.
Karan Kothari (Structural Engineer): Shear wall me core cut karne se pehle rebar scanning compulsory hai. Main Monday ko Hilti scanner ke saath site pe inspector bhej raha hoon. Nobody will drill before that.
Ar. Sneha Roy: Agreed. Karan, please ensure core cut drawing is signed off by Tuesday. Aur terrace pe rainwater harvesting tank ki placement ka kya hua?
Karan Kothari: Tank location water pump room ke upar shift kiya hai, column C4 load-tested hai.
Ar. Sneha Roy: Excellent. Action items: Pravin will issue slim duct layout by Wednesday, Karan will complete rebar scanning on Monday. Next review Friday 3 PM at Ingrain studio.`;
    } else if (presetType === 'marathi_facade') {
      title = 'पुणे कोरेगाव पार्क व्हिला - काच व लाकडी फिनिशिंग (मराठी-English)';
      lang = 'mr';
      transcriptText = `आर्किटेक्ट रोहन कुलकर्णी (Ingrain Architects): नमस्कार. कोरेगाव पार्क व्हिलाच्या वेस्टर्न फॅसाड (Western Facade) बाबत आज महत्त्वाची चर्चा करायची आहे.
अशोक सावंत (क्लायंट): रोहनजी, पश्चिमेकडील मास्टर बेडरूममध्ये दुपारनंतर खूप उष्णता जाणवते. काचेचे मोठे ग्लाझिंग ठेवल्यामुळे एसीचे बिल खूप वाढेल अशी भीती आहे.
आर्किटेक्ट रोहन कुलकर्णी: अगदी योग्य मुद्दा. आम्ही सेंट-गोबेनचे डबल-ग्लेझ्ड युनिट (DGU with Low-E coating) प्रस्तावित करत आहोत. यामुळे ७०% उष्णता बाहेरच अडवली जाईल.
अशोक सावंत: छान. आणि बाल्कनीच्या सिलिंगसाठी काय ठरले? नॅचरल टीकवूड की डब्ल्यूपीसी (WPC)?
आर्किटेक्ट रोहन कुलकर्णी: पावसाळ्यात लाकडाला ओल लागण्याची शक्यता असते. त्यामुळे डब्ल्यूपीसी फ्लूटेड पॅनेल्स (WPC fluted panels in Walnut finish) जास्त योग्य ठरतील. त्याला कोणतीही मेंटेनन्स लागणार नाही.
अशोक सावंत: उत्तम! हे दोन पर्याय फायनल करा. कोस्टिंग आणि स्पेसिफिकेशन शीट कधी मिळेल?
आर्किटेक्ट रोहन कुलकर्णी: आमचे इंजिनियर उद्या संध्याकाळपर्यंत पूर्ण BOQ आणि रेट अनालिसिस ईमेल करतील. पुढील साईट व्हिजिट शनिवारी सकाळी १०:०० वाजता.`;
    } else {
      title = 'Nariman Point Corporate Headquarters - Interior Fitout (English)';
      lang = 'en';
      transcriptText = `Vikram Singhania (Client Project Director): Welcome everyone. Today we are signing off the acoustic partitioning and board room lighting layout for our Nariman Point office.
Ar. Natasha Merchant (Lead Architect, Ingrain): Thank you Vikram. For the executive boardroom, we have specified 45 STC double-glazed acoustic partitions with switchable smart privacy glass.
Sanjay Verma (General Contractor): Natasha, the lead time for imported switchable glass is 6 weeks. Will this delay the handover on December 15th?
Ar. Natasha Merchant: To prevent delay, we can place the procurement order this Friday with 50% advance. Sanjay, please submit your material mobilization invoice by Thursday noon.
Vikram Singhania: Approved. Finance will release payment within 24 hours of invoice receipt.
Ar. Natasha Merchant: Regarding fire compliance, Mumbai Fire Brigade requires additional sprinkler heads in the server room with FM-200 gas suppression system.
Sanjay Verma: I will coordinate with the fire vendor and submit the revised fire NOC layout by Monday.
Vikram Singhania: Great. Next progress meeting is on Thursday next week at 11:00 AM.`;
    }

    try {
      setUploadProgressStep(`Processing architectural test discussion with Ollama (${lang.toUpperCase()})...`);
      const data = await safeFetchJson<{ success: boolean; meeting: MeetingRecord }>('/api/meetings/process-transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          transcriptText,
          targetLanguage: lang,
        }),
      });

      if (data.meeting) {
        onMeetingCreated(data.meeting);
      }
    } catch (err: any) {
      setError(err.message || 'Error processing preset');
    } finally {
      setIsUploading(false);
      setUploadProgressStep('');
    }
  };

  return (
    <div className="bg-white rounded-xl border border-zinc-200 p-6 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-6">
        <div>
          <h2 className="text-base font-bold text-zinc-900 tracking-tight">Upload Meeting Recording</h2>
          <p className="text-xs text-zinc-500">Supports MP3, WAV, MP4, and M4A audio/video files (up to 100MB)</p>
        </div>
        <div className="flex items-center space-x-1.5 text-xs text-zinc-500 bg-zinc-50 px-2.5 py-1 rounded-md border border-zinc-200">
          <Globe className="w-3.5 h-3.5 text-blue-600" />
          <span>Multilingual Speech Understanding</span>
        </div>
      </div>

      {error && (
        <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start space-x-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold">Upload Error:</span> {error}
          </div>
        </div>
      )}

      {isUploading ? (
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-10 text-center mb-6">
          <div className="w-12 h-12 border-3 border-zinc-900 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <h3 className="text-sm font-bold text-zinc-900 mb-1">Processing Recording with Gemini</h3>
          <p className="text-xs text-zinc-600 font-medium max-w-sm mx-auto mb-4">
            {uploadProgressStep || 'Transcribing conversation and generating Minutes of Meeting (MOM)...'}
          </p>
          <div className="max-w-xs mx-auto bg-zinc-200 rounded-full h-1.5 overflow-hidden">
            <div className="bg-zinc-900 h-full w-3/4 animate-pulse" />
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmitUpload} className="space-y-5">
          {/* File Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
              selectedFile
                ? 'border-zinc-900 bg-zinc-50/50'
                : 'border-zinc-300 hover:border-zinc-400 bg-zinc-50/30'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".mp3,.wav,.mp4,.m4a,audio/*,video/mp4"
              className="hidden"
            />

            {selectedFile ? (
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-zinc-900 text-white flex items-center justify-center mb-3">
                  <FileAudio className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-zinc-900">{selectedFile.name}</p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready for AI Transcription
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                  }}
                  className="mt-3 text-xs text-rose-600 hover:underline font-semibold"
                >
                  Remove & Choose Another File
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-zinc-100 text-zinc-600 flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-zinc-900">
                  Click to browse or drag & drop meeting recording
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Supports MP3, WAV, MP4, M4A recorded from Google Meet, Zoom, MS Teams, or mobile dictaphones
                </p>
              </div>
            )}
          </div>

          {/* Title and Language Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Meeting Title / Project Reference
              </label>
              <input
                type="text"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="e.g. Bandra West Villa - MEP Coordination"
                className="w-full text-sm px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                MOM Output Language
              </label>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value as any)}
                className="w-full text-sm px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all"
              >
                <option value="en">English (Official Client MOM)</option>
                <option value="hi">Hindi (हिंदी - Devanagari)</option>
                <option value="mr">Marathi (मराठी - Devanagari)</option>
                <option value="auto">Same as Spoken Meeting Language</option>
              </select>
            </div>
          </div>

          {/* Consent Checkbox */}
          <div className="bg-zinc-50 border border-zinc-200 p-3.5 rounded-lg flex items-start space-x-3">
            <input
              type="checkbox"
              id="upload-consent"
              checked={participantConsent}
              onChange={(e) => setParticipantConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
            />
            <label htmlFor="upload-consent" className="text-xs text-zinc-700 leading-snug cursor-pointer select-none">
              <span className="font-semibold text-zinc-900">Participant Consent:</span> I verify that this audio recording was captured with the full knowledge and consent of all attending participants.
            </label>
          </div>

          <button
            type="submit"
            disabled={!selectedFile || !participantConsent}
            className="w-full flex items-center justify-center space-x-2 py-2.5 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition-colors shadow-xs"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Process Recording & Generate Minutes of Meeting</span>
          </button>
        </form>
      )}

      {/* 1-Click Instant Test Presets for Quick Verification */}
      <div className="mt-8 pt-6 border-t border-zinc-100">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
              Quick Test: Real Ingrain Architectural Discussions
            </h3>
            <p className="text-[11px] text-zinc-500">
              Try multilingual transcription and MOM generation with 1-click test datasets
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={isUploading}
            onClick={() => loadArchitecturalPreset('hinglish_mep')}
            className="text-left p-3 rounded-lg border border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50 transition-all group disabled:opacity-50"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-900 mb-1">
              <span>Juhu Penthouse</span>
              <span className="text-[10px] bg-amber-50 text-amber-700 font-semibold px-1.5 py-0.5 rounded border border-amber-200">
                Hinglish
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 line-clamp-2">
              HVAC slim duct units, rebar scanning, and 600mm beam clash resolution.
            </p>
            <div className="mt-2 flex items-center text-[10px] font-semibold text-zinc-800 group-hover:text-zinc-900">
              <span>Generate MOM</span>
              <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            disabled={isUploading}
            onClick={() => loadArchitecturalPreset('marathi_facade')}
            className="text-left p-3 rounded-lg border border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50 transition-all group disabled:opacity-50"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-900 mb-1">
              <span>पुणे कोरेगाव पार्क</span>
              <span className="text-[10px] bg-orange-50 text-orange-700 font-semibold px-1.5 py-0.5 rounded border border-orange-200">
                मराठी-English
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 line-clamp-2">
              पश्चिमेकडील ऊन, DGU काच आणि WPC लाकडी सिलिंग पॅनेल्स निवड.
            </p>
            <div className="mt-2 flex items-center text-[10px] font-semibold text-zinc-800 group-hover:text-zinc-900">
              <span>मराठी MOM तयार करा</span>
              <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            disabled={isUploading}
            onClick={() => loadArchitecturalPreset('english_interior')}
            className="text-left p-3 rounded-lg border border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50 transition-all group disabled:opacity-50"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-900 mb-1">
              <span>Nariman Point HQ</span>
              <span className="text-[10px] bg-blue-50 text-blue-700 font-semibold px-1.5 py-0.5 rounded border border-blue-200">
                English
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 line-clamp-2">
              Boardroom smart acoustic glass, Mumbai Fire Brigade sprinkler compliance.
            </p>
            <div className="mt-2 flex items-center text-[10px] font-semibold text-zinc-800 group-hover:text-zinc-900">
              <span>Generate MOM</span>
              <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
