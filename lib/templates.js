import { masterSupabase, isSupabaseConfigured, getActiveSchoolConnection } from './supabase';

export const TEMPLATE_CACHE_KEY = 'ims_school_template_settings_v1';

export const DEFAULT_TEMPLATE_SETTINGS = {
  id_card_template: 'royal_navy',
  marksheet_template: 'imperial_gold',
  academic_session: '2026-27',
  school_motto: 'Knowledge · Discipline · Excellence',
  principal_label: 'Principal / Headmaster',
  show_id_back: true,
  show_seal: true,
};

/**
 * 6 Print-Calibrated, Ink-Smart CR80 PVC ID Card Templates (54 x 85.6 mm).
 * Every template uses high-contrast typography and crisp print-safe colors.
 */
export const ID_CARD_TEMPLATES = [
  {
    id: 'royal_navy',
    name: 'Royal Navy',
    desc: 'Deep navy & burnished gold crest',
    primary: '#0F2744',
    primaryDark: '#09192D',
    accent: '#C9A227',
    accentSoft: '#FDF8E6',
    accentText: '#7D6008',
    surface: '#FFFFFF',
    tint: '#F3F6FA',
    border: '#0F2744',
    layout: 'wave', // 'wave' | 'split' | 'ribbon' | 'minimal' | 'crest' | 'angular'
    swatches: ['#0F2744', '#C9A227', '#F3F6FA'],
  },
  {
    id: 'emerald_pine',
    name: 'Emerald Heritage',
    desc: 'Signature deep pine & teal badge',
    primary: '#0E1F1C',
    primaryDark: '#091412',
    accent: '#0D6E5E',
    accentSoft: '#E6F4F1',
    accentText: '#0A5A4D',
    surface: '#FFFFFF',
    tint: '#F2F7F6',
    border: '#0E1F1C',
    layout: 'angular',
    swatches: ['#0E1F1C', '#0D6E5E', '#E6F4F1'],
  },
  {
    id: 'crimson_scholar',
    name: 'Oxford Crimson',
    desc: 'Classic burgundy & antique gold',
    primary: '#5C1A24',
    primaryDark: '#3E1017',
    accent: '#B8892D',
    accentSoft: '#FBF4E4',
    accentText: '#7A5612',
    surface: '#FFFFFF',
    tint: '#FAF5F5',
    border: '#5C1A24',
    layout: 'crest',
    swatches: ['#5C1A24', '#B8892D', '#FAF5F5'],
  },
  {
    id: 'swiss_ivory',
    name: 'Swiss Minimal',
    desc: 'Crisp white, charcoal & cobalt',
    primary: '#1E293B',
    primaryDark: '#0F172A',
    accent: '#1D4ED8',
    accentSoft: '#EFF6FF',
    accentText: '#1E40AF',
    surface: '#FFFFFF',
    tint: '#F8FAFC',
    border: '#CBD5E1',
    layout: 'minimal',
    swatches: ['#FFFFFF', '#1E293B', '#1D4ED8'],
  },
  {
    id: 'heritage_amber',
    name: 'Heritage Amber',
    desc: 'Warm slate & traditional terracotta',
    primary: '#232830',
    primaryDark: '#161A20',
    accent: '#B45309',
    accentSoft: '#FEF3C7',
    accentText: '#92400E',
    surface: '#FFFDF8',
    tint: '#FAF6ED',
    border: '#B45309',
    layout: 'ribbon',
    swatches: ['#232830', '#B45309', '#FFFDF8'],
  },
  {
    id: 'executive_indigo',
    name: 'Executive Indigo',
    desc: 'Modern graphite & deep cobalt',
    primary: '#111827',
    primaryDark: '#030712',
    accent: '#3730A3',
    accentSoft: '#EEF2FF',
    accentText: '#312E81',
    surface: '#FFFFFF',
    tint: '#F5F6FA',
    border: '#3730A3',
    layout: 'split',
    swatches: ['#111827', '#3730A3', '#EEF2FF'],
  },
];

/**
 * 5 Print-Calibrated A4 Landscape Academic Marksheet Templates.
 */
export const MARKSHEET_TEMPLATES = [
  {
    id: 'imperial_gold',
    name: 'Imperial Gold',
    desc: 'Double ornamental border & royal seal',
    primary: '#0F2744',
    accent: '#B5891B',
    tint: '#F4F7FB',
    tintAlt: '#FDF9EC',
    paper: '#FFFFFF',
    borderStyle: 'double',
    swatches: ['#0F2744', '#B5891B', '#F4F7FB'],
  },
  {
    id: 'modern_pine',
    name: 'Modern Pine',
    desc: 'Clean pine header & crisp teal stats',
    primary: '#0E1F1C',
    accent: '#0D6E5E',
    tint: '#F2F7F6',
    tintAlt: '#E6F4F1',
    paper: '#FFFFFF',
    borderStyle: 'modern',
    swatches: ['#0E1F1C', '#0D6E5E', '#E6F4F1'],
  },
  {
    id: 'oxford_crimson',
    name: 'Oxford Honours',
    desc: 'Burgundy banner with gold dividers',
    primary: '#5C1A24',
    accent: '#A97C24',
    tint: '#FAF5F5',
    tintAlt: '#FDF6E7',
    paper: '#FFFFFF',
    borderStyle: 'double',
    swatches: ['#5C1A24', '#A97C24', '#FAF5F5'],
  },
  {
    id: 'swiss_clean',
    name: 'Swiss Ink-Saver',
    desc: 'Ultra-clean minimal rules for bulk printing',
    primary: '#0F172A',
    accent: '#1D4ED8',
    tint: '#F8FAFC',
    tintAlt: '#EFF6FF',
    paper: '#FFFFFF',
    borderStyle: 'minimal',
    swatches: ['#FFFFFF', '#0F172A', '#1D4ED8'],
  },
  {
    id: 'heritage_scroll',
    name: 'Heritage Parchment',
    desc: 'Warm ivory paper with corner flourishes',
    primary: '#2B2118',
    accent: '#B45309',
    tint: '#FAF3E6',
    tintAlt: '#FBF6EC',
    paper: '#FFFDF7',
    borderStyle: 'ornate',
    swatches: ['#FFFDF7', '#2B2118', '#B45309'],
  },
];

export function getIdTemplate(id) {
  return ID_CARD_TEMPLATES.find((t) => t.id === id) || ID_CARD_TEMPLATES[0];
}

export function getMarksheetTemplate(id) {
  return MARKSHEET_TEMPLATES.find((t) => t.id === id) || MARKSHEET_TEMPLATES[0];
}

export function normalizeTemplateSettings(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_TEMPLATE_SETTINGS };
  return {
    id_card_template: ID_CARD_TEMPLATES.some((t) => t.id === raw.id_card_template)
      ? raw.id_card_template
      : DEFAULT_TEMPLATE_SETTINGS.id_card_template,
    marksheet_template: MARKSHEET_TEMPLATES.some((t) => t.id === raw.marksheet_template)
      ? raw.marksheet_template
      : DEFAULT_TEMPLATE_SETTINGS.marksheet_template,
    academic_session: String(raw.academic_session || DEFAULT_TEMPLATE_SETTINGS.academic_session).trim(),
    school_motto: String(raw.school_motto ?? DEFAULT_TEMPLATE_SETTINGS.school_motto).trim(),
    principal_label: String(raw.principal_label || DEFAULT_TEMPLATE_SETTINGS.principal_label).trim(),
    show_id_back: typeof raw.show_id_back === 'boolean' ? raw.show_id_back : true,
    show_seal: typeof raw.show_seal === 'boolean' ? raw.show_seal : true,
  };
}

export function readCachedTemplateSettings(clientCode = '') {
  if (typeof window === 'undefined') return { ...DEFAULT_TEMPLATE_SETTINGS };
  try {
    const cleanCode = String(clientCode || '').trim().toUpperCase();
    if (cleanCode) {
      const scoped = localStorage.getItem(`${TEMPLATE_CACHE_KEY}_${cleanCode}`);
      return scoped ? normalizeTemplateSettings(JSON.parse(scoped)) : { ...DEFAULT_TEMPLATE_SETTINGS };
    }
    const raw = localStorage.getItem(TEMPLATE_CACHE_KEY);
    return raw ? normalizeTemplateSettings(JSON.parse(raw)) : { ...DEFAULT_TEMPLATE_SETTINGS };
  } catch {
    return { ...DEFAULT_TEMPLATE_SETTINGS };
  }
}

export function writeCachedTemplateSettings(settings, clientCode = '') {
  if (typeof window === 'undefined') return;
  const normalized = normalizeTemplateSettings(settings);
  const cleanCode = String(clientCode || '').trim().toUpperCase();
  try {
    if (cleanCode) {
      localStorage.setItem(`${TEMPLATE_CACHE_KEY}_${cleanCode}`, JSON.stringify(normalized));
    } else {
      localStorage.setItem(TEMPLATE_CACHE_KEY, JSON.stringify(normalized));
    }
  } catch (_) {}
}

/**
 * Saves school-wise template settings to local cache immediately AND syncs
 * non-destructively to Master DB (school_licenses.template_settings if available).
 */
export async function saveSchoolTemplateSettings(settings, clientCode = '') {
  const normalized = normalizeTemplateSettings(settings);
  const code = String(clientCode || getActiveSchoolConnection()?.client_code || '').trim().toUpperCase();
  writeCachedTemplateSettings(normalized, code);

  if (!isSupabaseConfigured) {
    return { settings: normalized, savedToDb: false };
  }

  try {
    if (code) {
      const { error } = await masterSupabase
        .from('school_licenses')
        .update({ template_settings: normalized, updated_at: new Date().toISOString() })
        .eq('client_code', code);
      if (!error) return { settings: normalized, savedToDb: true };
    }
    const { error: devErr } = await masterSupabase
      .from('developer_controls')
      .update({ template_settings: normalized, updated_at: new Date().toISOString() })
      .eq('id', 1);
    return { settings: normalized, savedToDb: !devErr };
  } catch {
    return { settings: normalized, savedToDb: false };
  }
}

export function computeAutoRemark(percentage, passed) {
  if (!passed) return 'Requires focused revision and guided support in core subjects.';
  if (percentage >= 90) return 'Outstanding academic excellence! Keep inspiring everyone.';
  if (percentage >= 80) return 'Distinction performance. Consistent effort and dedication.';
  if (percentage >= 70) return 'Very good progress. Well on track for higher honours.';
  if (percentage >= 60) return 'Good performance. Encouraged to aim even higher next term.';
  if (percentage >= 45) return 'Satisfactory result. Regular practice will boost scores.';
  return 'Passed. Steady daily study recommended for stronger mastery.';
}

export function calculateDefaultGrade(pct) {
  const n = Number(pct) || 0;
  if (n >= 80) return 'A+';
  if (n >= 70) return 'A';
  if (n >= 60) return 'A-';
  if (n >= 50) return 'B';
  if (n >= 40) return 'C';
  if (n >= 33) return 'D';
  return 'F';
}

export const GRADE_SCALE = [
  { grade: 'A+', range: '80–100%', label: 'Outstanding', color: '#065F46', bg: '#ECFDF5' },
  { grade: 'A', range: '70–79%', label: 'Excellent', color: '#0F766E', bg: '#F0FDFA' },
  { grade: 'A-', range: '60–69%', label: 'Very Good', color: '#1D4ED8', bg: '#EFF6FF' },
  { grade: 'B', range: '50–59%', label: 'Good', color: '#3730A3', bg: '#EEF2FF' },
  { grade: 'C', range: '40–49%', label: 'Average', color: '#B45309', bg: '#FFFBEB' },
  { grade: 'D', range: '33–39%', label: 'Pass', color: '#9A3412', bg: '#FFF7ED' },
  { grade: 'F', range: '< 33%', label: 'Fail', color: '#BE123C', bg: '#FFF1F2' },
];
