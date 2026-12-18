import React, { useEffect, useState } from 'react';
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
  Settings2,
  RotateCcw
} from 'lucide-react';
import { AppData } from '../types';
import {
  getActiveProjectProfile,
  currentDiagnostic,
  exportBackupJSON,
  importBackupJSON,
  syncAppDataToAppwrite,
  saveAppwriteRuntimeConfig,
  resetAppwriteRuntimeConfig,
  hasCustomAppwriteRuntimeConfig,
  countStudentsInData
} from '../services/appwrite';

interface AppwriteSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  appData: AppData;
  onDataRestored: (newData: AppData) => void;
  syncStatus: 'connected' | 'saving' | 'offline' | 'error';
}

const isEditablePlaceholder = (val: string): boolean => {
  const trimmed = val.trim();
  return !trimmed || trimmed.startsWith('YOUR_') || trimmed.startsWith('REPLACE_') || trimmed.includes('<');
};

export const AppwriteSyncModal: React.FC<AppwriteSyncModalProps> = ({
  isOpen,
  onClose,
  appData,
  onDataRestored,
  syncStatus
}) => {
  const activeProfile = getActiveProjectProfile();
  const [showIdEditor, setShowIdEditor] = useState<boolean>(!activeProfile.configured);
  const [endpointInput, setEndpointInput] = useState<string>(activeProfile.endpoint);
  const [projectIdInput, setProjectIdInput] = useState<string>(activeProfile.id);
  const [databaseIdInput, setDatabaseIdInput] = useState<string>(
    isEditablePlaceholder(activeProfile.databaseId) ? '' : activeProfile.databaseId
  );
  const [collectionIdInput, setCollectionIdInput] = useState<string>(
    isEditablePlaceholder(activeProfile.collectionId) ? '' : activeProfile.collectionId
  );
  const [bucketIdInput, setBucketIdInput] = useState<string>(
    isEditablePlaceholder(activeProfile.bucketId) ? '' : activeProfile.bucketId
  );
  const [isConnecting, setIsConnecting] = useState<boolean>(false);

  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [jsonText, setJsonText] = useState<string>('');
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [copiedSetupNote, setCopiedSetupNote] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const latest = getActiveProjectProfile();
    setEndpointInput(latest.endpoint);
    setProjectIdInput(latest.id);
    setDatabaseIdInput(isEditablePlaceholder(latest.databaseId) ? '' : latest.databaseId);
    setCollectionIdInput(isEditablePlaceholder(latest.collectionId) ? '' : latest.collectionId);
    setBucketIdInput(isEditablePlaceholder(latest.bucketId) ? '' : latest.bucketId);
    if (!latest.configured) {
      setShowIdEditor(true);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const totalStudents = countStudentsInData(appData);
  const totalTeachers = appData.teachers?.length || 0;
  const totalSubjects = appData.subjects?.length || 0;
  const totalMembers = appData.churchMembers?.length || 0;
  const totalChildren = appData.churchChildren?.length || 0;

  const handleSaveAndConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackDb = !isEditablePlaceholder(activeProfile.databaseId) ? activeProfile.databaseId : '';
    const cleanDb = (databaseIdInput.trim() || fallbackDb).trim();
    const cleanCol = collectionIdInput.trim();
    const cleanBucket = bucketIdInput.trim();
    const cleanProject = projectIdInput.trim();
    const cleanEndpoint = endpointInput.trim();

    if (!cleanDb || isEditablePlaceholder(cleanDb)) {
      setStatusIsError(true);
      setStatusMessage('እባክዎ ትክክለኛውን Appwrite Database ID ያስገቡ!');
      return;
    }
    if (!cleanCol || isEditablePlaceholder(cleanCol)) {
      setStatusIsError(true);
      setStatusMessage('እባክዎ ትክክለኛውን Appwrite Collection / Table ID ያስገቡ!');
      return;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(cleanDb) || !/^[a-zA-Z0-9._-]+$/.test(cleanCol)) {
      setStatusIsError(true);
      setStatusMessage('Database ID እና Collection ID የእንግሊዝኛ ፊደላትን፣ ቁጥሮችን፣ ".", "_" ወይም "-" ብቻ መያዝ አለባቸው።');
      return;
    }
    if (cleanCol === cleanDb || (cleanBucket && cleanCol === cleanBucket) || cleanCol === '6b1a2d0900101d27b361') {
      setStatusIsError(true);
      setStatusMessage('በCollection / Table ID ሳጥን ውስጥ የStorage Bucket ID ወይም የDatabase ID አያስገቡ (ትክክለኛው Collection ID: 6b19bd2d0039b54a5d42)።');
      return;
    }

    setIsConnecting(true);
    setStatusIsError(false);
    setStatusMessage('ከAppwrite ዳታቤዝ ጋር በመገናኘት ላይ...');

    saveAppwriteRuntimeConfig({
      endpoint: cleanEndpoint || undefined,
      projectId: cleanProject || undefined,
      databaseId: cleanDb,
      collectionId: cleanCol,
      bucketId: cleanBucket || undefined
    });

    const ok = await syncAppDataToAppwrite(appData);
    setIsConnecting(false);

    if (ok) {
      setStatusIsError(false);
      setStatusMessage(
        `✓ በተሳካ ሁኔታ ተገናኝቷል! Database (${cleanDb}) እና Collection (${cleanCol}) አሁን በቀጥታ እየሰሩ ነው።`
      );
      setShowIdEditor(false);
    } else {
      setStatusIsError(true);
      setStatusMessage(
        currentDiagnostic.errorMessage ||
          'IDs ተቀምጠዋል ነገር ግን ወደ Appwrite መላክ አልተሳካም። በAppwrite Console ውስጥ Table/Collection፣ Attributes እና Permissions መዘጋጀታቸውን ያረጋግጡ።'
      );
    }
  };

  const handleResetIds = () => {
    const resetProfile = resetAppwriteRuntimeConfig();
    setEndpointInput(resetProfile.endpoint);
    setProjectIdInput(resetProfile.id);
    setDatabaseIdInput(isEditablePlaceholder(resetProfile.databaseId) ? '' : resetProfile.databaseId);
    setCollectionIdInput(isEditablePlaceholder(resetProfile.collectionId) ? '' : resetProfile.collectionId);
    setBucketIdInput(isEditablePlaceholder(resetProfile.bucketId) ? '' : resetProfile.bucketId);
    setStatusIsError(false);
    setStatusMessage('የAppwrite IDs ወደ ነባሪው ቅንብር ተመልሰዋል።');
  };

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
        `✓ JSON መረጃው በተሳካ ሁኔታ ገብቷል! (ተማሪዎች፦ ${stCount}፣ የቤተክርስቲያን አባላት፦ ${mCount}፣ የ0-14 ልጆች፦ ${cCount}፣ ትምህርቶች፦ ${subjCount}፣ መምህራን፦ ${tCount})`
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

  const appwriteSchemaGuide = [
    `Endpoint: ${activeProfile.endpoint}`,
    `Project ID: ${activeProfile.id}`,
    `Database ID: ${activeProfile.databaseId}`,
    `Collection / Table ID: ${activeProfile.collectionId}`,
    `  - Attribute: payload (String, size: 1000000, required)`,
    `  - Attribute: clientId (String, size: 128, optional)`,
    `  - Attribute: updatedAt (String, size: 64, optional)`,
    `Bucket ID: ${activeProfile.bucketId}`,
    `Permissions: Role Any or Users -> Create, Read, Update, Delete`
  ].join('\n');

  const copyAppwriteSetup = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(appwriteSchemaGuide).catch(() => {});
    }
    setCopiedSetupNote(true);
    setTimeout(() => setCopiedSetupNote(false), 2500);
  };

  const handleForceSync = async () => {
    setStatusIsError(false);
    setStatusMessage(`ዳታውን ወደ Appwrite (${activeProfile.id}) በመላክ ላይ...`);
    const ok = await syncAppDataToAppwrite(appData);
    if (ok) {
      setStatusIsError(false);
      setStatusMessage(`✓ ሁሉም መረጃ ወደ Appwrite (${activeProfile.id}) በሚገባ ተልኳል!`);
    } else {
      setStatusIsError(true);
      setStatusMessage(
        currentDiagnostic.errorMessage ||
          'ወደ Appwrite መላክ አልተሳካም። እባክዎ በAppwrite Console ውስጥ Database/Collection፣ Attributes እና Permissions መዘጋጀታቸውን ያረጋግጡ።'
      );
    }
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
                የAppwrite ዳታቤዝ & JSON መቀበያ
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
              activeProfile.configured && syncStatus === 'connected'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
                <span>Appwrite Project፦ {activeProfile.id}</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    syncStatus === 'connected'
                      ? 'bg-emerald-700'
                      : activeProfile.configured
                      ? 'bg-amber-600'
                      : 'bg-slate-600'
                  }`}
                >
                  {syncStatus === 'connected'
                    ? 'Appwrite ተገናኝቷል'
                    : activeProfile.configured
                    ? 'ከመስመር ውጭ (Local)'
                    : 'Collection ID ገና አልተሞላም'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowIdEditor((prev) => !prev)}
                  className="bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Settings2 className="w-3 h-3" />
                  <span>{showIdEditor ? 'ሳጥኑን ደብቅ' : 'IDs አስተካክል / ሙላ'}</span>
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

          {/* Section 0: Direct Appwrite IDs Input Form */}
          {showIdEditor && (
            <form
              onSubmit={handleSaveAndConnect}
              className="p-4 rounded-2xl bg-sky-50/80 border-2 border-sky-300 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="font-bold text-sky-950 text-xs flex items-center gap-1.5">
                  <Settings2 className="w-4 h-4 text-sky-700" />
                  የAppwrite መለያ IDs መሙያ እና ማስተካከያ (Connection IDs)
                </h4>
                {hasCustomAppwriteRuntimeConfig() && (
                  <button
                    type="button"
                    onClick={handleResetIds}
                    className="text-[11px] font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ወደ ነባሪ መልስ</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Database ID <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={databaseIdInput}
                    onChange={(e) => setDatabaseIdInput(e.target.value)}
                    placeholder="ለምሳሌ: 6b19bcd2003577f4773d"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Collection / Table ID <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={collectionIdInput}
                    onChange={(e) => setCollectionIdInput(e.target.value)}
                    placeholder="ለምሳሌ: 6b19bd2d0039b54a5d42"
                    className={`w-full px-3 py-2 rounded-xl border bg-white font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                      !collectionIdInput.trim()
                        ? 'border-amber-500 ring-2 ring-amber-200'
                        : 'border-slate-300'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Storage Bucket ID
                  </label>
                  <input
                    type="text"
                    value={bucketIdInput}
                    onChange={(e) => setBucketIdInput(e.target.value)}
                    placeholder="ለምሳሌ: 6b1a2d0900101d27b361"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Project ID
                  </label>
                  <input
                    type="text"
                    value={projectIdInput}
                    onChange={(e) => setProjectIdInput(e.target.value)}
                    placeholder="6b199be4001b6a856dca"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Appwrite Endpoint URL
                  </label>
                  <input
                    type="text"
                    value={endpointInput}
                    onChange={(e) => setEndpointInput(e.target.value)}
                    placeholder="https://fra.cloud.appwrite.io/v1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-600">
                  ሁሉም የAppwrite መለያ IDs (Database፣ Collection እና Bucket) ተሞልተዋል፤ አስፈላጊ ከሆነ እዚህ ማስተካከል ይችላሉ።
                </span>
                <button
                  type="submit"
                  disabled={isConnecting}
                  className="bg-sky-700 hover:bg-sky-600 disabled:opacity-60 text-white font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isConnecting ? 'በመገናኘት ላይ...' : '✓ አስቀምጥና ከAppwrite ጋር አገናኝ'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Section 1: JSON Import (Primary) */}
          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
            <h4 className="font-bold text-indigo-950 text-xs flex items-center gap-1.5">
              <FileJson className="w-4 h-4 text-indigo-700" />
              1. JSON ፋይል ወይም መረጃ መቀበያ (Import JSON to Appwrite)
            </h4>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              ከቀድሞ Export የተደረገ <code>.json</code> ፋይል፣ የስርዓቱን ባክአፕ JSON ወይም ማንኛውንም የተማሪዎችና የቤተክርስቲያን መረጃ JSON በቀጥታ ወደ Appwrite ያስገቡ፦
            </p>

            {/* Merge vs Replace Mode */}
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
                  ✓ የተለጠፈውን JSON አስገባ & ወደ Appwrite ላክ
                </button>
              </div>
            )}
          </div>

          {/* Section 2: Backup Download & Force Sync */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
              <Server className="w-4 h-4 text-blue-600" />
              2. የJSON ባክአፕ ማውረጃ እና ወደ Appwrite ማስቀመጫ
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
                onClick={handleForceSync}
                className="bg-blue-800 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                ወደ Appwrite አስቀምጥ (Sync)
              </button>
            </div>
          </div>

          {/* Section 3: Appwrite Console Setup & Permissions */}
          <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
            <h4 className="font-bold text-amber-900 text-xs flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              3. የAppwrite Console መዋቅር እና ፍቃድ (Schema & Permissions)
            </h4>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              በAppwrite Console ውስጥ <strong>Databases</strong> እና <strong>Storage</strong> ፈጥረው ከዚህ ጋር መገናኘታቸውን ያረጋግጡ፦
            </p>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-slate-700 text-[11px]">የAppwrite መረጃ ቅንብር፦</span>
                <button
                  type="button"
                  onClick={copyAppwriteSetup}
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
                <pre>{appwriteSchemaGuide}</pre>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            መረጃዎ በAppwrite ({activeProfile.id}) እና በLocal Storage ይቀመጣል።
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
