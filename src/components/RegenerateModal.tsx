import React, { useState } from 'react';
import { RefreshCw, Globe, Sparkles, X, AlertCircle } from 'lucide-react';

interface RegenerateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegenerate: (targetLanguage: string, customInstruction?: string) => Promise<void>;
  currentLanguage: string;
}

export const RegenerateModal: React.FC<RegenerateModalProps> = ({
  isOpen,
  onClose,
  onRegenerate,
  currentLanguage,
}) => {
  const [targetLanguage, setTargetLanguage] = useState<'en' | 'hi' | 'mr' | 'auto'>('en');
  const [customInstruction, setCustomInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSub = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await onRegenerate(targetLanguage, customInstruction.trim() || undefined);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to regenerate MOM');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-zinc-200">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Regenerate Minutes of Meeting</h3>
              <p className="text-[11px] text-zinc-500">Re-analyze transcript with new language or tailored focus</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close modal" className="text-zinc-400 hover:text-zinc-600 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSub} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5 flex items-center justify-between">
              <span>MOM Output Language</span>
              <span className="text-[10px] text-zinc-400">Accurate translation without meaning loss</span>
            </label>
            <div className="relative">
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value as any)}
                className="w-full text-xs px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white appearance-none cursor-pointer"
              >
                <option value="en">English (Official Client MOM)</option>
                <option value="hi">Hindi (हिंदी - Devanagari)</option>
                <option value="mr">Marathi (मराठी - Devanagari)</option>
                <option value="auto">Same as Spoken Meeting Dialect</option>
              </select>
              <Globe className="w-4 h-4 text-zinc-400 absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5 flex items-center justify-between">
              <span>Specific Instructions (Optional)</span>
              <span className="text-[10px] text-zinc-400">E.g. focus areas, audience</span>
            </label>
            <textarea
              rows={3}
              value={customInstruction}
              onChange={(e) => setCustomInstruction(e.target.value)}
              placeholder="e.g. Highlight MEP contractor deadlines, or make the executive summary concise for WhatsApp client update..."
              className="w-full text-xs p-3 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center space-x-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Regenerating with Ollama...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Regenerate MOM</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
