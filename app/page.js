'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase, getActiveSchoolConnection } from '../lib/supabase';
import { normalizeImageUrl, getPhotoSrc, isGoogleDriveUrl, handleImgError } from '../lib/imageUrl';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Users, CreditCard, FileSpreadsheet, UserCheck, Key, LogOut,
  Plus, School, Search, ArrowUpCircle, DollarSign, Settings, Trash2, Edit, Save,
  X, BookOpen, Phone, MapPin, Printer, AlertCircle, PhoneCall,
  Calendar, Mail, Globe, Building, FileText, BadgeCheck, Loader2, CheckCircle,
  GraduationCap, FileOutput, File, CalendarCheck, Briefcase, UploadCloud, Download,
  Lock, Megaphone, Barcode, CheckCheck, MessageCircle, AlertTriangle, PieChart,
  Sun, Coffee, BookMarked, ShieldAlert, Menu, Image as ImageIcon, Eye, EyeOff, Shield, RotateCcw,
  ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen, AlignJustify, RotateCcw as UndoIcon,
  LifeBuoy, KeyRound, Palette, CalendarDays, DoorOpen, RefreshCw,
} from 'lucide-react';
import LiveClock from '../components/LiveClock';
import DashboardCharts from '../components/DashboardCharts';
import PrintModals from '../components/PrintModals';
import ViewModeToggle, { useViewMode } from '../components/ViewModeToggle';
import ThemeToggle from '../components/ThemeToggle';
import AnimatedCounter from '../components/AnimatedCounter';
import StaffPermissionsModal from '../components/StaffPermissionsModal';
import CommandPalette from '../components/CommandPalette';
import { StudentInspectorDrawer, StaffInspectorDrawer } from '../components/EntityInspectorDrawer';
import { SyncStatusPill, DashboardSkeleton } from '../components/SkeletonLoaders';
import {
  AccountsPayrollPanel,
  HomeworkTimetablePanel,
  StudentV24Panels,
  CertificatePrintModal,
  BulkIdPrintModal,
} from '../components/V24Modules';
import { IdCardFront, IdCardBack, IdCardTemplatePicker } from '../components/IdCardDesign';
import {
  TemplateStudioPanel,
  AcademicCalendarPanel,
  VisitorGatePassPanel,
  LibraryManagerPanel,
  BirthdaysWidget,
} from '../components/NewSchoolFeatures';
import {
  DEFAULT_TEMPLATE_SETTINGS,
  readCachedTemplateSettings,
  saveSchoolTemplateSettings,
} from '../lib/templates';
import {
  PERMISSION_MODULES,
  DEFAULT_TEACHER_PERMISSIONS,
  getPresetForRole,
  resolveStaffPermissions,
  countEnabledPermissions,
  hasStaffPermission,
} from '../lib/permissions';
import {
  DEFAULT_DEVELOPER_CONTROLS,
  DEVELOPER_MODULE_CATALOG,
  loadEffectiveSchoolConfig,
  isModuleLicensed,
  getEffectiveLicenseStatus,
} from '../lib/developerControl';
import SectionHelpCard from '../components/SectionHelpCard';
import {
  generateStudentUniqueId,
  generateStaffLoginId,
  hashCredential,
  getAdminSession,
  clearAdminSession,
  scopedStorageKey,
  rowMatchesSchool,
  normalizeSchoolPrefix,
  deriveSchoolPrefix,
} from '../lib/idSystem';

const DEFAULT_CLASSES = [
  'Nursery', 'KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12',
];
const MONTHS_NAME = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const FEE_OPTIONS = [
  'Admission Fee', 'Tuition Fee', 'Term 1 Exam Fee',
  'Term 2 Exam Fee', 'Term 3 Exam Fee', 'Custom Fee',
];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function Dashboard() {
  const [session, setSession] = useState(null);
  const [studentSession, setStudentSession] = useState(null);
  const [teacherSession, setTeacherSession] = useState(null);
  const [devConfig, setDevConfig] = useState(DEFAULT_DEVELOPER_CONTROLS);
  const [templateSettings, setTemplateSettings] = useState(DEFAULT_TEMPLATE_SETTINGS);
  const [idPreviewFlip, setIdPreviewFlip] = useState(false);
  const [portalUrl, setPortalUrl] = useState('https://eduadmin.vercel.app');

  const { viewMode, setViewMode, isMobileView, isDesktopView, screenIsMobile } = useViewMode();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [schoolLoaded, setSchoolLoaded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const [students, setStudents] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [toast, setToast] = useState({ show: false, message: '', type: 'success', undoAction: null });
  const toastTimerRef = useRef(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isAdmissionModalOpen, setIsAdmissionModalOpen] = useState(false);
  const fileInputRef = useRef(null);

  // v5.0 Zero Dead-End ERP States
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [tableDensity, setTableDensity] = useState('comfortable');
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [todayMarkedClasses, setTodayMarkedClasses] = useState([]);
  const [inspectedStudent, setInspectedStudent] = useState(null);
  const [inspectedStaff, setInspectedStaff] = useState(null);
  const [showPaidLedger, setShowPaidLedger] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  const showToast = (message, type = 'success', undoAction = null) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ show: true, message, type, undoAction });
    toastTimerRef.current = setTimeout(
      () => setToast({ show: false, message: '', type: 'success', undoAction: null }),
      undoAction ? 4500 : 3200
    );
  };

  const formatDateSafe = (val) => {
    if (!val) return '-';
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? String(val).slice(0, 10) : d.toLocaleDateString('en-IN');
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedDen = localStorage.getItem('ims_table_density');
    if (savedDen === 'compact') {
      setTableDensity('compact');
      document.body.classList.add('density-compact');
    }
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTableDensity = () => {
    const next = tableDensity === 'compact' ? 'comfortable' : 'compact';
    setTableDensity(next);
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('density-compact', next === 'compact');
    }
    try { localStorage.setItem('ims_table_density', next); } catch (_) {}
  };

  const openErpMode = (mode, targetStudent = null) => {
    setActiveTab('erp');
    setShowUpiQueue(mode === 'upi');
    setShowPaidLedger(mode === 'paid');
    setShowOnlyPendingList(mode === 'defaulters');
    if (targetStudent) {
      setErpSelectedClass(targetStudent.student_class);
      handleSelectErpStudent(targetStudent);
    }
  };

  const shiftAttendanceDate = (deltaDays) => {
    if (!attendanceDate) return;
    const dt = new Date(attendanceDate + 'T00:00:00');
    if (Number.isNaN(dt.getTime())) return;
    dt.setDate(dt.getDate() + deltaDays);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    setAttendanceDate(`${yyyy}-${mm}-${dd}`);
  };

  const [school, setSchool] = useState({
    school_name: '', address: '', phone: '', email: '', logo_url: '', cover_url: '',
    estd_year: '', reg_no: '', principal_name: '', website: '', alternate_phone: '', board: '', medium: '', upi_id: '',
  });
  const [editSchool, setEditSchool] = useState(false);

  const activeClientCode = useMemo(() => {
    const connCode = typeof window !== 'undefined' ? getActiveSchoolConnection()?.client_code : '';
    return String(devConfig.client_code || school.client_code || connCode || '').trim().toUpperCase();
  }, [devConfig.client_code, school.client_code]);

  const activeSchoolPrefix = useMemo(() => {
    return normalizeSchoolPrefix(
      devConfig.school_prefix || school.school_prefix || deriveSchoolPrefix(school.school_name || 'IMS')
    );
  }, [devConfig.school_prefix, school.school_prefix, school.school_name]);

  const [classList, setClassList] = useState(DEFAULT_CLASSES);
  const [customClassInput, setCustomClassInput] = useState('');
  const [isAddingCustomClass, setIsAddingCustomClass] = useState(false);

  const isStudentActive = (st) => {
    if (!st) return false;
    if (!st.status) return true;
    return String(st.status).trim().toLowerCase() === 'active';
  };

  const isSameClass = (c1, c2) => {
    if (!c1 || !c2) return false;
    return String(c1).trim().toLowerCase() === String(c2).trim().toLowerCase();
  };

  const activeClasses = useMemo(() => {
    const unique = [
      ...new Set(
        students
          .filter(isStudentActive)
          .map((s) => s.student_class?.trim())
          .filter(Boolean)
      ),
    ];
    return unique.sort((a, b) => {
      const aIdx = classList.indexOf(a);
      const bIdx = classList.indexOf(b);
      return (aIdx !== -1 ? aIdx : 99) - (bIdx !== -1 ? bIdx : 99);
    });
  }, [students, classList]);

  const [studentStatusTab, setStudentStatusTab] = useState('Active');
  const [selectedClassFilter, setSelectedClassFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [formData, setFormData] = useState({
    id: null, name: '', rollNo: '', studentClass: 'Class 1', phone: '', bloodGroup: '',
    address: '', gender: 'Male', photoUrl: '', fatherName: '', motherName: '',
    dob: '', aadharNo: '', religion: '', category: 'General',
  });
  const [isEditingStudent, setIsEditingStudent] = useState(false);

  // Staff State
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [permissionModalStaff, setPermissionModalStaff] = useState(null);
  const [staffData, setStaffData] = useState({
    id: null, name: '', role: 'Teacher', phone: '', password: '', salary: 0, status: 'Active',
    permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
  });

  // Centralized Permission Checker (enforces Owner license flags + staff permissions)
  const can = (permKey) => {
    if (!isModuleLicensed(devConfig, permKey)) return false;
    return !teacherSession || hasStaffPermission(teacherSession, permKey);
  };
  const [visibleStaffPasswords, setVisibleStaffPasswords] = useState({});
  const toggleStaffPasswordVisibility = (staffId) => {
    setVisibleStaffPasswords((prev) => ({
      ...prev,
      [staffId]: !prev[staffId],
    }));
  };

  // Notice State
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [noticeFormData, setNoticeFormData] = useState({
    title: '', content: '', target_class: 'All', publish_date: new Date().toISOString().split('T')[0],
  });
  const [selectedNoticeToPrint, setSelectedNoticeToPrint] = useState(null);

  // Attendance State
  const [attendanceMode, setAttendanceMode] = useState('students');
  const [attendanceView, setAttendanceView] = useState('daily');
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceMonth, setAttendanceMonth] = useState(new Date().toISOString().slice(0, 7));
  const [attendanceClass, setAttendanceClass] = useState('Class 1');
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [monthlyAttendanceData, setMonthlyAttendanceData] = useState([]);
  const [barcodeScanInput, setBarcodeScanInput] = useState('');
  const barcodeInputRef = useRef(null);
  const [dayType, setDayType] = useState('Class Day');
  const [isCameraScanOpen, setIsCameraScanOpen] = useState(false);
  const [continuousWebScan, setContinuousWebScan] = useState(true);
  const [webScanCount, setWebScanCount] = useState(0);
  const lastWebScanRef = useRef({});
  const [certModalStudent, setCertModalStudent] = useState(null);
  const [bulkIdData, setBulkIdData] = useState(null);
  const [idCardMode, setIdCardMode] = useState('students');
  const [upiRequests, setUpiRequests] = useState([]);
  const [showUpiQueue, setShowUpiQueue] = useState(false);
  const [previewUpiScreenshot, setPreviewUpiScreenshot] = useState(null);
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const cameraLoopRef = useRef(null);

  // Status / TC / ID Card Modals
  const [statusModalStudent, setStatusModalStudent] = useState(null);
  const [statusAction, setStatusAction] = useState('Transferred');
  const [statusReason, setStatusReason] = useState('Relocation');
  const [tcPrintData, setTcPrintData] = useState(null);

  const [idSelectedClass, setIdSelectedClass] = useState('');
  const [selectedIdStudent, setSelectedIdStudent] = useState(null);
  const [printIdCard, setPrintIdCard] = useState(false);

  // Admit Card Generator State
  const [admitClass, setAdmitClass] = useState('');
  const [admitStudent, setAdmitStudent] = useState(null);
  const [admitExamName, setAdmitExamName] = useState('Annual Examination 2026');
  const [admitStartDate, setAdmitStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [admitTiming, setAdmitTiming] = useState('10:30 AM - 01:30 PM');
  const [admitVenue, setAdmitVenue] = useState('Main School Campus');
  const [admitSchedule, setAdmitSchedule] = useState([]);
  const [admitCardPrintData, setAdmitCardPrintData] = useState(null);

  // Class Config State
  const [selectedConfigClass, setSelectedConfigClass] = useState('Class 1');
  const [allClassConfigs, setAllClassConfigs] = useState({});
  const [classConfig, setClassConfig] = useState({
    academic_year: '2026', start_month: 1, subjects: [], admission_fee: 1000,
    tuition_fee: 500, exam1_fee: 200, exam2_fee: 200, exam3_fee: 200, custom_fee: 0,
  });

  // ERP State
  const [erpSelectedClass, setErpSelectedClass] = useState('');
  const [erpStudent, setErpStudent] = useState(null);
  const [erpClassConfig, setErpClassConfig] = useState(null);
  const [agreedFees, setAgreedFees] = useState({ monthly: 0, admission: 0 });
  const [erpSelectedFeeTypes, setErpSelectedFeeTypes] = useState(['Tuition Fee']);
  const [erpBaseAmount, setErpBaseAmount] = useState(0);
  const [erpPaidAmount, setErpPaidAmount] = useState(0);
  const [erpDiscount, setErpDiscount] = useState(0);
  const [erpTransactions, setErpTransactions] = useState([]);
  const [allErpTransactions, setAllErpTransactions] = useState([]);
  const [showOnlyPendingList, setShowOnlyPendingList] = useState(false);
  const [receiptData, setReceiptData] = useState(null);
  const [editingTx, setEditingTx] = useState(null);

  const [studentPortalData, setStudentPortalData] = useState({ marks: [], tx: [], attendance: [] });
  const router = useRouter();

  const getPaidAmount = (tx) =>
    tx.paid_amount != null ? Number(tx.paid_amount) : Number(tx.final_amount || 0);

  const getSettledAmount = (tx) => getPaidAmount(tx) + Number(tx.discount || 0);

  const getClassConfigFor = (cls) => {
    if (!cls) return {};
    if (allClassConfigs[cls]) return allClassConfigs[cls];
    const matchedKey = Object.keys(allClassConfigs).find((k) => isSameClass(k, cls));
    return matchedKey ? allClassConfigs[matchedKey] : {};
  };

  const getExpectedAmountForFee = (feeType, configData, aMonthly, aAdmission) => {
    if (feeType === 'Tuition Fee') {
      const currentMonth = new Date().getMonth() + 1;
      const startM = configData?.start_month || 1;
      return aMonthly * Math.max(1, currentMonth - startM + 1);
    }
    if (feeType === 'Admission Fee') return aAdmission;
    if (feeType === 'Term 1 Exam Fee') return Number(configData?.exam1_fee || 0);
    if (feeType === 'Term 2 Exam Fee') return Number(configData?.exam2_fee || 0);
    if (feeType === 'Term 3 Exam Fee') return Number(configData?.exam3_fee || 0);
    return Number(configData?.custom_fee || 0);
  };

  useEffect(() => {
    // Preload /login & /mark-entry so logout and navigation feel instantaneous
    router.prefetch('/login');
    router.prefetch('/mark-entry');

    if (typeof window !== 'undefined') {
      setPortalUrl(window.location.origin);
      // Hydrate school branding immediately from school-scoped cache (0ms header render)
      try {
        const initCode = getActiveSchoolConnection()?.client_code || '';
        const cached = localStorage.getItem(scopedStorageKey('school_brand_cache', initCode))
          || (!initCode ? localStorage.getItem('school_brand_cache') : null);
        if (cached) {
          setSchool((prev) => ({ ...prev, ...JSON.parse(cached) }));
          setSchoolLoaded(true);
        }
      } catch (_) {}
    }

    const checkAuth = async () => {
      const localTeacher = typeof window !== 'undefined' ? localStorage.getItem('teacher_session') : null;
      const localStudent = typeof window !== 'undefined' ? localStorage.getItem('student_session') : null;

      // Fast path: Teacher or Student local sessions open immediately without waiting for Supabase Auth
      if (localTeacher) {
        try {
          const teacher = JSON.parse(localTeacher);
          setTeacherSession(teacher);
          const loaders = [fetchSchoolDetails(), loadClassConfigs(), fetchData(), fetchNotices()];
          if (hasStaffPermission(teacher, 'staff')) loaders.push(fetchStaff());
          Promise.all(loaders);

          // Silently sync latest permissions & status from Supabase so Admin toggles apply immediately
          if (teacher?.id) {
            supabase
              .from('staff')
              .select('*')
              .eq('id', teacher.id)
              .maybeSingle()
              .then(({ data: fresh }) => {
                if (!fresh) return;
                if (fresh.status && String(fresh.status).trim().toLowerCase() !== 'active') {
                  localStorage.removeItem('teacher_session');
                  setTeacherSession(null);
                  router.replace('/login');
                  return;
                }
                setTeacherSession(fresh);
                try {
                  localStorage.setItem('teacher_session', JSON.stringify(fresh));
                } catch (_) {}
                if (hasStaffPermission(fresh, 'staff')) fetchStaff();
              })
              .catch(() => {});
          }
          fetchDeveloperSettings();
          return;
        } catch {
          localStorage.removeItem('teacher_session');
        }
      }

      if (localStudent) {
        try {
          const student = JSON.parse(localStudent);
          setStudentSession(student);
          Promise.all([fetchSchoolDetails(), fetchDeveloperSettings(), loadClassConfigs(), fetchNotices(), fetchStudentSpecificData(student.id)]);
          return;
        } catch {
          localStorage.removeItem('student_session');
        }
      }

      // v6.0 ID-Based School Admin Session (no email required)
      const idAdmin = getAdminSession();
      if (idAdmin?.active) {
        setSession({
          id_auth: true,
          user: { email: idAdmin.loginId, id: idAdmin.loginId },
          ...idAdmin,
        });
        Promise.all([
          fetchSchoolDetails(),
          fetchDeveloperSettings(),
          loadClassConfigs(),
          fetchData(),
          fetchStaff(),
          fetchNotices(),
        ]);
        return;
      }

      // Legacy Admin Supabase Auth fallback
      const { data: { session: adminSession } } = await supabase.auth.getSession();
      if (adminSession) {
        setSession(adminSession);
        Promise.all([
          fetchSchoolDetails(),
          fetchDeveloperSettings(),
          loadClassConfigs(),
          fetchData(),
          fetchStaff(),
          fetchNotices(),
        ]);
      } else {
        router.replace('/login');
      }
    };
    checkAuth();
  }, [router]);

  useEffect(() => {
    if (activeClasses.length > 0 && !activeClasses.some((c) => isSameClass(c, attendanceClass))) {
      setAttendanceClass(activeClasses[0]);
    }
  }, [activeClasses, attendanceClass]);

  // Redirect teacher back to Overview if Admin revokes their current active tab
  useEffect(() => {
    if (
      teacherSession &&
      activeTab !== 'dashboard' &&
      activeTab !== 'calendar' &&
      activeTab !== 'library' &&
      activeTab !== 'visitors' &&
      !(activeTab === 'templates' && hasStaffPermission(teacherSession, 'idcard')) &&
      !(activeTab === 'admit_card' && (hasStaffPermission(teacherSession, 'mark_entry') || hasStaffPermission(teacherSession, 'idcard'))) &&
      !(activeTab === 'classroom' && (hasStaffPermission(teacherSession, 'attendance') || hasStaffPermission(teacherSession, 'mark_entry'))) &&
      !(activeTab === 'accounts' && hasStaffPermission(teacherSession, 'erp')) &&
      !hasStaffPermission(teacherSession, activeTab)
    ) {
      setActiveTab('dashboard');
    }
  }, [teacherSession, activeTab]);

  // Clear stale bulk selection whenever student filter or status tab changes
  useEffect(() => {
    setSelectedStudentIds([]);
  }, [studentStatusTab, selectedClassFilter]);

  // Always stop live camera stream when leaving attendance tab or unmounting
  useEffect(() => {
    if (activeTab !== 'attendance' && isCameraScanOpen) {
      stopWebCameraScanner();
    }
    return () => {
      if (cameraLoopRef.current) {
        cancelAnimationFrame(cameraLoopRef.current);
        cameraLoopRef.current = null;
      }
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Escape key closes inline modals cleanly
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (previewUpiScreenshot) setPreviewUpiScreenshot(null);
      else if (isCameraScanOpen) stopWebCameraScanner();
      else if (isAdmissionModalOpen) resetStudentForm();
      else if (isStaffModalOpen) setIsStaffModalOpen(false);
      else if (isNoticeModalOpen) setIsNoticeModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUpiScreenshot, isCameraScanOpen, isAdmissionModalOpen, isStaffModalOpen, isNoticeModalOpen]);

  const fetchStudentSpecificData = async (studentId) => {
    const [{ data: marks }, { data: tx }, { data: att }] = await Promise.all([
      supabase.from('marksheets').select('*').eq('student_id', studentId),
      supabase.from('erp_transactions').select('*').eq('student_id', studentId).order('created_at', { ascending: false }),
      supabase.from('attendance').select('*').eq('student_id', studentId),
    ]);
    setStudentPortalData({ marks: marks || [], tx: tx || [], attendance: att || [] });
    setLoading(false);
  };

  const fetchData = async () => {
    setLoading(true);
    const curCode = getActiveSchoolConnection()?.client_code || activeClientCode;
    const curPfx = activeSchoolPrefix;
    const [{ data: stData }, { data: txData }] = await Promise.all([
      supabase.from('students').select('*').order('student_class', { ascending: true }).order('roll_no', { ascending: true }),
      supabase.from('erp_transactions').select('*').order('created_at', { ascending: false }),
    ]);
    setStudents((stData || []).filter((r) => rowMatchesSchool(r, curCode, curPfx)));
    setAllErpTransactions((txData || []).filter((r) => rowMatchesSchool(r, curCode, curPfx)));
    try {
      const todayIso = new Date().toISOString().split('T')[0];
      const [{ data: uData }, { data: mData }] = await Promise.all([
        supabase.from('upi_payments').select('*').order('created_at', { ascending: false }),
        supabase.from('attendance').select('class_name').eq('date', todayIso),
      ]);
      if (uData) setUpiRequests(uData.filter((r) => rowMatchesSchool(r, curCode, curPfx)));
      if (mData) setTodayMarkedClasses(Array.from(new Set(mData.map((r) => r.class_name).filter(Boolean))));
    } catch (_) {}
    setLastSyncedAt(Date.now());
    setLoading(false);
  };

  const fetchStaff = async () => {
    const curCode = getActiveSchoolConnection()?.client_code || activeClientCode;
    const { data } = await supabase.from('staff').select('*').order('id', { ascending: true });
    if (data) setStaffList(data.filter((r) => rowMatchesSchool(r, curCode, activeSchoolPrefix)));
  };

  const fetchNotices = async () => {
    const curCode = getActiveSchoolConnection()?.client_code || activeClientCode;
    const { data } = await supabase.from('notices').select('*').order('created_at', { ascending: false });
    if (data) setNotices(data.filter((r) => rowMatchesSchool(r, curCode, activeSchoolPrefix)));
  };

  const fetchSchoolDetails = async () => {
    try {
      const { data } = await supabase.from('school_settings').select('*').eq('id', 1).maybeSingle();
      if (data) {
        setSchool((prev) => ({ ...prev, ...data }));
        try {
          const curCode = getActiveSchoolConnection()?.client_code || data.client_code || '';
          localStorage.setItem(scopedStorageKey('school_brand_cache', curCode), JSON.stringify(data));
          if (!curCode) localStorage.setItem('school_brand_cache', JSON.stringify(data));
        } catch (_) {}
      }
    } finally {
      setSchoolLoaded(true);
    }
  };

  const fetchDeveloperSettings = async () => {
    try {
      const res = await loadEffectiveSchoolConfig();
      if (res?.config) {
        setDevConfig(res.config);
        const tpl = res.config.template_settings || readCachedTemplateSettings(res.config.client_code || '');
        if (tpl) setTemplateSettings((prev) => ({ ...prev, ...tpl }));
      }
    } catch (_) {}
  };

  const loadClassConfigs = async () => {
    const { data } = await supabase.from('class_configs').select('*');
    if (data) {
      const configMap = {};
      data.forEach((item) => {
        configMap[item.class_name] = item;
      });
      setAllClassConfigs(configMap);
      const customClasses = data.map((d) => d.class_name);
      setClassList(Array.from(new Set([...DEFAULT_CLASSES, ...customClasses])));
    }
  };

  const loadMonthlyAttendance = async () => {
    if (!attendanceMonth) return;
    setIsProcessing(true);
    const [yr, mo] = attendanceMonth.split('-').map(Number);
    const lastDay = new Date(yr, mo, 0).getDate();
    const startDate = `${attendanceMonth}-01`;
    const endDate = `${attendanceMonth}-${String(lastDay).padStart(2, '0')}`;

    let query = supabase.from('attendance').select('*').gte('date', startDate).lte('date', endDate);
    if (attendanceMode === 'students') {
      query = query.eq('class_name', attendanceClass);
    } else {
      query = query.eq('class_name', 'STAFF');
    }
    const { data, error } = await query;
    if (error) showToast('Monthly attendance load error: ' + error.message, 'error');
    setMonthlyAttendanceData(data || []);
    setIsProcessing(false);
  };

  const loadAttendance = async (cls, date, mode = attendanceMode) => {
    if (!date) return;
    try {
      const curCode = getActiveSchoolConnection()?.client_code || activeClientCode;
      const dayKey = scopedStorageKey(`day_type_${date}`, curCode);
      const localDay = localStorage.getItem(dayKey);
      setDayType(localDay || 'Class Day');
      const { data: dayData } = await supabase
        .from('attendance_day_types')
        .select('day_type')
        .eq('date', date)
        .maybeSingle();
      if (dayData?.day_type) {
        setDayType(dayData.day_type);
        localStorage.setItem(dayKey, dayData.day_type);
      }
    } catch (_) {}

    let query = supabase.from('attendance').select('*').eq('date', date);
    if (mode === 'students') {
      if (!cls) return;
      query = query.eq('class_name', cls);
    } else {
      query = query.eq('class_name', 'STAFF');
    }
    const { data } = await query;
    const records = {};
    if (data) data.forEach((d) => { records[d.student_id] = d.status; });
    setAttendanceRecords(records);
  };

  useEffect(() => {
    if (activeTab === 'attendance') {
      if (attendanceView === 'daily') loadAttendance(attendanceClass, attendanceDate, attendanceMode);
      else loadMonthlyAttendance();
    }
  }, [attendanceClass, attendanceDate, attendanceMonth, attendanceMode, attendanceView, activeTab]);

  const handleSelectDayType = async (type) => {
    setDayType(type);
    const curCode = getActiveSchoolConnection()?.client_code || activeClientCode;
    localStorage.setItem(scopedStorageKey(`day_type_${attendanceDate}`, curCode), type);
    showToast(`আজকের দিনটি "${type}" হিসেবে চিহ্নিত হয়েছে!`);
    try {
      await supabase.from('attendance_day_types').upsert({ date: attendanceDate, day_type: type }, { onConflict: 'date' });
    } catch (_) {}
  };

  const handleSaveAttendance = async (id, status, isStaff = false) => {
    const prevStatus = attendanceRecords[id];
    const targetCls = isStaff ? 'STAFF' : attendanceClass;
    setAttendanceRecords((prev) => ({ ...prev, [id]: status }));
    if (attendanceDate === new Date().toISOString().split('T')[0]) {
      setTodayMarkedClasses((prev) => (prev.includes(targetCls) ? prev : [...prev, targetCls]));
    }
    const { error } = await supabase.from('attendance').upsert(
      { student_id: id, class_name: targetCls, date: attendanceDate, status },
      { onConflict: 'student_id, date' }
    );
    if (error) {
      setAttendanceRecords((prev) => {
        const next = { ...prev };
        if (prevStatus == null) delete next[id];
        else next[id] = prevStatus;
        return next;
      });
      showToast('Attendance save failed: ' + error.message, 'error');
    } else if (prevStatus && prevStatus !== status) {
      showToast(`Marked ${status}`, 'success', () => handleSaveAttendance(id, prevStatus, isStaff));
    }
  };

  const currentAttendanceTargetList =
    attendanceMode === 'students'
      ? students.filter((s) => isSameClass(s.student_class, attendanceClass) && isStudentActive(s))
      : staffList.filter((s) => !s.status || String(s.status).trim().toLowerCase() === 'active');

  const handleBulkAttendance = async (statusLabel) => {
    if (currentAttendanceTargetList.length === 0) {
      return showToast('উপস্থিতি মার্ক করার মতো কেউ নেই!', 'error');
    }
    setIsProcessing(true);
    const updated = { ...attendanceRecords };
    const payload = currentAttendanceTargetList.map((item) => {
      updated[item.id] = statusLabel;
      return {
        student_id: item.id,
        class_name: attendanceMode === 'students' ? attendanceClass : 'STAFF',
        date: attendanceDate,
        status: statusLabel,
      };
    });
    setAttendanceRecords(updated);
    const { error } = await supabase.from('attendance').upsert(payload, { onConflict: 'student_id, date' });
    if (!error) showToast(`সবাইকে সফলভাবে ${statusLabel} মার্ক করা হয়েছে!`);
    else showToast('Error: ' + error.message, 'error');
    setIsProcessing(false);
  };

  const markAttendanceByScannedValue = async (rawValue) => {
    const raw = String(rawValue || '').trim();
    if (!raw) return;
    const paramMatch = raw.match(/[?&](?:id|uid|unique_id)=([A-Za-z0-9_-]+)/i);
    const scannedVal = paramMatch && paramMatch[1] ? paramMatch[1] : raw;

    if (attendanceMode === 'students') {
      const matched = students.find(
        (s) =>
          isStudentActive(s) &&
          ((s.unique_id && String(s.unique_id).toLowerCase() === scannedVal.toLowerCase()) ||
            String(s.id) === scannedVal ||
            (isSameClass(s.student_class, attendanceClass) && String(s.roll_no) === scannedVal))
      );
      if (matched) {
        if (matched.student_class && !isSameClass(matched.student_class, attendanceClass)) {
          setAttendanceClass(matched.student_class);
          await supabase.from('attendance').upsert(
            { student_id: matched.id, class_name: matched.student_class, date: attendanceDate, status: 'Present' },
            { onConflict: 'student_id, date' }
          );
          setAttendanceRecords((prev) => ({ ...prev, [matched.id]: 'Present' }));
        } else {
          await handleSaveAttendance(matched.id, 'Present', false);
        }
        showToast(`${matched.name} (${matched.student_class}, Roll #${matched.roll_no}) — Present!`);
      } else {
        showToast(`No student found for ID: ${scannedVal}`, 'error');
      }
    } else {
      const matchedStaff = staffList.find((s) => s.phone === scannedVal || String(s.id) === scannedVal);
      if (matchedStaff) {
        await handleSaveAttendance(matchedStaff.id, 'Present', true);
        showToast(`${matchedStaff.name} — Present!`);
      } else {
        showToast(`No staff found for: ${scannedVal}`, 'error');
      }
    }
  };

  const stopWebCameraScanner = () => {
    if (cameraLoopRef.current) {
      cancelAnimationFrame(cameraLoopRef.current);
      cameraLoopRef.current = null;
    }
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    setIsCameraScanOpen(false);
  };

  const startWebCameraScanner = async () => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return showToast('Camera is not supported in this browser.', 'error');
    }
    if (!('BarcodeDetector' in window)) {
      return showToast('Use the i MS Android app or Chrome on Android for live camera barcode scanning.', 'error');
    }
    setIsCameraScanOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setTimeout(() => {
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          cameraVideoRef.current.play().catch(() => {});
        }
      }, 60);

      const detector = new window.BarcodeDetector({
        formats: ['code_128', 'qr_code', 'code_39', 'ean_13'],
      });
      setWebScanCount(0);
      lastWebScanRef.current = {};
      let detected = false;
      const scanFrame = async () => {
        if (detected || !cameraStreamRef.current) return;
        if (cameraVideoRef.current && cameraVideoRef.current.readyState >= 2) {
          try {
            const barcodes = await detector.detect(cameraVideoRef.current);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              const code = barcodes[0].rawValue;
              if (continuousWebScan) {
                const now = Date.now();
                if (!lastWebScanRef.current[code] || now - lastWebScanRef.current[code] > 2500) {
                  lastWebScanRef.current[code] = now;
                  setWebScanCount((c) => c + 1);
                  await markAttendanceByScannedValue(code);
                }
              } else {
                detected = true;
                stopWebCameraScanner();
                await markAttendanceByScannedValue(code);
                return;
              }
            }
          } catch (_) {}
        }
        cameraLoopRef.current = requestAnimationFrame(scanFrame);
      };
      cameraLoopRef.current = requestAnimationFrame(scanFrame);
    } catch {
      stopWebCameraScanner();
      showToast('Camera permission denied or unavailable.', 'error');
    }
  };

  const handleBarcodeSubmit = async (e) => {
    e.preventDefault();
    const scannedVal = barcodeScanInput.trim();
    if (!scannedVal) return;
    await markAttendanceByScannedValue(scannedVal);
    setBarcodeScanInput('');
    if (barcodeInputRef.current) barcodeInputRef.current.focus();
  };

  const getWhatsAppLink = (st) => {
    if (!st.phone) return null;
    const cleanPhone = st.phone.replace(/[^0-9]/g, '');
    const phoneWithCode = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = `সম্মানিত অভিভাবক, আপনার সন্তান ${st.name} (ক্লাস: ${st.student_class}, রোল: #${st.roll_no}) আজ ${attendanceDate} তারিখে বিদ্যালয়ে অনুপস্থিত রয়েছে। - ${school.school_name || 'স্কুল কর্তৃপক্ষ'}`;
    return `https://wa.me/${phoneWithCode}?text=${encodeURIComponent(text)}`;
  };

  const getNextRollForClass = (cls) => {
    const classSts = students.filter((s) => isSameClass(s.student_class, cls) && isStudentActive(s));
    return classSts.length === 0 ? 1 : Math.max(...classSts.map((s) => Number(s.roll_no) || 0)) + 1;
  };

  const getNextUniqueId = async (extraIds = []) => {
    const existing = [
      ...students.map((s) => String(s.unique_id || '')),
      ...(extraIds || []).map((id) => String(id || '')),
    ];
    try {
      const { data } = await supabase
        .from('students')
        .select('unique_id')
        .not('unique_id', 'is', null);
      if (Array.isArray(data)) {
        data.forEach((row) => {
          if (row?.unique_id) existing.push(String(row.unique_id));
        });
      }
    } catch (_) {}
    return generateStudentUniqueId(activeSchoolPrefix, existing);
  };

  const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleClassChangeInForm = (e) => {
    const cls = e.target.value;
    if (cls === 'CUSTOM') setIsAddingCustomClass(true);
    else {
      setIsAddingCustomClass(false);
      setFormData({ ...formData, studentClass: cls, rollNo: getNextRollForClass(cls) });
    }
  };

  const handleAddCustomClass = () => {
    const trimmed = customClassInput.trim();
    if (!trimmed) return;
    if (!classList.includes(trimmed)) setClassList([...classList, trimmed]);
    setFormData({ ...formData, studentClass: trimmed, rollNo: getNextRollForClass(trimmed) });
    setCustomClassInput('');
    setIsAddingCustomClass(false);
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.studentClass || !formData.dob) {
      return showToast('নাম, ক্লাস এবং জন্মতারিখ আবশ্যক!', 'error');
    }
    setIsProcessing(true);
    if (isEditingStudent) {
      const { error } = await supabase
        .from('students')
        .update({
          name: formData.name,
          father_name: formData.fatherName,
          mother_name: formData.motherName,
          dob: formData.dob,
          student_class: formData.studentClass,
          phone: formData.phone,
          blood_group: formData.bloodGroup,
          address: formData.address,
          gender: formData.gender,
          photo_url: normalizeImageUrl(formData.photoUrl, 1000) || null,
          aadhar_no: formData.aadharNo,
          religion: formData.religion,
          category: formData.category,
        })
        .eq('id', formData.id);
      if (!error) {
        showToast('স্টুডেন্ট প্রোফাইল আপডেট হয়েছে!');
        resetStudentForm();
        fetchData();
      } else showToast('আপডেট ব্যর্থ: ' + error.message, 'error');
    } else {
      const roll = getNextRollForClass(formData.studentClass);
      const newUniqueId = await getNextUniqueId();
      let payload = {
        name: formData.name,
        father_name: formData.fatherName,
        mother_name: formData.motherName,
        dob: formData.dob,
        unique_id: newUniqueId,
        roll_no: roll,
        student_class: formData.studentClass,
        phone: formData.phone,
        blood_group: formData.bloodGroup,
        address: formData.address,
        gender: formData.gender,
        status: 'Active',
        photo_url: normalizeImageUrl(formData.photoUrl, 1000) || null,
        aadhar_no: formData.aadharNo,
        religion: formData.religion,
        category: formData.category,
        client_code: activeClientCode || null,
        school_prefix: activeSchoolPrefix || null,
      };
      let { error } = await supabase.from('students').insert([payload]);
      for (const optCol of ['client_code', 'school_prefix']) {
        if (error && String(error.message || '').toLowerCase().includes(optCol)) {
          const nextP = { ...payload };
          delete nextP[optCol];
          payload = nextP;
          const retry = await supabase.from('students').insert([payload]);
          error = retry.error;
        }
      }
      if (!error) {
        showToast(`স্টুডেন্ট ভর্তি সম্পন্ন! Unique Login ID: ${newUniqueId}`);
        resetStudentForm();
        fetchData();
      } else showToast('ভর্তি ব্যর্থ: ' + error.message, 'error');
    }
    setIsProcessing(false);
  };

  const handleSaveStaff = async (e) => {
    e.preventDefault();
    if (!staffData.name || !staffData.phone || !staffData.password) {
      return showToast('নাম, মোবাইল নম্বর ও পাসওয়ার্ড আবশ্যক!', 'error');
    }
    setIsProcessing(true);
    const staffIdCode = staffData.staff_id_code
      ? String(staffData.staff_id_code).trim().toUpperCase()
      : generateStaffLoginId(
          activeSchoolPrefix,
          staffList.map((s) => s.staff_id_code).filter(Boolean)
        );
    const pwHash = await hashCredential(staffData.password.trim());

    let payload = {
      name: staffData.name,
      role: staffData.role,
      phone: staffData.phone.trim(),
      password: staffData.password.trim(),
      password_hash: pwHash,
      staff_id_code: staffIdCode,
      salary: Number(staffData.salary) || 0,
      status: staffData.status || 'Active',
      permissions: staffData.permissions || getPresetForRole(staffData.role),
      client_code: activeClientCode || null,
      school_prefix: activeSchoolPrefix || null,
    };

    let { error } = staffData.id
      ? await supabase.from('staff').update(payload).eq('id', staffData.id)
      : await supabase.from('staff').insert([payload]);

    const optCols = ['password_hash', 'staff_id_code', 'client_code', 'school_prefix', 'permissions'];
    let missingPerm = false;
    for (const col of optCols) {
      if (error && String(error.message || '').toLowerCase().includes(col)) {
        if (col === 'permissions') missingPerm = true;
        const nextP = { ...payload };
        delete nextP[col];
        payload = nextP;
        const retry = staffData.id
          ? await supabase.from('staff').update(payload).eq('id', staffData.id)
          : await supabase.from('staff').insert([payload]);
        error = retry.error;
      }
    }

    if (error) {
      showToast('Error: ' + error.message, 'error');
    } else if (missingPerm) {
      showToast('Staff saved! Prefixed ID & access toggles er jonno Supabase-e v6.0 SQL run koro.', 'error');
    } else {
      showToast(
        staffData.id
          ? `Staff Profile Updated! Login ID: ${staffIdCode}`
          : `New Staff Added! Login ID: ${staffIdCode}`
      );
    }

    setIsStaffModalOpen(false);
    fetchStaff();
    setIsProcessing(false);
  };

  const handleSaveNotice = async (e) => {
    e.preventDefault();
    if (!noticeFormData.title || !noticeFormData.content) {
      return showToast('নোটিশের শিরোনাম ও বিস্তারিত আবশ্যক!', 'error');
    }
    setIsProcessing(true);
    let payload = {
      title: noticeFormData.title,
      content: noticeFormData.content,
      target_class: noticeFormData.target_class || 'All',
      publish_date: noticeFormData.publish_date || new Date().toISOString().split('T')[0],
      client_code: activeClientCode || null,
      school_prefix: activeSchoolPrefix || null,
    };
    let { error } = await supabase.from('notices').insert([payload]);
    for (const col of ['client_code', 'school_prefix']) {
      if (error && String(error.message || '').toLowerCase().includes(col)) {
        const nextP = { ...payload };
        delete nextP[col];
        payload = nextP;
        const retry = await supabase.from('notices').insert([payload]);
        error = retry.error;
      }
    }
    if (!error) {
      showToast('নতুন নোটিশ সফলভাবে পাবলিশ হয়েছে!');
      setIsNoticeModalOpen(false);
      setNoticeFormData({
        title: '', content: '', target_class: 'All', publish_date: new Date().toISOString().split('T')[0],
      });
      fetchNotices();
    } else showToast('নোটিশ পাবলিশ ব্যর্থ: ' + error.message, 'error');
    setIsProcessing(false);
  };

  const handleDeleteNotice = async (id) => {
    const removed = notices.find((n) => n.id === id);
    setNotices((prev) => prev.filter((n) => n.id !== id));
    const { error } = await supabase.from('notices').delete().eq('id', id);
    if (!error) {
      if (removed) {
        showToast('Notice deleted', 'success', async () => {
          const { title, content, target_class, publish_date } = removed;
          await supabase.from('notices').insert([{ title, content, target_class, publish_date }]);
          fetchNotices();
        });
      } else showToast('Notice deleted');
    } else {
      if (removed) setNotices((prev) => [removed, ...prev]);
      showToast('Error: ' + error.message, 'error');
    }
  };

  const handleEditClick = (st) => {
    setFormData({
      id: st.id, name: st.name, fatherName: st.father_name || '', motherName: st.mother_name || '',
      dob: st.dob || '', rollNo: st.roll_no, studentClass: st.student_class, phone: st.phone || '',
      bloodGroup: st.blood_group || '', address: st.address || '', gender: st.gender || 'Male',
      photoUrl: st.photo_url || '', aadharNo: st.aadhar_no || '', religion: st.religion || '',
      category: st.category || 'General',
    });
    setIsEditingStudent(true);
    setIsAdmissionModalOpen(true);
  };

  const handleDeleteStudent = async (id, className) => {
    if (confirm('স্টুডেন্টের সকল তথ্য পার্মানেন্ট ডিলিট করতে চান?')) {
      setIsProcessing(true);
      await Promise.all([
        supabase.from('erp_transactions').delete().eq('student_id', id),
        supabase.from('attendance').delete().eq('student_id', id),
        supabase.from('marksheets').delete().eq('student_id', id),
      ]);
      await supabase.from('students').delete().eq('id', id);
      const remaining = students
        .filter((s) => isSameClass(s.student_class, className) && s.id !== id && isStudentActive(s))
        .sort((a, b) => (Number(a.roll_no) || 0) - (Number(b.roll_no) || 0));
      await Promise.all(
        remaining.map((st, idx) => supabase.from('students').update({ roll_no: idx + 1 }).eq('id', st.id))
      );
      showToast('স্টুডেন্ট মুছে ফেলা হয়েছে!');
      await fetchData();
      setIsProcessing(false);
    }
  };

  const handleUpgradeClass = async (currentClass) => {
    if (currentClass === 'Class 12') {
      if (confirm('Class 12-এর সবাইকে Passout করে Alumni লিস্টে পাঠাতে চান?')) {
        setIsProcessing(true);
        const classSts = students.filter((s) => isSameClass(s.student_class, currentClass) && isStudentActive(s));
        const currentYear = new Date().getFullYear().toString();
        await Promise.all(
          classSts.map((st) =>
            supabase.from('students').update({ status: 'Passout', passout_year: currentYear }).eq('id', st.id)
          )
        );
        showToast('সকল স্টুডেন্ট Passout হয়েছে!');
        await fetchData();
        setIsProcessing(false);
      }
      return;
    }
    const nextClassMap = {
      Nursery: 'KG', KG: 'Class 1', 'Class 1': 'Class 2', 'Class 2': 'Class 3',
      'Class 3': 'Class 4', 'Class 4': 'Class 5', 'Class 5': 'Class 6',
      'Class 6': 'Class 7', 'Class 7': 'Class 8', 'Class 8': 'Class 9',
      'Class 9': 'Class 10', 'Class 10': 'Class 11', 'Class 11': 'Class 12',
    };
    const targetClass = nextClassMap[currentClass] || 'Higher Class';
    if (confirm(`${currentClass} এর সবাইকে ${targetClass} এ প্রমোট করতে চান?`)) {
      setIsProcessing(true);
      const classSts = students.filter((s) => isSameClass(s.student_class, currentClass) && isStudentActive(s));
      const startingRoll = getNextRollForClass(targetClass);
      await Promise.all(
        classSts.map((st, idx) =>
          supabase
            .from('students')
            .update({ student_class: targetClass, roll_no: startingRoll + idx })
            .eq('id', st.id)
        )
      );
      showToast(`${currentClass} থেকে ${targetClass} আপগ্রেড সম্পন্ন!`);
      await fetchData();
      setIsProcessing(false);
    }
  };

  const handleChangeStatus = async () => {
    if (!statusModalStudent) return;
    setIsProcessing(true);
    const payload =
      statusAction === 'Passout'
        ? { status: 'Passout', passout_year: new Date().getFullYear().toString() }
        : { status: 'Transferred', transfer_date: new Date().toISOString(), tc_reason: statusReason };
    const { error } = await supabase.from('students').update(payload).eq('id', statusModalStudent.id);
    if (!error) {
      showToast(`স্টুডেন্ট ${statusAction} হিসেবে সেভ হয়েছে!`);
      setStatusModalStudent(null);
      fetchData();
    } else showToast('Error: ' + error.message, 'error');
    setIsProcessing(false);
  };

  const resetStudentForm = () => {
    setFormData({
      id: null, name: '', fatherName: '', motherName: '', dob: '',
      rollNo: getNextRollForClass('Class 1'), studentClass: 'Class 1',
      phone: '', bloodGroup: '', address: '', gender: 'Male', photoUrl: '',
      aadharNo: '', religion: '', category: 'General',
    });
    setIsEditingStudent(false);
    setIsAdmissionModalOpen(false);
  };

  const canEditSchoolProfile = !teacherSession && isModuleLicensed(devConfig, 'profile_edit');

  const handleUpdateSchool = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!canEditSchoolProfile) {
      showToast('School profile editing is disabled by your software provider.', 'error');
      return;
    }
    setIsProcessing(true);
    try {
      const normalizedSchool = {
        ...school,
        logo_url: normalizeImageUrl(school.logo_url, 800),
        cover_url: normalizeImageUrl(school.cover_url, 1600),
      };
      // Preserve Owner-locked technical fields from server state
      let payload = {
        id: 1,
        ...normalizedSchool,
        client_code: devConfig.client_code || school.client_code || 'IMS-SCH-001',
      };
      let { error } = await supabase.from('school_settings').upsert(payload, { onConflict: 'id' });
      for (const col of ['client_code', 'affiliation_note', 'upi_id']) {
        if (error && String(error.message || '').toLowerCase().includes(col)) {
          const nextP = { ...payload };
          delete nextP[col];
          payload = nextP;
          const retry = await supabase.from('school_settings').upsert(payload, { onConflict: 'id' });
          error = retry.error;
        }
      }
      if (!error) {
        setSchool(normalizedSchool);
        try {
          const curCode = getActiveSchoolConnection()?.client_code || activeClientCode || normalizedSchool.client_code || '';
          localStorage.setItem(scopedStorageKey('school_brand_cache', curCode), JSON.stringify(normalizedSchool));
          if (!curCode) localStorage.setItem('school_brand_cache', JSON.stringify(normalizedSchool));
        } catch (_) {}
        showToast('School profile updated successfully!');
        setEditSchool(false);
      } else {
        showToast('Update failed: ' + error.message, 'error');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const getFilteredStudents = () => {
    const filtered = students.filter((st) => {
      const dbStatus = st.status || 'Active';
      if (studentStatusTab === 'Active' && !isStudentActive(st)) return false;
      if (studentStatusTab === 'Passout' && dbStatus !== 'Passout') return false;
      if (studentStatusTab === 'Transferred' && dbStatus !== 'Transferred') return false;
      const matchClass = selectedClassFilter === 'All' || isSameClass(st.student_class, selectedClassFilter);
      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchClass;
      return (
        matchClass &&
        (st.name?.toLowerCase().includes(q) ||
          String(st.roll_no).includes(q) ||
          (st.unique_id && String(st.unique_id).toLowerCase().includes(q)))
      );
    });
    if (studentStatusTab === 'Passout') {
      filtered.sort((a, b) => (b.passout_year || '').localeCompare(a.passout_year || ''));
    } else if (studentStatusTab === 'Transferred') {
      filtered.sort((a, b) => new Date(b.transfer_date || 0) - new Date(a.transfer_date || 0));
    }
    return filtered;
  };

  const handleExportCSV = () => {
    const dataToExport = getFilteredStudents();
    if (dataToExport.length === 0) return showToast('এক্সপোর্ট করার মতো কোনো ডাটা নেই!', 'error');
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Unique ID', 'Roll No', 'Student Name', 'Class', 'DOB', 'Father Name', 'Phone', 'Address', 'Status'];
    const csvRows = dataToExport.map((st) => [
      st.unique_id || 'N/A', st.roll_no || '', esc(st.name), esc(st.student_class),
      st.dob || '', esc(st.father_name), esc(st.phone), esc(st.address), st.status || 'Active',
    ]);
    const csvContent = [headers.join(','), ...csvRows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Students_Record_${new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('ডাটা সফলভাবে এক্সপোর্ট হয়েছে!');
  };

  const parseCsvLine = (line) => {
    const cols = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  };

  const handleImportCSV = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      setIsProcessing(true);
      try {
        const rows = String(e.target.result || '').split(/\r?\n/).slice(1);
        let count = 0;
        const assignedIds = [...students.map((s) => String(s.unique_id || ''))];
        try {
          const { data: uidRows } = await supabase.from('students').select('unique_id').not('unique_id', 'is', null);
          if (Array.isArray(uidRows)) uidRows.forEach((r) => r?.unique_id && assignedIds.push(String(r.unique_id)));
        } catch (_) {}
        const classOffsets = {};
        for (const row of rows) {
          if (!row.trim()) continue;
          const cols = parseCsvLine(row);
          if (cols.length >= 2 && cols[0]) {
            const cls = cols[1] || 'Class 1';
            const offset = classOffsets[cls] || 0;
            const roll = getNextRollForClass(cls) + offset;
            classOffsets[cls] = offset + 1;
            const newUid = generateStudentUniqueId(activeSchoolPrefix, assignedIds);
            let payload = {
              name: cols[0],
              student_class: cls,
              dob: cols[2] || '2010-01-01',
              father_name: cols[3] || '',
              phone: cols[4] || '',
              roll_no: roll,
              unique_id: newUid,
              status: 'Active',
              client_code: activeClientCode || null,
              school_prefix: activeSchoolPrefix || null,
            };
            let { error } = await supabase.from('students').insert([payload]);
            for (const optCol of ['client_code', 'school_prefix']) {
              if (error && String(error.message || '').toLowerCase().includes(optCol)) {
                const nextP = { ...payload };
                delete nextP[optCol];
                payload = nextP;
                const retry = await supabase.from('students').insert([payload]);
                error = retry.error;
              }
            }
            if (!error) {
              assignedIds.push(newUid);
              count++;
            }
          }
        }
        showToast(`${count} Students Imported Successfully (${activeSchoolPrefix} IDs)!`);
        await fetchData();
      } catch (err) {
        showToast('CSV Import failed: ' + (err?.message || 'Invalid file'), 'error');
      } finally {
        setIsProcessing(false);
        event.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const fetchClassConfigDetails = (cls) => {
    setSelectedConfigClass(cls);
    const data = allClassConfigs[cls];
    if (data) {
      setClassConfig({
        ...data,
        academic_year: data.academic_year || '2026',
        start_month: data.start_month || 1,
        subjects: data.subjects || [],
      });
    } else {
      setClassConfig({
        academic_year: '2026', start_month: 1, subjects: [], admission_fee: 1000,
        tuition_fee: 500, exam1_fee: 200, exam2_fee: 200, exam3_fee: 200, custom_fee: 0,
      });
    }
  };

  const handleSaveClassConfig = async () => {
    setIsProcessing(true);
    const cleanSubjects = (classConfig.subjects || []).filter((s) => s.name && s.name.trim());
    const { error } = await supabase.from('class_configs').upsert(
      {
        class_name: selectedConfigClass,
        academic_year: classConfig.academic_year,
        start_month: parseInt(classConfig.start_month, 10) || 1,
        subjects: cleanSubjects,
        admission_fee: Number(classConfig.admission_fee) || 0,
        tuition_fee: Number(classConfig.tuition_fee) || 0,
        exam1_fee: Number(classConfig.exam1_fee) || 0,
        exam2_fee: Number(classConfig.exam2_fee) || 0,
        exam3_fee: Number(classConfig.exam3_fee) || 0,
        custom_fee: Number(classConfig.custom_fee) || 0,
      },
      { onConflict: 'class_name' }
    );
    if (!error) {
      showToast('Class Config সেভ হয়েছে!');
      loadClassConfigs();
    } else showToast('Save failed: ' + error.message, 'error');
    setIsProcessing(false);
  };

  const handleAddSubjectField = () => {
    setClassConfig({
      ...classConfig,
      subjects: [...(classConfig.subjects || []), { name: '', oral: 20, theory: 80 }],
    });
  };

  const handleRemoveSubjectField = (idx) => {
    const updated = [...(classConfig.subjects || [])];
    updated.splice(idx, 1);
    setClassConfig({ ...classConfig, subjects: updated });
  };

  const handleSelectErpStudent = async (st) => {
    setErpStudent(st || null);
    if (!st) return;
    const { data: txData } = await supabase
      .from('erp_transactions')
      .select('*')
      .eq('student_id', st.id)
      .order('created_at', { ascending: false });
    setErpTransactions(txData || []);
    const cConfig = getClassConfigFor(st.student_class);
    setErpClassConfig(cConfig);
    const aMonthly =
      st.agreed_monthly_fee !== null && st.agreed_monthly_fee !== '' && st.agreed_monthly_fee !== undefined
        ? Number(st.agreed_monthly_fee)
        : Number(cConfig.tuition_fee || 0);
    const aAdmission =
      st.agreed_admission_fee !== null && st.agreed_admission_fee !== '' && st.agreed_admission_fee !== undefined
        ? Number(st.agreed_admission_fee)
        : Number(cConfig.admission_fee || 0);
    setAgreedFees({ monthly: aMonthly, admission: aAdmission });
    calculateTotalDues(['Tuition Fee'], cConfig, aMonthly, aAdmission, txData || []);
    setErpSelectedFeeTypes(['Tuition Fee']);
  };

  const calculateTotalDues = (selectedTypes, configData, aMonthly, aAdmission, studentTx = []) => {
    let totalDue = 0;
    selectedTypes.forEach((feeType) => {
      const payable = getExpectedAmountForFee(feeType, configData, aMonthly, aAdmission);
      const alreadyPaid = studentTx
        .filter((tx) => String(tx.fee_type || '').toLowerCase() === feeType.toLowerCase())
        .reduce((s, tx) => s + getSettledAmount(tx), 0);
      totalDue += Math.max(0, payable - alreadyPaid);
    });
    setErpBaseAmount(totalDue);
    setErpPaidAmount(totalDue);
    setErpDiscount(0);
  };

  const toggleFeeType = (feeType) => {
    let updated = [...erpSelectedFeeTypes];
    if (updated.includes(feeType)) updated = updated.filter((t) => t !== feeType);
    else updated.push(feeType);
    if (updated.length === 0) updated = ['Tuition Fee'];
    setErpSelectedFeeTypes(updated);
    calculateTotalDues(updated, erpClassConfig, agreedFees.monthly, agreedFees.admission, erpTransactions);
  };

  const handleDiscountChange = (val) => {
    const disc = Math.max(0, Number(val) || 0);
    setErpDiscount(disc);
    setErpPaidAmount(Math.max(0, erpBaseAmount - disc));
  };

  const handleCreateInvoice = async () => {
    const paidVal = Math.max(0, Number(erpPaidAmount) || 0);
    const discVal = Math.max(0, Number(erpDiscount) || 0);
    if (!erpStudent || erpSelectedFeeTypes.length === 0 || (paidVal <= 0 && discVal <= 0)) {
      return showToast('সঠিক অ্যামাউন্ট বা ডিসকাউন্ট দিন!', 'error');
    }
    setIsProcessing(true);
    try {
      const transactionsToInsert = [];
      const receiptItems = [];
      let discountApplied = false;
      let remainingPayment = paidVal;

      for (let i = 0; i < erpSelectedFeeTypes.length; i++) {
        const feeType = erpSelectedFeeTypes[i];
        const payable = getExpectedAmountForFee(feeType, erpClassConfig, agreedFees.monthly, agreedFees.admission);
        const alreadyPaid = erpTransactions
          .filter((tx) => String(tx.fee_type || '').toLowerCase() === feeType.toLowerCase())
          .reduce((s, tx) => s + getSettledAmount(tx), 0);
        const due = Math.max(0, payable - alreadyPaid);
        // Allocate each fee head up to its due; place any excess advance on the final selected fee head
        const allocateAmount =
          i === erpSelectedFeeTypes.length - 1
            ? remainingPayment
            : Math.min(remainingPayment, due);

        if (allocateAmount > 0 || (!discountApplied && discVal > 0)) {
          const appliedDisc = !discountApplied && discVal > 0 ? discVal : 0;
          if (appliedDisc > 0) discountApplied = true;
          const netPayable = Math.max(0, payable - appliedDisc);
          const newTotal = alreadyPaid + allocateAmount;
          const pending = Math.max(0, netPayable - newTotal);
          transactionsToInsert.push({
            student_id: erpStudent.id,
            fee_type: feeType,
            amount: payable,
            discount: appliedDisc,
            final_amount: netPayable,
            paid_amount: allocateAmount,
            pending_amount: pending,
            status: newTotal >= netPayable ? 'Paid' : 'Pending',
          });
          receiptItems.push({ feeType, base: payable, discount: appliedDisc, net: netPayable, paid: allocateAmount });
          remainingPayment = Math.max(0, remainingPayment - allocateAmount);
        }
      }

      if (transactionsToInsert.length === 0) {
        showToast('No valid fee allocation to record.', 'error');
        return;
      }

      const { error } = await supabase.from('erp_transactions').insert(transactionsToInsert);
      if (!error) {
        setReceiptData({
          invoiceNo: 'INV-' + Math.floor(100000 + Math.random() * 900000),
          date: new Date().toLocaleDateString('en-IN'),
          student: erpStudent,
          items: receiptItems,
          totalPaid: paidVal,
        });
        showToast('অফিসিয়াল রসিদ তৈরি হয়েছে!');
        await handleSelectErpStudent(erpStudent);
        fetchData();
        setErpPaidAmount(0);
        setErpDiscount(0);
      } else showToast('Transaction error: ' + error.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUpdateTx = async () => {
    if (!editingTx) return;
    const amountVal = Math.max(0, Number(editingTx.amount) || 0);
    const discountVal = Math.max(0, Number(editingTx.discount) || 0);
    const actualPaid = Math.max(0, Number(editingTx.paid_amount) || 0);
    setIsProcessing(true);
    try {
      const net = Math.max(0, amountVal - discountVal);
      const pend = Math.max(0, net - actualPaid);
      const stat = pend <= 0 ? 'Paid' : 'Pending';
      const { error } = await supabase
        .from('erp_transactions')
        .update({
          amount: amountVal,
          paid_amount: actualPaid,
          discount: discountVal,
          final_amount: net,
          pending_amount: pend,
          status: stat,
        })
        .eq('id', editingTx.id);
      if (!error) {
        showToast('পেমেন্ট সফলভাবে আপডেট হয়েছে!');
        setEditingTx(null);
        await fetchData();
        if (erpStudent) handleSelectErpStudent(erpStudent);
      } else showToast('Update failed: ' + error.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const saveAgreedFeesToDB = async () => {
    if (!erpStudent) return;
    const { error } = await supabase
      .from('students')
      .update({
        agreed_monthly_fee: Number(agreedFees.monthly),
        agreed_admission_fee: Number(agreedFees.admission),
      })
      .eq('id', erpStudent.id);
    if (!error) {
      showToast('স্টুডেন্টের নির্দিষ্ট ফিস প্রোফাইল সেভ হয়েছে!');
      const updatedStudent = {
        ...erpStudent,
        agreed_monthly_fee: Number(agreedFees.monthly),
        agreed_admission_fee: Number(agreedFees.admission),
      };
      setErpStudent(updatedStudent);
      setStudents((prev) => prev.map((s) => (String(s.id) === String(updatedStudent.id) ? updatedStudent : s)));
      fetchData();
      calculateTotalDues(
        erpSelectedFeeTypes,
        erpClassConfig,
        Number(agreedFees.monthly),
        Number(agreedFees.admission),
        erpTransactions
      );
    }
  };

  const viewReceiptFromHistory = (tx) => {
    const paidAmt = getPaidAmount(tx);
    setReceiptData({
      invoiceNo: tx.id ? String(tx.id).substring(0, 8).toUpperCase() : 'INV-HIST',
      date: formatDateSafe(tx.created_at),
      student: erpStudent,
      items: [{ feeType: tx.fee_type, base: tx.amount, discount: tx.discount, net: tx.final_amount, paid: paidAmt }],
      totalPaid: paidAmt,
    });
  };

  // Light Editorial Monthly Status Badges
  const getMonthlyStatus = (monthIndex, studentObj = null, txData = null, cConfig = null) => {
    const config = cConfig || erpClassConfig;
    const tx = txData || erpTransactions;
    const st = studentObj || erpStudent;
    const currentMonth = new Date().getMonth();
    const startM = (config?.start_month || 1) - 1;
    if (monthIndex < startM) {
      return { label: 'N/A', bg: 'bg-[#E6F4F1]/50', text: 'text-[#8A887E]', border: 'border-[#162420]/10', badgeBg: 'bg-[#E3E3DA]/60' };
    }
    const totalTuitionPaid = tx.filter((t) => t.fee_type === 'Tuition Fee').reduce((s, t) => s + getSettledAmount(t), 0);
    const feePerMonth =
      st?.agreed_monthly_fee !== null && st?.agreed_monthly_fee !== '' && st?.agreed_monthly_fee !== undefined
        ? Number(st.agreed_monthly_fee)
        : Number(config?.tuition_fee || 0);
    if (feePerMonth <= 0) {
      return { label: 'N/A', bg: 'bg-[#E6F4F1]/50', text: 'text-[#8A887E]', border: 'border-[#162420]/10', badgeBg: 'bg-[#E3E3DA]/60' };
    }
    const availableForThisMonth = Math.max(0, totalTuitionPaid - (monthIndex - startM) * feePerMonth);
    if (availableForThisMonth >= feePerMonth) {
      return { label: 'Paid', subText: `₹${feePerMonth}`, bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-300', badgeBg: 'bg-emerald-200/70' };
    }
    if (availableForThisMonth > 0) {
      return { label: 'Partial', subText: `Paid ₹${availableForThisMonth}`, bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-300', badgeBg: 'bg-amber-200/70' };
    }
    if (monthIndex <= currentMonth) {
      return { label: 'Due', subText: `Due ₹${feePerMonth}`, bg: 'bg-[#E6F4F1]', text: 'text-[#0A5A4D]', border: 'border-[#0D6E5E]/40', badgeBg: 'bg-[#0D6E5E]/15' };
    }
    return { label: 'Upcoming', bg: 'bg-[#F6F8FA]', text: 'text-[#57564F]', border: 'border-[#162420]/15', badgeBg: 'bg-[#E6F4F1]' };
  };

  const handleSystemResetComplete = async (clearedFlags) => {
    if (clearedFlags?.students || clearedFlags?.erp_transactions) {
      setErpStudent(null);
      setErpSelectedClass('');
      setErpTransactions([]);
      setSelectedIdStudent(null);
      setIdSelectedClass('');
      setShowOnlyPendingList(false);
    }
    if (clearedFlags?.attendance) {
      setAttendanceRecords({});
      setMonthlyAttendanceData([]);
      setDayType('Class Day');
    }
    if (clearedFlags?.school_settings) {
      setSchool({
        school_name: '', address: '', phone: '', email: '', logo_url: '', cover_url: '',
        estd_year: '', reg_no: '', principal_name: '', website: '', alternate_phone: '', board: '', medium: '', upi_id: '',
      });
    }
    if (clearedFlags?.class_configs) {
      setAllClassConfigs({});
      setClassList(DEFAULT_CLASSES);
    }
    await Promise.all([
      fetchData(),
      fetchStaff(),
      fetchNotices(),
      loadClassConfigs(),
      fetchSchoolDetails(),
    ]);
    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setIsMobileMenuOpen(false);

    // Clear all local role sessions immediately
    try {
      clearAdminSession();
      localStorage.removeItem('student_session');
      localStorage.removeItem('teacher_session');
    } catch (_) {}

    // Only call Supabase Auth signOut for legacy email-auth sessions
    if (session && !session.id_auth) {
      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch (_) {}
      supabase.auth.signOut().catch(() => {});
    }

    setSession(null);
    setTeacherSession(null);
    setStudentSession(null);
    router.replace('/login');
  };

  const effectiveLicenseStatus = getEffectiveLicenseStatus(devConfig);

  if (!session && !studentSession && !teacherSession) {
    return (
      <div className="min-h-screen cream-canvas flex items-center justify-center text-[#162420] font-semibold">
        <Loader2 className="animate-spin mr-2.5 text-[#0D6E5E]" size={22} /> Loading i MS...
      </div>
    );
  }

  // Non-destructive soft gate for Maintenance / Pending Activation / Suspended License
  if (
    devConfig.maintenance_mode ||
    effectiveLicenseStatus === 'suspended' ||
    effectiveLicenseStatus === 'pending_activation'
  ) {
    const cleanSupportPhone = String(devConfig.dev_support_phone || '').replace(/\D/g, '');
    const isPending = effectiveLicenseStatus === 'pending_activation';
    return (
      <div className="min-h-screen auth-canvas flex items-center justify-center p-5 text-ink">
        <div className="editorial-panel rounded-2xl max-w-md w-full overflow-hidden shadow-elevated">
          <div className="bg-[#0E1F1C] text-white p-6 text-center border-b border-teal-500/25">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center mb-3">
              {isPending ? <KeyRound size={26} /> : <AlertTriangle size={26} />}
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              {devConfig.maintenance_mode
                ? 'Scheduled Maintenance'
                : isPending
                  ? 'Software Activation Required'
                  : 'Portal Temporarily Paused'}
            </h1>
            <p className="text-xs text-slate-300/85 mt-1">
              {school.school_name || 'i MS School Management'}
            </p>
          </div>
          <div className="p-6 space-y-4 text-center">
            <p className="text-xs text-ink-secondary leading-relaxed">
              {devConfig.maintenance_mode
                ? devConfig.maintenance_message
                : isPending
                  ? 'Enter the License Key provided after purchase to activate your school portal.'
                  : 'This school license is currently paused. Zero data has been deleted — all students, fees, attendance, and marksheets remain 100% safe.'}
            </p>
            {(devConfig.dev_support_name || devConfig.dev_support_phone || devConfig.dev_support_email) && (
              <div className="rounded-xl bg-surface-muted border border-line-subtle p-4 text-xs space-y-1.5">
                <p className="font-bold text-ink">{devConfig.dev_support_name || 'Software Provider'}</p>
                {devConfig.dev_support_phone && (
                  <p className="font-mono text-ink-secondary">{devConfig.dev_support_phone}</p>
                )}
                {devConfig.dev_support_email && (
                  <p className="text-ink-secondary">{devConfig.dev_support_email}</p>
                )}
                {cleanSupportPhone && (
                  <a
                    href={`https://wa.me/${cleanSupportPhone.length === 10 ? `91${cleanSupportPhone}` : cleanSupportPhone}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                  >
                    <MessageCircle size={13} /> Contact Support
                  </a>
                )}
              </div>
            )}
            <div className="pt-3 border-t border-line-subtle flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleLogout}
                className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"
              >
                <LogOut size={13} /> Sign Out
              </button>
              <Link
                href="/activate"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
              >
                <KeyRound size={13} /> Activate / Renew Key
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==============================================================
  // STUDENT PORTAL VIEW (60% Butter Cream / 30% Forest Green / 10% Hot Pink)
  // ==============================================================
  if (studentSession && !isModuleLicensed(devConfig, 'student_portal')) {
    return (
      <div className="min-h-screen auth-canvas flex items-center justify-center p-5 text-ink">
        <div className="editorial-panel rounded-2xl max-w-sm w-full p-6 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-accent-soft text-accent flex items-center justify-center">
            <Lock size={22} />
          </div>
          <h1 className="text-lg font-bold text-ink">Student Portal Disabled</h1>
          <p className="text-xs text-ink-secondary">
            Online student portal access is currently disabled by your school license package. All records are safe at school.
          </p>
          <button onClick={handleLogout} className="btn-outline-forest w-full py-2.5 text-xs">
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  if (studentSession) {
    const config = getClassConfigFor(studentSession.student_class);
    const aMonthly =
      studentSession.agreed_monthly_fee !== null && studentSession.agreed_monthly_fee !== '' && studentSession.agreed_monthly_fee !== undefined
        ? Number(studentSession.agreed_monthly_fee)
        : Number(config.tuition_fee || 0);
    const aAdmission =
      studentSession.agreed_admission_fee !== null && studentSession.agreed_admission_fee !== '' && studentSession.agreed_admission_fee !== undefined
        ? Number(studentSession.agreed_admission_fee)
        : Number(config.admission_fee || 0);
    const totalPaid = studentPortalData.tx.reduce((acc, curr) => acc + getPaidAmount(curr), 0);
    const currentMonth = new Date().getMonth() + 1;
    const activeMonths = Math.max(1, currentMonth - (config.start_month || 1) + 1);
    const expectedTuition = aMonthly * activeMonths;
    const tuitionPaid = studentPortalData.tx.filter((t) => t.fee_type === 'Tuition Fee').reduce((s, t) => s + getSettledAmount(t), 0);
    const admissionPaid = studentPortalData.tx.filter((t) => t.fee_type === 'Admission Fee').reduce((s, t) => s + getSettledAmount(t), 0);
    const otherFeesDue = ['Term 1 Exam Fee', 'Term 2 Exam Fee', 'Term 3 Exam Fee', 'Custom Fee'].reduce((acc, head) => {
      const exp = getExpectedAmountForFee(head, config, aMonthly, aAdmission);
      const set = studentPortalData.tx.filter((t) => String(t.fee_type || '').toLowerCase() === head.toLowerCase()).reduce((s, t) => s + getSettledAmount(t), 0);
      return acc + Math.max(0, exp - set);
    }, 0);
    const totalDue = Math.max(0, expectedTuition - tuitionPaid) + Math.max(0, aAdmission - admissionPaid) + otherFeesDue;

    const studentNotices = notices.filter(
      (n) => n.target_class === 'All' || isSameClass(n.target_class, studentSession.student_class)
    );
    const totalWorkingDays = studentPortalData.attendance.length;
    const presents = studentPortalData.attendance.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const attendancePct = totalWorkingDays > 0 ? Math.round((presents / totalWorkingDays) * 100) : 100;

    return (
      <>
        <PrintModals
          school={school}
          portalUrl={portalUrl}
          selectedNoticeToPrint={selectedNoticeToPrint}
          setSelectedNoticeToPrint={setSelectedNoticeToPrint}
          showToast={showToast}
        />

        <div className={`app-shell min-h-screen cream-canvas text-[#162420] ${viewMode === 'mobile' && !screenIsMobile ? 'max-w-[440px] mx-auto border-x border-[#162420]/15 shadow-editorial-lg' : ''} ${isMobileView ? 'p-3.5 pb-10' : 'p-6 md:p-8'}`}>
          <div className={`${isMobileView ? 'space-y-4' : 'max-w-6xl mx-auto space-y-6'} animate-fade-in`}>
            {/* Top Theme & View Switchers */}
            <div className="flex flex-wrap items-center justify-end gap-2 stagger-item" style={{ '--stagger': 0 }}>
              <ThemeToggle compact={isMobileView} />
              <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} compact={isMobileView} />
            </div>

            {/* Header */}
            <div className={`editorial-panel rounded-2xl ${isMobileView ? 'p-4' : 'p-6'} flex ${isMobileView ? 'flex-col gap-3' : 'flex-row justify-between items-center gap-5'} stagger-item`} style={{ '--stagger': 1 }}>
              <div className="flex items-center gap-3.5 min-w-0">
                {school.logo_url ? (
                  <img src={normalizeImageUrl(school.logo_url, 500)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="Logo" className={`${isMobileView ? 'w-11 h-11' : 'w-14 h-14'} rounded-2xl bg-white object-contain p-1 border border-[#162420]/15 shrink-0`} />
                ) : (
                  <div className={`${isMobileView ? 'w-11 h-11' : 'w-14 h-14'} rounded-2xl bg-[#162420] text-[#F3F5F7] flex items-center justify-center shrink-0`}>
                    <School size={isMobileView ? 22 : 28} />
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className={`${isMobileView ? 'text-base' : 'text-2xl'} font-sans tracking-tight font-extrabold text-[#162420] tracking-tight truncate`}>
                    {schoolLoaded ? (school.school_name || 'Student Portal') : '...'}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[#57564F]">
                    {school.address && <span className="flex items-center gap-1 truncate"><MapPin size={11} className="text-[#0D6E5E] shrink-0" /> {school.address}</span>}
                    {!isMobileView && school.phone && <span className="flex items-center gap-1 font-mono"><PhoneCall size={11} className="text-[#162420]" /> {school.phone}</span>}
                  </div>
                </div>
              </div>

              <div className={`flex items-center gap-2.5 ${isMobileView ? 'w-full justify-between pt-2 border-t border-[#162420]/10' : 'justify-end'}`}>
                <span className="px-3 py-1 rounded-full bg-[#E6F4F1] text-[#0A5A4D] border border-[#0D6E5E]/30 text-[11px] font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#0D6E5E] live-dot"></span>
                  Student Portal
                </span>
                <button onClick={handleLogout} disabled={isLoggingOut} className="btn-outline-forest px-3.5 py-1.5 text-xs flex items-center gap-1.5">
                  {isLoggingOut ? <Loader2 className="animate-spin" size={13} /> : <LogOut size={13} />}
                  {isLoggingOut ? 'Logging out...' : 'Logout'}
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className={`grid ${isMobileView ? 'grid-cols-2 gap-3' : 'grid-cols-4 gap-5'}`}>
              <div className={`forest-panel rounded-2xl ${isMobileView ? 'col-span-2 p-4' : 'p-5'} flex items-center gap-4 stagger-item stat-card-interactive`} style={{ '--stagger': 2 }}>
                <img src={getPhotoSrc(studentSession.photo_url, 500)} referrerPolicy="no-referrer" onError={handleImgError(studentSession.photo_url)} alt={studentSession.name} className="w-16 h-16 rounded-2xl border-2 border-[#0D6E5E] object-cover shrink-0 bg-[#1E302B]" />
                <div className="min-w-0">
                  <h2 className="text-base font-sans tracking-tight font-bold text-[#FFFFFF] truncate">{studentSession.name}</h2>
                  <p className="text-xs text-[#F3F5F7]/80 mt-0.5">{studentSession.student_class} · Roll #{studentSession.roll_no}</p>
                  <span className="inline-block text-[10px] font-mono font-bold bg-[#0D6E5E] text-white px-2.5 py-0.5 rounded-full mt-1.5">
                    ID: {studentSession.unique_id}
                  </span>
                </div>
              </div>

              <div className="editorial-card stat-card-interactive stat-glow-emerald rounded-3xl p-5 stagger-item" style={{ '--stagger': 3 }}>
                <p className="text-[11px] text-[#57564F] uppercase tracking-wider font-bold">Attendance Rate</p>
                <h3 className={`text-3xl font-sans tracking-tight font-extrabold mt-2 tabular-nums ${attendancePct >= 75 ? 'text-[#162420]' : 'text-[#0A5A4D]'}`}>
                  <AnimatedCounter value={attendancePct} suffix="%" duration={800} formatIndian={false} />
                </h3>
                <p className="text-xs text-[#8A887E] mt-1">{presents} / {totalWorkingDays} days present</p>
              </div>

              <div className="editorial-card stat-card-interactive stat-glow-emerald rounded-3xl p-5 stagger-item" style={{ '--stagger': 4 }}>
                <p className="text-[11px] text-[#57564F] uppercase tracking-wider font-bold">Total Fees Paid</p>
                <h3 className="text-3xl font-sans tracking-tight font-extrabold text-emerald-700 mt-2 tabular-nums">
                  <AnimatedCounter value={totalPaid} prefix="₹" duration={800} />
                </h3>
                <p className="text-xs text-[#8A887E] mt-1">{studentPortalData.tx.length} verified receipts</p>
              </div>

              <div className="editorial-card stat-card-interactive stat-glow-pink rounded-3xl p-5 stagger-item" style={{ '--stagger': 5 }}>
                <p className="text-[11px] text-[#57564F] uppercase tracking-wider font-bold">Current Dues</p>
                <h3 className="text-3xl font-sans tracking-tight font-extrabold text-[#0A5A4D] mt-2 tabular-nums">
                  <AnimatedCounter value={totalDue} prefix="₹" duration={800} />
                </h3>
                <p className="text-xs text-[#8A887E] mt-1">{totalDue === 0 ? 'All dues cleared' : 'Payable at school office'}</p>
              </div>
            </div>

            {/* Notices */}
            <div className="editorial-panel rounded-2xl p-6 space-y-4">
              <h3 className="text-lg font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
                <Megaphone size={18} className="text-[#0D6E5E]" /> Official Notice Board
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {studentNotices.length > 0 ? (
                  studentNotices.map((n) => (
                    <div key={n.id} className="bg-[#F6F8FA] border border-[#162420]/15 rounded-2xl p-5 flex flex-col justify-between gap-3 hover:border-[#0D6E5E]/50 transition">
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="font-bold text-[#162420] text-sm">{n.title}</h4>
                          <span className="bg-[#E6F4F1] text-[#0A5A4D] px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0">
                            {n.publish_date}
                          </span>
                        </div>
                        <p className="text-xs text-[#57564F] mt-2 leading-relaxed whitespace-pre-line">{n.content}</p>
                      </div>
                      <button onClick={() => setSelectedNoticeToPrint(n)} className="btn-pink px-4 py-2 text-xs flex items-center gap-1.5 w-fit">
                        <Download size={13} /> Download Official PDF
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="col-span-2 flex flex-col items-center justify-center gap-2.5 text-center p-8 text-[#8A887E] border border-dashed border-[#162420]/20 rounded-2xl text-xs empty-breathe-box">
                    <div className="w-11 h-11 rounded-2xl bg-[#E6F4F1] text-[#0D6E5E] flex items-center justify-center empty-float-icon">
                      <Megaphone size={19} />
                    </div>
                    <span>কোনো নোটিশ এখনো প্রকাশিত হয়নি।</span>
                  </div>
                )}
              </div>
            </div>

            {/* v2.4: UPI QR Fee Payment, Homework & Notes, and Weekly Timetable */}
            <StudentV24Panels school={school} student={studentSession} classConfig={config} transactions={studentPortalData.tx} totalDue={totalDue} showToast={showToast} onPaymentSubmitted={() => fetchStudentSpecificData(studentSession.id)} />

            {/* Fee Tracker & Exam Results */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="editorial-panel rounded-2xl p-6">
                <h3 className="text-lg font-sans tracking-tight font-bold text-[#162420] mb-5 flex items-center gap-2">
                  <Calendar className="text-[#0D6E5E]" size={18} /> Month-wise Fee Status
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {MONTHS_NAME.map((m, idx) => {
                    const statusObj = getMonthlyStatus(idx, studentSession, studentPortalData.tx, config);
                    return (
                      <div key={idx} className={`p-3 rounded-2xl text-center flex flex-col justify-center items-center h-20 border ${statusObj.bg} ${statusObj.border}`}>
                        <span className={`text-xs font-bold ${statusObj.text}`}>{m.substring(0, 3)}</span>
                        <span className={`text-[10px] mt-1 font-bold px-2 py-0.5 rounded-full ${statusObj.badgeBg} ${statusObj.text}`}>
                          {statusObj.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="editorial-panel rounded-2xl p-6">
                <h3 className="text-lg font-sans tracking-tight font-bold text-[#162420] mb-5 flex items-center gap-2">
                  <FileText className="text-[#0D6E5E]" size={18} /> Academic Results
                </h3>
                {studentPortalData.marks.length > 0 ? (
                  <div className="space-y-4">
                    {studentPortalData.marks.map((mRecord, i) => (
                      <div key={i} className="bg-[#F6F8FA] border border-[#162420]/15 p-4 rounded-2xl">
                        <p className="text-sm font-bold text-[#162420] mb-3">{mRecord.exam_name}</p>
                        <div className="space-y-2">
                          {Object.keys(mRecord.marks_data || {})
                            .filter((k) => k.endsWith('_theory'))
                            .map((key) => {
                              const subName = key.replace('_theory', '');
                              const theory = Number(mRecord.marks_data[`${subName}_theory`]) || 0;
                              const oral = Number(mRecord.marks_data[`${subName}_oral`]) || 0;
                              return (
                                <div key={subName} className="flex justify-between items-center text-xs border-b border-[#162420]/10 pb-2 last:border-0">
                                  <span className="text-[#57564F] font-semibold">{subName}</span>
                                  <span className="font-extrabold text-[#162420] bg-[#E6F4F1] px-2.5 py-1 rounded-full tabular-nums">
                                    {theory + oral}
                                  </span>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2.5 text-center p-10 border border-dashed border-[#162420]/20 rounded-2xl text-[#8A887E] empty-breathe-box">
                    <div className="w-11 h-11 rounded-2xl bg-[#E6F4F1] text-[#162420] flex items-center justify-center empty-float-icon">
                      <File size={20} />
                    </div>
                    <p className="text-xs font-medium">No exam results published yet.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  // ==============================================================
  // ADMIN & TEACHER SHARED PORTAL VIEW
  // ==============================================================
  const activeStudentsList = students.filter(isStudentActive);
  const totalCollectedRevenue = allErpTransactions.reduce((acc, curr) => acc + getPaidAmount(curr), 0);

  const pendingTransactionsList = (() => {
    const pendingList = [];
    const currentMonth = new Date().getMonth() + 1;

    activeStudentsList.forEach((st) => {
      // Never skip students even if class_configs row is missing — fall back to {} and student's custom agreed fees
      const config = getClassConfigFor(st.student_class);
      const startMonth = Number(config.start_month) || 1;
      const activeMonths = Math.max(1, currentMonth - startMonth + 1);
      const studentTx = allErpTransactions.filter((tx) => String(tx.student_id) === String(st.id));

      const monthlyFee =
        st.agreed_monthly_fee !== null && st.agreed_monthly_fee !== '' && st.agreed_monthly_fee !== undefined
          ? Number(st.agreed_monthly_fee)
          : Number(config.tuition_fee || 0);
      const admFee =
        st.agreed_admission_fee !== null && st.agreed_admission_fee !== '' && st.agreed_admission_fee !== undefined
          ? Number(st.agreed_admission_fee)
          : Number(config.admission_fee || 0);

      const tuitionSettled = studentTx
        .filter((tx) => tx.fee_type === 'Tuition Fee')
        .reduce((s, tx) => s + getSettledAmount(tx), 0);
      const admissionSettled = studentTx
        .filter((tx) => tx.fee_type === 'Admission Fee')
        .reduce((s, tx) => s + getSettledAmount(tx), 0);

      const tuitionDue = Math.max(0, monthlyFee * activeMonths - tuitionSettled);
      const admissionDue = Math.max(0, admFee - admissionSettled);

      if (tuitionDue > 0) {
        pendingList.push({ id: `${st.id}_tui`, students: st, fee_type: 'Tuition Fee', pending_amount: tuitionDue });
      }
      if (admissionDue > 0) {
        pendingList.push({ id: `${st.id}_adm`, students: st, fee_type: 'Admission Fee', pending_amount: admissionDue });
      }

      // Include configured Exam / Custom fees only while unpaid (0 due once Paid)
      ['Term 1 Exam Fee', 'Term 2 Exam Fee', 'Term 3 Exam Fee', 'Custom Fee'].forEach((otherFee) => {
        const otherTx = studentTx.filter((tx) => String(tx.fee_type || '').toLowerCase() === otherFee.toLowerCase());
        const expected = getExpectedAmountForFee(otherFee, config, monthlyFee, admFee) || Number(otherTx[0]?.amount || 0);
        const settled = otherTx.reduce((s, tx) => s + getSettledAmount(tx), 0);
        const due = Math.max(0, expected - settled);
        if (expected > 0 && due > 0) {
          pendingList.push({ id: `${st.id}_${otherFee}`, students: st, fee_type: otherFee, pending_amount: due });
        }
      });
    });
    return pendingList;
  })();

  const totalPendingDue = pendingTransactionsList.reduce((acc, curr) => acc + curr.pending_amount, 0);

  const classChartData = activeClasses.map((cls) => ({
    name: cls,
    count: activeStudentsList.filter((s) => isSameClass(s.student_class, cls)).length,
  }));

  const allNavItems = [
    { id: 'dashboard', label: teacherSession ? 'Overview & Notices' : 'Overview', icon: LayoutDashboard, perm: null, group: 'Core' },
    { id: 'students', label: 'Students', icon: Users, perm: 'students', group: 'Core' },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck, perm: 'attendance', group: 'Core' },
    { id: 'calendar', label: 'Academic Calendar', icon: CalendarDays, perm: null, group: 'Core' },
    { id: 'classroom', label: 'Homework & Timetable', icon: BookOpen, perm: 'classroom', group: 'Academics' },
    { id: 'admit_card', label: 'Exam Admit Cards', icon: FileText, perm: 'admit_card', group: 'Academics' },
    { id: 'idcard', label: 'PVC ID Cards', icon: CreditCard, perm: 'idcard', group: 'Academics' },
    { id: 'library', label: 'Library', icon: BookMarked, perm: null, group: 'Academics' },
    { id: 'templates', label: 'Template Studio', icon: Palette, perm: 'idcard', group: 'Academics' },
    { id: 'erp', label: 'Billing & Fees', icon: DollarSign, perm: 'erp', group: 'Finance' },
    { id: 'accounts', label: 'Accounts & Payroll', icon: PieChart, perm: 'accounts', group: 'Finance' },
    { id: 'visitors', label: 'Gate Pass & Visitors', icon: DoorOpen, perm: null, group: 'Administration' },
    { id: 'staff', label: 'Staff & Teachers', icon: Briefcase, perm: 'staff', group: 'Administration' },
    { id: 'class_mgmt', label: 'Class & Fee Config', icon: Settings, perm: 'class_mgmt', group: 'Administration' },
    { id: 'profile', label: 'School Profile', icon: Building, perm: 'profile', group: 'Administration' },
  ];
  const navItems = allNavItems.filter((item) => {
    if (!item.perm) return true;
    if (!isModuleLicensed(devConfig, item.perm)) return false;
    if (item.perm === 'admit_card') return can('mark_entry') || can('idcard');
    if (item.perm === 'classroom') return can('attendance') || can('mark_entry');
    if (item.perm === 'accounts') return can('erp');
    return can(item.perm);
  });

  const targetIdSet = new Set(currentAttendanceTargetList.map((item) => String(item.id)));
  const activeAttStatuses = Object.entries(attendanceRecords)
    .filter(([id]) => targetIdSet.has(String(id)))
    .map(([, status]) => status);
  const presentCount = activeAttStatuses.filter((v) => v === 'Present').length;
  const absentCount = activeAttStatuses.filter((v) => v === 'Absent').length;
  const lateCount = activeAttStatuses.filter((v) => v === 'Late').length;
  const leaveCount = activeAttStatuses.filter((v) => v === 'Leave').length;
  const attendanceRate =
    currentAttendanceTargetList.length > 0
      ? Math.round(((presentCount + lateCount) / currentAttendanceTargetList.length) * 100)
      : 0;

  const handleNavClick = (tabId) => {
    setActiveTab(tabId);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <PrintModals
        school={school}
        portalUrl={portalUrl}
        templateSettings={templateSettings}
        onTemplateChange={setTemplateSettings}
        clientCode={devConfig.client_code || school.client_code || ''}
        receiptData={receiptData}
        setReceiptData={setReceiptData}
        editingTx={editingTx}
        setEditingTx={setEditingTx}
        handleUpdateTx={handleUpdateTx}
        statusModalStudent={statusModalStudent}
        setStatusModalStudent={setStatusModalStudent}
        statusAction={statusAction}
        setStatusAction={setStatusAction}
        statusReason={statusReason}
        setStatusReason={setStatusReason}
        handleChangeStatus={handleChangeStatus}
        tcPrintData={tcPrintData}
        setTcPrintData={setTcPrintData}
        selectedNoticeToPrint={selectedNoticeToPrint}
        setSelectedNoticeToPrint={setSelectedNoticeToPrint}
        printIdCard={printIdCard}
        setPrintIdCard={setPrintIdCard}
        selectedIdStudent={selectedIdStudent}
        admitCardPrintData={admitCardPrintData}
        setAdmitCardPrintData={setAdmitCardPrintData}
        isPasswordModalOpen={isPasswordModalOpen}
        setIsPasswordModalOpen={setIsPasswordModalOpen}
        isProcessing={isProcessing}
        showToast={showToast}
      />

      <CertificatePrintModal school={school} certModalData={certModalStudent} onClose={() => setCertModalStudent(null)} />
      <BulkIdPrintModal
        school={school}
        portalUrl={portalUrl}
        bulkIdData={bulkIdData}
        onClose={() => setBulkIdData(null)}
        templateSettings={templateSettings}
        onTemplateChange={setTemplateSettings}
        clientCode={devConfig.client_code || school.client_code || ''}
        showToast={showToast}
      />

      {!teacherSession && permissionModalStaff && (
        <StaffPermissionsModal
          staffMember={permissionModalStaff}
          onClose={() => setPermissionModalStaff(null)}
          onUpdated={(updatedStaff) => {
            setStaffList((prev) =>
              prev.map((s) => (String(s.id) === String(updatedStaff.id) ? updatedStaff : s))
            );
            setPermissionModalStaff(updatedStaff);
          }}
          showToast={showToast}
        />
      )}

      <div className={`app-shell flex min-h-screen cream-canvas text-[#162420] relative ${
        viewMode === 'mobile' && !screenIsMobile
          ? 'max-w-[440px] mx-auto border-x border-[#162420]/15 shadow-editorial-lg overflow-x-clip'
          : ''
      } ${
        viewMode === 'desktop' && screenIsMobile
          ? 'min-w-[1040px]'
          : ''
      }`}>
        {/* WEB CAMERA BARCODE SCANNER MODAL */}
        {isCameraScanOpen && (
          <div className="fixed inset-0 bg-[#111110]/85 backdrop-blur-md z-[95] flex items-center justify-center p-4">
            <div className="editorial-panel rounded-2xl max-w-md w-full overflow-hidden">
              <div className="bg-[#162420] text-[#F3F5F7] px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Barcode size={18} className="text-[#0D6E5E]" />
                  <span className="font-sans tracking-tight font-bold text-sm">
                    {continuousWebScan ? `Rapid-Fire Scan (${webScanCount} scanned)` : 'Scan ID Card Barcode'}
                  </span>
                </div>
                <button type="button" onClick={stopWebCameraScanner} className="p-1.5 rounded-full bg-[#1E302B] text-[#F3F5F7]">
                  <X size={16} />
                </button>
              </div>
              <div className="p-4 space-y-3">
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] border-2 border-[#0D6E5E]">
                  <video ref={cameraVideoRef} playsInline muted className="w-full h-full object-cover" />
                  <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-16 border-2 border-[#0D6E5E] rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                </div>
                <p className="text-center text-xs text-[#57564F] font-semibold">
                  Point camera at the student ID card barcode to mark Present automatically.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Command Palette & 360° Inspector Drawers */}
        <CommandPalette
          isOpen={isCommandOpen}
          onClose={() => setIsCommandOpen(false)}
          students={students}
          staffList={staffList}
          upiRequests={upiRequests}
          notices={notices}
          can={can}
          density={tableDensity}
          onToggleDensity={toggleTableDensity}
          onRefresh={() => { fetchData(); fetchNotices(); if (can('staff')) fetchStaff(); }}
          onInspectStudent={(st) => setInspectedStudent(st)}
          onInspectStaff={(stf) => setInspectedStaff(stf)}
          onOpenNotice={(n) => setSelectedNoticeToPrint(n)}
          onNavigate={(tabId) => setActiveTab(tabId)}
          onOpenErpMode={openErpMode}
          onOpenAdmission={() => setIsAdmissionModalOpen(true)}
          onOpenNoticeModal={() => setIsNoticeModalOpen(true)}
        />

        {inspectedStudent && (
          <StudentInspectorDrawer
            student={inspectedStudent}
            school={school}
            classConfig={getClassConfigFor(inspectedStudent.student_class)}
            transactions={allErpTransactions}
            upiRequests={upiRequests}
            can={can}
            onClose={() => setInspectedStudent(null)}
            onEdit={(st) => handleEditClick(st)}
            onCollectFee={(st) => openErpMode('billing', st)}
            onOpenIdCard={(st) => { setIdSelectedClass(st.student_class); setSelectedIdStudent(st); setActiveTab('idcard'); }}
            onOpenAdmitCard={(st) => { setAdmitClass(st.student_class); setAdmitStudent(st); setActiveTab('admit_card'); }}
            onOpenCert={(st) => setCertModalStudent(st)}
            onPrintTc={(st) => setTcPrintData(st)}
            onPrintReceipt={(tx, st) => {
              const paidAmt = getPaidAmount(tx);
              setReceiptData({
                invoiceNo: tx.id ? String(tx.id).substring(0, 8).toUpperCase() : 'INV-HIST',
                date: formatDateSafe(tx.created_at),
                student: st,
                items: [{ feeType: tx.fee_type, base: tx.amount, discount: tx.discount, net: tx.final_amount, paid: paidAmt }],
                totalPaid: paidAmt,
              });
            }}
            showToast={showToast}
          />
        )}

        {inspectedStaff && (
          <StaffInspectorDrawer
            staff={inspectedStaff}
            isTeacher={Boolean(teacherSession)}
            onClose={() => setInspectedStaff(null)}
            onOpenAccess={(stf) => setPermissionModalStaff(stf)}
            onOpenEdit={(stf) => { setStaffData({ ...stf, permissions: resolveStaffPermissions(stf) }); setIsStaffModalOpen(true); }}
            onOpenPayroll={() => setActiveTab('accounts')}
          />
        )}

        {/* Toast with Optional Undo Action */}
        {toast.show && (
          <div className={`fixed bottom-5 right-5 z-[100] px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 font-semibold text-xs animate-fade-in ${
            toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-[#162420] text-[#F3F5F7] border border-[#2DD4BF]/40'
          }`}>
            {toast.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle size={17} className="text-[#5EEAD4]" />}
            <span>{toast.message}</span>
            {toast.undoAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.undoAction;
                  if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
                  setToast({ show: false, message: '', type: 'success', undoAction: null });
                  fn();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[#5EEAD4] font-bold uppercase text-[10px]"
              >
                <UndoIcon size={11} /> Undo
              </button>
            )}
          </div>
        )}

        {/* Mobile Drawer Backdrop */}
        {isMobileView && isMobileMenuOpen && (
          <div onClick={() => setIsMobileMenuOpen(false)} className="fixed inset-0 bg-[#162420]/55 backdrop-blur-sm z-40" />
        )}

        {/* ADMISSION MODAL (Pinned Header + Safe Mobile Scroll) */}
        {isAdmissionModalOpen && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[60] flex items-center justify-center p-3 sm:p-4">
            <div className="editorial-panel rounded-2xl w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden relative">
              <div className="flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-[#162420]/15 bg-[#FFFFFF] shrink-0">
                <h3 className="text-lg sm:text-xl font-sans tracking-tight font-bold flex items-center gap-2.5 text-[#162420]">
                  <span className="p-2 rounded-full bg-[#E6F4F1] text-[#0D6E5E] shrink-0"><Plus size={17} /></span>
                  <span>{isEditingStudent ? 'Update Student Profile' : 'New Student Admission'}</span>
                </h3>
                <button
                  type="button"
                  onClick={resetStudentForm}
                  aria-label="Close modal"
                  className="text-[#57564F] hover:text-[#162420] bg-[#E6F4F1] p-2 rounded-full transition shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="overflow-y-auto overscroll-contain flex-1 px-5 sm:px-7 py-5">
              <form onSubmit={handleSaveStudent} className="space-y-5 pb-3">
                <div>
                  <label className="text-xs font-bold text-[#162420] mb-2 flex items-center gap-1.5">
                    <BookOpen size={14} className="text-[#0D6E5E]" /> Select Class *
                  </label>
                  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                    {classList.map((cls) => (
                      <button
                        type="button"
                        key={cls}
                        onClick={() => handleClassChangeInForm({ target: { value: cls } })}
                        className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                          formData.studentClass === cls
                            ? 'bg-[#162420] text-[#F3F5F7] shadow-sm'
                            : 'bg-[#F6F8FA] text-[#57564F] border border-[#162420]/15 hover:text-[#162420]'
                        }`}
                      >
                        {cls}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleClassChangeInForm({ target: { value: 'CUSTOM' } })}
                      className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                        isAddingCustomClass ? 'bg-[#0D6E5E] text-white' : 'bg-[#E6F4F1] text-[#0A5A4D] border border-[#0D6E5E]/30'
                      }`}
                    >
                      + Custom
                    </button>
                  </div>
                  {isAddingCustomClass && (
                    <div className="flex gap-2 mt-2">
                      <input type="text" placeholder="Enter Custom Class Name" value={customClassInput} onChange={(e) => setCustomClassInput(e.target.value)} className="input-editorial flex-1" />
                      <button type="button" onClick={handleAddCustomClass} className="btn-pink px-5 text-xs">Add</button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs text-[#57564F] font-semibold mb-1 block">Roll Number</label>
                    <input type="text" value={`#${formData.rollNo || getNextRollForClass(formData.studentClass)}`} disabled className="input-editorial text-[#0D6E5E] font-extrabold opacity-85" />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Student Name *</label>
                    <input type="text" name="name" value={formData.name} onChange={handleInputChange} className="input-editorial" required />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Date of Birth *</label>
                    <input type="date" name="dob" value={formData.dob} onChange={handleInputChange} className="input-editorial" required />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Father&apos;s Name</label>
                    <input type="text" name="fatherName" value={formData.fatherName} onChange={handleInputChange} className="input-editorial" />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Mother&apos;s Name</label>
                    <input type="text" name="motherName" value={formData.motherName} onChange={handleInputChange} className="input-editorial" />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Guardian Mobile</label>
                    <input type="text" name="phone" value={formData.phone} onChange={handleInputChange} placeholder="10-digit number" className="input-editorial font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">National ID / Student Govt ID</label>
                    <input type="text" name="aadharNo" value={formData.aadharNo} onChange={handleInputChange} className="input-editorial font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Religion</label>
                    <input type="text" name="religion" value={formData.religion} onChange={handleInputChange} className="input-editorial" />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Category</label>
                    <select name="category" value={formData.category} onChange={handleInputChange} className="input-editorial">
                      <option value="General">General</option>
                      <option value="OBC">OBC</option>
                      <option value="SC">SC</option>
                      <option value="ST">ST</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Blood Group</label>
                    <select name="bloodGroup" value={formData.bloodGroup} onChange={handleInputChange} className="input-editorial">
                      <option value="">Select Blood Group</option>
                      {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Gender</label>
                    <select name="gender" value={formData.gender} onChange={handleInputChange} className="input-editorial">
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] font-semibold mb-1 flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1">
                        <ImageIcon size={12} className="text-[#0D6E5E]" /> Student Photo (Google Drive / URL)
                      </span>
                      {isGoogleDriveUrl(formData.photoUrl) && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          Drive Ready
                        </span>
                      )}
                    </label>
                    <div className="flex gap-2 items-center">
                      <input
                        type="text"
                        name="photoUrl"
                        value={formData.photoUrl}
                        onChange={handleInputChange}
                        placeholder="Paste Google Drive share link..."
                        className="input-editorial flex-1"
                      />
                      {formData.photoUrl && (
                        <img
                          src={getPhotoSrc(formData.photoUrl, 400)}
                          referrerPolicy="no-referrer"
                          onError={handleImgError(formData.photoUrl)}
                          alt="Preview"
                          className="w-10 h-10 rounded-xl object-cover border border-[#162420]/20 shrink-0 bg-[#E6F4F1]"
                        />
                      )}
                    </div>
                    <p className="text-[10px] text-[#8A887E] mt-1">
                      Drive-e &quot;Anyone with the link&quot; on kore link paste korlei photo show hobe.
                    </p>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="text-xs text-[#162420] font-semibold mb-1 block">Full Residential Address</label>
                    <input type="text" name="address" value={formData.address} onChange={handleInputChange} className="input-editorial" />
                  </div>
                </div>

                <button type="submit" disabled={isProcessing} className="btn-pink w-full py-3.5 text-sm flex justify-center items-center gap-2">
                  {isProcessing ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                  {isEditingStudent ? 'Update Student Record' : 'Complete Admission'}
                </button>
              </form>
              </div>
            </div>
          </div>
        )}

        {/* STAFF MODAL WITH ACCESS TOGGLES */}
        {!teacherSession && isStaffModalOpen && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[60] flex items-center justify-center p-3 sm:p-4">
            <div className="editorial-panel rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden relative">
              <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#162420]/15 bg-[#FFFFFF] shrink-0">
                <div>
                  <h3 className="text-lg sm:text-xl font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
                    <Briefcase size={18} className="text-[#0D6E5E]" />
                    {staffData.id ? 'Edit Staff Profile' : 'Add New Teacher / Staff'}
                  </h3>
                  <p className="text-[11px] text-[#57564F] mt-0.5">
                    Auto-generated ID: <strong className="font-mono text-[#0D6E5E]">{staffData.staff_id_code || `${activeSchoolPrefix}T${String(new Date().getFullYear()).slice(-2)}XXX`}</strong> · Login ID বা মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।
                  </p>
                </div>
                <button type="button" onClick={() => setIsStaffModalOpen(false)} className="text-[#57564F] hover:text-[#162420] bg-[#E6F4F1] p-2 rounded-full shrink-0">
                  <X size={16} />
                </button>
              </div>
              <div className="overflow-y-auto overscroll-contain flex-1 px-5 sm:px-6 py-4">
              <form onSubmit={handleSaveStaff} className="space-y-4 pb-2">
                <div>
                  <label className="text-xs text-[#162420] block mb-1 font-bold">Full Name *</label>
                  <input type="text" value={staffData.name} onChange={(e) => setStaffData({ ...staffData, name: e.target.value })} className="input-editorial" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-[#162420] block mb-1 font-bold">Role *</label>
                    <select
                      value={staffData.role}
                      onChange={(e) => {
                        const nextRole = e.target.value;
                        setStaffData({
                          ...staffData,
                          role: nextRole,
                          permissions: staffData.id ? staffData.permissions : getPresetForRole(nextRole),
                        });
                      }}
                      className="input-editorial"
                    >
                      <option value="Teacher">Teacher</option>
                      <option value="Senior Teacher">Senior Teacher</option>
                      <option value="Assistant Teacher">Assistant Teacher</option>
                      <option value="Accountant">Accountant</option>
                      <option value="Clerk">Clerk</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] block mb-1 font-bold">Salary (₹)</label>
                    <input type="number" value={staffData.salary} onChange={(e) => setStaffData({ ...staffData, salary: e.target.value })} className="input-editorial" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-[#162420] block mb-1 font-bold">Mobile Number *</label>
                    <input type="text" value={staffData.phone} onChange={(e) => setStaffData({ ...staffData, phone: e.target.value })} className="input-editorial font-mono" required />
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] block mb-1 font-bold flex items-center gap-1.5">
                      <Lock size={13} className="text-[#0D6E5E]" /> Login Password *
                    </label>
                    <input type="text" value={staffData.password} onChange={(e) => setStaffData({ ...staffData, password: e.target.value })} className="input-editorial font-mono font-bold" required />
                  </div>
                </div>

                {/* Module Access Toggles */}
                <div className="pt-3 border-t border-[#162420]/15 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#162420] flex items-center gap-1.5">
                      <Shield size={14} className="text-[#0D6E5E]" /> Module Access Permissions
                    </span>
                    <span className="text-[10px] font-bold text-[#0A5A4D] bg-[#E6F4F1] px-2.5 py-0.5 rounded-full">
                      {PERMISSION_MODULES.filter((m) => (staffData.permissions || {})[m.key]).length}/{PERMISSION_MODULES.length} ON
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PERMISSION_MODULES.map((mod) => {
                      const active = Boolean((staffData.permissions || {})[mod.key]);
                      return (
                        <button
                          key={mod.key}
                          type="button"
                          onClick={() =>
                            setStaffData({
                              ...staffData,
                              permissions: {
                                ...(staffData.permissions || getPresetForRole(staffData.role)),
                                [mod.key]: !active,
                              },
                            })
                          }
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition ${
                            active
                              ? 'bg-[#FFFFFF] border-[#162420]/25 text-[#162420]'
                              : 'bg-[#F6F8FA] border-[#162420]/10 text-[#8A887E]'
                          }`}
                        >
                          <span className="text-[11px] font-bold truncate">{mod.label}</span>
                          <span
                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                              active ? 'bg-[#0D6E5E]' : 'bg-[#162420]/20'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 mt-0.5 rounded-full bg-white shadow transform transition ${
                                active ? 'translate-x-4' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button type="submit" disabled={isProcessing} className="btn-pink w-full py-3 text-xs flex justify-center items-center gap-2">
                  {isProcessing ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                  Save Staff & Permissions
                </button>
              </form>
              </div>
            </div>
          </div>
        )}

        {/* NOTICE MODAL */}
        {isNoticeModalOpen && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[60] flex items-center justify-center p-3 sm:p-4">
            <div className="editorial-panel rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden relative">
              <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#162420]/15 bg-[#FFFFFF] shrink-0">
                <div>
                  <h3 className="text-lg sm:text-xl font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
                    <Megaphone size={18} className="text-[#0D6E5E]" /> Publish Official Notice
                  </h3>
                  <p className="text-[11px] text-[#57564F] mt-0.5">নোটিশটি স্টুডেন্ট পোর্টালে দেখা যাবে এবং লেটারহেড PDF প্রিন্ট করা যাবে।</p>
                </div>
                <button type="button" onClick={() => setIsNoticeModalOpen(false)} className="text-[#57564F] hover:text-[#162420] bg-[#E6F4F1] p-2 rounded-full shrink-0">
                  <X size={16} />
                </button>
              </div>
              <div className="overflow-y-auto overscroll-contain flex-1 px-5 sm:px-6 py-4">
              <form onSubmit={handleSaveNotice} className="space-y-4 pb-2">
                <div>
                  <label className="text-xs text-[#162420] block mb-1 font-bold">Notice Title *</label>
                  <input type="text" value={noticeFormData.title} onChange={(e) => setNoticeFormData({ ...noticeFormData, title: e.target.value })} className="input-editorial font-bold" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-[#162420] block mb-1 font-bold">Target Audience</label>
                    <select value={noticeFormData.target_class} onChange={(e) => setNoticeFormData({ ...noticeFormData, target_class: e.target.value })} className="input-editorial">
                      <option value="All">All Classes</option>
                      {classList.map((cls) => <option key={cls} value={cls}>{cls}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[#162420] block mb-1 font-bold">Publish Date</label>
                    <input type="date" value={noticeFormData.publish_date} onChange={(e) => setNoticeFormData({ ...noticeFormData, publish_date: e.target.value })} className="input-editorial" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-[#162420] block mb-1 font-bold">Notice Content *</label>
                  <textarea rows={5} value={noticeFormData.content} onChange={(e) => setNoticeFormData({ ...noticeFormData, content: e.target.value })} className="input-editorial resize-none leading-relaxed" required />
                </div>
                <button type="submit" disabled={isProcessing} className="btn-pink w-full py-3 text-xs flex justify-center items-center gap-2">
                  {isProcessing ? <Loader2 className="animate-spin" size={16} /> : <Megaphone size={16} />}
                  Publish Notice
                </button>
              </form>
              </div>
            </div>
          </div>
        )}

        {/* INSTITUTIONAL ADAPTIVE & COLLAPSIBLE SIDEBAR */}
        {(() => {
          const isCollapsed = sidebarCollapsed && !isMobileView;
          const groups = ['Core', 'Academics', 'Finance', 'Administration'];
          return (
            <aside
              className={`${
                isMobileView
                  ? `fixed top-0 left-0 z-50 w-72 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`
                  : `sticky top-0 left-0 z-30 translate-x-0 ${isCollapsed ? 'w-[74px]' : 'w-64'}`
              } h-[100dvh] max-h-[100dvh] bg-[#0E1F1C] text-slate-100 border-r border-white/[0.08] ${
                isCollapsed ? 'px-2.5 py-4' : 'px-4 py-5'
              } flex flex-col overflow-y-auto overscroll-contain sidebar-transition shrink-0`}
            >
              {/* Brand Header */}
              <div className={`flex items-center ${isCollapsed ? 'flex-col gap-3' : 'justify-between gap-2'} mb-5 shrink-0`}>
                <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3 min-w-0'}`}>
                  {school.logo_url ? (
                    <img
                      src={normalizeImageUrl(school.logo_url, 400)}
                      referrerPolicy="no-referrer"
                      onError={handleImgError(school.logo_url, false)}
                      alt="Logo"
                      className="w-9 h-9 rounded-xl object-contain bg-white p-1 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-400/25 text-teal-300 flex items-center justify-center shrink-0">
                      <School size={18} />
                    </div>
                  )}
                  {!isCollapsed && (
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold tracking-tight text-white truncate">
                        {schoolLoaded ? (school.school_name || 'i MS Portal') : 'Loading...'}
                      </p>
                      <p className="text-[10px] text-slate-400 font-medium flex items-center gap-1.5 mt-0.5 truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 live-dot shrink-0" />
                        <span className="truncate">{teacherSession ? teacherSession.name : 'Administrator'}</span>
                      </p>
                    </div>
                  )}
                </div>

                {isMobileView ? (
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition"
                  >
                    <X size={18} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                    title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition shrink-0"
                  >
                    {isCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
                  </button>
                )}
              </div>

              {/* Grouped Navigation */}
              <nav className="flex-1 min-h-0 overflow-y-auto scrollbar-hide space-y-4 pb-4">
                {groups.map((grp) => {
                  const items = navItems.filter((n) => n.group === grp);
                  if (items.length === 0) return null;
                  return (
                    <div key={grp} className="space-y-1">
                      {!isCollapsed && (
                        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          {grp}
                        </p>
                      )}
                      {items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNavClick(item.id)}
                            title={isCollapsed ? item.label : undefined}
                            aria-current={isActive ? 'page' : undefined}
                            className={`relative w-full flex items-center ${
                              isCollapsed ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-3 py-2'
                            } rounded-xl text-[13px] font-medium transition-all duration-150 ${
                              isActive
                                ? 'bg-teal-500/15 text-white font-semibold'
                                : 'text-slate-300/80 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            {isActive && !isCollapsed && (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-teal-400"
                              />
                            )}
                            <Icon
                              size={17}
                              className={`shrink-0 ${isActive ? 'text-teal-300' : 'text-slate-400'}`}
                            />
                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}

                {can('mark_entry') && (
                  <div className="pt-3 border-t border-white/[0.08]">
                    <Link
                      href="/mark-entry"
                      onClick={() => setIsMobileMenuOpen(false)}
                      title={isCollapsed ? 'Mark Entry & Transcripts' : undefined}
                      className={`w-full flex items-center ${
                        isCollapsed ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-3 py-2.5'
                      } rounded-xl text-[13px] font-semibold text-white bg-[#0D6E5E] hover:bg-[#0F826F] transition shadow-sm`}
                    >
                      <FileSpreadsheet size={17} className="shrink-0" />
                      {!isCollapsed && <span className="truncate">Mark Entry &amp; Results</span>}
                    </Link>
                  </div>
                )}
              </nav>

              {/* Footer Controls */}
              <div className="shrink-0 pt-3 border-t border-white/[0.08] space-y-1">
                {!teacherSession && session && (
                  <button
                    type="button"
                    onClick={() => { setIsPasswordModalOpen(true); setIsMobileMenuOpen(false); }}
                    title={isCollapsed ? 'Change Password' : undefined}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-3 py-2'
                    } rounded-xl text-xs font-medium text-slate-300/80 hover:bg-white/[0.06] hover:text-white transition`}
                  >
                    <Key size={15} className="shrink-0 text-slate-400" />
                    {!isCollapsed && <span>Change Password</span>}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  title={isCollapsed ? 'Logout' : undefined}
                  className={`w-full flex items-center ${
                    isCollapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-3 py-2'
                  } rounded-xl text-xs font-semibold text-teal-300 bg-white/[0.04] hover:bg-[#0D6E5E] hover:text-white border border-white/[0.08] transition disabled:opacity-60`}
                >
                  {isLoggingOut ? (
                    <Loader2 className="animate-spin shrink-0" size={15} />
                  ) : (
                    <LogOut size={15} className="shrink-0" />
                  )}
                  {!isCollapsed && <span>{isLoggingOut ? 'Signing out...' : 'Sign Out'}</span>}
                </button>
              </div>
            </aside>
          );
        })()}

        {/* MAIN CONTENT WORKSPACE */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile Compact Sticky Header */}
          {isMobileView && (
            <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-line-subtle px-3.5 py-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                className="p-2 rounded-xl bg-surface-muted text-ink border border-line-subtle shrink-0"
                aria-label="Open menu"
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0 flex-1 text-center">
                <span className="font-bold tracking-tight text-sm text-ink block truncate">
                  {schoolLoaded ? (school.school_name || 'i MS Portal') : '...'}
                </span>
              </div>
              {can('students') ? (
                <button
                  type="button"
                  onClick={() => setIsAdmissionModalOpen(true)}
                  className="p-2 rounded-xl bg-accent text-white shadow-sm shrink-0"
                  aria-label="New admission"
                >
                  <Plus size={17} />
                </button>
              ) : (
                <div className="w-9 shrink-0" />
              )}
            </header>
          )}

          {/* Desktop Clean Sticky Top Header */}
          {!isMobileView && (
            <header className="sticky top-0 z-20 h-16 bg-surface/90 backdrop-blur-md border-b border-line-subtle px-6 lg:px-8 flex items-center justify-between gap-4">
              <div className="min-w-0 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="text-xs font-medium text-ink-muted hover:text-ink transition truncate"
                >
                  {schoolLoaded ? (school.school_name || 'i MS Portal') : '...'}
                </button>
                <span className="text-ink-muted/60 text-xs">/</span>
                <span className="text-xs font-semibold text-ink capitalize truncate">
                  {navItems.find((n) => n.id === activeTab)?.label || activeTab.replace('_', ' ')}
                </span>
                <SyncStatusPill
                  lastSyncedAt={lastSyncedAt}
                  isLoading={loading}
                  onRefresh={() => { fetchData(); fetchNotices(); if (can('staff')) fetchStaff(); }}
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCommandOpen(true)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-muted hover:bg-surface-hover border border-line-subtle text-xs text-ink-secondary transition"
                >
                  <Search size={13} className="text-accent" />
                  <span className="hidden xl:inline">Quick search...</span>
                  <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-surface border border-line-subtle rounded text-ink-muted">
                    Ctrl K
                  </kbd>
                </button>
                <button
                  type="button"
                  onClick={toggleTableDensity}
                  title={`Table density: ${tableDensity}`}
                  aria-label={`Switch table density from ${tableDensity}`}
                  className={`p-2 rounded-xl border text-xs transition ${
                    tableDensity === 'compact'
                      ? 'bg-accent-soft border-accent/30 text-accent-text'
                      : 'bg-surface-muted hover:bg-surface-hover border-line-subtle text-ink-secondary'
                  }`}
                >
                  <AlignJustify size={14} />
                </button>
                <ThemeToggle />
                <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
              </div>
            </header>
          )}

          <main className={`flex-1 w-full mx-auto ${isMobileView ? 'p-3.5 pb-24 space-y-5' : 'p-6 lg:p-8 max-w-[1440px] space-y-6'}`}>
            {effectiveLicenseStatus === 'read_only' && (
              <div
                role="status"
                className="rounded-xl bg-amber-50 border border-amber-300 text-amber-950 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle size={16} className="text-amber-700 shrink-0" />
                  <span>
                    <strong>License Renewal Due (Read-Only Mode):</strong> All school data is 100% safe.
                    {devConfig.license_expiry ? ` Expired: ${devConfig.license_expiry}.` : ''} Contact your software provider to renew full access.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/activate"
                    className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold text-[11px] hover:bg-amber-100 transition"
                  >
                    Enter Renewal Key
                  </Link>
                  {devConfig.dev_support_phone && (
                    <a
                      href={`tel:${devConfig.dev_support_phone}`}
                      className="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold text-[11px] transition"
                    >
                      Call Support
                    </a>
                  )}
                </div>
              </div>
            )}

            {isMobileView && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <LiveClock />
                <div className="flex items-center gap-1.5 flex-wrap">
                  <ThemeToggle compact />
                  <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} compact />
                </div>
              </div>
            )}

            {!['templates', 'calendar', 'visitors', 'library'].includes(activeTab) && (
              <SectionHelpCard moduleKey={activeTab} />
            )}

            {/* ================= DASHBOARD TAB ================= */}
            {activeTab === 'dashboard' && (
              <div className={`${isMobileView ? 'space-y-5' : 'space-y-6'}`}>
                <div
                  className={`flex ${isMobileView ? 'flex-col gap-3' : 'flex-row justify-between items-end gap-4'} stagger-item`}
                  style={{ '--stagger': 0 }}
                >
                  <div>
                    <h1 className={`${isMobileView ? 'text-2xl' : 'text-[28px]'} font-bold tracking-tight text-ink leading-tight`}>
                      Dashboard Overview
                    </h1>
                    <p className="text-xs text-ink-muted mt-1">
                      Welcome back, {teacherSession ? teacherSession.name : 'Administrator'}. Here&apos;s what needs your attention today.
                    </p>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {can('notices') && (
                      <button
                        type="button"
                        onClick={() => setIsNoticeModalOpen(true)}
                        className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"
                      >
                        <Megaphone size={14} className="text-accent" /> Publish Notice
                      </button>
                    )}
                    {can('students') && (
                      <button
                        type="button"
                        onClick={() => setIsAdmissionModalOpen(true)}
                        className="btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
                      >
                        <Plus size={14} /> New Admission
                      </button>
                    )}
                  </div>
                </div>

                {loading && students.length === 0 ? (
                  <DashboardSkeleton />
                ) : (
                <>
                {/* Action Required Alert Strip */}
                {(() => {
                  const unmarked = activeClasses.filter((cls) => !todayMarkedClasses.some((c) => isSameClass(c, cls)));
                  const upiPend = upiRequests.filter((u) => String(u.status || '').toLowerCase() === 'pending').length;
                  const rows = [
                    can('erp') && upiPend > 0 && {
                      key: 'upi',
                      dot: 'bg-amber-500',
                      title: `${upiPend} UPI payment screenshot(s) awaiting review`,
                      sub: 'Verify UTR to auto-mark paid and purge screenshot',
                      badge: 'Review Queue',
                      fn: () => openErpMode('upi'),
                    },
                    can('attendance') && unmarked.length > 0 && {
                      key: 'att',
                      dot: 'bg-sky-500',
                      title: unmarked.length === 1 ? `${unmarked[0]} attendance not marked today` : `${unmarked.length} classes awaiting attendance today`,
                      sub: `Open ${unmarked[0]} daily sheet to mark present/absent`,
                      badge: 'Mark Attendance',
                      fn: () => { setAttendanceClass(unmarked[0]); setActiveTab('attendance'); },
                    },
                    can('erp') && pendingTransactionsList.length > 0 && {
                      key: 'def',
                      dot: 'bg-rose-500',
                      title: `${pendingTransactionsList.length} pending fee account(s)`,
                      sub: 'Sorted highest due first with WhatsApp reminders',
                      badge: `₹${totalPendingDue.toLocaleString('en-IN')}`,
                      fn: () => openErpMode('defaulters'),
                    },
                  ].filter(Boolean);
                  if (rows.length === 0) return null;
                  return (
                    <div className="editorial-panel rounded-2xl divide-y divide-line-subtle overflow-hidden stagger-item" style={{ '--stagger': 1 }}>
                      {rows.map((r) => (
                        <button
                          key={r.key}
                          type="button"
                          onClick={r.fn}
                          className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface-muted transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${r.dot}`} />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-ink truncate">{r.title}</p>
                              <p className="text-[11px] text-ink-muted truncate">{r.sub}</p>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-accent-soft text-accent-text text-[11px] font-semibold tnum shrink-0">
                            {r.badge} →
                          </span>
                        </button>
                      ))}
                    </div>
                  );
                })()}

                {/* Unified 4-Column Executive KPI Grid */}
                <div className={`grid ${isMobileView ? 'grid-cols-2 gap-3' : can('erp') ? 'grid-cols-4 gap-4' : 'grid-cols-3 gap-4'}`}>
                  <button
                    type="button"
                    onClick={() => can('students') && setActiveTab('students')}
                    className={`text-left editorial-card stat-card-interactive rounded-2xl ${isMobileView ? 'p-4' : 'p-5'} flex items-center gap-3.5 stagger-item`}
                    style={{ '--stagger': 1 }}
                  >
                    <div className={`${isMobileView ? 'p-2.5' : 'p-3'} rounded-xl bg-accent-soft text-accent-text shrink-0`}>
                      <Users size={isMobileView ? 18 : 20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink-muted font-medium truncate">Active Students</p>
                      <p className={`${isMobileView ? 'text-xl' : 'text-2xl'} font-bold tracking-tight text-ink tnum mt-0.5`}>
                        <AnimatedCounter value={activeStudentsList.length} duration={650} />
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => can('staff') && setActiveTab('staff')}
                    className={`text-left editorial-card stat-card-interactive rounded-2xl ${isMobileView ? 'p-4' : 'p-5'} flex items-center gap-3.5 stagger-item`}
                    style={{ '--stagger': 2 }}
                  >
                    <div className={`${isMobileView ? 'p-2.5' : 'p-3'} rounded-xl bg-surface-muted text-ink-secondary border border-line-subtle shrink-0`}>
                      <Briefcase size={isMobileView ? 18 : 20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink-muted font-medium truncate">
                        {teacherSession ? 'Your Role' : 'Staff & Faculty'}
                      </p>
                      <p className={`${isMobileView ? 'text-lg' : 'text-2xl'} font-bold tracking-tight text-ink truncate tnum mt-0.5`}>
                        {teacherSession ? teacherSession.role : <AnimatedCounter value={staffList.length} duration={650} />}
                      </p>
                    </div>
                  </button>

                  {can('erp') && (
                    <button
                      type="button"
                      onClick={() => openErpMode('paid')}
                      className={`text-left editorial-card stat-card-interactive rounded-2xl ${isMobileView ? 'p-4' : 'p-5'} flex items-center gap-3.5 stagger-item`}
                      style={{ '--stagger': 3 }}
                    >
                      <div className={`${isMobileView ? 'p-2.5' : 'p-3'} rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0`}>
                        <DollarSign size={isMobileView ? 18 : 20} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted font-medium truncate">Fees Collected</p>
                        <p className={`${isMobileView ? 'text-lg' : 'text-2xl'} font-bold tracking-tight text-emerald-700 truncate tnum mt-0.5`}>
                          <AnimatedCounter value={totalCollectedRevenue} prefix="₹" duration={650} />
                        </p>
                      </div>
                    </button>
                  )}

                  <div
                    className={`editorial-card rounded-2xl ${isMobileView ? 'p-4' : 'p-5'} flex items-center gap-3.5 stagger-item`}
                    style={{ '--stagger': can('erp') ? 4 : 3 }}
                  >
                    <div className={`${isMobileView ? 'p-2.5' : 'p-3'} rounded-xl bg-amber-50 text-amber-700 border border-amber-300 shrink-0`}>
                      <Megaphone size={isMobileView ? 18 : 20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink-muted font-medium truncate">Published Notices</p>
                      <p className={`${isMobileView ? 'text-xl' : 'text-2xl'} font-bold tracking-tight text-ink tnum mt-0.5`}>
                        <AnimatedCounter value={notices.length} duration={650} />
                      </p>
                    </div>
                  </div>
                </div>

                {/* Cross-Filtering Recharts Analytics */}
                <DashboardCharts
                  classData={classChartData}
                  totalCollected={totalCollectedRevenue}
                  totalPending={totalPendingDue}
                  isTeacher={!can('erp')}
                  onSelectClass={(cls) => {
                    if (can('students')) {
                      setSelectedClassFilter(cls);
                      setActiveTab('students');
                    }
                  }}
                  onSelectCollected={() => can('erp') && openErpMode('paid')}
                  onSelectPending={() => can('erp') && openErpMode('defaulters')}
                />
                <BirthdaysWidget students={activeStudentsList} schoolName={school.school_name || 'Our School'} />
                </>
                )}

                {/* Notice Board */}
                <div className="editorial-panel rounded-2xl p-6 space-y-4 stagger-item" style={{ '--stagger': 8 }}>
                  <div className="flex justify-between items-center border-b border-[#162420]/15 pb-3.5">
                    <h3 className="text-lg font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
                      <Megaphone size={18} className="text-[#0D6E5E]" /> School Notice Board
                    </h3>
                    {can('notices') && (
                      <button onClick={() => setIsNoticeModalOpen(true)} className="text-xs font-bold text-[#0D6E5E] hover:underline">
                        + Create Notice
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {notices.length > 0 ? (
                      notices.map((n) => (
                        <div key={n.id} className="bg-[#F6F8FA] border border-[#162420]/15 rounded-2xl p-5 flex flex-col justify-between gap-3 hover:border-[#0D6E5E]/50 transition">
                          <div>
                            <div className="flex justify-between items-start gap-2">
                              <h4 className="font-bold text-[#162420] text-sm">{n.title}</h4>
                              <span className="bg-[#FFFFFF] text-[#57564F] border border-[#162420]/15 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0">
                                {n.publish_date}
                              </span>
                            </div>
                            <p className="text-xs text-[#57564F] mt-2 leading-relaxed whitespace-pre-line line-clamp-3">
                              {n.content}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-3 border-t border-[#162420]/10">
                            <span className="text-[11px] text-[#57564F]">
                              Audience: <strong className="text-[#162420]">{n.target_class || 'All'}</strong>
                            </span>
                            <div className="flex gap-2">
                              <button onClick={() => setSelectedNoticeToPrint(n)} className="btn-outline-forest px-3.5 py-1.5 text-[11px] flex items-center gap-1.5">
                                <Printer size={13} /> Letterhead PDF
                              </button>
                              {!teacherSession && (
                                <button onClick={() => handleDeleteNotice(n.id)} className="bg-rose-100 hover:bg-rose-200 text-rose-700 p-2 rounded-full transition">
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-2 flex flex-col items-center justify-center gap-3 text-center p-10 text-[#8A887E] border border-dashed border-[#162420]/20 rounded-2xl text-xs empty-breathe-box">
                        <div className="w-12 h-12 rounded-2xl bg-[#E6F4F1] text-[#0D6E5E] flex items-center justify-center shadow-sm empty-float-icon">
                          <Megaphone size={21} />
                        </div>
                        <p className="font-medium text-[#57564F]">কোনো নোটিশ এখনো পাবলিশ করা হয়নি।</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= SMART ATTENDANCE TAB ================= */}
            {activeTab === 'attendance' && can('attendance') && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink flex items-center gap-2.5"><CalendarCheck size={22} className="text-accent" /> Smart Attendance</h1>
                    <p className="text-xs text-[#57564F] mt-0.5">Barcode scan, day schedule control, and 75% monthly compliance.</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <div className="bg-[#E6F4F1] border border-[#162420]/15 p-1 rounded-full flex gap-1">
                      <button
                        onClick={() => setAttendanceMode('students')}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition ${
                          attendanceMode === 'students' ? 'bg-[#162420] text-[#F3F5F7]' : 'text-[#57564F] hover:text-[#162420]'
                        }`}
                      >
                        <GraduationCap size={14} /> Students
                      </button>
                      {can('staff') && (
                        <button
                          onClick={() => setAttendanceMode('staff')}
                          className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition ${
                            attendanceMode === 'staff' ? 'bg-[#162420] text-[#F3F5F7]' : 'text-[#57564F] hover:text-[#162420]'
                          }`}
                        >
                          <Briefcase size={14} /> Staff
                        </button>
                      )}
                    </div>

                    <div className="bg-[#E6F4F1] border border-[#162420]/15 p-1 rounded-full flex gap-1">
                      <button
                        onClick={() => setAttendanceView('daily')}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                          attendanceView === 'daily' ? 'bg-[#0D6E5E] text-white' : 'text-[#57564F] hover:text-[#162420]'
                        }`}
                      >
                        Daily Sheet
                      </button>
                      <button
                        onClick={() => setAttendanceView('monthly')}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                          attendanceView === 'monthly' ? 'bg-[#0D6E5E] text-white' : 'text-[#57564F] hover:text-[#162420]'
                        }`}
                      >
                        Monthly Register
                      </button>
                    </div>
                  </div>
                </div>

                {/* Day Schedule Selector */}
                <div className="editorial-panel rounded-2xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#E6F4F1] text-[#0D6E5E]"><Sun size={18} /></div>
                    <div>
                      <p className="text-xs font-bold text-[#162420]">Day Schedule Type</p>
                      <p className="text-[11px] text-[#57564F]">
                        Date: <span className="font-mono text-[#162420] font-bold">{attendanceDate}</span> · {dayType}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full md:w-auto">
                    {[
                      { name: 'Class Day', icon: BookOpen, activeCls: 'bg-[#162420] text-[#F3F5F7]' },
                      { name: 'Exam Day', icon: BookMarked, activeCls: 'bg-amber-600 text-white' },
                      { name: 'Class Off', icon: Coffee, activeCls: 'bg-orange-600 text-white' },
                      { name: 'Holiday', icon: ShieldAlert, activeCls: 'bg-[#0D6E5E] text-white' },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.name}
                          type="button"
                          onClick={() => handleSelectDayType(opt.name)}
                          className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            dayType === opt.name ? opt.activeCls : 'bg-[#F6F8FA] text-[#57564F] border border-[#162420]/15 hover:text-[#162420]'
                          }`}
                        >
                          <Icon size={13} /> {opt.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(dayType === 'Holiday' || dayType === 'Class Off') && (
                  <div className="p-4 rounded-2xl bg-[#E6F4F1] border border-[#0D6E5E]/35 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div className="flex items-center gap-2.5 text-xs text-[#162420]">
                      <AlertTriangle className="text-[#0A5A4D] shrink-0" size={18} />
                      <span>আজকের দিনটি <strong className="text-[#0A5A4D]">{dayType}</strong> হিসেবে চিহ্নিত।</span>
                    </div>
                    <button onClick={() => handleBulkAttendance('Leave')} className="btn-pink px-4 py-1.5 text-xs">
                      Mark All as Leave
                    </button>
                  </div>
                )}

                {attendanceView === 'daily' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { label: 'Total', val: currentAttendanceTargetList.length, color: 'text-[#162420]' },
                      { label: 'Present', val: presentCount, color: 'text-emerald-700' },
                      { label: 'Absent', val: absentCount, color: 'text-rose-700' },
                      { label: 'Late', val: lateCount, color: 'text-amber-700' },
                      { label: 'Leave', val: leaveCount, color: 'text-sky-700' },
                      { label: 'Rate', val: `${attendanceRate}%`, color: attendanceRate >= 75 ? 'text-[#162420]' : 'text-[#0A5A4D]' },
                    ].map((stat) => (
                      <div key={stat.label} className="editorial-card rounded-2xl p-4">
                        <p className="text-[10px] uppercase tracking-wider font-bold text-[#8A887E]">{stat.label}</p>
                        <p className={`text-2xl font-sans tracking-tight font-extrabold mt-1 tabular-nums ${stat.color}`}>{stat.val}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Controls */}
                <div className="editorial-panel rounded-2xl p-5 flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-end">
                  <div className="flex flex-wrap gap-3">
                    {attendanceMode === 'students' && (
                      <div>
                        <label className="text-[10px] uppercase tracking-wider text-[#57564F] font-bold block mb-1">Class</label>
                        <select value={attendanceClass} onChange={(e) => setAttendanceClass(e.target.value)} className="input-editorial min-w-[140px] font-bold">
                          {activeClasses.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-[#57564F] font-bold block mb-1">
                        {attendanceView === 'daily' ? 'Date' : 'Month'}
                      </label>
                      {attendanceView === 'daily' ? (
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => shiftAttendanceDate(-1)} title="Previous day" className="p-2 rounded-xl bg-[#F6F8FA] hover:bg-[#EAEAE3] border border-[#162420]/15 text-[#141413]">
                            <ChevronLeft size={15} />
                          </button>
                          <input type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} className="input-editorial font-bold" />
                          <button type="button" onClick={() => shiftAttendanceDate(1)} title="Next day" className="p-2 rounded-xl bg-[#F6F8FA] hover:bg-[#EAEAE3] border border-[#162420]/15 text-[#141413]">
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      ) : (
                        <input type="month" value={attendanceMonth} onChange={(e) => setAttendanceMonth(e.target.value)} className="input-editorial font-bold" />
                      )}
                    </div>
                  </div>

                  {attendanceView === 'daily' && (
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        onClick={() => setContinuousWebScan(!continuousWebScan)}
                        className={`px-3 py-2 rounded-full text-[11px] font-bold border whitespace-nowrap transition ${
                          continuousWebScan ? 'bg-[#E6F4F1] text-[#0A5A4D] border-[#0D6E5E]' : 'bg-[#F6F8FA] text-[#57564F] border-[#162420]/15'
                        }`}
                      >
                        {continuousWebScan ? '⚡ Rapid-Fire ON' : 'Single Scan'}
                      </button>
                      <form onSubmit={handleBarcodeSubmit} className="relative sm:w-72 flex items-center">
                        <button
                          type="button"
                          onClick={startWebCameraScanner}
                          title="Open Camera Barcode Scanner"
                          aria-label="Open Camera Barcode Scanner"
                          className="absolute left-2 p-1.5 rounded-full bg-[#E6F4F1] text-[#0D6E5E] hover:bg-[#0D6E5E] hover:text-white transition z-10"
                        >
                          <Barcode size={15} />
                        </button>
                        <input
                          ref={barcodeInputRef}
                          type="text"
                          placeholder={attendanceMode === 'students' ? 'Tap icon to scan or enter ID...' : 'Tap icon to scan or enter phone...'}
                          value={barcodeScanInput}
                          onChange={(e) => setBarcodeScanInput(e.target.value)}
                          className="input-editorial pl-11 pr-14 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={startWebCameraScanner}
                          className="absolute right-2 px-2.5 py-1 rounded-full bg-[#0D6E5E] text-white text-[10px] font-bold hover:bg-[#0A5A4D] transition"
                        >
                          Scan
                        </button>
                      </form>
                      <button type="button" onClick={() => handleBulkAttendance('Present')} disabled={isProcessing} className="btn-forest px-5 py-2.5 text-xs flex items-center justify-center gap-2 whitespace-nowrap">
                        {isProcessing ? <Loader2 className="animate-spin" size={15} /> : <CheckCheck size={15} />}
                        Mark All Present
                      </button>
                    </div>
                  )}
                </div>

                {/* Daily Attendance Table */}
                {attendanceView === 'daily' && (
                  <div className="editorial-panel rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left min-w-[680px]">
                        <thead className="bg-[#E6F4F1] text-[#162420] text-[11px] uppercase tracking-wider border-b border-[#162420]/15">
                          <tr>
                            <th className="p-4">Name & Identity</th>
                            <th className="p-4">Phone</th>
                            <th className="p-4 text-center">Mark Status</th>
                            <th className="p-4 text-right">Parent Alert</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#162420]/10 text-sm bg-[#FFFFFF]">
                          {currentAttendanceTargetList.map((person) => {
                            const stId = person.id;
                            const curStatus = attendanceRecords[stId] || 'Pending';
                            const waLink = attendanceMode === 'students' ? getWhatsAppLink(person) : null;
                            return (
                              <tr key={stId} className="hover:bg-[#F6F8FA] transition">
                                <td className="p-4">
                                  <div className="flex items-center gap-3">
                                    <img src={getPhotoSrc(person.photo_url, 300)} referrerPolicy="no-referrer" onError={handleImgError(person.photo_url)} alt="" className="w-9 h-9 rounded-xl object-cover border border-[#162420]/15 bg-[#E6F4F1]" />
                                    <div>
                                      <p className="font-bold text-[#162420] text-sm">{person.name}</p>
                                      <p className="text-xs text-[#8A887E]">
                                        {attendanceMode === 'students' ? `${person.student_class} · Roll #${person.roll_no}` : person.role}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-4 text-xs font-mono text-[#57564F]">{person.phone || '-'}</td>
                                <td className="p-4 text-center">
                                  <div className="inline-flex bg-[#E6F4F1] p-1 rounded-full border border-[#162420]/10 gap-1">
                                    {[
                                      { s: 'Present', cls: 'bg-[#162420] text-[#F3F5F7]' },
                                      { s: 'Absent', cls: 'bg-[#0D6E5E] text-white' },
                                      { s: 'Late', cls: 'bg-amber-600 text-white' },
                                      { s: 'Leave', cls: 'bg-sky-700 text-white' },
                                    ].map((btn) => (
                                      <button
                                        key={btn.s}
                                        onClick={() => handleSaveAttendance(stId, btn.s, attendanceMode === 'staff')}
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                                          curStatus === btn.s ? btn.cls : 'text-[#57564F] hover:text-[#162420]'
                                        }`}
                                      >
                                        {btn.s}
                                      </button>
                                    ))}
                                  </div>
                                </td>
                                <td className="p-4 text-right">
                                  {attendanceMode === 'students' && curStatus === 'Absent' && waLink ? (
                                    <a
                                      href={waLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="bg-emerald-100 hover:bg-emerald-700 text-emerald-800 hover:text-white border border-emerald-300 px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition"
                                    >
                                      <MessageCircle size={13} /> WhatsApp
                                    </a>
                                  ) : (
                                    <span className="text-xs text-[#8A887E] font-medium">{curStatus === 'Pending' ? 'Not marked' : curStatus}</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                          {currentAttendanceTargetList.length === 0 && (
                            <tr>
                              <td colSpan={4} className="text-center py-10 text-[#8A887E] text-xs">কোনো ডাটা পাওয়া যায়নি।</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Monthly Register */}
                {attendanceView === 'monthly' && (
                  <div className="editorial-panel rounded-2xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-[#162420]/15 pb-4">
                      <div>
                        <h4 className="text-base font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
                          <PieChart size={18} className="text-[#0D6E5E]" /> Monthly Register ({attendanceMonth})
                        </h4>
                        <p className="text-xs text-[#57564F]">75% minimum attendance compliance tracker.</p>
                      </div>
                      <button
                        onClick={() => {
                          const headers = ['ID/Roll', 'Name', 'Total Days', 'Presents', 'Absents', 'Percentage', 'Status'];
                          const rows = currentAttendanceTargetList.map((st) => {
                            const stAtt = monthlyAttendanceData.filter((d) => String(d.student_id) === String(st.id));
                            const total = stAtt.length;
                            const pres = stAtt.filter((d) => d.status === 'Present' || d.status === 'Late').length;
                            const abs = stAtt.filter((d) => d.status === 'Absent').length;
                            const pct = total > 0 ? Math.round((pres / total) * 100) : 0;
                            return [st.unique_id || st.roll_no, `"${String(st.name || '').replace(/"/g, '""')}"`, total, pres, abs, `${pct}%`, pct >= 75 ? 'Eligible' : 'Shortage'];
                          });
                          const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
                          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `Attendance_${attendanceClass}_${attendanceMonth}.csv`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                          showToast('Monthly register exported!');
                        }}
                        className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-2"
                      >
                        <FileSpreadsheet size={15} /> Export CSV
                      </button>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-[#162420]/15">
                      <table className="w-full text-left min-w-[650px] text-xs">
                        <thead className="bg-[#E6F4F1] text-[#162420] uppercase">
                          <tr>
                            <th className="p-3.5">Roll & Name</th>
                            <th className="p-3.5 text-center">Class / Role</th>
                            <th className="p-3.5 text-center">Working Days</th>
                            <th className="p-3.5 text-center text-emerald-800">Present</th>
                            <th className="p-3.5 text-center text-rose-700">Absent</th>
                            <th className="p-3.5 text-center">%</th>
                            <th className="p-3.5 text-center">Compliance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#162420]/10 bg-[#FFFFFF]">
                          {currentAttendanceTargetList.map((st) => {
                            const stAtt = monthlyAttendanceData.filter((d) => String(d.student_id) === String(st.id));
                            const totalDays = stAtt.length;
                            const presents = stAtt.filter((d) => d.status === 'Present' || d.status === 'Late').length;
                            const absents = stAtt.filter((d) => d.status === 'Absent').length;
                            const pct = totalDays > 0 ? Math.round((presents / totalDays) * 100) : 0;
                            const isShortage = totalDays > 0 && pct < 75;
                            return (
                              <tr key={st.id} className="hover:bg-[#F6F8FA]">
                                <td className="p-3.5 font-bold text-[#162420]">
                                  <span className="text-[#0D6E5E] mr-2">#{st.roll_no || st.id}</span>
                                  {st.name}
                                </td>
                                <td className="p-3.5 text-center text-[#57564F]">{st.student_class || st.role}</td>
                                <td className="p-3.5 text-center font-bold tabular-nums">{totalDays}</td>
                                <td className="p-3.5 text-center font-bold text-emerald-700 tabular-nums">{presents}</td>
                                <td className="p-3.5 text-center font-bold text-rose-700 tabular-nums">{absents}</td>
                                <td className="p-3.5 text-center font-extrabold text-[#162420] tabular-nums">{pct}%</td>
                                <td className="p-3.5 text-center">
                                  {totalDays === 0 ? (
                                    <span className="text-[#8A887E]">No Record</span>
                                  ) : isShortage ? (
                                    <span className="bg-[#E6F4F1] text-[#0A5A4D] border border-[#0D6E5E]/35 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                      <AlertTriangle size={11} /> Shortage (&lt;75%)
                                    </span>
                                  ) : (
                                    <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                      <CheckCircle size={11} /> Eligible
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================= STUDENTS TAB ================= */}
            {activeTab === 'students' && can('students') && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink">Students Directory</h1>
                  <button onClick={() => setIsAdmissionModalOpen(true)} className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2">
                    <Plus size={15} /> Add Student
                  </button>
                </div>

                <div className="flex bg-[#E6F4F1] border border-[#162420]/15 p-1 rounded-full w-fit gap-1">
                  {[
                    { id: 'Active', label: 'Active', activeCls: 'bg-[#162420] text-[#F3F5F7]' },
                    { id: 'Passout', label: 'Alumni', activeCls: 'bg-emerald-800 text-white' },
                    { id: 'Transferred', label: 'Transferred', activeCls: 'bg-[#0D6E5E] text-white' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setStudentStatusTab(tab.id)}
                      className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                        studentStatusTab === tab.id ? tab.activeCls : 'text-[#57564F] hover:text-[#162420]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-3 text-[#8A887E]" size={16} />
                    <input
                      type="text"
                      placeholder="Search by name, roll, or Unique ID..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="input-editorial pl-10 bg-[#FFFFFF]"
                    />
                  </div>
                  <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                    <input type="file" accept=".csv" ref={fileInputRef} onChange={handleImportCSV} className="hidden" />
                    <button onClick={() => fileInputRef.current?.click()} className="btn-soft px-3.5 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap">
                      <UploadCloud size={15} className="text-[#0D6E5E]" /> Import CSV
                    </button>
                    <button onClick={handleExportCSV} className="btn-soft px-3.5 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap">
                      <FileSpreadsheet size={15} className="text-emerald-700" /> Export CSV
                    </button>
                    <select onChange={(e) => setSelectedClassFilter(e.target.value)} value={selectedClassFilter} className="input-editorial w-auto font-bold text-xs bg-[#FFFFFF]">
                      <option value="All">All Classes</option>
                      {activeClasses.map((cls) => <option key={cls} value={cls}>{cls}</option>)}
                    </select>
                    {selectedClassFilter !== 'All' && studentStatusTab === 'Active' && (
                      <button onClick={() => handleUpgradeClass(selectedClassFilter)} className="btn-forest px-4 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap">
                        <ArrowUpCircle size={15} /> Promote {selectedClassFilter}
                      </button>
                    )}
                  </div>
                </div>

                {selectedStudentIds.length > 0 && (
                  <div className="bg-[#162420] text-[#F3F5F7] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-bold tnum">{selectedStudentIds.length} student(s) selected</span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setBulkIdData({ type: 'students', items: students.filter((s) => selectedStudentIds.includes(s.id)) })}
                        className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold"
                      >
                        Bulk ID Sheet (9/A4)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const chosen = students.filter((s) => selectedStudentIds.includes(s.id));
                          const headers = ['Unique ID', 'Roll No', 'Student Name', 'Class', 'DOB', 'Father Name', 'Phone', 'Address', 'Status'];
                          const rows = chosen.map((s) => [s.unique_id || 'N/A', s.roll_no || '', `"${(s.name || '').replace(/"/g, "'")}"`, s.student_class || '', s.dob || '', `"${(s.father_name || '').replace(/"/g, "'")}"`, s.phone || '', `"${(s.address || '').replace(/"/g, "'")}"`, s.status || 'Active']);
                          const blob = new Blob([[headers.join(','), ...rows.map((e) => e.join(','))].join('\n')], { type: 'text/csv;charset=utf-8;' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a'); a.href = url; a.download = 'Selected_Students.csv'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                          showToast(`Exported ${chosen.length} students!`);
                        }}
                        className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold"
                      >
                        Export Selected CSV
                      </button>
                      <button type="button" onClick={() => setSelectedStudentIds([])} className="px-3 py-1.5 rounded-full text-[#5EEAD4] text-[11px] font-bold">
                        Clear
                      </button>
                    </div>
                  </div>
                )}

                <div className="editorial-panel rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    {getFilteredStudents().length > 0 ? (
                      <table className="w-full text-left min-w-[700px]">
                        <thead className="bg-[#E6F4F1] text-[#162420] text-[11px] uppercase tracking-wider border-b border-[#162420]/15">
                          <tr>
                            <th className="p-4 w-10">
                              <input
                                type="checkbox"
                                checked={getFilteredStudents().length > 0 && selectedStudentIds.length === getFilteredStudents().length}
                                onChange={(e) => setSelectedStudentIds(e.target.checked ? getFilteredStudents().map((s) => s.id) : [])}
                                className="w-4 h-4 accent-[#0D6E5E] rounded"
                              />
                            </th>
                            <th className="p-4">ID & Roll</th>
                            <th className="p-4">Student Info</th>
                            <th className="p-4">Class</th>
                            {studentStatusTab === 'Active' && <th className="p-4">Phone</th>}
                            {studentStatusTab === 'Passout' && <th className="p-4">Passout Year</th>}
                            {studentStatusTab === 'Transferred' && <th className="p-4">Transfer Details</th>}
                            <th className="p-4 text-center">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#162420]/10 text-sm bg-[#FFFFFF]">
                          {getFilteredStudents().map((st) => (
                            <tr key={st.id} className={`hover:bg-[#F6F8FA] transition ${selectedStudentIds.includes(st.id) ? 'bg-[#E6F4F1]/60' : ''}`}>
                              <td className="p-4">
                                <input
                                  type="checkbox"
                                  checked={selectedStudentIds.includes(st.id)}
                                  onChange={(e) => setSelectedStudentIds((prev) => e.target.checked ? [...prev, st.id] : prev.filter((x) => x !== st.id))}
                                  className="w-4 h-4 accent-[#0D6E5E] rounded"
                                />
                              </td>
                              <td className="p-4">
                                <p className="font-mono font-bold text-[#162420] text-xs">ID: {st.unique_id || 'N/A'}</p>
                                <p className="text-xs text-[#0D6E5E] font-extrabold">Roll #{st.roll_no}</p>
                              </td>
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <img src={getPhotoSrc(st.photo_url, 300)} referrerPolicy="no-referrer" onError={handleImgError(st.photo_url)} alt="" className="w-9 h-9 rounded-xl object-cover border border-[#162420]/15 bg-[#E6F4F1]" />
                                  <div>
                                    <button type="button" onClick={() => setInspectedStudent(st)} className="font-bold text-[#162420] hover:text-[#0D6E5E] hover:underline text-left">{st.name}</button>
                                    <p className="text-[11px] text-[#8A887E]">DOB: {st.dob || 'N/A'}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="p-4">
                                <span className="bg-[#E6F4F1] text-[#162420] px-3 py-1 rounded-full text-xs font-bold">
                                  {st.student_class}
                                </span>
                              </td>
                              {studentStatusTab === 'Active' && <td className="p-4 font-mono text-xs text-[#57564F]">{st.phone || '-'}</td>}
                              {studentStatusTab === 'Passout' && (
                                <td className="p-4">
                                  <span className="bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-full text-xs">{st.passout_year}</span>
                                </td>
                              )}
                              {studentStatusTab === 'Transferred' && (
                                <td className="p-4">
                                  <p className="font-bold text-[#0A5A4D] text-xs">{st.transfer_date ? new Date(st.transfer_date).toLocaleDateString('en-IN') : '-'}</p>
                                  <p className="text-[11px] text-[#8A887E]">{st.tc_reason || 'N/A'}</p>
                                </td>
                              )}
                              <td className="p-4 flex gap-2 justify-center">
                                {studentStatusTab === 'Active' ? (
                                  <>
                                    <button title="Bonafide / Character Certificate" onClick={() => setCertModalStudent(st)} className="bg-[#E6F4F1] hover:bg-[#0D6E5E] text-[#0A5A4D] hover:text-white px-2.5 py-1.5 rounded-full text-[10px] font-bold transition">
                                      Cert
                                    </button>
                                    <button title="Transfer / Passout" onClick={() => setStatusModalStudent(st)} className="bg-[#E6F4F1] hover:bg-[#E3E3DA] text-[#162420] p-2 rounded-full transition">
                                      <FileOutput size={15} />
                                    </button>
                                    <button title="Edit" onClick={() => handleEditClick(st)} className="bg-[#162420] hover:bg-[#1E302B] text-[#F3F5F7] p-2 rounded-full transition">
                                      <Edit size={15} />
                                    </button>
                                  </>
                                ) : (
                                  <button onClick={() => setTcPrintData(st)} className="btn-forest px-3.5 py-1.5 text-xs flex items-center gap-1.5">
                                    <Printer size={13} /> Print TC
                                  </button>
                                )}
                                {!teacherSession && (
                                  <button title="Delete" onClick={() => handleDeleteStudent(st.id, st.student_class)} className="bg-rose-100 hover:bg-rose-200 text-rose-700 p-2 rounded-full transition">
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-3 p-14 text-[#8A887E] empty-breathe-box">
                        <div className="w-14 h-14 rounded-2xl bg-[#E6F4F1] text-[#162420] flex items-center justify-center empty-float-icon">
                          <Users size={26} />
                        </div>
                        <p className="text-xs font-semibold">No students match this filter.</p>
                        <div className="flex gap-2 mt-1">
                          <button type="button" onClick={() => setIsAdmissionModalOpen(true)} className="btn-pink px-4 py-1.5 text-xs">+ Admit Student</button>
                          <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-outline-forest px-4 py-1.5 text-xs">Import CSV</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= STAFF TAB (Masked Password + Admin Access Control Toggles) ================= */}
            {can('staff') && activeTab === 'staff' && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink">Staff &amp; Teachers</h1>
                    <p className="text-xs text-[#57564F]">Manage staff profiles, logins, and per-teacher module access toggles.</p>
                  </div>
                  {!teacherSession && (
                    <button
                      onClick={() => {
                        setStaffData({
                          id: null, name: '', role: 'Teacher', phone: '', password: '', salary: 0, status: 'Active',
                          permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
                        });
                        setIsStaffModalOpen(true);
                      }}
                      className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2"
                    >
                      <Plus size={15} /> Add Staff / Teacher
                    </button>
                  )}
                </div>

                <div className="editorial-panel rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left min-w-[760px]">
                      <thead className="bg-[#E6F4F1] text-[#162420] text-[11px] uppercase tracking-wider border-b border-[#162420]/15">
                        <tr>
                          <th className="p-4">Name &amp; Role</th>
                          <th className="p-4">Login ID / Mobile</th>
                          {!teacherSession && <th className="p-4">Password</th>}
                          <th className="p-4">Monthly Salary</th>
                          {!teacherSession && <th className="p-4 text-center">Access Control</th>}
                          {!teacherSession && <th className="p-4 text-center">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#162420]/10 text-sm bg-[#FFFFFF]">
                        {staffList.map((stf) => {
                          const enabledCount = countEnabledPermissions(stf);
                          const isStaffActive = !stf.status || String(stf.status).trim().toLowerCase() === 'active';
                          return (
                            <tr key={stf.id} className="hover:bg-[#F6F8FA] transition">
                              <td className="p-4">
                                <div className="flex items-center gap-2">
                                  <button type="button" onClick={() => setInspectedStaff(stf)} className="font-bold text-[#162420] hover:text-[#0D6E5E] hover:underline text-left">{stf.name}</button>
                                  {!isStaffActive && (
                                    <span className="text-[9px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full uppercase">
                                      Paused
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-[#0A5A4D] font-bold bg-[#E6F4F1] px-2.5 py-0.5 rounded-full mt-1 inline-block uppercase">
                                  {stf.role}
                                </span>
                              </td>
                              <td className="p-4 font-mono text-xs text-[#57564F]">
                                {stf.staff_id_code && (
                                  <div className="inline-block bg-[#E6F4F1] text-[#0A5A4D] border border-[#0D6E5E]/20 px-2 py-0.5 rounded-md font-bold text-[11px] mb-1">
                                    {stf.staff_id_code}
                                  </div>
                                )}
                                <div>{stf.phone || '-'}</div>
                              </td>
                              {!teacherSession && (
                                <td className="p-4">
                                  <div className="inline-flex items-center gap-2 bg-[#F6F8FA] border border-[#162420]/15 px-3 py-1.5 rounded-full">
                                    <span className={`font-mono text-xs font-bold tracking-wider ${visibleStaffPasswords[stf.id] ? 'text-[#162420]' : 'text-[#8A887E]'}`}>
                                      {visibleStaffPasswords[stf.id] ? (stf.password || 'Not set') : '••••••••'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => toggleStaffPasswordVisibility(stf.id)}
                                      aria-label={visibleStaffPasswords[stf.id] ? 'Hide password' : 'Show password'}
                                      title={visibleStaffPasswords[stf.id] ? 'Hide password' : 'Show password'}
                                      className="text-[#57564F] hover:text-[#0D6E5E] transition p-0.5 rounded"
                                    >
                                      {visibleStaffPasswords[stf.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                                    </button>
                                  </div>
                                </td>
                              )}
                              <td className="p-4 font-extrabold text-emerald-700 tabular-nums">
                                ₹{Number(stf.salary || 0).toLocaleString('en-IN')}
                              </td>
                              {!teacherSession && (
                                <td className="p-4 text-center">
                                  <button
                                    type="button"
                                    onClick={() => setPermissionModalStaff(stf)}
                                    className="btn-outline-forest px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <Shield size={13} className="text-[#0D6E5E]" />
                                    <span>Access</span>
                                    <span className="bg-[#E6F4F1] text-[#0A5A4D] px-1.5 py-0.5 rounded-full text-[10px] font-extrabold">
                                      {enabledCount}/{PERMISSION_MODULES.length}
                                    </span>
                                  </button>
                                </td>
                              )}
                              {!teacherSession && (
                                <td className="p-4 flex gap-2 justify-center">
                                  <button
                                    onClick={() => {
                                      setStaffData({
                                        ...stf,
                                        permissions: resolveStaffPermissions(stf),
                                      });
                                      setIsStaffModalOpen(true);
                                    }}
                                    className="bg-[#162420] hover:bg-[#1E302B] text-[#F3F5F7] p-2 rounded-full"
                                  >
                                    <Edit size={15} />
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (confirm('Permanently delete this staff member?')) {
                                        await supabase.from('staff').delete().eq('id', stf.id);
                                        fetchStaff();
                                        showToast('Staff removed.');
                                      }
                                    }}
                                    className="bg-rose-100 hover:bg-rose-200 text-rose-700 p-2 rounded-full"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ================= CLASS CONFIG TAB ================= */}
            {can('class_mgmt') && activeTab === 'class_mgmt' && (
              <div className="space-y-6 animate-fade-in">
                <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink">Academic &amp; Fee Config</h1>

                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                  {classList.map((cls) => (
                    <button
                      key={cls}
                      onClick={() => fetchClassConfigDetails(cls)}
                      className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                        selectedConfigClass === cls ? 'bg-[#162420] text-[#F3F5F7] shadow-sm' : 'bg-[#FFFFFF] text-[#57564F] border border-[#162420]/15 hover:text-[#162420]'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="editorial-panel rounded-2xl p-6 space-y-4">
                    <h4 className="text-base font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
                      <Calendar size={17} className="text-[#0D6E5E]" /> Session & Subjects ({selectedConfigClass})
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-[#57564F] font-semibold block mb-1">Academic Year</label>
                        <input type="text" value={classConfig.academic_year || ''} onChange={(e) => setClassConfig({ ...classConfig, academic_year: e.target.value })} className="input-editorial font-bold" />
                      </div>
                      <div>
                        <label className="text-[#57564F] font-semibold block mb-1">Session Start Month</label>
                        <select value={classConfig.start_month || 1} onChange={(e) => setClassConfig({ ...classConfig, start_month: e.target.value })} className="input-editorial">
                          {MONTHS_NAME.map((m, idx) => <option key={idx} value={idx + 1}>{m}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#162420]/10 space-y-2.5">
                      <div className="flex justify-between text-[11px] font-bold text-[#57564F] px-1">
                        <span>Subject Name</span>
                        <span className="pr-10">Oral / Theory Max</span>
                      </div>
                      {(classConfig.subjects || []).map((sub, idx) => (
                        <div key={idx} className="flex gap-2 items-center">
                          <input
                            type="text"
                            placeholder="Subject Name"
                            value={sub.name || ''}
                            onChange={(e) => {
                              const updated = [...(classConfig.subjects || [])];
                              updated[idx] = { ...updated[idx], name: e.target.value };
                              setClassConfig({ ...classConfig, subjects: updated });
                            }}
                            className="input-editorial flex-1 text-xs"
                          />
                          <input
                            type="number"
                            value={sub.oral || 0}
                            onChange={(e) => {
                              const updated = [...(classConfig.subjects || [])];
                              updated[idx] = { ...updated[idx], oral: parseInt(e.target.value, 10) || 0 };
                              setClassConfig({ ...classConfig, subjects: updated });
                            }}
                            className="input-editorial w-16 text-center text-xs px-2"
                          />
                          <input
                            type="number"
                            value={sub.theory || 0}
                            onChange={(e) => {
                              const updated = [...(classConfig.subjects || [])];
                              updated[idx] = { ...updated[idx], theory: parseInt(e.target.value, 10) || 0 };
                              setClassConfig({ ...classConfig, subjects: updated });
                            }}
                            className="input-editorial w-16 text-center text-xs px-2"
                          />
                          <button type="button" onClick={() => handleRemoveSubjectField(idx)} className="bg-rose-100 hover:bg-rose-200 text-rose-700 p-2 rounded-full">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      <button type="button" onClick={handleAddSubjectField} className="btn-outline-forest w-full py-2.5 text-xs">
                        + Add New Subject
                      </button>
                    </div>
                  </div>

                  <div className="editorial-panel rounded-2xl p-6 space-y-4">
                    <h4 className="text-base font-sans tracking-tight font-bold text-[#162420]">Default Fee Structure (₹)</h4>
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      {[
                        { label: 'Admission Fee', key: 'admission_fee' },
                        { label: 'Monthly Tuition Fee', key: 'tuition_fee' },
                        { label: 'Term 1 Exam Fee', key: 'exam1_fee' },
                        { label: 'Term 2 Exam Fee', key: 'exam2_fee' },
                        { label: 'Term 3 Exam Fee', key: 'exam3_fee' },
                        { label: 'Custom / Misc Fee', key: 'custom_fee' },
                      ].map((f) => (
                        <div key={f.key}>
                          <label className="block text-[#57564F] font-semibold mb-1">{f.label}</label>
                          <input
                            type="number"
                            value={classConfig[f.key] || 0}
                            onChange={(e) => setClassConfig({ ...classConfig, [f.key]: e.target.value })}
                            className="input-editorial font-bold tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <button onClick={handleSaveClassConfig} disabled={isProcessing} className="btn-pink px-7 py-3 text-xs flex items-center gap-2">
                  {isProcessing ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                  Save Configuration for {selectedConfigClass}
                </button>
              </div>
            )}

            {/* ================= ERP BILLING TAB ================= */}
            {can('erp') && activeTab === 'erp' && (
              <div className="space-y-6 animate-fade-in">
                <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink">
                  ERP Billing &amp; Fees
                </h1>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="forest-panel rounded-2xl p-6 flex items-center gap-4">
                    <div className="p-3.5 bg-white/10 border border-white/15 text-teal-300 rounded-xl"><DollarSign size={24} /></div>
                    <div>
                      <p className="text-[11px] text-slate-300/75 font-semibold uppercase tracking-wider">Total Collected</p>
                      <h4 className="text-3xl font-bold text-white mt-0.5 tnum">
                        ₹{totalCollectedRevenue.toLocaleString('en-IN')}
                      </h4>
                    </div>
                  </div>

                  <div className="editorial-card rounded-2xl p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl"><AlertCircle size={24} /></div>
                      <div>
                        <p className="text-[11px] text-ink-muted font-semibold uppercase tracking-wider">Total Pending Dues</p>
                        <h4 className="text-3xl font-bold text-ink mt-0.5 tnum">
                          ₹{totalPendingDue.toLocaleString('en-IN')}
                        </h4>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => { setShowPaidLedger(!showPaidLedger); setShowUpiQueue(false); setShowOnlyPendingList(false); }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                          showPaidLedger ? 'bg-accent text-white' : 'bg-surface-muted text-ink border border-line-subtle hover:bg-surface-hover'
                        }`}
                      >
                        Paid Ledger ({allErpTransactions.length})
                      </button>
                      <button
                        onClick={() => { setShowUpiQueue(!showUpiQueue); setShowOnlyPendingList(false); setShowPaidLedger(false); }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                          showUpiQueue ? 'bg-accent text-white' : 'bg-accent-soft text-accent-text border border-accent/25'
                        }`}
                      >
                        UPI Queue ({upiRequests.filter((u) => u.status === 'Pending').length})
                      </button>
                      <button onClick={() => { setShowOnlyPendingList(!showOnlyPendingList); setShowUpiQueue(false); setShowPaidLedger(false); }} className="btn-outline-forest px-3.5 py-1.5 text-xs whitespace-nowrap">
                        {showOnlyPendingList ? 'Back to Billing' : `Defaulters (${pendingTransactionsList.length})`}
                      </button>
                    </div>
                  </div>
                </div>

                {showPaidLedger ? (
                  <div className="editorial-panel rounded-2xl p-6 space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-base font-bold tracking-tight text-ink">Paid Fee Ledger ({allErpTransactions.length})</h4>
                      <button onClick={() => setShowPaidLedger(false)} className="btn-outline-forest px-4 py-1.5 text-xs">Close</button>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-line-subtle">
                      <table className="w-full text-left text-xs min-w-[560px]">
                        <thead className="bg-surface-muted text-ink uppercase border-b border-line-subtle">
                          <tr>
                            <th className="p-3">Date</th>
                            <th className="p-3">Student</th>
                            <th className="p-3">Category</th>
                            <th className="p-3 text-right">Paid</th>
                            <th className="p-3 text-center">Receipt</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line-subtle bg-surface">
                          {allErpTransactions.map((tx) => {
                            const st = students.find((s) => String(s.id) === String(tx.student_id));
                            return (
                              <tr key={tx.id} className="hover:bg-surface-muted/70 transition">
                                <td className="p-3 font-mono text-ink-secondary">{String(tx.created_at || '').slice(0, 10) || '-'}</td>
                                <td className="p-3">
                                  <button type="button" onClick={() => st && setInspectedStudent(st)} className="font-semibold text-ink hover:text-accent hover:underline">
                                    {st?.name || 'Student'}
                                  </button>
                                  <span className="text-ink-muted ml-1.5">{st?.student_class || ''}</span>
                                </td>
                                <td className="p-3 font-medium text-ink-secondary">{tx.fee_type}</td>
                                <td className="p-3 text-right font-bold text-emerald-700 tnum">₹{getPaidAmount(tx).toLocaleString('en-IN')}</td>
                                <td className="p-3 text-center">
                                  {st && (
                                    <button
                                      type="button"
                                      onClick={() => setReceiptData({
                                        invoiceNo: tx.id ? String(tx.id).substring(0, 8).toUpperCase() : 'INV',
                                        date: formatDateSafe(tx.created_at),
                                        student: st,
                                        items: [{ feeType: tx.fee_type, base: tx.amount, discount: tx.discount, net: tx.final_amount, paid: getPaidAmount(tx) }],
                                        totalPaid: getPaidAmount(tx),
                                      })}
                                      className="px-2.5 py-1 rounded-lg bg-accent-soft text-accent-text font-semibold text-[11px] inline-flex items-center gap-1"
                                    >
                                      <Printer size={11} /> PDF
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : showUpiQueue ? (
                  <div className="editorial-panel rounded-2xl p-6 space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-base font-sans tracking-tight font-bold text-[#162420]">UPI Payment Verification Queue</h4>
                      <button onClick={() => setShowUpiQueue(false)} className="btn-outline-forest px-4 py-1.5 text-xs">Close</button>
                    </div>
                    {upiRequests.length === 0 ? (
                      <p className="text-xs text-[#8A887E]">No UPI fee submissions yet. Set your School UPI ID in School Profile.</p>
                    ) : (
                      <>
                      {previewUpiScreenshot && (
                        <div className="fixed inset-0 bg-[#111110]/85 backdrop-blur-md z-[95] flex items-center justify-center p-4" onClick={() => setPreviewUpiScreenshot(null)}>
                          <div className="editorial-panel rounded-2xl max-w-md w-full p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-between items-center">
                              <p className="text-xs font-bold text-[#162420]">{previewUpiScreenshot.title}</p>
                              <button type="button" onClick={() => setPreviewUpiScreenshot(null)} className="p-1.5 rounded-full bg-[#E6F4F1] text-[#162420]"><X size={16} /></button>
                            </div>
                            <img src={previewUpiScreenshot.src} alt="Payment Screenshot" className="w-full max-h-[70vh] object-contain rounded-2xl bg-black" />
                          </div>
                        </div>
                      )}
                      <div className="space-y-3">
                        {upiRequests.map((u) => {
                          const ssSrc = u.screenshot_data || u.screenshot_url || '';
                          return (
                          <div key={u.id} className="bg-[#F6F8FA] border border-[#162420]/15 rounded-2xl p-4 flex flex-wrap justify-between items-center gap-3">
                            <div className="flex items-center gap-3">
                              {u.status === 'Pending' && ssSrc && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewUpiScreenshot({ src: ssSrc, title: `${u.student_name} · ${u.fee_type} · UTR ${u.utr_number}` })}
                                  className="shrink-0 relative group"
                                  title="Click to inspect full screenshot"
                                >
                                  <img src={ssSrc} alt="Proof" className="w-14 h-14 rounded-xl object-cover border-2 border-[#0D6E5E]" />
                                  <span className="absolute bottom-0 inset-x-0 bg-[#162420]/85 text-[8px] font-bold text-white rounded-b-lg py-0.5 text-center">VIEW</span>
                                </button>
                              )}
                              <div>
                                <p className="font-bold text-sm text-[#162420]">{u.student_name} ({u.student_class})</p>
                                <p className="text-xs font-mono text-[#57564F]">
                                  ₹{u.amount} · <strong>{u.fee_type}</strong> · UTR: <strong>{u.utr_number}</strong>
                                  {upiRequests.filter((x) => String(x.utr_number || '').toLowerCase() === String(u.utr_number || '').toLowerCase() && String(x.status || '').toLowerCase() !== 'rejected').length > 1 && (
                                    <span className="ml-2 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-sans font-bold text-[9.5px]">⚠ Duplicate UTR</span>
                                  )}
                                </p>
                                {u.status !== 'Pending' && (
                                  <p className="text-[10px] text-emerald-700 font-semibold mt-0.5">Verified · Screenshot auto-deleted ✓</p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${u.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : u.status === 'Rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>
                                {u.status === 'Approved' ? 'PAID ✓' : u.status}
                              </span>
                              {u.status === 'Pending' && (
                                <>
                                  <button
                                    disabled={isProcessing}
                                    onClick={async () => {
                                      setIsProcessing(true);
                                      const { error } = await supabase.from('erp_transactions').insert([{
                                        student_id: u.student_id, fee_type: u.fee_type || 'Tuition Fee', amount: Number(u.amount), discount: 0, final_amount: Number(u.amount), paid_amount: Number(u.amount), pending_amount: 0, status: 'Paid',
                                      }]);
                                      if (!error) {
                                        let { error: uErr } = await supabase.from('upi_payments').update({
                                          status: 'Approved', screenshot_data: null, screenshot_url: null, verified_at: new Date().toISOString(),
                                        }).eq('id', u.id);
                                        if (uErr && String(uErr.message || '').toLowerCase().includes('screenshot')) {
                                          await supabase.from('upi_payments').update({ status: 'Approved' }).eq('id', u.id);
                                        }
                                        showToast(`${u.fee_type || 'Fee'} marked PAID & screenshot auto-deleted!`);
                                        await fetchData();
                                      } else showToast(error.message, 'error');
                                      setIsProcessing(false);
                                    }}
                                    className="bg-emerald-700 text-white px-3.5 py-1.5 rounded-full text-xs font-bold disabled:opacity-50"
                                  >Verify &amp; Mark Paid</button>
                                  <button
                                    disabled={isProcessing}
                                    onClick={async () => {
                                      setIsProcessing(true);
                                      let { error: uErr } = await supabase.from('upi_payments').update({
                                        status: 'Rejected', screenshot_data: null, screenshot_url: null, verified_at: new Date().toISOString(),
                                      }).eq('id', u.id);
                                      if (uErr && String(uErr.message || '').toLowerCase().includes('screenshot')) {
                                        await supabase.from('upi_payments').update({ status: 'Rejected' }).eq('id', u.id);
                                      }
                                      showToast('Request rejected & screenshot deleted.');
                                      await fetchData();
                                      setIsProcessing(false);
                                    }}
                                    className="bg-rose-100 text-rose-700 px-3 py-1.5 rounded-full text-xs font-bold"
                                  >Reject</button>
                                </>
                              )}
                            </div>
                          </div>
                          );
                        })}
                      </div>
                      </>
                    )}
                  </div>
                ) : !showOnlyPendingList ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4 space-y-5">
                      <div className="editorial-panel rounded-2xl p-5 space-y-5">
                        <div>
                          <label className="text-[11px] text-[#57564F] block mb-2 font-bold uppercase tracking-wider">1. Select Class</label>
                          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                            {activeClasses.map((c) => (
                              <button
                                key={c}
                                onClick={() => { setErpSelectedClass(c); setErpStudent(null); setErpClassConfig(null); setErpTransactions([]); }}
                                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                                  erpSelectedClass === c ? 'bg-[#162420] text-[#F3F5F7]' : 'bg-[#F6F8FA] text-[#57564F] border border-[#162420]/15'
                                }`}
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] text-[#57564F] block mb-2 font-bold uppercase tracking-wider">2. Select Student</label>
                          <select
                            disabled={!erpSelectedClass}
                            value={erpStudent?.id ? String(erpStudent.id) : ''}
                            onChange={(e) => handleSelectErpStudent(students.find((s) => String(s.id) === String(e.target.value)))}
                            className="input-editorial font-bold disabled:opacity-50"
                          >
                            <option value="">Choose Student...</option>
                            {students
                              .filter((s) => isSameClass(s.student_class, erpSelectedClass) && isStudentActive(s))
                              .map((s) => (
                                <option key={s.id} value={String(s.id)}>
                                  {s.name} (Roll #{s.roll_no})
                                </option>
                              ))}
                          </select>
                        </div>

                        {erpStudent && (
                          <div className="pt-5 border-t border-[#162420]/10 space-y-3">
                            <h5 className="text-xs font-bold text-[#162420] flex items-center gap-1.5">
                              <Settings size={14} className="text-[#0D6E5E]" /> Custom Fee Override
                            </h5>
                            <div>
                              <label className="text-[11px] text-[#57564F] font-semibold block mb-1">Monthly Tuition (₹)</label>
                              <input type="number" value={agreedFees.monthly} onChange={(e) => setAgreedFees({ ...agreedFees, monthly: e.target.value })} className="input-editorial font-bold" />
                            </div>
                            <div>
                              <label className="text-[11px] text-[#57564F] font-semibold block mb-1">Admission Fee (₹)</label>
                              <input type="number" value={agreedFees.admission} onChange={(e) => setAgreedFees({ ...agreedFees, admission: e.target.value })} className="input-editorial font-bold" />
                            </div>
                            <button onClick={saveAgreedFeesToDB} className="btn-outline-forest w-full py-2.5 text-xs">
                              Save Student Fee Profile
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {erpStudent && erpClassConfig && (
                      <div className="lg:col-span-8 space-y-6">
                        <div className="editorial-panel rounded-2xl p-5">
                          <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
                            <h4 className="text-base font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
                              <Calendar size={16} className="text-[#0D6E5E]" /> Fee Status Tracker ({erpClassConfig.academic_year || '2026'})
                            </h4>
                            {(() => {
                              const admFee = Number(agreedFees.admission || 0);
                              const admSettled = erpTransactions.filter((tx) => tx.fee_type === 'Admission Fee').reduce((s, tx) => s + getSettledAmount(tx), 0);
                              const admDue = Math.max(0, admFee - admSettled);
                              const isPaid = admFee > 0 && admDue === 0;
                              return (
                                <span className={`px-3.5 py-1 rounded-full border text-xs font-bold ${
                                  isPaid ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-[#E6F4F1] text-[#0A5A4D] border-[#0D6E5E]/35'
                                }`}>
                                  Admission: {isPaid ? 'PAID' : `DUE ₹${admDue.toLocaleString('en-IN')}`}
                                </span>
                              );
                            })()}
                          </div>

                          {/* Selected Student Clear Due Breakdown */}
                          {(() => {
                            const currentM = new Date().getMonth() + 1;
                            const startM = Number(erpClassConfig.start_month) || 1;
                            const activeM = Math.max(1, currentM - startM + 1);
                            const tuitionExp = Number(agreedFees.monthly || 0) * activeM;
                            const tuitionSet = erpTransactions.filter((tx) => tx.fee_type === 'Tuition Fee').reduce((s, tx) => s + getSettledAmount(tx), 0);
                            const tuitionDueNow = Math.max(0, tuitionExp - tuitionSet);
                            const admSet = erpTransactions.filter((tx) => String(tx.fee_type || '').toLowerCase() === 'admission fee').reduce((s, tx) => s + getSettledAmount(tx), 0);
                            const admDueNow = Math.max(0, Number(agreedFees.admission || 0) - admSet);
                            const otherFeesDueNow = ['Term 1 Exam Fee', 'Term 2 Exam Fee', 'Term 3 Exam Fee', 'Custom Fee'].reduce((sum, head) => {
                              const exp = getExpectedAmountForFee(head, erpClassConfig, Number(agreedFees.monthly || 0), Number(agreedFees.admission || 0));
                              const set = erpTransactions.filter((tx) => String(tx.fee_type || '').toLowerCase() === head.toLowerCase()).reduce((s, tx) => s + getSettledAmount(tx), 0);
                              return sum + Math.max(0, exp - set);
                            }, 0);
                            const studentGrandDue = tuitionDueNow + admDueNow + otherFeesDueNow;
                            return (
                              <div className="grid grid-cols-3 gap-2.5 mb-4">
                                <div className="bg-[#F6F8FA] border border-[#162420]/15 rounded-2xl p-3">
                                  <p className="text-[10px] font-bold uppercase text-[#8A887E]">Tuition Due</p>
                                  <p className="text-base font-sans tracking-tight font-extrabold text-[#162420] tabular-nums">₹{tuitionDueNow.toLocaleString('en-IN')}</p>
                                </div>
                                <div className="bg-[#F6F8FA] border border-[#162420]/15 rounded-2xl p-3">
                                  <p className="text-[10px] font-bold uppercase text-[#8A887E]">Admission Due</p>
                                  <p className="text-base font-sans tracking-tight font-extrabold text-[#162420] tabular-nums">₹{admDueNow.toLocaleString('en-IN')}</p>
                                </div>
                                <div className={`rounded-2xl p-3 border ${studentGrandDue > 0 ? 'bg-[#E6F4F1] border-[#0D6E5E]/35' : 'bg-emerald-50 border-emerald-300'}`}>
                                  <p className="text-[10px] font-bold uppercase text-[#57564F]">Student Total Due</p>
                                  <p className={`text-base font-sans tracking-tight font-extrabold tabular-nums ${studentGrandDue > 0 ? 'text-[#0A5A4D]' : 'text-emerald-800'}`}>
                                    ₹{studentGrandDue.toLocaleString('en-IN')}
                                  </p>
                                </div>
                              </div>
                            );
                          })()}

                          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                            {MONTHS_NAME.map((m, idx) => {
                              const statusObj = getMonthlyStatus(idx);
                              return (
                                <div key={idx} className={`p-2.5 rounded-2xl text-center flex flex-col justify-center items-center h-20 border ${statusObj.bg} ${statusObj.border}`}>
                                  <span className={`text-xs font-bold ${statusObj.text}`}>{m.substring(0, 3)}</span>
                                  <span className={`text-[10px] mt-1 font-bold px-2 py-0.5 rounded-full ${statusObj.badgeBg} ${statusObj.text}`}>
                                    {statusObj.label}
                                  </span>
                                  {statusObj.subText && <span className="text-[9px] mt-0.5 text-[#57564F] font-semibold">{statusObj.subText}</span>}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="editorial-panel rounded-2xl p-6 space-y-5">
                          <h4 className="text-base font-sans tracking-tight font-bold text-[#162420]">Collect Payment</h4>
                          <div className="flex flex-wrap gap-2">
                            {FEE_OPTIONS.map((fee) => {
                              const expFee = getExpectedAmountForFee(fee, erpClassConfig, Number(agreedFees.monthly || 0), Number(agreedFees.admission || 0));
                              const settledFee = erpTransactions.filter((t) => String(t.fee_type || '').toLowerCase() === fee.toLowerCase()).reduce((s, t) => s + getSettledAmount(t), 0);
                              const dueFee = Math.max(0, expFee - settledFee);
                              const isFeePaid = (expFee > 0 && dueFee <= 0) || (settledFee > 0 && dueFee <= 0);
                              const sel = erpSelectedFeeTypes.includes(fee);
                              return (
                                <button
                                  type="button"
                                  key={fee}
                                  onClick={() => toggleFeeType(fee)}
                                  className={`px-4 py-2 rounded-full text-xs font-bold border transition ${
                                    sel
                                      ? 'bg-[#162420] text-[#F3F5F7] border-[#162420]'
                                      : isFeePaid
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                        : 'bg-[#F6F8FA] text-[#57564F] border-[#162420]/15 hover:text-[#162420]'
                                  }`}
                                >
                                  {isFeePaid ? `${fee} · ✓ Paid` : dueFee > 0 ? `${fee} · Due ₹${dueFee}` : fee}
                                </button>
                              );
                            })}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F6F8FA] p-4 rounded-2xl border border-[#162420]/15">
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-[#57564F] font-bold">Total Arrears</span>
                              <p className="text-2xl font-sans tracking-tight font-extrabold text-[#0A5A4D] mt-1 tabular-nums">₹{erpBaseAmount}</p>
                            </div>
                            <div>
                              <label className="text-xs text-[#57564F] font-semibold block mb-1">Discount (₹)</label>
                              <input type="number" value={erpDiscount} onChange={(e) => handleDiscountChange(e.target.value)} className="input-editorial bg-[#FFFFFF] font-bold" />
                            </div>
                          </div>

                          <div>
                            <label className="text-xs text-[#162420] block mb-1.5 font-bold uppercase tracking-wider">
                              Amount Receiving Now (₹)
                            </label>
                            <input
                              type="number"
                              value={erpPaidAmount}
                              onChange={(e) => setErpPaidAmount(e.target.value)}
                              className="input-editorial border-[#162420] text-[#162420] font-sans tracking-tight font-extrabold text-2xl py-3.5 tabular-nums bg-[#FFFFFF]"
                            />
                          </div>

                          <button onClick={handleCreateInvoice} disabled={isProcessing} className="btn-pink w-full py-3.5 text-sm flex justify-center items-center gap-2">
                            {isProcessing ? <Loader2 className="animate-spin" size={18} /> : <CreditCard size={18} />}
                            Generate Official Fee Receipt
                          </button>
                        </div>

                        <div className="editorial-panel rounded-2xl p-6 space-y-4">
                          <h4 className="text-base font-sans tracking-tight font-bold text-[#162420]">Transaction History</h4>
                          {erpTransactions.length > 0 ? (
                            <div className="overflow-x-auto rounded-2xl border border-[#162420]/15">
                              <table className="w-full text-left text-xs min-w-[480px]">
                                <thead className="bg-[#E6F4F1] text-[#162420]">
                                  <tr>
                                    <th className="p-3">Date</th>
                                    <th className="p-3">Particulars</th>
                                    <th className="p-3 text-right">Paid</th>
                                    <th className="p-3 text-right">Balance</th>
                                    <th className="p-3 text-center">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#162420]/10 bg-[#FFFFFF]">
                                    {erpTransactions.map((tx) => (
                                      <tr key={tx.id} className="hover:bg-[#F6F8FA]">
                                        <td className="p-3 text-[#57564F]">{formatDateSafe(tx.created_at)}</td>
                                        <td className="p-3 font-bold text-[#162420]">{tx.fee_type}</td>
                                        <td className="p-3 text-right font-extrabold text-emerald-700 tabular-nums">₹{getPaidAmount(tx)}</td>
                                        <td className="p-3 text-right font-bold text-[#0A5A4D] tabular-nums">{tx.pending_amount > 0 ? `₹${tx.pending_amount}` : '-'}</td>
                                        <td className="p-3 flex justify-center gap-2">
                                          <button onClick={() => viewReceiptFromHistory(tx)} className="bg-[#162420] text-[#F3F5F7] p-1.5 rounded-full">
                                            <Printer size={13} />
                                          </button>
                                          <button onClick={() => setEditingTx({ ...tx, paid_amount: getPaidAmount(tx) })} className="bg-[#E6F4F1] text-[#162420] p-1.5 rounded-full">
                                            <Edit size={13} />
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <p className="text-xs text-[#8A887E] text-center py-6 border border-dashed border-[#162420]/20 rounded-2xl">
                                No transactions recorded yet.
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="editorial-panel rounded-2xl p-6 space-y-4">
                      <div className="flex justify-between items-center">
                        <h4 className="text-base font-sans tracking-tight font-bold text-[#0A5A4D]">Defaulters List</h4>
                        <button onClick={() => setShowOnlyPendingList(false)} className="btn-outline-forest px-4 py-1.5 text-xs">
                          Close List
                        </button>
                      </div>
                      <div className="overflow-x-auto rounded-2xl border border-[#162420]/15">
                        <table className="w-full text-left text-xs min-w-[580px]">
                          <thead className="bg-[#E6F4F1] text-[#162420] uppercase">
                            <tr>
                              <th className="p-3.5">Student</th>
                              <th className="p-3.5">Fee Head</th>
                              <th className="p-3.5 text-right">Due Amount</th>
                              <th className="p-3.5 text-center">Contact</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#162420]/10 text-sm bg-[#FFFFFF]">
                            {[...pendingTransactionsList].sort((a, b) => b.pending_amount - a.pending_amount).map((tx, idx) => (
                              <tr key={tx.id || idx} className="hover:bg-[#F6F8FA]">
                              <td className="p-3.5">
                                <p className="font-bold text-[#162420]">{tx.students?.name}</p>
                                <p className="text-xs text-[#8A887E]">{tx.students?.student_class} · Roll #{tx.students?.roll_no}</p>
                              </td>
                              <td className="p-3.5 text-[#57564F] text-xs font-semibold">{tx.fee_type}</td>
                              <td className="p-3.5 text-right font-extrabold text-[#0A5A4D] tabular-nums">₹{tx.pending_amount}</td>
                              <td className="p-3.5 text-center">
                                <div className="inline-flex items-center gap-2 flex-wrap justify-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setShowOnlyPendingList(false);
                                      setErpSelectedClass(tx.students.student_class);
                                      handleSelectErpStudent(tx.students);
                                    }}
                                    className="btn-pink px-3 py-1.5 text-xs inline-flex items-center gap-1"
                                  >
                                    <CreditCard size={12} /> Collect
                                  </button>
                                  {tx.students?.phone ? (
                                    <>
                                      <a
                                        href={`https://wa.me/${tx.students.phone.replace(/[^0-9]/g, '').length === 10 ? '91' + tx.students.phone.replace(/[^0-9]/g, '') : tx.students.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Dear Parent, gentle reminder that ${tx.fee_type} of ₹${tx.pending_amount} is pending for ${tx.students.name} (${tx.students.student_class}, Roll #${tx.students.roll_no}).${school.upi_id ? ` UPI ID: ${school.upi_id}.` : ''} - ${school.school_name || 'i MS School'}`)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bg-emerald-100 hover:bg-emerald-700 text-emerald-800 hover:text-white px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 transition"
                                      >
                                        <MessageCircle size={12} /> WhatsApp
                                      </a>
                                      <a href={`tel:${tx.students.phone}`} className="btn-forest px-3 py-1.5 text-xs inline-flex items-center gap-1">
                                        <PhoneCall size={12} /> Call
                                      </a>
                                    </>
                                  ) : (
                                    <span className="text-xs text-[#8A887E]">No Phone</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================= EXAM ADMIT CARD TAB ================= */}
            {activeTab === 'admit_card' && (can('mark_entry') || can('idcard')) && (() => {
              const effectiveAdmitClass = admitClass || activeClasses[0] || '';
              const admitClassStudents = students.filter(
                (s) => isSameClass(s.student_class, effectiveAdmitClass) && isStudentActive(s)
              );
              const previewStudent =
                admitClassStudents.find((s) => String(s.id) === String(admitStudent?.id)) ||
                admitClassStudents[0] ||
                null;

              const selectAdmitClass = (cls) => {
                setAdmitClass(cls);
                setAdmitStudent(null);
                const cfg = getClassConfigFor(cls);
                const subs = Array.isArray(cfg?.subjects) ? cfg.subjects : [];
                setAdmitSchedule(subs.map((sub) => ({ subject: sub.name || '', date: '', time: '' })));
              };

              const launchAdmitPrint = (targetStudents) => {
                if (!targetStudents || targetStudents.length === 0) {
                  return showToast('No students available to print Admit Card.', 'error');
                }
                setAdmitCardPrintData({
                  examName: admitExamName || 'Examination',
                  startDate: admitStartDate,
                  timing: admitTiming,
                  venue: admitVenue,
                  schedule: admitSchedule,
                  students: targetStudents,
                });
              };

              return (
                <div className="space-y-6 animate-fade-in">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                      <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink">Exam Admit Cards</h1>
                      <p className="text-xs text-[#57564F] mt-0.5">
                        Generate single or bulk A4 Admit Cards with school logo watermark, student photo, and timetable.
                      </p>
                    </div>
                    {admitClassStudents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => launchAdmitPrint(admitClassStudents)}
                        className="btn-forest px-5 py-2.5 text-xs flex items-center gap-2 shrink-0"
                      >
                        <Printer size={15} className="text-[#0D6E5E]" />
                        Bulk Print {effectiveAdmitClass} ({admitClassStudents.length})
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left Config Form */}
                    <div className="lg:col-span-5 editorial-panel rounded-2xl p-6 space-y-5">
                      <div>
                        <label className="text-[11px] text-[#57564F] block mb-2 font-bold uppercase tracking-wider">
                          1. Select Class
                        </label>
                        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                          {activeClasses.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => selectAdmitClass(c)}
                              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                                isSameClass(effectiveAdmitClass, c)
                                  ? 'bg-[#162420] text-[#F3F5F7]'
                                  : 'bg-[#F6F8FA] text-[#57564F] border border-[#162420]/15'
                              }`}
                            >
                              {c}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-3">
                        <label className="text-[11px] text-[#57564F] block font-bold uppercase tracking-wider">
                          2. Examination Details
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {['Term 1 Exam 2026', 'Term 2 Exam 2026', 'Annual Examination 2026'].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setAdmitExamName(preset)}
                              className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                                admitExamName === preset
                                  ? 'bg-[#0D6E5E] text-white'
                                  : 'bg-[#E6F4F1] text-[#57564F] hover:text-[#162420]'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={admitExamName}
                          onChange={(e) => setAdmitExamName(e.target.value)}
                          placeholder="Examination Title"
                          className="input-editorial font-bold"
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] text-[#57564F] font-semibold block mb-1">Start Date</label>
                            <input
                              type="date"
                              value={admitStartDate}
                              onChange={(e) => setAdmitStartDate(e.target.value)}
                              className="input-editorial text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-[#57564F] font-semibold block mb-1">Exam Timing</label>
                            <input
                              type="text"
                              value={admitTiming}
                              onChange={(e) => setAdmitTiming(e.target.value)}
                              placeholder="10:30 AM - 01:30 PM"
                              className="input-editorial text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] text-[#57564F] font-semibold block mb-1">Venue / Exam Hall</label>
                          <input
                            type="text"
                            value={admitVenue}
                            onChange={(e) => setAdmitVenue(e.target.value)}
                            placeholder="Main School Campus"
                            className="input-editorial text-xs"
                          />
                        </div>
                      </div>

                      {/* Optional Subject Timetable */}
                      <div className="pt-3 border-t border-[#162420]/10 space-y-2">
                        <div className="flex justify-between items-center">
                          <label className="text-[11px] text-[#57564F] font-bold uppercase tracking-wider">
                            3. Subject Schedule (Optional)
                          </label>
                          <button
                            type="button"
                            onClick={() => setAdmitSchedule([...admitSchedule, { subject: '', date: '', time: '' }])}
                            className="text-[11px] font-bold text-[#0D6E5E] hover:underline"
                          >
                            + Add Row
                          </button>
                        </div>
                        {admitSchedule.map((slot, idx) => (
                          <div key={idx} className="flex gap-1.5 items-center">
                            <input
                              type="text"
                              placeholder="Subject"
                              value={slot.subject}
                              onChange={(e) => {
                                const next = [...admitSchedule];
                                next[idx] = { ...next[idx], subject: e.target.value };
                                setAdmitSchedule(next);
                              }}
                              className="input-editorial flex-1 text-xs py-1.5 px-2.5"
                            />
                            <input
                              type="text"
                              placeholder="DD/MM"
                              value={slot.date}
                              onChange={(e) => {
                                const next = [...admitSchedule];
                                next[idx] = { ...next[idx], date: e.target.value };
                                setAdmitSchedule(next);
                              }}
                              className="input-editorial w-20 text-xs py-1.5 px-2"
                            />
                            <input
                              type="text"
                              placeholder="Time"
                              value={slot.time}
                              onChange={(e) => {
                                const next = [...admitSchedule];
                                next[idx] = { ...next[idx], time: e.target.value };
                                setAdmitSchedule(next);
                              }}
                              className="input-editorial w-20 text-xs py-1.5 px-2"
                            />
                            <button
                              type="button"
                              onClick={() => setAdmitSchedule(admitSchedule.filter((_, i) => i !== idx))}
                              className="bg-rose-100 text-rose-700 p-1.5 rounded-full shrink-0"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div>
                        <label className="text-[11px] text-[#57564F] block mb-2 font-bold uppercase tracking-wider">
                          4. Select Student for Preview
                        </label>
                        <select
                          value={previewStudent?.id ? String(previewStudent.id) : ''}
                          onChange={(e) =>
                            setAdmitStudent(admitClassStudents.find((s) => String(s.id) === String(e.target.value)) || null)
                          }
                          className="input-editorial font-bold"
                        >
                          {admitClassStudents.length === 0 && <option value="">No students in this class</option>}
                          {admitClassStudents.map((s) => (
                            <option key={s.id} value={String(s.id)}>
                              {s.name} (Roll #{s.roll_no})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Right Live Preview */}
                    <div className="lg:col-span-7 editorial-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
                      {previewStudent ? (
                        <>
                          <div className="keep-light relative overflow-hidden bg-white text-slate-900 rounded-2xl border-2 border-[#162420] shadow-md">
                            {school.logo_url && (
                              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                                <img
                                  src={normalizeImageUrl(school.logo_url, 600)}
                                  referrerPolicy="no-referrer"
                                  onError={handleImgError(school.logo_url, false)}
                                  alt=""
                                  aria-hidden="true"
                                  className="w-44 h-44 object-contain opacity-[0.08] select-none"
                                />
                              </div>
                            )}

                            <div className="relative z-10 bg-[#F3F5F7] border-b-2 border-[#0D6E5E] px-4 py-3 flex items-center gap-3">
                              {school.logo_url ? (
                                <img
                                  src={normalizeImageUrl(school.logo_url, 400)}
                                  referrerPolicy="no-referrer"
                                  onError={handleImgError(school.logo_url, false)}
                                  alt="Logo"
                                  className="w-11 h-11 rounded-xl bg-white p-1 object-contain border border-[#162420]/15 shrink-0"
                                />
                              ) : (
                                <div className="w-11 h-11 rounded-xl bg-[#162420] text-[#F3F5F7] flex items-center justify-center shrink-0">
                                  <School size={22} />
                                </div>
                              )}
                              <div className="flex-1 text-center pr-8">
                                <h4 className="font-sans tracking-tight font-extrabold text-sm uppercase text-[#162420]">
                                  {school.school_name || 'i MS SCHOOL'}
                                </h4>
                                <p className="text-[10px] text-[#57564F] truncate">{school.address || ''}</p>
                                <span className="inline-block mt-1 bg-[#162420] text-[#F3F5F7] px-3 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider">
                                  ADMIT CARD — {admitExamName || 'EXAMINATION'}
                                </span>
                              </div>
                            </div>

                            <div className="relative z-10 p-4 space-y-3">
                              <div className="flex gap-3 items-start">
                                <div className="flex-1 grid grid-cols-2 gap-1.5 bg-[#F6F8FA]/90 border border-[#162420]/15 rounded-xl p-3 text-xs">
                                  <p className="col-span-2 font-bold text-[#162420] text-sm">{previewStudent.name}</p>
                                  <p><span className="text-slate-500">Class:</span> <strong>{previewStudent.student_class}</strong></p>
                                  <p><span className="text-slate-500">Roll:</span> <strong className="text-[#0A5A4D]">#{previewStudent.roll_no}</strong></p>
                                  <p><span className="text-slate-500">ID:</span> <strong className="font-mono">{previewStudent.unique_id || 'N/A'}</strong></p>
                                  <p><span className="text-slate-500">DOB:</span> <strong>{previewStudent.dob || 'N/A'}</strong></p>
                                  <p className="col-span-2 text-[11px]"><span className="text-slate-500">Father:</span> <strong>{previewStudent.father_name || 'N/A'}</strong></p>
                                  <p className="col-span-2 pt-1 border-t border-[#162420]/10 text-[10px] font-bold text-[#162420]">
                                    {admitStartDate ? `Start: ${admitStartDate}` : ''}
                                    {admitTiming ? ` · ${admitTiming}` : ''}
                                    {admitVenue ? ` · ${admitVenue}` : ''}
                                  </p>
                                </div>
                                <div className="w-20 h-24 rounded-xl border-2 border-[#162420] bg-[#F6F8FA] overflow-hidden shrink-0">
                                  <img
                                    src={getPhotoSrc(previewStudent.photo_url, 400)}
                                    referrerPolicy="no-referrer"
                                    onError={handleImgError(previewStudent.photo_url)}
                                    alt={previewStudent.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              </div>

                              <div className="flex justify-between items-end pt-6 text-[10px] font-bold text-slate-700">
                                <span className="border-t border-slate-500 pt-1 px-2">Candidate</span>
                                <span className="border-t border-slate-500 pt-1 px-2">Exam Controller</span>
                                <span className="border-t border-slate-500 pt-1 px-2">Principal</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              onClick={() => launchAdmitPrint([previewStudent])}
                              className="btn-pink flex-1 py-3 px-5 text-xs flex items-center justify-center gap-2"
                            >
                              <Printer size={15} /> Print Student Admit Card PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => launchAdmitPrint(admitClassStudents)}
                              className="btn-forest flex-1 py-3 px-5 text-xs flex items-center justify-center gap-2"
                            >
                              <Printer size={15} className="text-[#0D6E5E]" /> Bulk Print Class ({admitClassStudents.length})
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center p-12 text-center text-[#8A887E] border border-dashed border-[#162420]/20 rounded-2xl empty-breathe-box">
                          <FileText size={28} className="mb-2 text-[#0D6E5E] empty-float-icon" />
                          <p className="text-xs font-semibold">Select a class with active students to preview Admit Cards.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* ================= PVC ID CARD TAB ================= */}
            {activeTab === 'idcard' && can('idcard') && (
              <div className="space-y-6 tab-content-in">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink">PVC ID Cards <span className="text-sm font-medium text-ink-muted">(ISO CR80 · 6 Templates)</span></h1>
                    <p className="text-xs text-ink-muted mt-0.5">Choose your school&apos;s signature card style — applies to single &amp; bulk 9/A4 prints.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {idSelectedClass && (
                      <button
                        type="button"
                        onClick={() => setBulkIdData({ type: 'students', items: students.filter((s) => isSameClass(s.student_class, idSelectedClass) && isStudentActive(s)) })}
                        className="btn-forest px-4 py-2 text-xs flex items-center gap-1.5"
                      >
                        <Printer size={14} className="text-teal-300" /> Bulk Print {idSelectedClass} (9/A4)
                      </button>
                    )}
                    {staffList.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setBulkIdData({ type: 'staff', items: staffList.filter((s) => !s.status || String(s.status).toLowerCase() === 'active') })}
                        className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"
                      >
                        <Briefcase size={14} className="text-accent" /> Print All Staff ID Cards (9/A4)
                      </button>
                    )}
                  </div>
                </div>

                <div className="editorial-panel rounded-2xl p-6 space-y-6">
                  {/* School-Wise Template Picker */}
                  <div className="space-y-2 pb-4 border-b border-line-subtle">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] text-ink-secondary font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Palette size={13} className="text-accent" /> Choose School ID Card Template
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await saveSchoolTemplateSettings(templateSettings, devConfig.client_code || school.client_code || '');
                          setTemplateSettings(res.settings);
                          showToast('ID Card template saved as school default!');
                        }}
                        className="btn-outline-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                      >
                        <Save size={12} /> Save School Default
                      </button>
                    </div>
                    <IdCardTemplatePicker
                      value={templateSettings.id_card_template}
                      onChange={(id) => setTemplateSettings((prev) => ({ ...prev, id_card_template: id }))}
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-ink-secondary block mb-2 font-bold uppercase tracking-wider">1. Select Class</label>
                    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                      {activeClasses.map((c) => (
                        <button
                          key={c}
                          onClick={() => { setIdSelectedClass(c); setSelectedIdStudent(null); }}
                          className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                            idSelectedClass === c ? 'bg-[#0E1F1C] text-white shadow-sm' : 'bg-surface-muted text-ink-secondary border border-line-subtle hover:text-ink'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-ink-secondary block mb-2 font-bold uppercase tracking-wider">2. Select Student</label>
                    <select
                      disabled={!idSelectedClass}
                      value={selectedIdStudent?.id ? String(selectedIdStudent.id) : ''}
                      onChange={(e) => setSelectedIdStudent(students.find((s) => String(s.id) === String(e.target.value)))}
                      className="input-editorial font-bold max-w-md disabled:opacity-50"
                    >
                      <option value="">Choose Student...</option>
                      {students
                        .filter((s) => isSameClass(s.student_class, idSelectedClass) && isStudentActive(s))
                        .map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.name} (Roll #{s.roll_no})
                          </option>
                        ))}
                    </select>
                  </div>

                  {selectedIdStudent && (
                    <div className="pt-6 border-t border-line-subtle flex flex-col md:flex-row gap-8 items-center md:items-start">
                      <div className="flex flex-col items-center gap-3 shrink-0">
                        <div className={`id-flip-scene ${idPreviewFlip ? 'is-flipped' : ''}`}>
                          <div className="id-flip-inner">
                            <div className="id-flip-face">
                              <IdCardFront
                                school={school}
                                item={selectedIdStudent}
                                type="student"
                                templateId={templateSettings.id_card_template}
                                portalUrl={portalUrl}
                                session={templateSettings.academic_session}
                                motto={templateSettings.school_motto}
                                principalLabel={templateSettings.principal_label}
                                showSlotGuide
                              />
                            </div>
                            <div className="id-flip-face id-flip-back">
                              <IdCardBack
                                school={school}
                                item={selectedIdStudent}
                                templateId={templateSettings.id_card_template}
                                portalUrl={portalUrl}
                                session={templateSettings.academic_session}
                              />
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIdPreviewFlip(!idPreviewFlip)}
                          className="btn-outline-forest px-3.5 py-1.5 text-[11px] inline-flex items-center gap-1.5"
                        >
                          <RefreshCw size={12} /> {idPreviewFlip ? 'Show Front Side' : 'Flip to Back Side'}
                        </button>
                      </div>

                      <div className="space-y-4">
                        <h4 className="font-sans tracking-tight text-xl font-bold text-ink">ISO CR80 Print-Ready Layout</h4>
                        <p className="text-xs text-ink-secondary max-w-sm leading-relaxed">
                          Calibrated to exact 54 × 85.6 mm standard PVC card dimensions with ink-smart white body, QR portal verification, Code-128 attendance barcode, lanyard slot guide, blood group badge &amp; return back card.
                        </p>
                        <div className="flex flex-wrap gap-2.5">
                          <button onClick={() => setPrintIdCard(true)} className="btn-primary px-6 py-3 text-xs flex items-center gap-2">
                            <Printer size={16} /> Launch Print Preview
                          </button>
                          <button onClick={() => setActiveTab('templates')} className="btn-outline-forest px-4 py-3 text-xs flex items-center gap-1.5">
                            <Palette size={15} /> Open Template Studio
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ================= SCHOOL-WISE TEMPLATE STUDIO ================= */}
            {activeTab === 'templates' && can('idcard') && (
              <TemplateStudioPanel
                school={school}
                portalUrl={portalUrl}
                templateSettings={templateSettings}
                onSettingsChange={setTemplateSettings}
                clientCode={devConfig.client_code || school.client_code || ''}
                showToast={showToast}
              />
            )}

            {/* ================= ACADEMIC CALENDAR & HOLIDAYS ================= */}
            {activeTab === 'calendar' && (
              <AcademicCalendarPanel school={school} showToast={showToast} />
            )}

            {/* ================= VISITOR & GATE PASS LOG ================= */}
            {activeTab === 'visitors' && (
              <VisitorGatePassPanel school={school} showToast={showToast} />
            )}

            {/* ================= LIBRARY CATALOG & CIRCULATION ================= */}
            {activeTab === 'library' && (
              <LibraryManagerPanel school={school} students={activeStudentsList} showToast={showToast} />
            )}

            {/* ================= CLASSROOM TOOLS (HOMEWORK & TIMETABLE) ================= */}
            {activeTab === 'classroom' && (can('attendance') || can('mark_entry')) && (
              <HomeworkTimetablePanel
                school={school}
                classList={activeClasses.length > 0 ? activeClasses : classList}
                teacherName={teacherSession?.name || 'Administrator'}
                showToast={showToast}
              />
            )}

            {/* ================= ACCOUNTS & STAFF PAYROLL ================= */}
            {activeTab === 'accounts' && can('erp') && (
              <AccountsPayrollPanel
                school={school}
                totalFeeIncome={totalCollectedRevenue}
                staffList={staffList}
                showToast={showToast}
              />
            )}

            {/* ================= SCHOOL PROFILE TAB (EDITABLE ONLY IF OWNER ENABLES profile_edit) ================= */}
            {can('profile') && activeTab === 'profile' && (
              <div className="space-y-6 animate-fade-in pb-10">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink">School Profile</h1>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {canEditSchoolProfile
                        ? 'Profile editing is enabled for your school. License & UPI ID remain protected by your software provider.'
                        : 'Official registration & technical settings are managed by your software provider.'}
                    </p>
                  </div>
                  {canEditSchoolProfile ? (
                    <button
                      type="button"
                      onClick={() => setEditSchool(!editSchool)}
                      className="btn-outline-forest px-5 py-2 text-xs flex items-center gap-1.5"
                    >
                      {editSchool ? <><X size={15} /> Cancel</> : <><Edit size={15} /> Edit Profile</>}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface border border-line-subtle text-xs font-semibold text-ink-secondary">
                      <Lock size={13} className="text-accent" /> Read-Only · Managed by Provider
                    </span>
                  )}
                </div>

                {editSchool && canEditSchoolProfile ? (
                  <div className="editorial-panel rounded-2xl p-6 sm:p-8">
                    <form onSubmit={handleUpdateSchool} className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">School Name *</label>
                          <input type="text" value={school.school_name || ''} onChange={(e) => setSchool({ ...school, school_name: e.target.value })} className="input-editorial font-bold" required />
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Established Year</label>
                          <input type="text" value={school.estd_year || ''} onChange={(e) => setSchool({ ...school, estd_year: e.target.value })} className="input-editorial" />
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold mb-1 flex items-center justify-between">
                            <span>Logo URL (Google Drive / Direct)</span>
                            {isGoogleDriveUrl(school.logo_url) && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Drive Ready</span>
                            )}
                          </label>
                          <div className="flex gap-2 items-center">
                            <input
                              type="text"
                              placeholder="Paste Google Drive share link..."
                              value={school.logo_url || ''}
                              onChange={(e) => setSchool({ ...school, logo_url: e.target.value })}
                              className="input-editorial flex-1"
                            />
                            {school.logo_url && (
                              <img
                                src={normalizeImageUrl(school.logo_url, 400)}
                                referrerPolicy="no-referrer"
                                onError={handleImgError(school.logo_url, false)}
                                alt="Logo preview"
                                className="w-10 h-10 rounded-xl object-contain bg-white p-1 border border-line-subtle shrink-0"
                              />
                            )}
                          </div>
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold mb-1 flex items-center justify-between">
                            <span>Cover Banner URL (Google Drive / Direct)</span>
                            {isGoogleDriveUrl(school.cover_url) && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Drive Ready</span>
                            )}
                          </label>
                          <div className="flex gap-2 items-center">
                            <input
                              type="text"
                              placeholder="Paste Google Drive share link..."
                              value={school.cover_url || ''}
                              onChange={(e) => setSchool({ ...school, cover_url: e.target.value })}
                              className="input-editorial flex-1"
                            />
                            {school.cover_url && (
                              <img
                                src={normalizeImageUrl(school.cover_url, 600)}
                                referrerPolicy="no-referrer"
                                onError={handleImgError(school.cover_url, false)}
                                alt="Banner preview"
                                className="w-14 h-10 rounded-xl object-cover border border-line-subtle shrink-0"
                              />
                            )}
                          </div>
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Govt. Registration No</label>
                          <input type="text" value={school.reg_no || ''} onChange={(e) => setSchool({ ...school, reg_no: e.target.value })} className="input-editorial" />
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Education Board</label>
                          <input type="text" value={school.board || ''} onChange={(e) => setSchool({ ...school, board: e.target.value })} placeholder="e.g. WBBSE / CBSE" className="input-editorial" />
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Medium</label>
                          <select value={school.medium || ''} onChange={(e) => setSchool({ ...school, medium: e.target.value })} className="input-editorial">
                            <option value="">Select Medium</option>
                            <option value="Bengali">Bengali</option>
                            <option value="English">English</option>
                            <option value="Hindi">Hindi</option>
                            <option value="Arabic">Arabic</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Principal / Headmaster</label>
                          <input type="text" value={school.principal_name || ''} onChange={(e) => setSchool({ ...school, principal_name: e.target.value })} className="input-editorial" />
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Primary Phone</label>
                          <input type="text" value={school.phone || ''} onChange={(e) => setSchool({ ...school, phone: e.target.value })} className="input-editorial font-mono" />
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Alternate / WhatsApp</label>
                          <input type="text" value={school.alternate_phone || ''} onChange={(e) => setSchool({ ...school, alternate_phone: e.target.value })} className="input-editorial font-mono" />
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Official Email</label>
                          <input type="email" value={school.email || ''} onChange={(e) => setSchool({ ...school, email: e.target.value })} className="input-editorial" />
                        </div>
                        <div>
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Website URL</label>
                          <input type="url" value={school.website || ''} onChange={(e) => setSchool({ ...school, website: e.target.value })} className="input-editorial" />
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-xs text-ink-secondary font-semibold mb-1 flex items-center gap-1.5">
                            <Lock size={12} className="text-accent" /> School UPI ID (Managed by Software Provider)
                          </label>
                          <input type="text" value={school.upi_id || ''} readOnly disabled className="input-editorial font-mono opacity-70 cursor-not-allowed" />
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-xs text-ink-secondary font-semibold block mb-1">Full Postal Address</label>
                          <textarea rows={3} value={school.address || ''} onChange={(e) => setSchool({ ...school, address: e.target.value })} className="input-editorial resize-none" />
                        </div>
                      </div>
                      <button type="submit" disabled={isProcessing} className="btn-primary w-full py-3.5 text-sm flex justify-center items-center gap-2">
                        {isProcessing ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
                        Save School Profile
                      </button>
                    </form>
                  </div>
                ) : (

                <div className="editorial-panel rounded-2xl overflow-hidden">
                  <div className="h-44 w-full bg-[#0E1F1C] relative overflow-hidden">
                    {school.cover_url ? (
                      <img
                        src={normalizeImageUrl(school.cover_url, 1600)}
                        referrerPolicy="no-referrer"
                        onError={handleImgError(school.cover_url, false)}
                        alt="School Cover"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0E1F1C] via-[#13322C] to-[#0D6E5E]/80" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0E1F1C]/85 via-[#0E1F1C]/30 to-transparent" />
                    <span className="absolute top-4 right-4 bg-[#0D6E5E] text-white px-3 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 shadow-sm border border-teal-400/25">
                      <BadgeCheck size={13} /> Verified Campus
                    </span>
                  </div>

                  <div className="px-6 sm:px-8 pb-6 -mt-14 relative flex flex-col sm:flex-row gap-5 items-center sm:items-end border-b border-line-subtle">
                    <div className="w-28 h-28 rounded-3xl border-4 border-surface bg-[#0E1F1C] shadow-elevated flex items-center justify-center overflow-hidden shrink-0">
                      {school.logo_url ? <img src={normalizeImageUrl(school.logo_url, 600)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="Logo" className="w-full h-full object-contain bg-white p-1" /> : <School className="text-[#F3F5F7]" size={44} />}
                    </div>
                    <div className="text-center sm:text-left pb-1 flex-1 min-w-0">
                      <h2 className="text-2xl font-sans tracking-tight font-extrabold text-ink truncate">{school.school_name || 'School Name Not Set'}</h2>
                      <p className="text-xs text-ink-secondary mt-1 flex items-center justify-center sm:justify-start gap-1">
                        <MapPin size={13} className="text-accent shrink-0" /> {school.address || 'Address not configured'}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-accent-soft text-accent-text font-mono shrink-0">
                      {devConfig.client_code || school.client_code || 'IMS-SCH-001'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 p-6 sm:p-8">
                    <div className="bg-surface-muted border border-line-subtle p-5 rounded-2xl space-y-3.5 text-xs">
                      <h4 className="uppercase tracking-widest font-bold text-ink-muted border-b border-line-subtle pb-2">Contact</h4>
                      <p className="flex items-center gap-2.5 text-ink"><PhoneCall size={15} className="text-accent" /> <strong>{school.phone || 'N/A'}</strong></p>
                      <p className="flex items-center gap-2.5 text-ink-secondary"><Phone size={15} className="text-ink-muted" /> <span>{school.alternate_phone || 'N/A'}</span></p>
                      <p className="flex items-center gap-2.5 text-ink-secondary"><Mail size={15} className="text-accent" /> <span>{school.email || 'N/A'}</span></p>
                      <p className="flex items-center gap-2.5 text-ink-secondary"><Globe size={15} className="text-ink-muted" /> <span>{school.website || 'N/A'}</span></p>
                      <p className="flex items-center gap-2.5 text-ink"><Key size={15} className="text-accent" /> <span className="font-mono font-bold">{school.upi_id || 'UPI ID not set'}</span></p>
                    </div>

                    <div className="bg-surface-muted border border-line-subtle p-5 rounded-2xl space-y-3.5 text-xs">
                      <h4 className="uppercase tracking-widest font-bold text-ink-muted border-b border-line-subtle pb-2">Academic &amp; Registration</h4>
                      <p className="flex items-center gap-2.5 text-ink"><FileText size={15} className="text-accent" /> Reg: <strong>{school.reg_no || 'N/A'}</strong></p>
                      <p className="flex items-center gap-2.5 text-ink"><BookOpen size={15} className="text-ink-muted" /> Board: <strong>{school.board || 'N/A'}</strong></p>
                      <p className="flex items-center gap-2.5 text-ink"><Globe size={15} className="text-accent" /> Medium: <strong>{school.medium || 'N/A'}</strong></p>
                      <p className="flex items-center gap-2.5 text-ink"><Calendar size={15} className="text-ink-muted" /> Estd: <strong>{school.estd_year || 'N/A'}</strong></p>
                      <p className="flex items-center gap-2.5 text-ink"><UserCheck size={15} className="text-accent" /> Principal: <strong>{school.principal_name || 'N/A'}</strong></p>
                    </div>

                    <div className="forest-panel p-5 rounded-2xl flex flex-col justify-between text-xs">
                      <div className="space-y-2.5">
                        <h4 className="uppercase tracking-widest font-bold text-slate-300/75 border-b border-white/15 pb-2">Software License</h4>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-300/80">Plan</span>
                          <span className="font-bold text-teal-300">{devConfig.license_plan || 'Pro'}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-300/80">Status</span>
                          <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200">
                            {effectiveLicenseStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-300/80">Valid Until</span>
                          <span className="font-mono text-white">{devConfig.license_expiry || 'Perpetual'}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-300/80">Active Modules</span>
                          <span className="font-bold text-white">
                            {DEVELOPER_MODULE_CATALOG.filter((m) => isModuleLicensed(devConfig, m.key)).length} / {DEVELOPER_MODULE_CATALOG.length}
                          </span>
                        </div>
                      </div>
                      <div className="mt-4 p-3.5 rounded-xl bg-white/[0.06] border border-white/10">
                        <p className="text-[10px] uppercase font-bold text-teal-300">Campus Snapshot</p>
                        <p className="text-slate-200 mt-1">Active Students: <strong className="text-white">{activeStudentsList.length}</strong></p>
                        <p className="text-slate-200 mt-0.5">Active Classes: <strong className="text-white">{activeClasses.length}</strong></p>
                      </div>
                    </div>
                  </div>
                </div>
                )}

                {/* Technical Support Card */}
                <div className="editorial-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="p-2.5 rounded-xl bg-accent-soft text-accent shrink-0">
                      <LifeBuoy size={18} />
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-ink">
                        {canEditSchoolProfile
                          ? 'Need to Update UPI ID, Client Code, or Licensed Modules?'
                          : 'Need to Update School Details, UPI ID, or Modules?'}
                      </h4>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {canEditSchoolProfile ? (
                          <>
                            School Profile editing is enabled for your campus; UPI ID, license settings &amp; modules remain managed by{' '}
                            <strong className="text-ink">{devConfig.dev_support_name || 'your Software Provider'}</strong>.
                          </>
                        ) : (
                          <>
                            For data safety &amp; license integrity, technical configuration and school registration can only be modified by{' '}
                            <strong className="text-ink">{devConfig.dev_support_name || 'your Software Provider'}</strong>.
                          </>
                        )}
                      </p>
                      {devConfig.license_note && (
                        <p className="text-[11px] text-accent font-medium mt-1">{devConfig.license_note}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {devConfig.dev_support_phone && (
                      <a
                        href={`tel:${devConfig.dev_support_phone}`}
                        className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"
                      >
                        <PhoneCall size={13} /> Call Support
                      </a>
                    )}
                    {devConfig.dev_support_email && (
                      <a
                        href={`mailto:${devConfig.dev_support_email}`}
                        className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"
                      >
                        <Mail size={13} /> Email
                      </a>
                    )}
                    <Link
                      href="/activate"
                      className="btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
                    >
                      <KeyRound size={13} /> Activate / Renew Key
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* Dedicated Mobile Bottom Navigation Bar (Permission-aware + Sliding Cream Pill + Icon Bounce) */}
          {isMobileView && (() => {
            const quickTabs = [
              { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
              can('students') ? { id: 'students', label: 'Students', icon: Users } : null,
              can('attendance') ? { id: 'attendance', label: 'Attend', icon: CalendarCheck } : null,
              can('erp')
                ? { id: 'erp', label: 'Fees', icon: DollarSign }
                : can('idcard')
                  ? { id: 'idcard', label: 'ID Card', icon: CreditCard }
                  : null,
            ].filter(Boolean).slice(0, 4);

            const totalSlots = quickTabs.length + 1;
            const foundIdx = quickTabs.findIndex((t) => t.id === activeTab);
            const isMoreActive = foundIdx === -1;
            const pillIndex = isMoreActive ? quickTabs.length : foundIdx;

            return (
              <nav className="fixed bottom-0 left-0 right-0 z-30 bg-[#0E1F1C] text-slate-100 border-t border-white/10 px-2 py-2 shadow-2xl">
                <div className="max-w-[440px] mx-auto relative flex items-center">
                  {/* Smooth GPU-accelerated sliding active pill */}
                  <span
                    aria-hidden="true"
                    className="bottom-nav-pill absolute top-0 bottom-0 left-0 rounded-2xl bg-[#F3F5F7] shadow-sm pointer-events-none"
                    style={{
                      width: `${100 / totalSlots}%`,
                      transform: `translate3d(${pillIndex * 100}%, 0, 0)`,
                    }}
                  />

                  {quickTabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-active={active ? 'true' : 'false'}
                        onClick={() => handleNavClick(tab.id)}
                        className={`relative z-10 flex-1 flex flex-col items-center justify-center py-1.5 rounded-2xl transition-colors duration-200 active:scale-[0.94] ${
                          active ? 'text-[#162420] font-bold' : 'text-[#F3F5F7]/75 hover:text-white'
                        }`}
                      >
                        <span key={active ? `${tab.id}-on` : `${tab.id}-off`} className={active ? 'nav-icon-bounce inline-flex' : 'inline-flex'}>
                          <Icon size={17} className={active ? 'text-[#0D6E5E]' : ''} />
                        </span>
                        <span className="text-[10px] mt-0.5 leading-none">{tab.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    data-active={isMoreActive ? 'true' : 'false'}
                    onClick={() => setIsMobileMenuOpen(true)}
                    className={`relative z-10 flex-1 flex flex-col items-center justify-center py-1.5 rounded-2xl transition-colors duration-200 active:scale-[0.94] ${
                      isMoreActive ? 'text-[#162420] font-bold' : 'text-[#F3F5F7]/75 hover:text-white'
                    }`}
                  >
                    <span key={isMoreActive ? 'more-on' : 'more-off'} className={isMoreActive ? 'nav-icon-bounce inline-flex' : 'inline-flex'}>
                      <Menu size={17} className={isMoreActive ? 'text-[#0D6E5E]' : ''} />
                    </span>
                    <span className="text-[10px] mt-0.5 leading-none">More</span>
                  </button>
                </div>
              </nav>
            );
          })()}
        </div>
      </div>
    </>
  );
}
