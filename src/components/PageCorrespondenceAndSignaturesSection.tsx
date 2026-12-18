import React, { useMemo, useState } from 'react';
import { Lock, Mail, PenTool } from 'lucide-react';
import {
  AppData,
  OfficialSignatureRoleKey,
  PageCorrespondenceLetterRecord,
  PageLetterSignatureRecord,
  PageOfficialSignatureRecord,
  SignatureActorControl
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { PageCorrespondenceLogPanel } from './PageCorrespondenceLogPanel';
import { OFFICIAL_SIGNATURE_ROLES, PageSignaturesPanel } from './PageSignaturesPanel';
import { SignatureActorIdentity } from '../utils/signaturePermissions';
import { extractSectorLetterContext } from '../utils/sectorContextExtractor';

interface PageCorrespondenceAndSignaturesSectionProps {
  pageScopeKey: string;
  pageLabelAm: string;
  pageLabelEn: string;
  currentYear: string;
  appData: AppData;
  currentActor: SignatureActorIdentity;
  defaultHandledBy?: string;
  pageLabelsMap?: Record<string, string>;
  onSavePageCorrespondence: (pageKey: string, next: PageCorrespondenceLetterRecord[]) => void;
  onSavePageSignature: (
    pageKey: string,
    roleKey: OfficialSignatureRoleKey,
    record: PageOfficialSignatureRecord
  ) => void;
  onClearPageSignature: (pageKey: string, roleKey: OfficialSignatureRoleKey) => void;
  onSaveActorControl: (scopeKey: string, next: SignatureActorControl) => void;
}

export const PageCorrespondenceAndSignaturesSection: React.FC<
  PageCorrespondenceAndSignaturesSectionProps
> = ({
  pageScopeKey,
  pageLabelAm,
  pageLabelEn,
  currentYear,
  appData,
  currentActor,
  defaultHandledBy = '',
  pageLabelsMap,
  onSavePageCorrespondence,
  onSavePageSignature,
  onClearPageSignature,
  onSaveActorControl
}) => {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'both' | 'letters' | 'signatures'>('both');

  const pageRecords = appData.pageCorrespondenceLogs?.[pageScopeKey] || [];
  const pageSignaturesMap = appData.pageSignatures?.[pageScopeKey] || {};
  const actorControls = appData.signatureActorControls || {};
  const sectorContext = useMemo(
    () => extractSectorLetterContext(appData, pageScopeKey, currentYear, pageLabelAm),
    [appData, pageScopeKey, currentYear, pageLabelAm]
  );

  const outgoingCount = pageRecords.filter((r) => r.direction === 'outgoing').length;
  const incomingCount = pageRecords.filter((r) => r.direction === 'incoming').length;
  const signedCount = currentActor.isAdmin
    ? OFFICIAL_SIGNATURE_ROLES.filter((role) =>
        Boolean(
          pageSignaturesMap?.[role.key]?.signatureDataUrl ||
            pageSignaturesMap?.[role.key]?.signerName?.trim()
        )
      ).length
    : 0;

  const handleUpdateLetterSignatureByAdmin = (
    targetPageKey: string,
    letterId: number,
    signatureId: number,
    updater: (sig: PageLetterSignatureRecord) => PageLetterSignatureRecord
  ) => {
    if (!currentActor.isAdmin) return;
    const list = appData.pageCorrespondenceLogs?.[targetPageKey] || [];
    const nextList = list.map((letter) =>
      letter.id === letterId
        ? {
            ...letter,
            letterSignatures: (letter.letterSignatures || []).map((sig) =>
              sig.id === signatureId ? updater(sig) : sig
            ),
            updatedAt: new Date().toISOString()
          }
        : letter
    );
    onSavePageCorrespondence(targetPageKey, nextList);
  };

  return (
    <div id="page-letters-and-signatures" className="mt-6 space-y-4">
      {/* Unified Section Control Bar */}
      <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 print:hidden">
        <div className="min-w-0">
          <div className="text-[11px] font-bold text-amber-300 truncate">
            {t(pageLabelAm, pageLabelEn)}
          </div>
          <div className="text-xs sm:text-sm font-extrabold flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>
              {currentActor.isAdmin
                ? t(
                    'የገጹ ደብዳቤ ወጪ/ገቢ መዝገብ እና የ7ቱ አመራሮች ፊርማ',
                    'Page Letters Registry & Leadership Signatures'
                  )
                : t(
                    'የገጹ ደብዳቤ ወጪ/ገቢ መዝገብ (የራስዎ ፊርማ በደብዳቤ ላይ)',
                    'Page Letters Registry (Personal Signature on Letters)'
                  )}
            </span>
            <span className="text-[11px] font-bold text-slate-300 tabular-nums">
              · {t(`ወጪ ${outgoingCount} / ገቢ ${incomingCount}`, `Out ${outgoingCount} / In ${incomingCount}`)}
              {currentActor.isAdmin &&
                ` · ${t(`ፊርማ ${signedCount}/7`, `Signed ${signedCount}/7`)}`}
            </span>
          </div>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('both')}
            data-hover-info={t('የደብዳቤ መዝገብንና የ7ቱ አመራሮች ፊርማን በአንድ ላይ ያሳያል', 'Shows both Letters Registry and Leadership Signatures')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
              viewMode === 'both' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            {t('ሁለቱንም አሳይ', 'Show Both')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('letters')}
            data-hover-info={t('የገጹን ወጪ፣ ገቢ፣ የውጭ ስካን እና የውስጥ ደብዳቤዎች መዝገብ ብቻ ያሳያል', 'Show only Outgoing/Incoming/Scanned Letters Registry')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
              viewMode === 'letters'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Mail className="w-3 h-3" />
            <span>{t('ደብዳቤ ወጪ/ገቢ', 'Letters')}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('signatures')}
            data-hover-info={t('የሰብሳቢ፣ ም/ሰብሳቢና የ5ቱ ዘርፎች ፊርማ ቦታ እና ፈቃድ መቆጣጠሪያ', 'Leadership & Coordinators Signature Pad & Permissions')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
              viewMode === 'signatures'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            {currentActor.isAdmin ? (
              <PenTool className="w-3 h-3" />
            ) : (
              <Lock className="w-3 h-3" />
            )}
            <span>
              {currentActor.isAdmin
                ? t('የ7ቱ ፊርማ እና ፈቃድ', 'Signatures & Admin')
                : t('የፊርማ ሁኔታ', 'My Sign Status')}
            </span>
          </button>
        </div>
      </div>

      {(viewMode === 'both' || viewMode === 'letters') && (
        <PageCorrespondenceLogPanel
          pageScopeKey={pageScopeKey}
          pageLabelAm={pageLabelAm}
          pageLabelEn={pageLabelEn}
          currentYear={currentYear}
          records={pageRecords}
          allPageLogs={appData.pageCorrespondenceLogs}
          pageLabelsMap={pageLabelsMap}
          chapelsList={appData.chapels}
          defaultHandledBy={defaultHandledBy}
          currentActor={currentActor}
          actorControls={actorControls}
          sectorContext={sectorContext}
          onSaveRecords={(next, targetKey) =>
            onSavePageCorrespondence(targetKey || pageScopeKey, next)
          }
          onSaveActorControl={onSaveActorControl}
        />
      )}

      {(viewMode === 'both' || viewMode === 'signatures') && (
        <PageSignaturesPanel
          pageScopeKey={pageScopeKey}
          pageLabelAm={pageLabelAm}
          pageLabelEn={pageLabelEn}
          pageLabelsMap={pageLabelsMap}
          signaturesMap={pageSignaturesMap}
          allPageSignatures={appData.pageSignatures}
          allPageLogs={appData.pageCorrespondenceLogs}
          departmentDataMap={appData.departmentData}
          chapelsList={appData.chapels}
          currentActor={currentActor}
          actorControls={actorControls}
          onSaveSignature={(roleKey, rec) => onSavePageSignature(pageScopeKey, roleKey, rec)}
          onClearSignature={(roleKey) => onClearPageSignature(pageScopeKey, roleKey)}
          onSaveActorControl={onSaveActorControl}
          onUpdateLetterSignatureByAdmin={handleUpdateLetterSignatureByAdmin}
        />
      )}
    </div>
  );
};
