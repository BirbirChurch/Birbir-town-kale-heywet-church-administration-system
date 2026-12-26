import {
  AppData,
  MinistrySubmission,
  OrgUnitId,
  PlanDispatchItem,
  Role,
  Teacher
} from '../types';
import { mapToOfficialChapel } from './amharicSearchAndChapel';

export type AppNotificationCategory = 'announcement' | 'submission' | 'dispatch';

export type AppNotificationTarget =
  | { kind: 'community_feed' }
  | { kind: 'admin_view'; view: 'planDispatchTab' | 'securityMonitorTab' }
  | { kind: 'unit'; unitId: OrgUnitId; subTab?: string }
  | { kind: 'children_portal'; subTab?: string }
  | { kind: 'youth_portal'; subTab?: string }
  | { kind: 'chapels_portal'; subTab?: string; chapelName?: string };

export interface AppNotificationItem {
  id: string;
  category: AppNotificationCategory;
  title: string;
  body: string;
  senderLabel: string;
  timestamp: string;
  badgeLabelAm: string;
  badgeLabelEn: string;
  tone: 'amber' | 'sky' | 'emerald' | 'rose' | 'indigo';
  pinned?: boolean;
  target: AppNotificationTarget;
}

const STORAGE_PREFIX = 'birbir_seen_notifs_v1_';
const MAX_STORED_SEEN_IDS = 500;

export function getNotificationScopeKey(
  role: Role | null,
  unit: OrgUnitId | null,
  chapel: string | null,
  teacher?: Teacher | null
): string {
  if (!role) return 'anon';
  if (role === 'admin') return 'admin';
  if (role === 'teacher') return `teacher_${teacher?.id ?? 'unknown'}`;
  if (role === 'children_coordinator') return 'children_coordinator';
  if (role === 'youth_coordinator') return 'youth_coordinator';
  if (chapel) return `chapel_${mapToOfficialChapel(chapel)}`;
  if (unit) return `unit_${unit}`;
  return role;
}

export function loadSeenNotificationIds(scopeKey: string): Set<string> {
  if (typeof window === 'undefined' || !scopeKey) return new Set();
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${scopeKey}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

export function saveSeenNotificationIds(scopeKey: string, ids: Set<string>): void {
  if (typeof window === 'undefined' || !scopeKey) return;
  try {
    const list = Array.from(ids);
    const trimmed =
      list.length > MAX_STORED_SEEN_IDS ? list.slice(list.length - MAX_STORED_SEEN_IDS) : list;
    window.localStorage.setItem(`${STORAGE_PREFIX}${scopeKey}`, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function getEffectiveUnit(
  currentUserRole: Role | null,
  loggedInUnit: OrgUnitId | null
): OrgUnitId | null {
  if (currentUserRole === 'children_coordinator' || currentUserRole === 'teacher') {
    return 'children_ministry';
  }
  if (currentUserRole === 'youth_coordinator') {
    return 'youth_ministry';
  }
  return loggedInUnit;
}

function resolveSenderSubmissionTarget(s: MinistrySubmission): AppNotificationTarget {
  if (s.senderUnitId === 'children_ministry') {
    return { kind: 'children_portal', subTab: 'sendToSpiritualTab' };
  }
  if (s.senderUnitId === 'youth_ministry') {
    return { kind: 'youth_portal', subTab: 'submissionsTab' };
  }
  if (s.senderUnitId === 'chapels_dept' || s.senderChapel) {
    return {
      kind: 'chapels_portal',
      subTab: 'submissions',
      chapelName: s.senderChapel
    };
  }
  if (
    s.senderUnitId === 'auditor' ||
    s.senderUnitId === 'holistic_community' ||
    s.senderUnitId === 'development' ||
    s.senderUnitId === 'office' ||
    s.senderUnitId === 'admin_finance'
  ) {
    return { kind: 'unit', unitId: s.senderUnitId, subTab: 'send_to_authority' };
  }
  return { kind: 'unit', unitId: s.senderUnitId, subTab: 'send_to_spiritual' };
}

function resolveDispatchReceiverTarget(d: PlanDispatchItem): AppNotificationTarget {
  if (d.targetUnitId === 'children_ministry') {
    return { kind: 'children_portal', subTab: 'planReportTab' };
  }
  if (d.targetUnitId === 'youth_ministry') {
    return { kind: 'youth_portal', subTab: 'plansTab' };
  }
  if (d.targetUnitId === 'chapels_dept') {
    return {
      kind: 'chapels_portal',
      subTab: 'plans',
      chapelName: d.targetChapel
    };
  }
  return { kind: 'unit', unitId: d.targetUnitId, subTab: 'plans' };
}

function statusFeedbackMeta(status: MinistrySubmission['status']): {
  labelAm: string;
  labelEn: string;
  tone: AppNotificationItem['tone'];
} {
  switch (status) {
    case 'pending_spiritual':
      return { labelAm: 'አዲስ የቀረበ ሰነድ', labelEn: 'Pending Spiritual', tone: 'sky' };
    case 'returned_by_spiritual':
      return { labelAm: 'ከመንፈሳዊ ዘርፍ ተመልሷል', labelEn: 'Returned by Spiritual', tone: 'rose' };
    case 'approved_spiritual':
      return { labelAm: 'በመንፈሳዊ ዘርፍ ጸድቋል', labelEn: 'Spiritual Approved', tone: 'emerald' };
    case 'forwarded_to_admin':
      return { labelAm: 'ወደ አስተዳደር ተላልፏል', labelEn: 'Forwarded to Admin', tone: 'indigo' };
    case 'acknowledged_by_admin':
      return { labelAm: 'በአስተዳደር ተቀባይነት አግኝቷል', labelEn: 'Admin Acknowledged', tone: 'emerald' };
    case 'forwarded_to_elders':
      return { labelAm: 'ለሽማግሌዎች ጉባኤ ቀርቧል', labelEn: 'For Elders Council', tone: 'amber' };
    case 'returned_by_elders':
      return { labelAm: 'ከሽማግሌዎች ጉባኤ ተመልሷል', labelEn: 'Returned by Elders', tone: 'rose' };
    case 'approved_by_elders':
      return { labelAm: 'በሽማግሌዎች ጉባኤ ጸድቋል', labelEn: 'Approved by Elders', tone: 'emerald' };
    case 'endorsed_for_assembly':
      return { labelAm: 'ለጠቅላላ ጉባኤ ቀርቧል', labelEn: 'Endorsed for Assembly', tone: 'indigo' };
    default:
      return { labelAm: 'መልዕክት', labelEn: 'Update', tone: 'sky' };
  }
}

export function buildUserNotifications(params: {
  appData: AppData | null;
  currentUserRole: Role | null;
  loggedInUnit: OrgUnitId | null;
  loggedInChapel: string | null;
  loggedInTeacher: Teacher | null;
}): AppNotificationItem[] {
  const { appData, currentUserRole, loggedInUnit, loggedInChapel } = params;
  if (!appData || !currentUserRole) return [];

  const items: AppNotificationItem[] = [];
  const effectiveUnit = getEffectiveUnit(currentUserRole, loggedInUnit);
  const officialChapel = loggedInChapel ? mapToOfficialChapel(loggedInChapel) : null;
  const isAdmin = currentUserRole === 'admin';

  // 1. Church-wide Announcements (visible across all logged-in workspaces)
  (appData.announcements || []).forEach((ann) => {
    items.push({
      id: `ann_${ann.id}_${ann.createdAt}`,
      category: 'announcement',
      title: ann.title,
      body: ann.body,
      senderLabel: `${ann.postedBy}${ann.category ? ` · ${ann.category}` : ''}`,
      timestamp: ann.createdAt || '',
      badgeLabelAm: ann.category === 'አስቸኳይ' ? 'አስቸኳይ ማስታወቂያ' : 'ማስታወቂያ',
      badgeLabelEn: ann.category === 'አስቸኳይ' ? 'Urgent Notice' : 'Announcement',
      tone: ann.category === 'አስቸኳይ' ? 'rose' : 'amber',
      pinned: Boolean(ann.pinned),
      target: { kind: 'community_feed' }
    });
  });

  // 2. Submissions Inbox & Decision Replies
  (appData.submissions || []).forEach((sub) => {
    const versionStamp =
      sub.updatedAt ||
      sub.endorsedForAssemblyAt ||
      sub.eldersReviewedAt ||
      sub.adminReviewedAt ||
      sub.spiritualReviewedAt ||
      sub.submittedAt;

    const isPendingForSpiritual =
      sub.status === 'pending_spiritual' && (isAdmin || effectiveUnit === 'spiritual_council');
    const isPendingForAdminOrOffice =
      (sub.status === 'approved_spiritual' || sub.status === 'forwarded_to_admin') &&
      (isAdmin || effectiveUnit === 'admin_finance' || effectiveUnit === 'office');
    const isPendingForElders =
      sub.status === 'forwarded_to_elders' && (isAdmin || effectiveUnit === 'elders_council');
    const isPendingForAssembly =
      sub.status === 'endorsed_for_assembly' && (isAdmin || effectiveUnit === 'general_assembly');

    if (isPendingForSpiritual) {
      items.push({
        id: `sub_inbox_sp_${sub.id}_${sub.status}_${versionStamp}`,
        category: 'submission',
        title: sub.title,
        body:
          sub.content?.slice(0, 140) ||
          `${sub.senderUnitName}${sub.senderChapel ? ` (${sub.senderChapel})` : ''}`,
        senderLabel: `${sub.senderUnitName}${sub.senderChapel ? ` · ${sub.senderChapel}` : ''}`,
        timestamp: versionStamp || '',
        badgeLabelAm: 'ለመንፈሳዊ ዘርፍ የመጣ ሰነድ',
        badgeLabelEn: 'For Spiritual Review',
        tone: 'sky',
        target: { kind: 'unit', unitId: 'spiritual_council', subTab: 'spiritual_review' }
      });
    } else if (isPendingForAdminOrOffice) {
      const targetUnit: OrgUnitId =
        effectiveUnit === 'office' ? 'office' : 'admin_finance';
      items.push({
        id: `sub_inbox_adm_${sub.id}_${sub.status}_${versionStamp}`,
        category: 'submission',
        title: sub.title,
        body:
          sub.forwardedToAdminNote ||
          sub.spiritualNote ||
          sub.content?.slice(0, 140) ||
          sub.senderUnitName,
        senderLabel: sub.senderUnitName,
        timestamp: versionStamp || '',
        badgeLabelAm: 'ከመንፈሳዊ ዘርፍ የተላለፈ',
        badgeLabelEn: 'Forwarded to Admin/Office',
        tone: 'indigo',
        target: { kind: 'unit', unitId: targetUnit, subTab: 'admin_inbox' }
      });
    } else if (isPendingForElders) {
      items.push({
        id: `sub_inbox_eld_${sub.id}_${sub.status}_${versionStamp}`,
        category: 'submission',
        title: sub.title,
        body:
          sub.forwardedToEldersNote ||
          sub.content?.slice(0, 140) ||
          sub.senderUnitName,
        senderLabel: sub.senderUnitName,
        timestamp: versionStamp || '',
        badgeLabelAm: 'ለሽማግሌዎች ጉባኤ የቀረበ',
        badgeLabelEn: 'Elders Queue',
        tone: 'amber',
        target: { kind: 'unit', unitId: 'elders_council', subTab: 'elders_submissions' }
      });
    } else if (isPendingForAssembly) {
      items.push({
        id: `sub_inbox_ga_${sub.id}_${sub.status}_${versionStamp}`,
        category: 'submission',
        title: sub.title,
        body:
          sub.endorsedForAssemblyNote ||
          sub.eldersNote ||
          sub.content?.slice(0, 140) ||
          sub.senderUnitName,
        senderLabel: sub.senderUnitName,
        timestamp: versionStamp || '',
        badgeLabelAm: 'ለጠቅላላ ጉባኤ የቀረበ',
        badgeLabelEn: 'General Assembly Queue',
        tone: 'indigo',
        target: { kind: 'unit', unitId: 'general_assembly', subTab: 'elders_submissions' }
      });
    }

    // Sender status feedback notifications (when the user's own unit/chapel submitted it and got reviewed)
    const belongsToCurrentSender = officialChapel
      ? Boolean(sub.senderChapel && mapToOfficialChapel(sub.senderChapel) === officialChapel)
      : effectiveUnit
      ? sub.senderUnitId === effectiveUnit && !officialChapel
      : false;

    const isReturnedForAdmin =
      isAdmin && (sub.status === 'returned_by_spiritual' || sub.status === 'returned_by_elders');

    if ((belongsToCurrentSender && sub.status !== 'pending_spiritual') || isReturnedForAdmin) {
      const meta = statusFeedbackMeta(sub.status);
      const replyNote =
        sub.eldersNote ||
        sub.adminNote ||
        sub.spiritualNote ||
        sub.endorsedForAssemblyNote ||
        sub.content?.slice(0, 120) ||
        '';
      items.push({
        id: `sub_reply_${sub.id}_${sub.status}_${versionStamp}`,
        category: 'submission',
        title: sub.title,
        body: replyNote,
        senderLabel: `${sub.senderUnitName}${sub.senderChapel ? ` · ${sub.senderChapel}` : ''}`,
        timestamp: versionStamp || '',
        badgeLabelAm: meta.labelAm,
        badgeLabelEn: meta.labelEn,
        tone: meta.tone,
        target: resolveSenderSubmissionTarget(sub)
      });
    }
  });

  // 3. Incoming Pending Plan Dispatches (and Returned Dispatches for senders)
  (appData.planDispatches || []).forEach((disp) => {
    if (disp.status === 'pending') {
      const matchesChapel =
        officialChapel &&
        disp.targetUnitId === 'chapels_dept' &&
        (!disp.targetChapel || mapToOfficialChapel(disp.targetChapel) === officialChapel);
      const matchesUnit =
        !officialChapel &&
        effectiveUnit &&
        disp.targetUnitId === effectiveUnit;

      if (matchesChapel || matchesUnit || isAdmin) {
        items.push({
          id: `disp_pending_${disp.id}_${disp.sentAt}`,
          category: 'dispatch',
          title: disp.title || `${disp.year} ዓ/ም ዕቅድ`,
          body: `${disp.targetUnitName}${disp.targetChapel ? ` (${disp.targetChapel})` : ''} · ${disp.plans.length} ተግባራት`,
          senderLabel: disp.sentByName || 'ማዕከል',
          timestamp: disp.sentAt || '',
          badgeLabelAm: 'አዲስ የተላከ ዕቅድ',
          badgeLabelEn: 'New Dispatched Plan',
          tone: 'emerald',
          target: resolveDispatchReceiverTarget(disp)
        });
      }
    } else if (disp.status === 'returned') {
      const isCentralSender =
        isAdmin ||
        effectiveUnit === 'spiritual_council' ||
        effectiveUnit === 'office' ||
        effectiveUnit === 'elders_council' ||
        (effectiveUnit && disp.sentByUnitId === effectiveUnit);
      if (isCentralSender) {
        items.push({
          id: `disp_ret_${disp.id}_${disp.acceptedAt || disp.sentAt}`,
          category: 'dispatch',
          title: `${disp.title} (${disp.targetChapel || disp.targetUnitName})`,
          body: disp.receiverNote || 'ዕቅዱ በመልዕክት ተመልሷል',
          senderLabel: disp.targetChapel || disp.targetUnitName,
          timestamp: disp.acceptedAt || disp.sentAt || '',
          badgeLabelAm: 'የተመለሰ ዕቅድ',
          badgeLabelEn: 'Returned Plan',
          tone: 'rose',
          target: isAdmin
            ? { kind: 'admin_view', view: 'planDispatchTab' }
            : {
                kind: 'unit',
                unitId: effectiveUnit || 'spiritual_council',
                subTab: 'plan_dispatch'
              }
        });
      }
    }
  });

  // 4. Gospel Ministry Overdue Monthly Payment Alerts & Paid Confirmations (routed to each chapel's page)
  (appData.departmentData?.evangelism?.evangelismOverdueAlerts || []).forEach((alert) => {
    const alertChapelOfficial = alert.chapel ? mapToOfficialChapel(alert.chapel) : '';
    const canView =
      isAdmin ||
      effectiveUnit === 'evangelism' ||
      (officialChapel && alertChapelOfficial === officialChapel) ||
      (!officialChapel && effectiveUnit === 'chapels_dept');
    if (!canView) return;

    const confirmations = alert.paymentConfirmations || [];

    if (alert.status === 'active' && alert.unpaidMembers.length > 0) {
      const paidNote =
        confirmations.length > 0 ? ` · ✓ ${confirmations.length} ክፍያ ተፈጽሟል` : '';
      items.push({
        id: `evang_overdue_${alert.id}_${alert.lastUpdatedAt || alert.sentAt}`,
        category: 'announcement',
        tone: 'rose',
        pinned: true,
        badgeLabelAm: alert.isAutoGenerated
          ? 'ወርሃዊ ክፍያ (በራሱ የተላከ)'
          : 'የወንጌል ክፍያ ማሳወቂያ',
        badgeLabelEn: alert.isAutoGenerated ? 'Auto Payment Alert' : 'Gospel Payment Overdue',
        title: `${alert.chapel} — ${alert.unpaidMembers.length} አባላት ወርሃዊ ክፍያ አልከፈሉም`,
        body: `ያልተከፈሉ ወራት፦ ${alert.checkedMonthLabels.join('፣ ')}${paidNote}${alert.note ? ` · ${alert.note}` : ''}`,
        senderLabel: alert.sentByName || 'የወንጌል አገልግሎት',
        timestamp: alert.lastUpdatedAt || alert.sentAt || '',
        target: {
          kind: 'chapels_portal',
          subTab: 'evangelism_alerts',
          chapelName: alert.chapel
        }
      });
    }

    if (confirmations.length > 0) {
      const latestTs = confirmations.reduce(
        (max, c) => (Date.parse(c.confirmedAt) > Date.parse(max) ? c.confirmedAt : max),
        confirmations[0].confirmedAt || alert.lastUpdatedAt || alert.sentAt || ''
      );
      const preview = confirmations
        .slice(0, 2)
        .map((c) => c.message)
        .join(' · ');
      const extraCount = confirmations.length > 2 ? ` (+${confirmations.length - 2})` : '';
      items.push({
        id: `evang_paid_${alert.id}_${confirmations.length}_${latestTs}`,
        category: 'announcement',
        tone: 'emerald',
        badgeLabelAm: 'ክፍያ ተፈጽሟል ✓',
        badgeLabelEn: 'Payment Confirmed',
        title:
          alert.status === 'resolved' && alert.unpaidMembers.length === 0
            ? `${alert.chapel} — ሁሉም ክፍያቸውን አጠናቀዋል ✓`
            : `${alert.chapel} — ${confirmations.length} ክፍያ ተረጋግጧል ✓`,
        body: `${preview}${extraCount}`,
        senderLabel: 'ሲስተም · የወንጌል አገልግሎት',
        timestamp: latestTs,
        target: {
          kind: 'chapels_portal',
          subTab: 'evangelism_alerts',
          chapelName: alert.chapel
        }
      });
    }
  });

  // Sort pinned announcements first? No, newest-first chronologically so unread latest messages always float on top,
  // with pinned items getting a small boost only if timestamps tie.
  return items.sort((a, b) => {
    const tA = a.timestamp ? Date.parse(a.timestamp) || 0 : 0;
    const tB = b.timestamp ? Date.parse(b.timestamp) || 0 : 0;
    if (tB !== tA) return tB - tA;
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.id.localeCompare(a.id);
  });
}
