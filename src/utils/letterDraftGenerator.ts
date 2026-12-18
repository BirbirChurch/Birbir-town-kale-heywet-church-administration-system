import { formatDualDateText } from './ethiopianDate';

export type LetterIntentKind =
  | 'auto'
  | 'financial_support'
  | 'event_program'
  | 'resource_facility'
  | 'hr_assignment'
  | 'report_approval'
  | 'general';

export interface LetterBodyGenerationParams {
  sectorNameAm: string;
  recipientAm: string;
  direction: 'outgoing' | 'incoming';
  category?: string;
  subject: string;
  keyPoint?: string;
  dateIso?: string;
  handledBy?: string;
  letterTypeLabel?: string;
  intentKind?: LetterIntentKind;
  requestedAmount?: string;
  purposeDetail?: string;
  eventDateOrPeriod?: string;
  eventLocation?: string;
  participantsOrItemDetail?: string;
  sectorContextSummary?: string;
  includeSectorContext?: boolean;
  linkedPlanTask?: string;
  planUnit?: string;
  planAnnualTarget?: string;
  planQuarterPeriod?: string;
  planQuarterDone?: string;
  planOwnerRole?: string;
}

const cleanLine = (val?: string): string =>
  String(val || '')
    .replace(/\r/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const stripTrailingPunct = (val: string): string => val.replace(/[።.!?\s]+$/g, '').trim();

const formatBirrAmountText = (rawAmount?: string): string => {
  const trimmed = cleanLine(rawAmount);
  if (!trimmed) return '';
  const numericOnly = trimmed.replace(/,/g, '');
  if (/^\d+(\.\d+)?$/.test(numericOnly)) {
    const formatted = Number(numericOnly).toLocaleString('en-US');
    return `${formatted} ብር`;
  }
  if (/ብር|etb|birr/i.test(trimmed)) return trimmed;
  return `${trimmed} ብር`;
};

export function detectLetterIntentKind(
  subject: string,
  keyPoint?: string,
  category?: string,
  explicitIntent?: LetterIntentKind
): Exclude<LetterIntentKind, 'auto'> {
  if (explicitIntent && explicitIntent !== 'auto') {
    return explicitIntent;
  }

  const combined = `${subject || ''} ${keyPoint || ''} ${category || ''}`.toLowerCase();

  if (
    /ገንዘብ|ብር|በጀት|ፋይናንስ|ወጪ|ክፍያ|ደመወዝ|ዕርዳታ|እርዳታ|budget|fund|finance|money|aid|stipend|fee|etb|birr/.test(
      combined
    ) ||
    (/ድጋፍ/.test(combined) && !/የሕይወት|ምስክርነት|ዝውውር/.test(combined))
  ) {
    return 'financial_support';
  }

  if (
    /ቁሳቁስ|ንብረት|አዳራሽ|ክፍል|መሳሪያ|መጻሕፍት|መጽሐፍ|ወንበር|ድምጽ|ኮምፒውተር|መኪና|ግዢ|material|equipment|hall|room|asset/.test(
      combined
    )
  ) {
    return 'resource_facility';
  }

  if (
    /ስብሰባ|ጉባኤ|ፕሮግራም|በዓል|ጥሪ|ሥልጠና|ስልጠና|ኮንፈረንስ|ሴሚናር|ጥምቀት|ጉብኝት|meeting|conference|program|training|event/.test(
      combined
    )
  ) {
    return 'event_program';
  }

  if (
    /አገልጋይ|ምደባ|ዝውውር|ፈቃድ|ሹመት|ቅጥር|መምህር|ሠራተኛ|ሰራተኛ|ምስክርነት|assign|leave|transfer|staff|hr/.test(
      combined
    )
  ) {
    return 'hr_assignment';
  }

  if (/ሪፖርት|ግምገማ|አፈጻጸም|ዕቅድ|እቅድ|ማጽደቅ|report|plan|approval|audit/.test(combined)) {
    return 'report_approval';
  }

  return 'general';
}

/**
 * Generates a rich, multi-paragraph formal Ethiopian Kale Heywet Church letter body
 * from a concise core subject / key point, factoring in intent-specific parameters
 * (such as requested Birr amount & purpose) and real items registered under that sector.
 */
export function buildStructuredChurchLetterBody(params: LetterBodyGenerationParams): string {
  const sector = cleanLine(params.sectorNameAm) || 'የቤተክርስቲያን አገልግሎት ክፍል';
  const recipient = cleanLine(params.recipientAm) || 'የሚመለከተው አካል';
  const category = cleanLine(params.category) || 'መደበኛ ደብዳቤ';
  const rawSubject = stripTrailingPunct(cleanLine(params.subject)) || 'የአገልግሎት እና የአስተዳደር ጉዳይ';
  const rawKeyPoint = stripTrailingPunct(cleanLine(params.keyPoint));
  const amountText = formatBirrAmountText(params.requestedAmount);
  const purposeText = stripTrailingPunct(cleanLine(params.purposeDetail));
  const whenText = stripTrailingPunct(cleanLine(params.eventDateOrPeriod || params.planQuarterPeriod));
  const whereText = stripTrailingPunct(cleanLine(params.eventLocation));
  const whoOrItemText = stripTrailingPunct(cleanLine(params.participantsOrItemDetail));
  const planTaskText = stripTrailingPunct(cleanLine(params.linkedPlanTask));
  const planUnitText = stripTrailingPunct(cleanLine(params.planUnit));
  const planTargetText = stripTrailingPunct(cleanLine(params.planAnnualTarget));
  const planDoneText = stripTrailingPunct(cleanLine(params.planQuarterDone));
  const planOwnerText = stripTrailingPunct(cleanLine(params.planOwnerRole));
  const sectorContext =
    params.includeSectorContext === false ? '' : cleanLine(params.sectorContextSummary);

  const dateText = params.dateIso ? formatDualDateText(params.dateIso) : '';
  const isIncoming = params.direction === 'incoming';
  const resolvedIntent = detectLetterIntentKind(
    rawSubject,
    `${rawKeyPoint} ${purposeText} ${amountText}`,
    category,
    params.intentKind
  );

  const isExternalGovOrOrg =
    category.includes('ውጫዊ') ||
    category.includes('መንግሥታዊ') ||
    recipient.includes('መስሪያ ቤት') ||
    recipient.includes('አስተዳደር') ||
    recipient.includes('ቢሮ') ||
    recipient.includes('ኮሚሽን') ||
    recipient.includes('ድርጅት');

  const openingParagraph = isIncoming
    ? `በጌታችንና በመድኃኒታችን በኢየሱስ ክርስቶስ ስም ሰላምታ እያቀረብን፣ በ${
        dateText ? `ቀን ${dateText} ` : ''
      }ከ${recipient} በ"${rawSubject}" ጉዳይ ዙሪያ የደረሰንን ደብዳቤና መልዕክት በ${sector} በኩል በአግባቡ ተቀብለን መዝግበናል።`
    : isExternalGovOrOrg
    ? `በቅድሚያ ለ${recipient} የላቀ አክብሮታችንን እና ሰላምታችንን እያቀረብን፣ የብርብር ከተማ አጥቢያ ቃለ ሕይወት ቤተ ክርስቲያን ${sector} በ"${rawSubject}" ጉዳይ ዙሪያ ይህንን ይፋዊ ደብዳቤ በአክብሮት ያቀርባል።`
    : `በጌታችንና በመድኃኒታችን በኢየሱስ ክርስቶስ ስም መንፈሳዊ ሰላምታችንን እያቀረብን፣ በብርብር ከተማ አጥቢያ ቃለ ሕይወት ቤተ ክርስቲያን የ${sector} ከፍሉን ኃላፊነትና የቤተ ክርስቲያኒቱን የአገልግሎት ሥርዓት መሠረት በማድረግ "${rawSubject}" በሚል ርዕስ ይህንን ደብዳቤ ለ${recipient} አቅርበናል።`;

  const planClauseParts: string[] = [];
  if (planTaskText) planClauseParts.push(`ከዕቅዱ ዋና ተግባር ("${planTaskText}")`);
  if (planTargetText) {
    planClauseParts.push(`የዓመቱ ግብ፦ ${planTargetText}${planUnitText ? ` ${planUnitText}` : ''}`);
  } else if (planUnitText) {
    planClauseParts.push(`መለኪያ፦ ${planUnitText}`);
  }
  if (planDoneText) planClauseParts.push(`እስካሁን ክንውን፦ ${planDoneText}`);
  if (whenText) planClauseParts.push(`ወቅት/ሩብ ዓመት፦ ${whenText}`);
  if (planOwnerText) planClauseParts.push(`ኃላፊ፦ ${planOwnerText}`);
  const planAlignmentClause =
    planClauseParts.length > 0
      ? `በክፍሉ ዓመታዊ ዕቅድ መሠረት (${planClauseParts.join('፣ ')}) የተደራጀውን መረጃ መነሻ በማድረግ፣ `
      : '';

  const sectorContextClause = sectorContext
    ? `${sectorContext.replace(/።+$/, '')}። ${planAlignmentClause}ይህንን በክፍላችን ሥር ያለውን ነባራዊ የአገልግሎት ስፋትና ኃላፊነት ታሳቢ በማድረግ፣ `
    : planAlignmentClause;

  let coreExplanationParagraph = '';

  if (resolvedIntent === 'financial_support' && !isIncoming) {
    const amountClause = amountText
      ? `በጠቅላላው ${amountText} (የገንዘብ ድጋፍ / በጀት)`
      : 'አስፈላጊውን የገንዘብ ድጋፍ / በጀት';
    const purposeClause = purposeText
      ? `በዋናነት ${purposeText}ን ለማከናወንና ለተገቢው አገልግሎት ለማዋል`
      : rawKeyPoint
      ? `${rawKeyPoint}ን ለማስፈጸም`
      : `በክፍሉ የጸደቀውን መንፈሳዊና አገልግሎታዊ ተግባር ለማከናወን`;
    const timelineClause = whenText ? ` (የሚፈለግበት ጊዜ፦ ${whenText})` : '';
    const extraKeyNote =
      rawKeyPoint && rawKeyPoint !== purposeText ? ` በተጨማሪም ${rawKeyPoint}።` : '';

    coreExplanationParagraph = `${sectorContextClause}${sector} በያዘው ዕቅድ መሠረት ${purposeClause} ${amountClause} እንዲፈቀድልን በትህትና እንጠይቃለን${timelineClause}።${extraKeyNote} የቀረበው የገንዘብ ጥያቄ በቀጥታ በክፍላችን ሥር የሚገኙ ተገልጋዮችንና አገልግሎቶችን በጥራትና በቀጣይነት ለመደገፍ የታለመ መሆኑን በግልጽ እናሳውቃለን።`;
  } else if (resolvedIntent === 'resource_facility' && !isIncoming) {
    const itemClause = whoOrItemText
      ? `የተጠቀሰውን ${whoOrItemText}`
      : 'ለአገልግሎቱ የሚያስፈልጉ ቁሳቁሶችንና መገልገያዎችን';
    const purposeClause = purposeText || rawKeyPoint || `${rawSubject}ን በአግባቡ ለማከናወን`;
    coreExplanationParagraph = `${sectorContextClause}ክፍላችን ለ${purposeClause} ይረዳው ዘንድ ${itemClause} እንዲመቻችለት ወይም እንዲፈቀድለት በአክብሮት ይጠይቃል።${
      amountText ? ` ለዚሁ ጉዳይ የሚያስፈልገው ግምታዊ ወጪም ${amountText} መሆኑ ተለይቷል።` : ''
    } ይህንን አቅርቦት ማሟላት በክፍሉ ሥር የተጀመሩ ተግባራትን ያለመቆራረጥ ለማስቀጠል ወሳኝ ሚና አለው።`;
  } else if (resolvedIntent === 'event_program' && !isIncoming) {
    const detailBits: string[] = [];
    if (whenText) detailBits.push(`የሚካሄድበት ጊዜ፦ ${whenText}`);
    if (whereText) detailBits.push(`ቦታ፦ ${whereText}`);
    if (whoOrItemText) detailBits.push(`ተሳታፊዎች፦ ${whoOrItemText}`);
    const detailsText = detailBits.length > 0 ? ` (${detailBits.join('፣ ')})` : '';
    const goalText = purposeText || rawKeyPoint || `${rawSubject}ን በተሳካ ሁኔታ ማከናወን`;
    coreExplanationParagraph = `${sectorContextClause}${sector} "${rawSubject}" በተሰኘ ጉዳይ ላይ ዝርዝር ዝግጅት ያደረገ ሲሆን፣ ዋና ዓላማውም ${goalText} ነው${detailsText}።${
      amountText ? ` ለፕሮግራሙ ማስፈጸሚያ የሚያስፈልገው በጀትም ${amountText} ነው።` : ''
    } ስለሆነም ፕሮግራሙ በመንፈሳዊ ሥርዓትና በተሳካ ሁኔታ እንዲከናወን አስፈላጊው ሁሉ ታሳቢ እንዲደረግ እንገልጻለን።`;
  } else if (resolvedIntent === 'hr_assignment' && !isIncoming) {
    const personClause = whoOrItemText ? `ባለጉዳዩን/አገልጋዩን (${whoOrItemText}) በተመለከተ` : '';
    const reasonClause = purposeText || rawKeyPoint || `${rawSubject}ን በተመለከተ`;
    const periodClause = whenText ? ` ለ${whenText} ጊዜ` : '';
    coreExplanationParagraph = `${sectorContextClause}${personClause ? `${personClause} ` : ''}${reasonClause}${periodClause} በቤተ ክርስቲያኒቱ የአገልግሎት ሥርዓትና መመሪያ መሠረት እንዲታይልን አቅርበናል። ክፍሉ በሥሩ ያለውን የአገልግሎት ፍላጎት በመገምገም ይህ እርምጃ ለአጠቃላይ ሥራው ውጤታማነት አስፈላጊ መሆኑን አረጋግጧል።`;
  } else if (resolvedIntent === 'report_approval' && !isIncoming) {
    const periodClause = whenText ? `የ${whenText} ` : '';
    const summaryClause =
      purposeText || rawKeyPoint || `${rawSubject}ን በተመለከተ የተከናወኑ ዋና ዋና ተግባራትን`;
    coreExplanationParagraph = `${sectorContextClause}${sector} ${periodClause}ሪፖርትና የዕቅድ አፈጻጸም በተመለከተ ${summaryClause} አደራጅቶ ለ${recipient} አቅርቧል። በክፍላችን ሥር የተመዘገቡት ተግባራት፣ አሃዛዊ መረጃዎችና ቀጣይ የትኩረት አቅጣጫዎች በአግባቡ ተካተው ተገምግመዋል።`;
  } else if (rawKeyPoint || purposeText) {
    const focus = purposeText || rawKeyPoint;
    coreExplanationParagraph = isIncoming
      ? `የጉዳዩን ዋና ጭብጥ በዝርዝር ስንመለከት፣ ${focus}። በመሆኑም የቀረበው ሃሳብ ከቤተ ክርስቲያኒቱ መሠረታዊ ተልዕኮ፣ ከወቅታዊው የአገልግሎት ዕቅድ እና ከሚመለከታቸው ክፍሎች የሥራ ድርሻ ጋር ተጣጥሞ በተደራጀ መልኩ እንዲታይና ተገቢው ክትትል እንዲደረግበት ተወስኗል።`
      : `${sectorContextClause}የጉዳዩን ዋና ዓላማና መነሻ ነጥብ በዝርዝር ስናቀርብ፣ ${focus}።${
          amountText ? ` ለዚሁ ተግባር የሚያስፈልገው የበጀት መጠንም ${amountText} ነው።` : ''
        } ይህ ተግባር በክፍላችንና በቤተ ክርስቲያኒቱ መካከል ያለውን መንፈሳዊና አስተዳደራዊ ሥርዓት ለማጠናከር እና የተጀመሩ ሥራዎች ውጤታማ እንዲሆኑ ከፍተኛ አስተዋጽኦ ያለው መሆኑን እንገልጻለን።`;
  } else {
    coreExplanationParagraph = isIncoming
      ? `ከ${recipient} የቀረበው ይህ "${rawSubject}" ጉዳይ በ${sector} በኩል አስፈላጊው ግምገማና ማጣራት ተደርጎበት፣ ጉዳዩ ከሚመለከታቸው ኃላፊዎችና የሥራ አካላት ጋር በጋራ መፍትሔና ምላሽ እንዲያገኝ በመዝገብ ተካቷል።`
      : `${sectorContextClause}በተጠቀሰው "${rawSubject}" ጉዳይ ላይ ${sector} ያሉትን ነባራዊ ሁኔታዎችና የቤተ ክርስቲያኒቱን መመሪያ በጥንቃቄ በመመርመር ዝርዝር ዝግጅት አድርጓል። ይህ እርምጃ የአጥቢያችንን ቀጣይ አገልግሎትና አሠራር በሥርዓት፣ በግልጽነት እና በተጠያቂነት ለማስቀጠል የሚያስችል ወሳኝ ጉዳይ መሆኑን እንገልጻለን።`;
  }

  let actionDirectionParagraph = '';
  if (resolvedIntent === 'financial_support' && !isIncoming) {
    actionDirectionParagraph = `ስለሆነም ${recipient} በክፍላችን ሥር ያለውን ነባራዊ አገልግሎትና የተገለጸውን ዓላማ ከግምት ውስጥ በማስገባት፣ የተጠየቀው ${
      amountText || 'የበጀት ድጋፍ'
    } እንዲጸድቅና በቤተ ክርስቲያኒቱ የፋይናንስ አሠራር መሠረት ወጪ ሆኖ እንዲለቀቅልን በአክብሮት እንጠይቃለን። ክፍሉም ገንዘቡ ለተጠቀሰው ዓላማ ብቻ መዋሉን በደረሰኝና በሪፖርት እንደሚያረጋግጥ እንገልጻለን።`;
  } else if (resolvedIntent === 'resource_facility' && !isIncoming) {
    actionDirectionParagraph = `ስለሆነም ${recipient} የአገልግሎቱን አስፈላጊነት ተመልክቶ የተጠየቀው ቁሳቁስ/ቦታ በወቅቱ እንዲቀርብ ወይም እንዲፈቀድ አስፈላጊውን ውሳኔና ትብብር እንዲያደርግልን በትህትና እንጠይቃለን።`;
  } else if (resolvedIntent === 'event_program' || category.includes('ስብሰባ') || category.includes('ጥሪ')) {
    actionDirectionParagraph = `ስለሆነም ${recipient} እና የሚመለከታቸው አካላት ሁሉ አስፈላጊውን ፈቃድ፣ ተሳትፎ እና የመንፈሳዊ ድጋፍ ትብብር በወቅቱ እንዲያደርጉልን በአክብሮት እንጠይቃለን።`;
  } else if (resolvedIntent === 'hr_assignment') {
    actionDirectionParagraph = `ስለሆነም ${recipient} የቀረበውን የአገልጋይ/የምደባ ጉዳይ ከቤተ ክርስቲያኒቱ ደንብና ከክፍሉ ፍላጎት አንጻር መርምሮ ተገቢውን ውሳኔና ምላሽ በወቅቱ እንዲሰጠን በትህትና እንጠይቃለን።`;
  } else if (resolvedIntent === 'report_approval' || category.includes('ሪፖርት')) {
    actionDirectionParagraph = `በመሆኑም የቀረበው ሪፖርትና የዕቅድ አፈጻጸም በ${recipient} በኩል ተገምግሞ ቀጣይ መመሪያ፣ ማበረታቻ እና አስፈላጊው ውሳኔ እንዲተላለፍበት በአክብሮት እናቀርባለን።`;
  } else if (isIncoming) {
    actionDirectionParagraph = `በቀጣይም ከ${recipient} ለቀረበው ጉዳይ ተገቢው ምላሽና አፈጻጸም በወቅቱ ተዘጋጅቶ እንዲላክ በ${sector} በኩል ክትትል የሚደረግ መሆኑን እናሳውቃለን።`;
  } else {
    actionDirectionParagraph = `ስለሆነም ${recipient} የጉዳዩን አስፈላጊነት ተረድቶ አስፈላጊውን ምላሽ፣ መመሪያ ወይም የጋራ ትብብር በወቅቱ እንዲሰጠን በአክብሮት እየጠየቅን፣ በቀጣይ አፈጻጸም ላይም በቅርበት ለመሥራት ዝግጁ መሆናችንን እንገልጻለን።`;
  }

  const closingParagraph = isExternalGovOrOrg
    ? `ለሚደረግልን መልካም ትብብርና አክብሮት በብርብር ከተማ አጥቢያ ቃለ ሕይወት ቤተ ክርስቲያን ስም ከፍ ያለ ምስጋናችንን እናቀርባለን።`
    : `የጌታ የኢየሱስ ክርስቶስ ጸጋና ሰላም ከሁላችን ጋር ይሁን። ለሚደረግልን መንፈሳዊ ትብብርና መልካም ድጋፍ በቅድሚያ እናመሰግናለን።`;

  return [openingParagraph, coreExplanationParagraph, actionDirectionParagraph, closingParagraph].join('\n\n');
}

/**
 * Calls the server-side Gemini endpoint to expand a key point + intent details + underlying unit context
 * into a well-organized formal Amharic church letter, falling back seamlessly to buildStructuredChurchLetterBody.
 */
export async function requestAutoGeneratedLetterBody(
  params: LetterBodyGenerationParams
): Promise<{ bodyText: string; source: 'gemini' | 'template' }> {
  const fallbackBody = buildStructuredChurchLetterBody(params);

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 14000);
    const resp = await fetch('/api/letters/generate-body', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        sectorNameAm: params.sectorNameAm,
        recipientAm: params.recipientAm,
        direction: params.direction,
        category: params.category || '',
        subject: params.subject,
        keyPoint: params.keyPoint || '',
        dateText: params.dateIso ? formatDualDateText(params.dateIso) : '',
        handledBy: params.handledBy || '',
        letterTypeLabel: params.letterTypeLabel || '',
        intentKind: detectLetterIntentKind(
          params.subject,
          `${params.keyPoint || ''} ${params.purposeDetail || ''} ${params.requestedAmount || ''}`,
          params.category,
          params.intentKind
        ),
        requestedAmount: formatBirrAmountText(params.requestedAmount),
        purposeDetail: params.purposeDetail || '',
        eventDateOrPeriod: params.eventDateOrPeriod || '',
        eventLocation: params.eventLocation || '',
        participantsOrItemDetail: params.participantsOrItemDetail || '',
        sectorContextSummary:
          params.includeSectorContext === false ? '' : params.sectorContextSummary || '',
        linkedPlanTask: params.linkedPlanTask || '',
        planUnit: params.planUnit || '',
        planAnnualTarget: params.planAnnualTarget || '',
        planQuarterPeriod: params.planQuarterPeriod || '',
        planQuarterDone: params.planQuarterDone || '',
        planOwnerRole: params.planOwnerRole || ''
      })
    });
    window.clearTimeout(timer);

    if (!resp.ok) {
      return { bodyText: fallbackBody, source: 'template' };
    }

    const data = (await resp.json()) as {
      ok?: boolean;
      bodyText?: string;
      source?: 'gemini' | 'template';
    };

    if (data?.ok && typeof data.bodyText === 'string' && data.bodyText.trim().length > 40) {
      return {
        bodyText: data.bodyText.trim(),
        source: data.source === 'gemini' ? 'gemini' : 'template'
      };
    }
  } catch {
    // Seamless structured fallback when offline or server endpoint unreachable
  }

  return { bodyText: fallbackBody, source: 'template' };
}
