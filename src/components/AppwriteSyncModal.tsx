import React, { useState } from 'react';
import {
  Database,
  ShieldCheck,
  AlertTriangle,
  Download,
  Upload,
  CheckCircle2,
  Copy,
  Save,
  Server,
  FileJson,
  RefreshCw
} from 'lucide-react';
import { AppData } from '../types';
import {
  getActiveProjectProfile,
  currentDiagnostic,
  exportBackupJSON,
  importBackupJSON,
  syncAppDataToAppwrite,
  reconnectAppwriteSync,
  countStudentsInData
} from '../services/appwrite';

interface AppwriteSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  appData: AppData;
  onDataRestored: (newData: AppData) => void;
  syncStatus: 'connected' | 'saving' | 'offline' | 'error';
}

export const AppwriteSyncModal: React.FC<AppwriteSyncModalProps> = ({
  isOpen,
  onClose,
  appData,
  onDataRestored,
  syncStatus
}) => {
  const activeProfile = getActiveProjectProfile();
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [jsonText, setJsonText] = useState<string>('');
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [copiedSetupNote, setCopiedSetupNote] = useState(false);
  const [copiedRulesNote, setCopiedRulesNote] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  if (!isOpen) return null;

  const totalStudents = countStudentsInData(appData);
  const totalTeachers = appData.teachers?.length || 0;
  const totalSubjects = appData.subjects?.length || 0;
  const totalMembers = appData.churchMembers?.length || 0;
  const totalChildren = appData.churchChildren?.length || 0;

  const applyJsonPayload = (rawJson: string) => {
    const restored = importBackupJSON(rawJson, appData, importMode);
    if (restored) {
      onDataRestored(restored);
      const stCount = countStudentsInData(restored);
      const subjCount = restored.subjects?.length || 0;
      const tCount = restored.teachers?.length || 0;
      const mCount = restored.churchMembers?.length || 0;
      const cCount = restored.churchChildren?.length || 0;
      setStatusIsError(false);
      setStatusMessage(
        `✓ JSON መረጃው በተሳካ ሁኔታ ወደ Firebase ገብቷል! (ተማሪዎች፦ ${stCount}፣ የቤተክርስቲያን አባላት፦ ${mCount}፣ የ0-14 ልጆች፦ ${cCount}፣ ትምህርቶች፦ ${subjCount}፣ መምህራን፦ ${tCount})`
      );
      setJsonText('');
      setShowPasteBox(false);
    } else {
      setStatusIsError(true);
      setStatusMessage(
        'የገባው JSON ፋይል/ጽሑፍ ትክክለኛ ፎርማት አይደለም! እባክዎ ትክክለኛ Export JSON ወይም Backup JSON መሆኑን ያረጋግጡ።'
      );
    }
  };

  const handleDownloadBackup = () => {
    exportBackupJSON(appData);
    setStatusIsError(false);
    setStatusMessage('ሙሉ የዳታ ባክአፕ (JSON) ወደ ኮምፒዩተርዎ/ስልክዎ ወርዷል!');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      applyJsonPayload(content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleApplyPastedJson = () => {
    if (!jsonText.trim()) {
      setStatusIsError(true);
      setStatusMessage('እባክዎ መጀመሪያ የJSON ጽሑፉን ይለጥፉ!');
      return;
    }
    applyJsonPayload(jsonText);
  };

  const firebaseSetupGuide = [
    `Firebase Project ID: ${activeProfile.id}`,
    `Auth Domain: ${activeProfile.endpoint}`,
    `Storage Bucket: ${activeProfile.bucketId}`,
    `Firestore Collections:`,
    `  - app_data/kaleheywet_data (main manifest / direct JSON)`,
    `  - app_data_chunks/kaleheywet_data_g_* (compressed chunks)`,
    `  - test/connection (startup connectivity check)`,
    `Console: https://console.firebase.google.com/project/${activeProfile.id}/firestore`
  ].join('\n');

  const copyFirebaseSetup = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(firebaseSetupGuide).catch(() => {});
    }
    setCopiedSetupNote(true);
    setTimeout(() => setCopiedSetupNote(false), 2500);
  };

  const consoleRulesUrl = `https://console.firebase.google.com/project/${activeProfile.id}/firestore/databases/-default-/rules`;

  const recommendedFirestoreRules = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /app_data/kaleheywet_data {
      allow read: if true;
      allow write: if request.resource.data.mode in ['direct', 'gzip_chunks', 'raw_chunks']
        && request.resource.data.clientId is string
        && request.resource.data.clientId.size() <= 128
        && request.resource.data.syncTs is number
        && request.resource.data.updatedAt is string
        && request.resource.data.updatedAt.size() <= 64
        && (!('payload' in request.resource.data)
            || (request.resource.data.payload is string && request.resource.data.payload.size() <= 750000));
    }

    match /app_data_chunks/{chunkId} {
      allow read: if chunkId.matches('^kaleheywet_data_g_[0-9]+$');
      allow write: if chunkId.matches('^kaleheywet_data_g_[0-9]+$')
        && request.resource.data.index is number
        && request.resource.data.data is string
        && request.resource.data.data.size() <= 600000
        && request.resource.data.clientId is string
        && request.resource.data.clientId.size() <= 128
        && request.resource.data.syncTs is number;
    }

    match /test/connection {
      allow read: if true;
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}`;

  const copyFirestoreRules = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(recommendedFirestoreRules).catch(() => {});
    }
    setCopiedRulesNote(true);
    setTimeout(() => setCopiedRulesNote(false), 2500);
  };

  const handleForceSync = async () => {
    setIsSyncing(true);
    setStatusIsError(false);
    setStatusMessage(`ዳታውን ወደ Firebase Firestore (${activeProfile.id}) በመላክ ላይ...`);
    const ok = await syncAppDataToAppwrite(appData, true);
    setIsSyncing(false);
    if (ok) {
      setStatusIsError(false);
      setStatusMessage(`✓ ሁሉም መረጃ ወደ Firebase Firestore (${activeProfile.id}) በሚገባ ተልኳል!`);
    } else {
      setStatusIsError(true);
      setStatusMessage(
        currentDiagnostic.errorMessage ||
          `ወደ Firebase መላክ አልተሳካም። በFirebase Console (${activeProfile.id}) ውስጥ Firestore Database እና Rules መዘጋጀታቸውን ያረጋግጡ።`
      );
    }
  };

  const handleReconnect = () => {
    reconnectAppwriteSync();
    setStatusIsError(false);
    setStatusMessage('የFirebase የቀጥታ ግንኙነት (Realtime) እንደገና እየተሞከረ ነው...');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                syncStatus === 'connected'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                የFirebase Firestore ዳታቤዝ & JSON መቀበያ
              </h3>
              <p className="text-xs text-slate-500">
                Project: <code className="font-mono font-bold text-blue-800">{activeProfile.id}</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 font-bold text-lg p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto flex-1 py-4 space-y-4 pr-1 text-xs">
          {/* Active Project Status Banner */}
          <div
            className={`p-4 border rounded-2xl ${
              syncStatus === 'connected'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
                <span>Firebase Project፦ {activeProfile.id}</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    syncStatus === 'connected'
                      ? 'bg-emerald-700'
                      : syncStatus === 'saving'
                      ? 'bg-blue-600'
                      : syncStatus === 'error'
                      ? 'bg-rose-700'
                      : 'bg-amber-600'
                  }`}
                >
                  {syncStatus === 'connected'
                    ? 'Firebase ተገናኝቷል'
                    : syncStatus === 'saving'
                    ? 'በመመዝገብ ላይ...'
                    : syncStatus === 'error'
                    ? 'ፍቃድ ተከልክሏል / ስህተት'
                    : 'ከመስመር ውጭ (Local)'}
                </span>
                <button
                  type="button"
                  onClick={handleReconnect}
                  className="bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>እንደገና አገናኝ</span>
                </button>
              </div>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed">
              በስርዓቱ ውስጥ፦ <strong>{totalStudents} ተማሪዎች</strong>፣{' '}
              <strong>{totalMembers} የቤተክርስቲያን አባላት</strong>፣{' '}
              <strong>{totalChildren} ልጆች (0-14)</strong>፣{' '}
              <strong>{totalSubjects} ትምህርቶች</strong> እና{' '}
              <strong>{totalTeachers} መምህራን</strong> ይገኛሉ።
            </p>
            {currentDiagnostic.errorMessage && syncStatus !== 'connected' && (
              <p className="mt-2 text-[11px] font-semibold text-amber-900 bg-white/80 rounded-xl px-3 py-2 border border-amber-200">
                {currentDiagnostic.errorMessage}
              </p>
            )}
          </div>

          {/* Status Notification Message */}
          {statusMessage && (
            <div
              className={`p-3 rounded-xl font-medium flex items-start gap-2 border ${
                statusIsError
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-blue-50 border-blue-200 text-blue-900'
              }`}
            >
              {statusIsError ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{statusMessage}</span>
            </div>
          )}

          {/* Section 1: JSON Import */}
          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
            <h4 className="font-bold text-indigo-950 text-xs flex items-center gap-1.5">
              <FileJson className="w-4 h-4 text-indigo-700" />
              1. JSON ፋይል ወይም መረጃ መቀበያ (Import JSON to Firebase)
            </h4>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              ከቀድሞ Export የተደረገ <code>.json</code> ፋይል፣ የስርዓቱን ባክአፕ JSON ወይም ማንኛውንም የተማሪዎችና የቤተክርስቲያን መረጃ JSON በቀጥታ ወደ Firebase Firestore ያስገቡ፦
            </p>

            <div className="p-3 bg-white rounded-xl border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="font-bold text-[11px] text-slate-800 shrink-0">የማስገቢያ አማራጭ፦</span>
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-emerald-900">
                  <input
                    type="radio"
                    name="jsonImportMode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                    className="text-emerald-600 cursor-pointer"
                  />
                  <span>ነባሩን ሳያጠፋ አዋህድ (Merge JSON)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-rose-900">
                  <input
                    type="radio"
                    name="jsonImportMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="text-rose-600 cursor-pointer"
                  />
                  <span>ሙሉ በሙሉ በዚህ JSON ተካ (Replace)</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl transition items-center gap-1.5 shadow cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>📂 የJSON ፋይል ምረጥና ጫን (.json)</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => setShowPasteBox(!showPasteBox)}
                className="bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-300 font-bold px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-4 h-4" />
                <span>{showPasteBox ? 'ሳጥኑን ደብቅ' : '📋 የJSON ጽሑፍ በቀጥታ ለጥፍ'}</span>
              </button>
            </div>

            {showPasteBox && (
              <div className="space-y-2 pt-1">
                <textarea
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  rows={5}
                  placeholder='{ "kaleheywet_data": { ... } } ወይም የJSON መረጃውን እዚህ ይለጥፉ...'
                  className="w-full p-3 border border-indigo-300 rounded-xl font-mono text-[11px] bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleApplyPastedJson}
                  className="bg-indigo-700 hover:bg-indigo-600 text-white font-bold px-4 py-2 rounded-xl transition shadow cursor-pointer"
                >
                  ✓ የተለጠፈውን JSON አስገባ & ወደ Firebase ላክ
                </button>
              </div>
            )}
          </div>

          {/* Section 2: Backup Download & Force Sync */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
              <Server className="w-4 h-4 text-blue-600" />
              2. የJSON ባክአፕ ማውረጃ እና ወደ Firebase ማስቀመጫ
            </h4>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                💾 ሙሉ ዳታውን በJSON አውርድ (Export JSON)
              </button>

              <button
                type="button"
                disabled={isSyncing}
                onClick={handleForceSync}
                className="bg-blue-800 hover:bg-blue-700 disabled:opacity-60 text-white font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {isSyncing ? 'በመላክ ላይ...' : 'ወደ Firebase አስቀምጥ (Sync)'}
              </button>
            </div>
          </div>

          {/* Section 3: Firebase Console Info */}
          <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
            <h4 className="font-bold text-amber-900 text-xs flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              3. የFirebase Console መዋቅር እና መረጃ
            </h4>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              መተግበሪያው ሙሉ በሙሉ በ<strong>Firebase Firestore</strong> እና <strong>Firebase Storage</strong> ላይ ይሰራል፦
            </p>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-slate-700 text-[11px]">የFirebase ፕሮጀክት መረጃ፦</span>
                <button
                  type="button"
                  onClick={copyFirebaseSetup}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-2 py-0.5 rounded text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  {copiedSetupNote ? (
                    <CheckCircle2 className="w-3 h-3 text-white" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedSetupNote ? 'ተቀድቷል!' : 'ኮፒ አድርግ'}
                </button>
              </div>
              <div className="bg-slate-900 text-emerald-300 font-mono text-[10px] p-2.5 rounded-xl overflow-x-auto">
                <pre>{firebaseSetupGuide}</pre>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-slate-700 text-[11px]">
                  የFirestore Rules (Permission Denied ለማስተካከል)፦
                </span>
                <div className="flex items-center gap-1.5">
                  <a
                    href={consoleRulesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-amber-600 hover:bg-amber-500 text-white px-2 py-0.5 rounded text-[10px] font-bold"
                  >
                    Rules ገጽ ክፈት ↗
                  </a>
                  <button
                    type="button"
                    onClick={copyFirestoreRules}
                    className="bg-blue-600 hover:bg-blue-500 text-white px-2 py-0.5 rounded text-[10px] flex items-center gap-1 cursor-pointer"
                  >
                    {copiedRulesNote ? (
                      <CheckCircle2 className="w-3 h-3 text-white" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedRulesNote ? 'ተቀድቷል!' : 'Rules ኮፒ አድርግ'}
                  </button>
                </div>
              </div>
              <div className="bg-slate-900 text-sky-200 font-mono text-[10px] p-2.5 rounded-xl overflow-x-auto max-h-48">
                <pre>{recommendedFirestoreRules}</pre>
              </div>
              <p className="text-[10px] text-amber-900 leading-relaxed">
                ማሳሰቢያ፦ መተግበሪያው Firebase Authentication ስለማይጠቀም፣ ከላይ ያሉት Rules ለሙከራ/ለመጀመር የተዘጋጁ ናቸው። ስርዓቱን በስፋት ከማጋራትዎ በፊት Firebase Auth (ለምሳሌ Google Sign-In) በመጨመር <code>request.auth != null</code> እንዲጠበቅ እንመክራለን።
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            መረጃዎ በFirebase ({activeProfile.id}) እና በLocal Storage / IndexedDB ይቀመጣል።
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow cursor-pointer"
          >
            ዝጋ / ተመለስ
          </button>
        </div>
      </div>
    </div>
  );
};
