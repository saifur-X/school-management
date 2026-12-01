export const PERMISSION_MODULES = [
  {
    key: 'students',
    label: 'Students Directory',
    desc: 'View students, new admission, edit profile & CSV export',
  },
  {
    key: 'attendance',
    label: 'Smart Attendance',
    desc: 'Take daily attendance, barcode scan & monthly register',
  },
  {
    key: 'mark_entry',
    label: 'Mark Entry & Transcripts',
    desc: 'Enter exam marks & print student marksheets',
  },
  {
    key: 'notices',
    label: 'Publish Notices',
    desc: 'Create & publish notices on the school notice board',
  },
  {
    key: 'idcard',
    label: 'PVC ID Cards',
    desc: 'Generate & print ISO CR80 student ID cards',
  },
  {
    key: 'erp',
    label: 'ERP Billing & Fees',
    desc: 'Collect fees, check pending dues & issue receipts',
  },
  {
    key: 'class_mgmt',
    label: 'Class & Fee Config',
    desc: 'Configure academic session, subjects & class fees',
  },
  {
    key: 'staff',
    label: 'Staff & Teachers',
    desc: 'View staff records & salary details',
  },
  {
    key: 'profile',
    label: 'School Profile',
    desc: 'View & edit school branding, logo & contact info',
  },
];

export const DEFAULT_TEACHER_PERMISSIONS = {
  students: true,
  attendance: true,
  mark_entry: true,
  notices: true,
  idcard: true,
  erp: false,
  class_mgmt: false,
  staff: false,
  profile: false,
};

export const PERMISSION_PRESETS = {
  teacher: {
    label: 'Teacher Default',
    perms: {
      students: true,
      attendance: true,
      mark_entry: true,
      notices: true,
      idcard: true,
      erp: false,
      class_mgmt: false,
      staff: false,
      profile: false,
    },
  },
  accountant: {
    label: 'Accountant',
    perms: {
      students: true,
      attendance: false,
      mark_entry: false,
      notices: true,
      idcard: true,
      erp: true,
      class_mgmt: true,
      staff: false,
      profile: false,
    },
  },
  attendance_only: {
    label: 'Attendance Only',
    perms: {
      students: false,
      attendance: true,
      mark_entry: false,
      notices: false,
      idcard: false,
      erp: false,
      class_mgmt: false,
      staff: false,
      profile: false,
    },
  },
  full: {
    label: 'All Access',
    perms: {
      students: true,
      attendance: true,
      mark_entry: true,
      notices: true,
      idcard: true,
      erp: true,
      class_mgmt: true,
      staff: true,
      profile: true,
    },
  },
};

export function getPresetForRole(role) {
  const r = String(role || '').toLowerCase();
  if (r.includes('accountant') || r.includes('clerk')) {
    return { ...PERMISSION_PRESETS.accountant.perms };
  }
  return { ...DEFAULT_TEACHER_PERMISSIONS };
}

export function resolveStaffPermissions(staffObj) {
  let raw = staffObj?.permissions;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }
  const base = getPresetForRole(staffObj?.role);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const resolved = {};
  PERMISSION_MODULES.forEach(({ key }) => {
    resolved[key] = typeof raw[key] === 'boolean' ? raw[key] : Boolean(base[key]);
  });
  return resolved;
}

export function countEnabledPermissions(staffObj) {
  const perms = resolveStaffPermissions(staffObj);
  return PERMISSION_MODULES.filter(({ key }) => perms[key]).length;
}

export function hasStaffPermission(teacherSession, key) {
  if (!teacherSession) return true; // Admin has full access
  const perms = resolveStaffPermissions(teacherSession);
  return Boolean(perms[key]);
}
