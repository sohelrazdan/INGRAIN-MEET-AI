import React from 'react';
import { ShieldCheck, AlertCircle, X } from 'lucide-react';

interface ConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  contextText?: string;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Participant Consent Required',
  contextText = 'Under professional data privacy policies and telecommunications compliance, all attendees in this architectural meeting must be informed that audio is being recorded and processed by INGRAIN MEET AI for generating Minutes of Meeting.',
}) => {
  const [agreed, setAgreed] = React.useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-zinc-200">
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-900">{title}</h3>
              <p className="text-xs text-zinc-500">Legal & Ethical Compliance</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="text-zinc-400 hover:text-zinc-600 p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 text-sm text-zinc-600 leading-relaxed bg-zinc-50 p-3.5 rounded-lg border border-zinc-200">
          <p>{contextText}</p>
        </div>

        <div className="mt-4 flex items-start space-x-3">
          <input
            type="checkbox"
            id="consent-checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
          />
          <label htmlFor="consent-checkbox" className="text-xs text-zinc-700 leading-snug cursor-pointer select-none">
            I confirm that all participants have provided explicit consent for this meeting to be recorded, transcribed, and summarized by INGRAIN MEET AI.
          </label>
        </div>

        <div className="mt-6 flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!agreed}
            onClick={() => {
              if (agreed) {
                onConfirm();
                onClose();
              }
            }}
            className="px-4 py-2 text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors shadow-xs"
          >
            Confirm & Proceed
          </button>
        </div>
      </div>
    </div>
  );
};
