import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import { useWird } from '../context/WirdContext';

export const RECOMMENDED_FIRESTORE_RULES = `rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function isSupervisor() {
      return isSignedIn() && request.auth.uid == 'x5ic0kd5v4ehCC2kenFMkbN4NgA2';
    }

    match /students/{studentId} {
      allow read: if isSignedIn();
      allow write: if isSupervisor() || (isSignedIn() && request.auth.uid == studentId);
    }

    match /supervisors/{supervisorId} {
      allow read: if isSignedIn();
      allow write: if isSupervisor() || (isSignedIn() && request.auth.uid == supervisorId);
    }

    match /users/{userId} {
      allow read: if isSignedIn();
      allow write: if isSupervisor() || (isSignedIn() && request.auth.uid == userId);
    }

    match /wird_entries/{entryId} {
      allow read: if isSignedIn();
      allow create, update: if isSupervisor() || (isSignedIn() && request.resource.data.studentId == request.auth.uid);
      allow delete: if isSupervisor();
    }
  }
}`;

export function FirestoreRulesBanner() {
  const { firestoreWarning, retryFirestoreSync } = useWird();
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  if (!firestoreWarning) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_FIRESTORE_RULES);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="alert"
      className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            size={18}
            className="text-amber-600 shrink-0 mt-0.5"
          />
          <div className="leading-relaxed">
            <strong className="font-bold">
              قواعد أمان Firestore في مشروعك (wird-app-6e2d2) تمنع القراءة/الكتابة حاليًا:
            </strong>{' '}
            يتم حفظ بياناتك مؤقتًا على المتصفح، ولربطها بالسحابة افتح{' '}
            <span className="font-semibold">
              Firebase Console &rarr; Firestore Database &rarr; Rules
            </span>{' '}
            والصق القواعد التالية ثم اضغط <span className="font-semibold">Publish</span>.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={retryFirestoreSync}
            className="min-h-[36px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>إعادة الاتصال</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[36px] px-3 rounded-xl bg-amber-900 hover:bg-amber-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'تم نسخ القواعد' : 'نسخ القواعد'}</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="min-h-[36px] px-2.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <span>{expanded ? 'إخفاء' : 'عرض القواعد'}</span>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {expanded && (
        <pre
          dir="ltr"
          className="p-3 rounded-xl bg-[#12161f] text-neutral-100 text-xs font-mono overflow-x-auto leading-relaxed text-left"
        >
          {RECOMMENDED_FIRESTORE_RULES}
        </pre>
      )}
    </div>
  );
}
