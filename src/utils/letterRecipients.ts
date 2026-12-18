import {
  CHURCH_ORG_UNITS,
  isUnderSpiritualCouncil
} from '../constants/churchStructure';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { LetterRecipientCategory, OrgUnitId } from '../types';

export interface RecipientOptionItem {
  id: string;
  labelAm: string;
  labelEn: string;
  category: LetterRecipientCategory;
  targetUnitId?: OrgUnitId | 'all';
  descriptionAm?: string;
}

export interface RecipientOptionGroup {
  category: LetterRecipientCategory;
  groupLabelAm: string;
  groupLabelEn: string;
  options: RecipientOptionItem[];
}

export const UPPER_STRUCTURE_RECIPIENTS: RecipientOptionItem[] = [
  {
    id: 'upper_head_office',
    labelAm: 'ለዋና ቃለ ሕይወት ቤተ ክርስቲያን ጽ/ቤት',
    labelEn: 'Ethiopian Kale Heywet Church Head Office',
    category: 'upper_structure',
    descriptionAm: 'ለብሔራዊ ዋና ማስተባበሪያ ጽ/ቤት'
  },
  {
    id: 'upper_zonal_office',
    labelAm: 'ለደቡብ ምዕራብ ቀጠና ቃለ ሕይወት ማስተባበሪያ ጽ/ቤት',
    labelEn: 'South West Zonal Coordination Office',
    category: 'upper_structure',
    descriptionAm: 'ለቀጠና መጽሐፍ ቅዱስ ት/ቤቶችና አብያተ ክርስቲያናት ማስተባበሪያ'
  },
  {
    id: 'upper_regional_union',
    labelAm: 'ለክልል / ለዞን ቃለ ሕይወት አብያተ ክርስቲያናት ኅብረት ጽ/ቤት',
    labelEn: 'Regional / Zonal Church Union Office',
    category: 'upper_structure',
    descriptionAm: 'ለኅብረት አመራርና አገልግሎት ክፍል'
  },
  {
    id: 'upper_national_assembly',
    labelAm: 'ለኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን ጠቅላላ ጉባኤ',
    labelEn: 'EKHC General Assembly',
    category: 'upper_structure',
    descriptionAm: 'ለብሔራዊ ጉባኤ ጽ/ቤት'
  }
];

export const GOVERNMENT_OFFICE_RECIPIENTS: RecipientOptionItem[] = [
  {
    id: 'gov_city_admin',
    labelAm: 'ለብርብር ከተማ አስተዳደር ጽ/ቤት',
    labelEn: 'Birbir Town Administration Office',
    category: 'government'
  },
  {
    id: 'gov_woreda_admin',
    labelAm: 'ለወረዳ / ዞን አስተዳደር ጽ/ቤት',
    labelEn: 'Woreda / Zone Administration Office',
    category: 'government'
  },
  {
    id: 'gov_justice_peace',
    labelAm: 'ለፍትሕ፣ ሰላም እና ጸጥታ (ሃይማኖት ጉዳዮች) ጽ/ቤት',
    labelEn: 'Justice, Peace & Religious Affairs Office',
    category: 'government'
  },
  {
    id: 'gov_revenue',
    labelAm: 'ለገቢዎች እና ጉምሩክ ባለሥልጣን ጽ/ቤት',
    labelEn: 'Revenue & Tax Authority Office',
    category: 'government'
  },
  {
    id: 'gov_municipality_land',
    labelAm: 'ለከተማ ማዘጋጃ ቤት እና መሬት አስተዳደር ጽ/ቤት',
    labelEn: 'Municipality & Land Administration Office',
    category: 'government'
  },
  {
    id: 'gov_education',
    labelAm: 'ለትምህርት ጽ/ቤት',
    labelEn: 'Education Bureau / Office',
    category: 'government'
  },
  {
    id: 'gov_health',
    labelAm: 'ለጤና ጽ/ቤት',
    labelEn: 'Health Office',
    category: 'government'
  },
  {
    id: 'gov_police_court',
    labelAm: 'ለፖሊስ መምሪያ / ፍርድ ቤት',
    labelEn: 'Police Department / Court',
    category: 'government'
  },
  {
    id: 'gov_social_labor',
    labelAm: 'ለሴቶች፣ ሕጻናት እና ማኅበራዊ ጉዳይ ጽ/ቤት',
    labelEn: 'Women, Children & Social Affairs Office',
    category: 'government'
  }
];

export const ORGANIZATION_RECIPIENTS: RecipientOptionItem[] = [
  {
    id: 'org_ngo_charity',
    labelAm: 'ለበጎ አድራጎት እና ግብረ ሰናይ ድርጅት (NGO)',
    labelEn: 'Charitable / NGO Partner Organization',
    category: 'organization'
  },
  {
    id: 'org_et1004_compassion',
    labelAm: 'ለኢት 1004 / Compassion አጋር ድርጅት ጽ/ቤት',
    labelEn: 'ET-1004 / Compassion Partner Office',
    category: 'organization'
  },
  {
    id: 'org_banks',
    labelAm: 'ለባንክ እና የፋይናንስ ተቋም (ንግድ ባንክ / አቢሲኒያ / አዋሽ / ንብ...)',
    labelEn: 'Bank & Financial Institution',
    category: 'organization'
  },
  {
    id: 'org_partner_churches',
    labelAm: 'ለአጋር አጥቢያ አብያተ ክርስቲያናት',
    labelEn: 'Partner Local Churches',
    category: 'organization'
  },
  {
    id: 'org_schools_colleges',
    labelAm: 'ለትምህርት ተቋማት / ኮሌጆች',
    labelEn: 'Schools & Bible Colleges',
    category: 'organization'
  },
  {
    id: 'org_utilities_telecom',
    labelAm: 'ለመብራት፣ ውሃ እና ኢትዮ ቴሌኮም ጽ/ቤት',
    labelEn: 'Electric, Water & Ethio Telecom Office',
    category: 'organization'
  }
];

/**
 * Extracts OrgUnitId from a pageScopeKey (e.g. "unit:evangelism" -> "evangelism",
 * "chapel:መካነ ሰላም" -> "chapels_dept", "admin:overview" -> null).
 */
export function resolveUnitIdFromPageScopeKey(pageScopeKey?: string | null): OrgUnitId | null {
  if (!pageScopeKey) return null;
  if (pageScopeKey.startsWith('unit:')) {
    return pageScopeKey.slice('unit:'.length) as OrgUnitId;
  }
  if (pageScopeKey.startsWith('chapel:')) {
    return 'chapels_dept';
  }
  return null;
}

/**
 * Strict rule:
 * "ከመንፈሳዊ ዘርፍ ስር ያሉ በሙሉ ደብዳቢያቸው ለመንፈሳዊ ዘርፍ ይቀርባል።
 *  ወደ ስራ አስፈጻሚ መሄድ ያለበትም ከሆነ የሚያስተላልፈው መንፈሳዊ ዘርፍ ብቻ ነው።"
 */
export function isPageScopeUnderSpiritualCouncil(pageScopeKey?: string | null): boolean {
  if (!pageScopeKey) return false;
  if (pageScopeKey.startsWith('chapel:')) return true;
  const unitId = resolveUnitIdFromPageScopeKey(pageScopeKey);
  if (!unitId) return false;
  return isUnderSpiritualCouncil(unitId);
}

export function isActorSpiritualCouncilAdminOrLead(
  pageScopeKey: string,
  isAdmin: boolean,
  loggedInUnit?: OrgUnitId | null
): boolean {
  if (isAdmin && pageScopeKey === 'unit:spiritual_council') return true;
  return loggedInUnit === 'spiritual_council';
}

export function isActorExecutiveOrAdmin(
  isAdmin: boolean,
  loggedInUnit?: OrgUnitId | null
): boolean {
  if (isAdmin) return true;
  return (
    loggedInUnit === 'elders_council' ||
    loggedInUnit === 'general_assembly' ||
    loggedInUnit === 'office'
  );
}

/**
 * Builds structured recipient groups for the "ለማን" picker.
 * Respects spiritual hierarchy when a spiritual-subordinate unit is writing an internal letter.
 */
export function buildLetterRecipientGroups(options: {
  pageScopeKey?: string;
  isAdmin?: boolean;
  chapels?: string[];
  internalOnly?: boolean;
}): RecipientOptionGroup[] {
  const { pageScopeKey, isAdmin = false, chapels = DEFAULT_CHAPELS, internalOnly = false } = options;
  const isSpiritualSub = !isAdmin && isPageScopeUnderSpiritualCouncil(pageScopeKey);

  if (isSpiritualSub && internalOnly) {
    // Subordinate units under Spiritual Council MUST submit internal letters ONLY to Spiritual Council
    return [
      {
        category: 'subordinate',
        groupLabelAm: 'የውስጥ መዋቅራዊ ተጠሪ (ግዴታ)',
        groupLabelEn: 'Required Spiritual Authority',
        options: [
          {
            id: 'unit_spiritual_council',
            labelAm: 'ለመንፈሳዊ ዘርፍ ጉባኤ (Spiritual Council)',
            labelEn: 'To Spiritual Council',
            category: 'subordinate',
            targetUnitId: 'spiritual_council',
            descriptionAm: 'ከመንፈሳዊ ዘርፍ ስር ያሉ ክፍሎች ደብዳቤያቸውን በቅድሚያ ለመንፈሳዊ ዘርፍ ያቀርባሉ።'
          }
        ]
      }
    ];
  }

  const unitOptions: RecipientOptionItem[] = [
    {
      id: 'sub_all_church_units',
      labelAm: 'ለሁሉም የቤተ ክርስቲያን አገልግሎት ክፍሎችና ቻፕሎች',
      labelEn: 'All Church Departments, Ministries & Chapels',
      category: 'subordinate',
      targetUnitId: 'all'
    },
    ...CHURCH_ORG_UNITS.filter((u) => {
      // Spiritual subordinates cannot bypass directly to Elders Council in internal picker
      if (isSpiritualSub && (u.id === 'elders_council' || u.id === 'general_assembly')) {
        return false;
      }
      return true;
    }).map((u) => ({
      id: `unit_${u.id}`,
      labelAm: `ለ${u.name}`,
      labelEn: `To ${u.name}`,
      category: 'subordinate' as LetterRecipientCategory,
      targetUnitId: u.id,
      descriptionAm: u.shortDesc
    })),
    ...chapels.map((ch: string) => ({
      id: `chapel_${ch}`,
      labelAm: `ለ${ch} (ቻፕል)`,
      labelEn: `To ${ch} Chapel`,
      category: 'subordinate' as LetterRecipientCategory,
      targetUnitId: 'chapels_dept' as OrgUnitId
    }))
  ];

  const groups: RecipientOptionGroup[] = [
    {
      category: 'subordinate',
      groupLabelAm: '1. ከስሩ ላሉት የቤተ ክርስቲያን ክፍሎች፣ ዘርፎች እና ቻፕሎች',
      groupLabelEn: '1. Internal Departments, Sectors & Chapels',
      options: unitOptions
    }
  ];

  if (!internalOnly) {
    groups.push(
      {
        category: 'upper_structure',
        groupLabelAm: '2. ለበላይ መዋቅር (ዋና ጽ/ቤት፣ ቀጠና እና ኅብረት)',
        groupLabelEn: '2. Upper Denominational Structure',
        options: UPPER_STRUCTURE_RECIPIENTS
      },
      {
        category: 'government',
        groupLabelAm: '3. ለመንግሥት መስሪያ ቤቶች',
        groupLabelEn: '3. Government Offices',
        options: GOVERNMENT_OFFICE_RECIPIENTS
      },
      {
        category: 'organization',
        groupLabelAm: '4. ለድርጅቶች እና አጋር ተቋማት (NGO / ባንክ / አጋር)',
        groupLabelEn: '4. Organizations, NGOs & Banks',
        options: ORGANIZATION_RECIPIENTS
      }
    );
  }

  groups.push({
    category: 'other',
    groupLabelAm: '5. ሌሎች / ለሚመለከተው ሁሉ',
    groupLabelEn: '5. Other / To Whom It May Concern',
    options: [
      {
        id: 'other_to_whom_it_may_concern',
        labelAm: 'ለሚመለከተው ሁሉ',
        labelEn: 'To Whom It May Concern',
        category: 'other'
      }
    ]
  });

  return groups;
}
