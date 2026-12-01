'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Users, CreditCard, FileSpreadsheet, UserCheck, Key, LogOut,
  Plus, School, Search, ArrowUpCircle, DollarSign, Settings, Trash2, Edit, Save,
  X, BookOpen, Phone, MapPin, Printer, AlertCircle, PhoneCall,
  Calendar, Mail, Globe, Building, FileText, BadgeCheck, Loader2, CheckCircle,
  GraduationCap, FileOutput, File, CalendarCheck, Briefcase, UploadCloud, Download,
  Lock, Megaphone, Barcode, CheckCheck, MessageCircle, AlertTriangle, PieChart,
  Sun, Coffee, BookMarked, ShieldAlert, Menu, Image as ImageIcon, Eye, EyeOff,
} from 'lucide-react';
import LiveClock from '../components/LiveClock';
import DashboardCharts from '../components/DashboardCharts';
import PrintModals from '../components/PrintModals';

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
  const [portalUrl, setPortalUrl] = useState('https://eduadmin.vercel.app');

  const [activeTab, setActiveTab] = useState('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const [students, setStudents] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAdmissionModalOpen, setIsAdmissionModalOpen] = useState(false);
  const fileInputRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3200);
  };

  const [school, setSchool] = useState({
    school_name: '', address: '', phone: '', email: '', logo_url: '', cover_url: '',
    estd_year: '', reg_no: '', principal_name: '', website: '', alternate_phone: '', board: '', medium: '',
  });
  const [editSchool, setEditSchool] = useState(false);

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

  // Memoized active classes (prevents unnecessary useEffect loops)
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
  const [staffData, setStaffData] = useState({
    id: null, name: '', role: 'Teacher', phone: '', password: '', salary: 0, status: 'Active',
  });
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

  // Status / TC / ID Card Modals
  const [statusModalStudent, setStatusModalStudent] = useState(null);
  const [statusAction, setStatusAction] = useState('Transferred');
  const [statusReason, setStatusReason] = useState('Relocation');
  const [tcPrintData, setTcPrintData] = useState(null);

  const [idSelectedClass, setIdSelectedClass] = useState('');
  const [selectedIdStudent, setSelectedIdStudent] = useState(null);
  const [printIdCard, setPrintIdCard] = useState(false);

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
    if (typeof window !== 'undefined') setPortalUrl(window.location.origin);
    const checkAuth = async () => {
      const { data: { session: adminSession } } = await supabase.auth.getSession();
      const localTeacher = typeof window !== 'undefined' ? localStorage.getItem('teacher_session') : null;
      const localStudent = typeof window !== 'undefined' ? localStorage.getItem('student_session') : null;

      if (adminSession) {
        setSession(adminSession);
        fetchSchoolDetails();
        loadClassConfigs();
        fetchData();
        fetchStaff();
        fetchNotices();
      } else if (localTeacher) {
        try {
          const teacher = JSON.parse(localTeacher);
          setTeacherSession(teacher);
          fetchSchoolDetails();
          loadClassConfigs();
          fetchData();
          fetchNotices();
        } catch {
          localStorage.removeItem('teacher_session');
          router.push('/login');
        }
      } else if (localStudent) {
        try {
          const student = JSON.parse(localStudent);
          setStudentSession(student);
          fetchSchoolDetails();
          loadClassConfigs();
          fetchNotices();
          fetchStudentSpecificData(student.id);
        } catch {
          localStorage.removeItem('student_session');
          router.push('/login');
        }
      } else {
        router.push('/login');
      }
    };
    checkAuth();
  }, [router]);

  useEffect(() => {
    if (activeClasses.length > 0 && !activeClasses.some((c) => isSameClass(c, attendanceClass))) {
      setAttendanceClass(activeClasses[0]);
    }
  }, [activeClasses, attendanceClass]);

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
    const [{ data: stData }, { data: txData }] = await Promise.all([
      supabase.from('students').select('*').order('student_class', { ascending: true }).order('roll_no', { ascending: true }),
      supabase.from('erp_transactions').select('*, students(name, roll_no, student_class, phone, status)').order('created_at', { ascending: false }),
    ]);
    setStudents(stData || []);
    setAllErpTransactions(txData || []);
    setLoading(false);
  };

  const fetchStaff = async () => {
    const { data } = await supabase.from('staff').select('*').order('id', { ascending: true });
    if (data) setStaffList(data);
  };

  const fetchNotices = async () => {
    const { data } = await supabase.from('notices').select('*').order('created_at', { ascending: false });
    if (data) setNotices(data);
  };

  const fetchSchoolDetails = async () => {
    const { data } = await supabase.from('school_settings').select('*').eq('id', 1).maybeSingle();
    if (data) setSchool((prev) => ({ ...prev, ...data }));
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

  // Fixed: Computes exact last day of month (no more YYYY-MM-31 PostgreSQL errors!)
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
      const localDay = localStorage.getItem(`day_type_${date}`);
      setDayType(localDay || 'Class Day');
      const { data: dayData } = await supabase
        .from('attendance_day_types')
        .select('day_type')
        .eq('date', date)
        .maybeSingle();
      if (dayData?.day_type) {
        setDayType(dayData.day_type);
        localStorage.setItem(`day_type_${date}`, dayData.day_type);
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
    localStorage.setItem(`day_type_${attendanceDate}`, type);
    showToast(`আজকের দিনটি "${type}" হিসেবে চিহ্নিত হয়েছে!`);
    try {
      await supabase.from('attendance_day_types').upsert({ date: attendanceDate, day_type: type }, { onConflict: 'date' });
    } catch (_) {}
  };

  const handleSaveAttendance = async (id, status, isStaff = false) => {
    setAttendanceRecords((prev) => ({ ...prev, [id]: status }));
    const { error } = await supabase.from('attendance').upsert(
      { student_id: id, class_name: isStaff ? 'STAFF' : attendanceClass, date: attendanceDate, status },
      { onConflict: 'student_id, date' }
    );
    if (error) showToast('Attendance save failed: ' + error.message, 'error');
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

  const handleBarcodeSubmit = async (e) => {
    e.preventDefault();
    const scannedVal = barcodeScanInput.trim();
    if (!scannedVal) return;

    if (attendanceMode === 'students') {
      const matched = students.find(
        (s) =>
          isStudentActive(s) &&
          ((s.unique_id && String(s.unique_id) === scannedVal) ||
            (isSameClass(s.student_class, attendanceClass) && String(s.roll_no) === scannedVal))
      );
      if (matched) {
        await handleSaveAttendance(matched.id, 'Present', false);
        showToast(`${matched.name} (Roll #${matched.roll_no}) — Present!`);
      } else {
        showToast('কোনো স্টুডেন্ট খুঁজে পাওয়া যায়নি!', 'error');
      }
    } else {
      const matchedStaff = staffList.find((s) => s.phone === scannedVal || String(s.id) === scannedVal);
      if (matchedStaff) {
        await handleSaveAttendance(matchedStaff.id, 'Present', true);
        showToast(`${matchedStaff.name} — Present!`);
      } else {
        showToast('স্টাফ খুঁজে পাওয়া যায়নি!', 'error');
      }
    }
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

  // Fixed: safely ignores null unique_ids and handles number coercion
  const getNextUniqueId = async () => {
    const { data } = await supabase
      .from('students')
      .select('unique_id')
      .not('unique_id', 'is', null)
      .order('unique_id', { ascending: true })
      .limit(1);
    if (data && data.length > 0 && !Number.isNaN(Number(data[0].unique_id))) {
      return Number(data[0].unique_id) - 1;
    }
    return 99999;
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
          photo_url: formData.photoUrl || 'https://via.placeholder.com/150',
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
      const { error } = await supabase.from('students').insert([
        {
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
          photo_url: formData.photoUrl || 'https://via.placeholder.com/150',
          email: `student_${formData.studentClass.replace(/\s+/g, '')}_${roll}@school.com`,
          aadhar_no: formData.aadharNo,
          religion: formData.religion,
          category: formData.category,
        },
      ]);
      if (!error) {
        showToast(`স্টুডেন্ট ভর্তি সম্পন্ন! Unique ID: ${newUniqueId}`);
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
    const payload = {
      name: staffData.name,
      role: staffData.role,
      phone: staffData.phone.trim(),
      password: staffData.password.trim(),
      salary: Number(staffData.salary) || 0,
      status: staffData.status || 'Active',
    };
    const { error } = staffData.id
      ? await supabase.from('staff').update(payload).eq('id', staffData.id)
      : await supabase.from('staff').insert([payload]);
    if (!error) showToast(staffData.id ? 'Staff Profile Updated!' : 'New Staff / Teacher Added!');
    else showToast('Error: ' + error.message, 'error');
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
    const { error } = await supabase.from('notices').insert([
      {
        title: noticeFormData.title,
        content: noticeFormData.content,
        target_class: noticeFormData.target_class || 'All',
        publish_date: noticeFormData.publish_date || new Date().toISOString().split('T')[0],
      },
    ]);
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
    if (confirm('আপনি কি এই নোটিশটি মুছে ফেলতে চান?')) {
      const { error } = await supabase.from('notices').delete().eq('id', id);
      if (!error) {
        showToast('নোটিশ মুছে ফেলা হয়েছে!');
        fetchNotices();
      } else showToast('Error: ' + error.message, 'error');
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
      await supabase.from('students').delete().eq('id', id);
      const remaining = students.filter(
        (s) => isSameClass(s.student_class, className) && s.id !== id && isStudentActive(s)
      );
      await Promise.all(
        remaining.map((st, idx) => supabase.from('students').update({ roll_no: idx + 1 }).eq('id', st.id))
      );
      showToast('স্টুডেন্ট মুছে ফেলা হয়েছে!');
      await fetchData();
      setIsProcessing(false);
    }
  };

  // Fixed: prevents Roll Number collisions when promoting into a class that already has students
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

  const handleUpdateSchool = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    const { error } = await supabase.from('school_settings').upsert({ id: 1, ...school }, { onConflict: 'id' });
    if (!error) {
      showToast('স্কুল প্রোফাইল আপডেট হয়েছে!');
      setEditSchool(false);
    } else showToast('Update failed: ' + error.message, 'error');
    setIsProcessing(false);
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
          (st.unique_id && String(st.unique_id).includes(q)))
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
    const headers = ['Unique ID', 'Roll No', 'Student Name', 'Class', 'DOB', 'Father Name', 'Phone', 'Address', 'Status'];
    const csvRows = dataToExport.map((st) => [
      st.unique_id || 'N/A', st.roll_no || '', `"${st.name || ''}"`, st.student_class || '',
      st.dob || '', `"${st.father_name || ''}"`, st.phone || '', `"${st.address || ''}"`, st.status || 'Active',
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
    showToast('ডাটা সফলভাবে এক্সপোর্ট হয়েছে!');
  };

  const handleImportCSV = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      setIsProcessing(true);
      const rows = String(e.target.result || '').split('\n').slice(1);
      let count = 0;
      let nextUid = await getNextUniqueId();
      const classOffsets = {};
      for (const row of rows) {
        if (!row.trim()) continue;
        const cols = row.split(',').map((col) => col.replace(/(^"|"$)/g, '').trim());
        if (cols.length >= 3) {
          const cls = cols[1] || 'Class 1';
          const offset = classOffsets[cls] || 0;
          const roll = getNextRollForClass(cls) + offset;
          classOffsets[cls] = offset + 1;
          await supabase.from('students').insert([
            {
              name: cols[0],
              student_class: cls,
              dob: cols[2] || '2010-01-01',
              father_name: cols[3] || '',
              phone: cols[4] || '',
              roll_no: roll,
              unique_id: nextUid,
              status: 'Active',
            },
          ]);
          nextUid -= 1;
          count++;
        }
      }
      showToast(`${count} Students Imported Successfully!`);
      fetchData();
      setIsProcessing(false);
      event.target.value = '';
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
    const cConfig = allClassConfigs[st.student_class] || {};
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
        .filter((tx) => tx.fee_type === feeType)
        .reduce((s, tx) => s + getPaidAmount(tx), 0);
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
    const paidVal = Number(erpPaidAmount) || 0;
    const discVal = Number(erpDiscount) || 0;
    if (!erpStudent || erpSelectedFeeTypes.length === 0 || (paidVal <= 0 && discVal <= 0)) {
      return showToast('সঠিক অ্যামাউন্ট বা ডিসকাউন্ট দিন!', 'error');
    }
    setIsProcessing(true);
    const transactionsToInsert = [];
    const receiptItems = [];
    let discountApplied = false;
    let remainingPayment = paidVal;

    for (let i = 0; i < erpSelectedFeeTypes.length; i++) {
      const feeType = erpSelectedFeeTypes[i];
      const payable = getExpectedAmountForFee(feeType, erpClassConfig, agreedFees.monthly, agreedFees.admission);
      const alreadyPaid = erpTransactions
        .filter((tx) => tx.fee_type === feeType)
        .reduce((s, tx) => s + getPaidAmount(tx), 0);
      const due = Math.max(0, payable - alreadyPaid);
      const allocateAmount =
        feeType === 'Tuition Fee' || i === erpSelectedFeeTypes.length - 1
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
    setIsProcessing(false);
  };

  const handleUpdateTx = async () => {
    setIsProcessing(true);
    const net = Math.max(0, Number(editingTx.amount) - Number(editingTx.discount));
    const actualPaid = Number(editingTx.paid_amount);
    const pend = Math.max(0, net - actualPaid);
    const stat = pend <= 0 ? 'Paid' : 'Pending';
    const { error } = await supabase
      .from('erp_transactions')
      .update({
        amount: Number(editingTx.amount),
        paid_amount: actualPaid,
        discount: Number(editingTx.discount),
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
    setIsProcessing(false);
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
      date: new Date(tx.created_at).toLocaleDateString('en-IN'),
      student: erpStudent,
      items: [{ feeType: tx.fee_type, base: tx.amount, discount: tx.discount, net: tx.final_amount, paid: paidAmt }],
      totalPaid: paidAmt,
    });
  };

  const getMonthlyStatus = (monthIndex, studentObj = null, txData = null, cConfig = null) => {
    const config = cConfig || erpClassConfig;
    const tx = txData || erpTransactions;
    const st = studentObj || erpStudent;
    const currentMonth = new Date().getMonth();
    const startM = (config?.start_month || 1) - 1;
    if (monthIndex < startM) {
      return { label: 'N/A', bg: 'bg-white/[0.02]', text: 'text-slate-600', border: 'border-white/[0.05]', badgeBg: 'bg-white/[0.04]' };
    }
    const totalTuitionPaid = tx.filter((t) => t.fee_type === 'Tuition Fee').reduce((s, t) => s + getPaidAmount(t), 0);
    const feePerMonth =
      st?.agreed_monthly_fee !== null && st?.agreed_monthly_fee !== '' && st?.agreed_monthly_fee !== undefined
        ? Number(st.agreed_monthly_fee)
        : Number(config?.tuition_fee || 0);
    const availableForThisMonth = Math.max(0, totalTuitionPaid - (monthIndex - startM) * feePerMonth);
    if (feePerMonth > 0 && availableForThisMonth >= feePerMonth) {
      return { label: 'Paid', subText: `₹${feePerMonth}`, bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30', badgeBg: 'bg-emerald-500/20' };
    }
    if (availableForThisMonth > 0) {
      return { label: 'Partial', subText: `Paid ₹${availableForThisMonth}`, bg: 'bg-amber-500/10', text: 'text-amber-300', border: 'border-amber-500/30', badgeBg: 'bg-amber-500/20' };
    }
    if (monthIndex <= currentMonth) {
      return { label: 'Due', subText: `Due ₹${feePerMonth}`, bg: 'bg-rose-500/10', text: 'text-rose-400', border: 'border-rose-500/30', badgeBg: 'bg-rose-500/20' };
    }
    return { label: 'Upcoming', bg: 'bg-white/[0.03]', text: 'text-slate-400', border: 'border-white/[0.07]', badgeBg: 'bg-white/[0.06]' };
  };

  const handleLogout = async () => {
    if (studentSession) {
      localStorage.removeItem('student_session');
    } else if (teacherSession) {
      localStorage.removeItem('teacher_session');
    } else {
      await supabase.auth.signOut();
    }
    router.push('/login');
  };

  if (!session && !studentSession && !teacherSession) {
    return (
      <div className="min-h-screen ambient-mesh flex items-center justify-center text-slate-300">
        <Loader2 className="animate-spin mr-2.5 text-indigo-400" size={22} /> Loading School Portal...
      </div>
    );
  }

  // ==============================================================
  // STUDENT PORTAL VIEW
  // ==============================================================
  if (studentSession) {
    const config = allClassConfigs[studentSession.student_class] || {};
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
    const tuitionPaid = studentPortalData.tx.filter((t) => t.fee_type === 'Tuition Fee').reduce((s, t) => s + getPaidAmount(t), 0);
    const admissionPaid = studentPortalData.tx.filter((t) => t.fee_type === 'Admission Fee').reduce((s, t) => s + getPaidAmount(t), 0);
    const totalDue = Math.max(0, expectedTuition - tuitionPaid) + Math.max(0, aAdmission - admissionPaid);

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

        <div className="app-shell min-h-screen ambient-mesh text-slate-100 p-4 sm:p-6 md:p-10">
          <div className="max-w-6xl mx-auto space-y-7 animate-fade-in">
            {/* Header */}
            <div className="glass-panel rounded-3xl p-5 sm:p-7 flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
              <div className="flex items-center gap-4">
                {school.logo_url ? (
                  <img src={school.logo_url} alt="Logo" className="w-14 h-14 rounded-2xl bg-white object-contain p-1 border border-white/20 shrink-0" />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center shrink-0">
                    <School size={28} className="text-white" />
                  </div>
                )}
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold brand-gradient-text tracking-tight">
                    {school.school_name || 'Student Academic Portal'}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-xs text-slate-400">
                    {school.address && <span className="flex items-center gap-1"><MapPin size={12} className="text-cyan-400" /> {school.address}</span>}
                    {school.phone && <span className="flex items-center gap-1 font-mono"><PhoneCall size={12} className="text-emerald-400" /> {school.phone}</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-xs font-bold flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 live-dot"></span>
                  Student Portal
                </span>
                <button onClick={handleLogout} className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/25 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition">
                  <LogOut size={15} /> Logout
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="glass-card glass-card-hover rounded-2xl p-5 flex items-center gap-4 border-indigo-500/30 bg-gradient-to-br from-indigo-950/60 to-slate-900/80">
                <img src={studentSession.photo_url || 'https://via.placeholder.com/150'} alt={studentSession.name} className="w-16 h-16 rounded-2xl border-2 border-indigo-400/40 object-cover shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold text-white truncate">{studentSession.name}</h2>
                  <p className="text-xs text-indigo-200 mt-0.5">{studentSession.student_class} · Roll #{studentSession.roll_no}</p>
                  <span className="inline-block text-[10px] font-mono font-bold bg-black/40 text-cyan-300 px-2.5 py-0.5 rounded-md mt-1.5">
                    ID: {studentSession.unique_id}
                  </span>
                </div>
              </div>

              <div className="glass-card glass-card-hover rounded-2xl p-5">
                <p className="text-[11px] text-slate-400 uppercase tracking-wider font-bold">Attendance Rate</p>
                <h3 className={`text-3xl font-extrabold mt-2 tabular-nums ${attendancePct >= 75 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {attendancePct}%
                </h3>
                <p className="text-xs text-slate-400 mt-1">{presents} / {totalWorkingDays} days present</p>
              </div>

              <div className="glass-card glass-card-hover rounded-2xl p-5">
                <p className="text-[11px] text-slate-400 uppercase tracking-wider font-bold">Total Fees Paid</p>
                <h3 className="text-3xl font-extrabold text-emerald-400 mt-2 tabular-nums">₹{totalPaid.toLocaleString('en-IN')}</h3>
                <p className="text-xs text-slate-400 mt-1">{studentPortalData.tx.length} verified receipts</p>
              </div>

              <div className="glass-card glass-card-hover rounded-2xl p-5">
                <p className="text-[11px] text-slate-400 uppercase tracking-wider font-bold">Current Dues</p>
                <h3 className="text-3xl font-extrabold text-rose-400 mt-2 tabular-nums">₹{totalDue.toLocaleString('en-IN')}</h3>
                <p className="text-xs text-slate-400 mt-1">{totalDue === 0 ? 'All dues cleared' : 'Payable at school office'}</p>
              </div>
            </div>

            {/* Notices */}
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-bold text-amber-400 flex items-center gap-2">
                <Megaphone size={18} /> Official Notice Board
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {studentNotices.length > 0 ? (
                  studentNotices.map((n) => (
                    <div key={n.id} className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="font-bold text-white text-sm">{n.title}</h4>
                          <span className="bg-amber-500/15 text-amber-300 border border-amber-500/25 px-2.5 py-0.5 rounded-md text-[10px] font-bold shrink-0">
                            {n.publish_date}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-2 leading-relaxed whitespace-pre-line">{n.content}</p>
                      </div>
                      <button
                        onClick={() => setSelectedNoticeToPrint(n)}
                        className="btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5 w-fit"
                      >
                        <Download size={13} /> Download Official PDF
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="col-span-2 text-center p-8 text-slate-500 border border-dashed border-white/10 rounded-xl text-xs">
                    কোনো নোটিশ এখনো প্রকাশিত হয়নি।
                  </div>
                )}
              </div>
            </div>

            {/* Fee Tracker & Exam Results */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-panel rounded-2xl p-6">
                <h3 className="text-base font-bold text-white mb-5 flex items-center gap-2">
                  <Calendar className="text-indigo-400" size={18} /> Month-wise Fee Status
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {MONTHS_NAME.map((m, idx) => {
                    const statusObj = getMonthlyStatus(idx, studentSession, studentPortalData.tx, config);
                    return (
                      <div key={idx} className={`p-3 rounded-xl text-center flex flex-col justify-center items-center h-20 border ${statusObj.bg} ${statusObj.border}`}>
                        <span className={`text-xs font-bold ${statusObj.text}`}>{m.substring(0, 3)}</span>
                        <span className={`text-[10px] mt-1 font-bold px-2 py-0.5 rounded-full ${statusObj.badgeBg} ${statusObj.text}`}>
                          {statusObj.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-6">
                <h3 className="text-base font-bold text-white mb-5 flex items-center gap-2">
                  <FileText className="text-amber-400" size={18} /> Academic Results
                </h3>
                {studentPortalData.marks.length > 0 ? (
                  <div className="space-y-4">
                    {studentPortalData.marks.map((mRecord, i) => (
                      <div key={i} className="bg-[#070b16] border border-white/[0.08] p-4 rounded-xl">
                        <p className="text-sm font-bold text-amber-400 mb-3">{mRecord.exam_name}</p>
                        <div className="space-y-2">
                          {Object.keys(mRecord.marks_data || {})
                            .filter((k) => k.endsWith('_theory'))
                            .map((key) => {
                              const subName = key.replace('_theory', '');
                              const theory = Number(mRecord.marks_data[`${subName}_theory`]) || 0;
                              const oral = Number(mRecord.marks_data[`${subName}_oral`]) || 0;
                              return (
                                <div key={subName} className="flex justify-between items-center text-xs border-b border-white/[0.06] pb-2 last:border-0">
                                  <span className="text-slate-300 font-medium">{subName}</span>
                                  <span className="font-bold text-white bg-white/[0.06] px-2.5 py-1 rounded-lg tabular-nums">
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
                  <div className="text-center p-10 border border-dashed border-white/10 rounded-xl text-slate-500">
                    <File size={28} className="mx-auto mb-2 opacity-30" />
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
    activeStudentsList.forEach((st) => {
      const config = allClassConfigs[st.student_class];
      if (!config) return;
      const currentMonth = new Date().getMonth() + 1;
      const activeMonths = Math.max(1, currentMonth - (config.start_month || 1) + 1);
      const studentTx = allErpTransactions.filter((tx) => tx.student_id === st.id);
      const monthlyFee =
        st.agreed_monthly_fee !== null && st.agreed_monthly_fee !== '' && st.agreed_monthly_fee !== undefined
          ? Number(st.agreed_monthly_fee)
          : Number(config.tuition_fee || 0);
      const admFee =
        st.agreed_admission_fee !== null && st.agreed_admission_fee !== '' && st.agreed_admission_fee !== undefined
          ? Number(st.agreed_admission_fee)
          : Number(config.admission_fee || 0);

      const tuitionDue = Math.max(
        0,
        monthlyFee * activeMonths -
          studentTx.filter((tx) => tx.fee_type === 'Tuition Fee').reduce((s, tx) => s + getPaidAmount(tx), 0)
      );
      const admissionDue = Math.max(
        0,
        admFee -
          studentTx.filter((tx) => tx.fee_type === 'Admission Fee').reduce((s, tx) => s + getPaidAmount(tx), 0)
      );
      if (tuitionDue > 0) pendingList.push({ id: `${st.id}_tui`, students: st, fee_type: 'Tuition Fee', pending_amount: tuitionDue });
      if (admissionDue > 0) pendingList.push({ id: `${st.id}_adm`, students: st, fee_type: 'Admission Fee', pending_amount: admissionDue });
    });
    return pendingList;
  })();

  const totalPendingDue = pendingTransactionsList.reduce((acc, curr) => acc + curr.pending_amount, 0);

  // Chart Data
  const classChartData = activeClasses.map((cls) => ({
    name: cls,
    count: activeStudentsList.filter((s) => isSameClass(s.student_class, cls)).length,
  }));

  const navItems = teacherSession
    ? [
        { id: 'dashboard', label: 'Overview & Notices', icon: LayoutDashboard },
        { id: 'students', label: 'Students Directory', icon: Users },
        { id: 'attendance', label: 'Smart Attendance', icon: CalendarCheck },
        { id: 'idcard', label: 'PVC ID Cards', icon: CreditCard },
      ]
    : [
        { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
        { id: 'students', label: 'Students Directory', icon: Users },
        { id: 'attendance', label: 'Smart Attendance', icon: CalendarCheck },
        { id: 'staff', label: 'Staff & Teachers', icon: Briefcase },
        { id: 'class_mgmt', label: 'Class & Fee Config', icon: Settings },
        { id: 'erp', label: 'ERP Billing & Fees', icon: DollarSign },
        { id: 'idcard', label: 'PVC ID Cards', icon: CreditCard },
        { id: 'profile', label: 'School Profile', icon: Building },
      ];

  const presentCount = Object.values(attendanceRecords).filter((v) => v === 'Present').length;
  const absentCount = Object.values(attendanceRecords).filter((v) => v === 'Absent').length;
  const lateCount = Object.values(attendanceRecords).filter((v) => v === 'Late').length;
  const leaveCount = Object.values(attendanceRecords).filter((v) => v === 'Leave').length;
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
        isPasswordModalOpen={isPasswordModalOpen}
        setIsPasswordModalOpen={setIsPasswordModalOpen}
        isProcessing={isProcessing}
        showToast={showToast}
      />

      <div className="app-shell flex min-h-screen ambient-mesh text-slate-100 relative">
        {/* Toast */}
        {toast.show && (
          <div className={`fixed bottom-5 right-5 z-[100] px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-2.5 font-bold text-xs animate-fade-in ${
            toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
          }`}>
            {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
            {toast.message}
          </div>
        )}

        {/* Mobile Drawer Backdrop */}
        {isMobileMenuOpen && (
          <div
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden"
          />
        )}

        {/* ADMISSION MODAL */}
        {isAdmissionModalOpen && (
          <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[60] flex items-center justify-center p-4 overflow-y-auto">
            <div className="glass-panel p-6 sm:p-8 rounded-3xl w-full max-w-4xl relative my-8">
              <button onClick={resetStudentForm} className="absolute top-4 right-4 text-slate-400 hover:text-white bg-white/5 p-2 rounded-xl transition">
                <X size={18} />
              </button>
              <h3 className="text-lg font-extrabold flex items-center gap-2 text-white mb-6">
                <span className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400"><Plus size={18} /></span>
                {isEditingStudent ? 'Update Student Profile' : 'New Student Admission'}
              </h3>

              <form onSubmit={handleSaveStudent} className="space-y-6">
                <div>
                  <label className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                    <BookOpen size={14} className="text-indigo-400" /> Select Class *
                  </label>
                  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                    {classList.map((cls) => (
                      <button
                        type="button"
                        key={cls}
                        onClick={() => handleClassChangeInForm({ target: { value: cls } })}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                          formData.studentClass === cls
                            ? 'btn-primary'
                            : 'bg-[#070b16] text-slate-400 border border-white/10 hover:text-white'
                        }`}
                      >
                        {cls}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleClassChangeInForm({ target: { value: 'CUSTOM' } })}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                        isAddingCustomClass ? 'btn-amber' : 'bg-[#070b16] text-amber-400 border border-amber-500/30'
                      }`}
                    >
                      + Custom
                    </button>
                  </div>
                  {isAddingCustomClass && (
                    <div className="flex gap-2 mt-2">
                      <input
                        type="text"
                        placeholder="Enter Custom Class Name"
                        value={customClassInput}
                        onChange={(e) => setCustomClassInput(e.target.value)}
                        className="input-premium flex-1"
                      />
                      <button type="button" onClick={handleAddCustomClass} className="btn-amber px-4 text-xs">
                        Add
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs text-slate-400 mb-1 block">Roll Number</label>
                    <input type="text" value={`#${formData.rollNo || getNextRollForClass(formData.studentClass)}`} disabled className="input-premium text-indigo-400 font-bold opacity-80" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Student Name *</label>
                    <input type="text" name="name" value={formData.name} onChange={handleInputChange} className="input-premium" required />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Date of Birth *</label>
                    <input type="date" name="dob" value={formData.dob} onChange={handleInputChange} className="input-premium" required />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Father&apos;s Name</label>
                    <input type="text" name="fatherName" value={formData.fatherName} onChange={handleInputChange} className="input-premium" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Mother&apos;s Name</label>
                    <input type="text" name="motherName" value={formData.motherName} onChange={handleInputChange} className="input-premium" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Guardian Mobile</label>
                    <input type="text" name="phone" value={formData.phone} onChange={handleInputChange} placeholder="10-digit number" className="input-premium font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">National ID / Student Govt ID</label>
                    <input type="text" name="aadharNo" value={formData.aadharNo} onChange={handleInputChange} className="input-premium font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Religion</label>
                    <input type="text" name="religion" value={formData.religion} onChange={handleInputChange} className="input-premium" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Category</label>
                    <select name="category" value={formData.category} onChange={handleInputChange} className="input-premium">
                      <option value="General">General</option>
                      <option value="OBC">OBC</option>
                      <option value="SC">SC</option>
                      <option value="ST">ST</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Blood Group</label>
                    <select name="bloodGroup" value={formData.bloodGroup} onChange={handleInputChange} className="input-premium">
                      <option value="">Select Blood Group</option>
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 block">Gender</label>
                    <select name="gender" value={formData.gender} onChange={handleInputChange} className="input-premium">
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 mb-1 flex items-center gap-1">
                      <ImageIcon size={12} className="text-cyan-400" /> Photo URL (Optional)
                    </label>
                    <div className="flex gap-2 items-center">
                      <input type="url" name="photoUrl" value={formData.photoUrl} onChange={handleInputChange} placeholder="https://..." className="input-premium flex-1" />
                      {formData.photoUrl && (
                        <img src={formData.photoUrl} alt="Preview" className="w-10 h-10 rounded-xl object-cover border border-white/15 shrink-0" />
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="text-xs text-slate-300 mb-1 block">Full Residential Address</label>
                    <input type="text" name="address" value={formData.address} onChange={handleInputChange} className="input-premium" />
                  </div>
                </div>

                <button type="submit" disabled={isProcessing} className="btn-primary w-full py-3.5 text-sm flex justify-center items-center gap-2">
                  {isProcessing ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                  {isEditingStudent ? 'Update Student Record' : 'Complete Admission'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* STAFF MODAL */}
        {!teacherSession && isStaffModalOpen && (
          <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="glass-panel p-6 sm:p-7 rounded-3xl max-w-md w-full relative">
              <button onClick={() => setIsStaffModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white bg-white/5 p-2 rounded-xl">
                <X size={16} />
              </button>
              <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
                <Briefcase size={18} className="text-purple-400" />
                {staffData.id ? 'Edit Staff Profile' : 'Add New Teacher / Staff'}
              </h3>
              <p className="text-xs text-slate-400 mb-5">শিক্ষকরা মোবাইল নম্বর ও অ্যাসাইন করা পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।</p>
              <form onSubmit={handleSaveStaff} className="space-y-4">
                <div>
                  <label className="text-xs text-slate-300 block mb-1 font-semibold">Full Name *</label>
                  <input type="text" value={staffData.name} onChange={(e) => setStaffData({ ...staffData, name: e.target.value })} className="input-premium" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-300 block mb-1 font-semibold">Role *</label>
                    <select value={staffData.role} onChange={(e) => setStaffData({ ...staffData, role: e.target.value })} className="input-premium">
                      <option value="Teacher">Teacher</option>
                      <option value="Senior Teacher">Senior Teacher</option>
                      <option value="Assistant Teacher">Assistant Teacher</option>
                      <option value="Accountant">Accountant</option>
                      <option value="Clerk">Clerk</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1 font-semibold">Salary (₹)</label>
                    <input type="number" value={staffData.salary} onChange={(e) => setStaffData({ ...staffData, salary: e.target.value })} className="input-premium" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1 font-semibold">Mobile Number (Login ID) *</label>
                  <input type="text" value={staffData.phone} onChange={(e) => setStaffData({ ...staffData, phone: e.target.value })} className="input-premium font-mono" required />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1 font-semibold flex items-center gap-1.5">
                    <Lock size={13} className="text-amber-400" /> Login Password *
                  </label>
                  <input type="text" value={staffData.password} onChange={(e) => setStaffData({ ...staffData, password: e.target.value })} className="input-premium font-mono text-amber-300 font-bold" required />
                </div>
                <button type="submit" disabled={isProcessing} className="btn-primary w-full py-3 text-xs flex justify-center items-center gap-2">
                  {isProcessing ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                  Save Staff Member
                </button>
              </form>
            </div>
          </div>
        )}

        {/* NOTICE MODAL */}
        {isNoticeModalOpen && (
          <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="glass-panel p-6 sm:p-7 rounded-3xl max-w-lg w-full relative">
              <button onClick={() => setIsNoticeModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white bg-white/5 p-2 rounded-xl">
                <X size={16} />
              </button>
              <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
                <Megaphone size={18} className="text-amber-400" /> Publish Official Notice
              </h3>
              <p className="text-xs text-slate-400 mb-5">নোটিশটি স্টুডেন্ট পোর্টালে দেখা যাবে এবং লেটারহেড PDF প্রিন্ট করা যাবে।</p>
              <form onSubmit={handleSaveNotice} className="space-y-4">
                <div>
                  <label className="text-xs text-slate-300 block mb-1 font-semibold">Notice Title *</label>
                  <input type="text" value={noticeFormData.title} onChange={(e) => setNoticeFormData({ ...noticeFormData, title: e.target.value })} className="input-premium font-bold" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-300 block mb-1 font-semibold">Target Audience</label>
                    <select value={noticeFormData.target_class} onChange={(e) => setNoticeFormData({ ...noticeFormData, target_class: e.target.value })} className="input-premium">
                      <option value="All">All Classes</option>
                      {classList.map((cls) => <option key={cls} value={cls}>{cls}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1 font-semibold">Publish Date</label>
                    <input type="date" value={noticeFormData.publish_date} onChange={(e) => setNoticeFormData({ ...noticeFormData, publish_date: e.target.value })} className="input-premium" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1 font-semibold">Notice Content *</label>
                  <textarea rows={5} value={noticeFormData.content} onChange={(e) => setNoticeFormData({ ...noticeFormData, content: e.target.value })} className="input-premium resize-none leading-relaxed" required />
                </div>
                <button type="submit" disabled={isProcessing} className="btn-amber w-full py-3 text-xs flex justify-center items-center gap-2">
                  {isProcessing ? <Loader2 className="animate-spin" size={16} /> : <Megaphone size={16} />}
                  Publish Notice
                </button>
              </form>
            </div>
          </div>
        )}

        {/* COLLAPSIBLE DESKTOP & MOBILE SIDEBAR */}
        <aside className={`fixed lg:sticky top-0 left-0 z-50 h-[100dvh] max-h-[100dvh] w-72 bg-[#080d1b]/95 backdrop-blur-2xl border-r border-white/[0.08] p-5 pb-8 lg:pb-5 flex flex-col overflow-y-auto overscroll-contain transition-transform duration-300 shrink-0 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}>
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between mb-5 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {school.logo_url ? (
                  <img src={school.logo_url} alt="Logo" className="w-11 h-11 rounded-xl object-contain bg-white p-1 shrink-0" />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center shadow-glow-indigo shrink-0">
                    <School className="text-white" size={22} />
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="text-base font-extrabold brand-gradient-text truncate">
                    {school.school_name || 'EduAdmin Pro'}
                  </h1>
                  <p className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider flex items-center gap-1.5 mt-0.5 truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 live-dot shrink-0"></span>
                    {teacherSession ? teacherSession.name : 'Administrator'}
                  </p>
                </div>
              </div>
              <button onClick={() => setIsMobileMenuOpen(false)} className="lg:hidden text-slate-400 hover:text-white p-1.5">
                <X size={18} />
              </button>
            </div>

            <nav className="flex-1 min-h-0 space-y-1 overflow-y-auto pr-1 pb-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-200 ${
                      isActive
                        ? 'bg-indigo-600/20 text-white border border-indigo-500/35 shadow-[inset_0_0_20px_rgba(99,102,241,0.12)]'
                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <Icon size={17} className={isActive ? 'text-indigo-400' : 'text-slate-500'} />
                    {item.label}
                  </button>
                );
              })}

              <div className="pt-3 mt-3 border-t border-white/[0.07]">
                <Link
                  href="/mark-entry"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-bold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 transition"
                >
                  <FileSpreadsheet size={17} />
                  Mark Entry & Transcripts
                </Link>
              </div>
            </nav>
          </div>

          <div className="shrink-0 pt-4 pb-6 lg:pb-1 border-t border-white/[0.08] space-y-1.5 mt-2">
            {!teacherSession && (
              <button
                onClick={() => { setIsPasswordModalOpen(true); setIsMobileMenuOpen(false); }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/[0.06] hover:text-white transition"
              >
                <Key size={15} /> Change Password
              </button>
            )}
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition"
            >
              <LogOut size={15} /> Logout Securely
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile Top Sticky Header */}
          <header className="lg:hidden sticky top-0 z-30 bg-[#080d1b]/90 backdrop-blur-xl border-b border-white/[0.08] px-4 py-3 flex items-center justify-between">
            <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 rounded-xl bg-white/[0.05] text-slate-200">
              <Menu size={20} />
            </button>
            <span className="font-extrabold text-sm brand-gradient-text truncate max-w-[200px]">
              {school.school_name || 'EduAdmin Pro'}
            </span>
            <button onClick={() => setIsAdmissionModalOpen(true)} className="p-2 rounded-xl bg-indigo-600 text-white">
              <Plus size={18} />
            </button>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-7">
            {/* Top School Header Bar */}
            <div className="glass-panel rounded-2xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold brand-gradient-text tracking-tight">
                  {school.school_name || 'Smart Educational Institution'}
                </h2>
                <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-xs text-slate-400">
                  {school.address && <span className="flex items-center gap-1"><MapPin size={12} className="text-cyan-400" /> {school.address}</span>}
                  {school.phone && <span className="flex items-center gap-1 font-mono text-emerald-300"><PhoneCall size={12} /> {school.phone}</span>}
                  {school.email && <span className="flex items-center gap-1 text-amber-300"><Mail size={12} /> {school.email}</span>}
                </div>
              </div>
              <LiveClock />
            </div>

            {/* ================= DASHBOARD TAB ================= */}
            {activeTab === 'dashboard' && (
              <div className="space-y-7 animate-fade-in">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h3 className="text-2xl font-extrabold text-white tracking-tight">Executive Overview</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Live metrics, analytics, and school notices.</p>
                  </div>
                  <div className="flex gap-2.5 flex-wrap">
                    <button onClick={() => setIsNoticeModalOpen(true)} className="btn-amber px-4 py-2.5 text-xs flex items-center gap-2">
                      <Megaphone size={15} /> Publish Notice
                    </button>
                    <button onClick={() => setIsAdmissionModalOpen(true)} className="btn-primary px-4 py-2.5 text-xs flex items-center gap-2">
                      <Plus size={15} /> New Admission
                    </button>
                  </div>
                </div>

                {/* KPI Strip */}
                <div className={`grid grid-cols-1 sm:grid-cols-2 ${teacherSession ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-5`}>
                  <div className="glass-card glass-card-hover rounded-2xl p-5 flex items-center gap-4">
                    <div className="p-3.5 bg-indigo-500/15 text-indigo-400 rounded-2xl"><Users size={24} /></div>
                    <div>
                      <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Active Students</p>
                      <h4 className="text-2xl font-extrabold text-white mt-0.5 tabular-nums">{activeStudentsList.length}</h4>
                    </div>
                  </div>

                  <div className="glass-card glass-card-hover rounded-2xl p-5 flex items-center gap-4">
                    <div className="p-3.5 bg-purple-500/15 text-purple-400 rounded-2xl"><Briefcase size={24} /></div>
                    <div>
                      <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                        {teacherSession ? 'Your Role' : 'Total Staff'}
                      </p>
                      <h4 className="text-2xl font-extrabold text-purple-300 mt-0.5 tabular-nums">
                        {teacherSession ? teacherSession.role : staffList.length}
                      </h4>
                    </div>
                  </div>

                  {!teacherSession && (
                    <div className="glass-card glass-card-hover rounded-2xl p-5 flex items-center gap-4">
                      <div className="p-3.5 bg-emerald-500/15 text-emerald-400 rounded-2xl"><DollarSign size={24} /></div>
                      <div>
                        <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Fees Collected</p>
                        <h4 className="text-2xl font-extrabold text-emerald-400 mt-0.5 tabular-nums">
                          ₹{totalCollectedRevenue.toLocaleString('en-IN')}
                        </h4>
                      </div>
                    </div>
                  )}

                  <div className="glass-card glass-card-hover rounded-2xl p-5 flex items-center gap-4">
                    <div className="p-3.5 bg-amber-500/15 text-amber-400 rounded-2xl"><Megaphone size={24} /></div>
                    <div>
                      <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Active Notices</p>
                      <h4 className="text-2xl font-extrabold text-amber-300 mt-0.5 tabular-nums">{notices.length}</h4>
                    </div>
                  </div>
                </div>

                {/* Live Recharts Analytics */}
                <DashboardCharts
                  classData={classChartData}
                  totalCollected={totalCollectedRevenue}
                  totalPending={totalPendingDue}
                  isTeacher={Boolean(teacherSession)}
                />

                {/* Notice Board */}
                <div className="glass-panel rounded-2xl p-6 space-y-4">
                  <div className="flex justify-between items-center border-b border-white/[0.08] pb-3.5">
                    <h3 className="text-base font-bold text-amber-400 flex items-center gap-2">
                      <Megaphone size={18} /> School Notice Board
                    </h3>
                    <button onClick={() => setIsNoticeModalOpen(true)} className="text-xs font-bold text-indigo-400 hover:text-indigo-300">
                      + Create Notice
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {notices.length > 0 ? (
                      notices.map((n) => (
                        <div key={n.id} className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex justify-between items-start gap-2">
                              <h4 className="font-bold text-white text-sm">{n.title}</h4>
                              <span className="bg-white/[0.06] text-slate-300 px-2.5 py-0.5 rounded-md text-[10px] font-mono shrink-0">
                                {n.publish_date}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-2 leading-relaxed whitespace-pre-line line-clamp-3">
                              {n.content}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
                            <span className="text-[11px] text-slate-400">
                              Audience: <strong className="text-cyan-400">{n.target_class || 'All'}</strong>
                            </span>
                            <div className="flex gap-2">
                              <button
                                onClick={() => setSelectedNoticeToPrint(n)}
                                className="btn-ghost px-3 py-1.5 text-[11px] text-indigo-300 flex items-center gap-1.5"
                              >
                                <Printer size={13} /> Letterhead PDF
                              </button>
                              {!teacherSession && (
                                <button
                                  onClick={() => handleDeleteNotice(n.id)}
                                  className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 p-1.5 rounded-xl transition"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-2 text-center p-10 text-slate-500 border border-dashed border-white/10 rounded-xl text-xs">
                        কোনো নোটিশ এখনো পাবলিশ করা হয়নি।
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= SMART ATTENDANCE TAB ================= */}
            {activeTab === 'attendance' && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h3 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
                      <CalendarCheck size={24} className="text-emerald-400" /> Smart Attendance
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Barcode scan, day schedule control, and 75% monthly compliance.</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <div className="bg-[#070b16] border border-white/[0.08] p-1 rounded-xl flex gap-1">
                      <button
                        onClick={() => setAttendanceMode('students')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                          attendanceMode === 'students' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <GraduationCap size={14} /> Students
                      </button>
                      <button
                        onClick={() => setAttendanceMode('staff')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                          attendanceMode === 'staff' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Briefcase size={14} /> Staff
                      </button>
                    </div>

                    <div className="bg-[#070b16] border border-white/[0.08] p-1 rounded-xl flex gap-1">
                      <button
                        onClick={() => setAttendanceView('daily')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                          attendanceView === 'daily' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Daily Sheet
                      </button>
                      <button
                        onClick={() => setAttendanceView('monthly')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                          attendanceView === 'monthly' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Monthly Register
                      </button>
                    </div>
                  </div>
                </div>

                {/* Day Schedule Selector */}
                <div className="glass-panel rounded-2xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400"><Sun size={18} /></div>
                    <div>
                      <p className="text-xs font-bold text-slate-200">Day Schedule Type</p>
                      <p className="text-[11px] text-slate-400">
                        Date: <span className="font-mono text-white font-semibold">{attendanceDate}</span> · {dayType}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full md:w-auto">
                    {[
                      { name: 'Class Day', icon: BookOpen, activeCls: 'bg-emerald-600 text-white' },
                      { name: 'Exam Day', icon: BookMarked, activeCls: 'bg-amber-500 text-slate-950' },
                      { name: 'Class Off', icon: Coffee, activeCls: 'bg-orange-600 text-white' },
                      { name: 'Holiday', icon: ShieldAlert, activeCls: 'bg-rose-600 text-white' },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.name}
                          type="button"
                          onClick={() => handleSelectDayType(opt.name)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            dayType === opt.name ? opt.activeCls : 'bg-white/[0.04] text-slate-400 border border-white/[0.08] hover:text-white'
                          }`}
                        >
                          <Icon size={13} /> {opt.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(dayType === 'Holiday' || dayType === 'Class Off') && (
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div className="flex items-center gap-2.5 text-xs text-slate-200">
                      <AlertTriangle className="text-amber-400 shrink-0" size={18} />
                      <span>আজকের দিনটি <strong className="text-rose-400">{dayType}</strong> হিসেবে চিহ্নিত।</span>
                    </div>
                    <button onClick={() => handleBulkAttendance('Leave')} className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-1.5 rounded-xl text-xs font-bold">
                      Mark All as Leave
                    </button>
                  </div>
                )}

                {attendanceView === 'daily' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { label: 'Total', val: currentAttendanceTargetList.length, color: 'text-white' },
                      { label: 'Present', val: presentCount, color: 'text-emerald-400' },
                      { label: 'Absent', val: absentCount, color: 'text-rose-400' },
                      { label: 'Late', val: lateCount, color: 'text-amber-400' },
                      { label: 'Leave', val: leaveCount, color: 'text-blue-400' },
                      { label: 'Rate', val: `${attendanceRate}%`, color: attendanceRate >= 75 ? 'text-cyan-400' : 'text-rose-400' },
                    ].map((stat) => (
                      <div key={stat.label} className="glass-card rounded-2xl p-4">
                        <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">{stat.label}</p>
                        <p className={`text-2xl font-extrabold mt-1 tabular-nums ${stat.color}`}>{stat.val}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Controls */}
                <div className="glass-panel rounded-2xl p-5 flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-end">
                  <div className="flex flex-wrap gap-3">
                    {attendanceMode === 'students' && (
                      <div>
                        <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">Class</label>
                        <select value={attendanceClass} onChange={(e) => setAttendanceClass(e.target.value)} className="input-premium min-w-[140px] font-bold">
                          {activeClasses.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                        {attendanceView === 'daily' ? 'Date' : 'Month'}
                      </label>
                      {attendanceView === 'daily' ? (
                        <input type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} className="input-premium font-bold" />
                      ) : (
                        <input type="month" value={attendanceMonth} onChange={(e) => setAttendanceMonth(e.target.value)} className="input-premium font-bold" />
                      )}
                    </div>
                  </div>

                  {attendanceView === 'daily' && (
                    <div className="flex flex-col sm:flex-row gap-3">
                      <form onSubmit={handleBarcodeSubmit} className="relative sm:w-64">
                        <Barcode className="absolute left-3.5 top-3 text-cyan-400" size={16} />
                        <input
                          ref={barcodeInputRef}
                          type="text"
                          placeholder={attendanceMode === 'students' ? 'Scan ID / Roll + Enter' : 'Scan Phone + Enter'}
                          value={barcodeScanInput}
                          onChange={(e) => setBarcodeScanInput(e.target.value)}
                          className="input-premium pl-10 font-mono text-xs border-cyan-500/35"
                        />
                      </form>
                      <button
                        type="button"
                        onClick={() => handleBulkAttendance('Present')}
                        disabled={isProcessing}
                        className="btn-emerald px-5 py-2.5 text-xs flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        {isProcessing ? <Loader2 className="animate-spin" size={15} /> : <CheckCheck size={15} />}
                        Mark All Present
                      </button>
                    </div>
                  )}
                </div>

                {/* Daily Attendance Table */}
                {attendanceView === 'daily' && (
                  <div className="glass-panel rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left min-w-[680px]">
                        <thead className="bg-white/[0.04] text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/[0.08]">
                          <tr>
                            <th className="p-4">Name & Identity</th>
                            <th className="p-4">Phone</th>
                            <th className="p-4 text-center">Mark Status</th>
                            <th className="p-4 text-right">Parent Alert</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05] text-sm">
                          {currentAttendanceTargetList.map((person) => {
                            const stId = person.id;
                            const curStatus = attendanceRecords[stId] || 'Pending';
                            const waLink = attendanceMode === 'students' ? getWhatsAppLink(person) : null;
                            return (
                              <tr key={stId} className="hover:bg-white/[0.03] transition">
                                <td className="p-4">
                                  <div className="flex items-center gap-3">
                                    <img src={person.photo_url || 'https://via.placeholder.com/150'} alt="" className="w-9 h-9 rounded-xl object-cover border border-white/10" />
                                    <div>
                                      <p className="font-bold text-white text-sm">{person.name}</p>
                                      <p className="text-xs text-slate-400">
                                        {attendanceMode === 'students' ? `${person.student_class} · Roll #${person.roll_no}` : person.role}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-4 text-xs font-mono text-slate-300">{person.phone || '-'}</td>
                                <td className="p-4 text-center">
                                  <div className="inline-flex bg-[#070b16] p-1 rounded-xl border border-white/[0.08] gap-1">
                                    {[
                                      { s: 'Present', cls: 'bg-emerald-600 text-white' },
                                      { s: 'Absent', cls: 'bg-rose-600 text-white' },
                                      { s: 'Late', cls: 'bg-amber-500 text-slate-950' },
                                      { s: 'Leave', cls: 'bg-blue-600 text-white' },
                                    ].map((btn) => (
                                      <button
                                        key={btn.s}
                                        onClick={() => handleSaveAttendance(stId, btn.s, attendanceMode === 'staff')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                                          curStatus === btn.s ? btn.cls : 'text-slate-400 hover:text-white'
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
                                      className="bg-emerald-500/15 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition"
                                    >
                                      <MessageCircle size={13} /> WhatsApp
                                    </a>
                                  ) : (
                                    <span className="text-xs text-slate-500">{curStatus === 'Pending' ? 'Not marked' : curStatus}</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                          {currentAttendanceTargetList.length === 0 && (
                            <tr>
                              <td colSpan={4} className="text-center py-10 text-slate-500 text-xs">
                                কোনো ডাটা পাওয়া যায়নি।
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Monthly Register */}
                {attendanceView === 'monthly' && (
                  <div className="glass-panel rounded-2xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-white/[0.08] pb-4">
                      <div>
                        <h4 className="text-base font-bold text-white flex items-center gap-2">
                          <PieChart size={18} className="text-cyan-400" /> Monthly Register ({attendanceMonth})
                        </h4>
                        <p className="text-xs text-slate-400">75% minimum attendance compliance tracker.</p>
                      </div>
                      <button
                        onClick={() => {
                          const headers = ['ID/Roll', 'Name', 'Total Days', 'Presents', 'Absents', 'Percentage', 'Status'];
                          const rows = currentAttendanceTargetList.map((st) => {
                            const stAtt = monthlyAttendanceData.filter((d) => d.student_id === st.id);
                            const total = stAtt.length;
                            const pres = stAtt.filter((d) => d.status === 'Present' || d.status === 'Late').length;
                            const abs = stAtt.filter((d) => d.status === 'Absent').length;
                            const pct = total > 0 ? Math.round((pres / total) * 100) : 0;
                            return [st.unique_id || st.roll_no, `"${st.name}"`, total, pres, abs, `${pct}%`, pct >= 75 ? 'Eligible' : 'Shortage'];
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
                          showToast('Monthly register exported!');
                        }}
                        className="btn-ghost px-4 py-2 text-xs text-emerald-400 flex items-center gap-2"
                      >
                        <FileSpreadsheet size={15} /> Export CSV
                      </button>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
                      <table className="w-full text-left min-w-[650px] text-xs">
                        <thead className="bg-white/[0.04] text-slate-400 uppercase">
                          <tr>
                            <th className="p-3.5">Roll & Name</th>
                            <th className="p-3.5 text-center">Class / Role</th>
                            <th className="p-3.5 text-center">Working Days</th>
                            <th className="p-3.5 text-center text-emerald-400">Present</th>
                            <th className="p-3.5 text-center text-rose-400">Absent</th>
                            <th className="p-3.5 text-center">%</th>
                            <th className="p-3.5 text-center">Compliance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {currentAttendanceTargetList.map((st) => {
                            const stAtt = monthlyAttendanceData.filter((d) => d.student_id === st.id);
                            const totalDays = stAtt.length;
                            const presents = stAtt.filter((d) => d.status === 'Present' || d.status === 'Late').length;
                            const absents = stAtt.filter((d) => d.status === 'Absent').length;
                            const pct = totalDays > 0 ? Math.round((presents / totalDays) * 100) : 0;
                            const isShortage = totalDays > 0 && pct < 75;
                            return (
                              <tr key={st.id} className="hover:bg-white/[0.03]">
                                <td className="p-3.5 font-bold text-white">
                                  <span className="text-slate-500 mr-2">#{st.roll_no || st.id}</span>
                                  {st.name}
                                </td>
                                <td className="p-3.5 text-center text-slate-400">{st.student_class || st.role}</td>
                                <td className="p-3.5 text-center font-bold tabular-nums">{totalDays}</td>
                                <td className="p-3.5 text-center font-bold text-emerald-400 tabular-nums">{presents}</td>
                                <td className="p-3.5 text-center font-bold text-rose-400 tabular-nums">{absents}</td>
                                <td className="p-3.5 text-center font-extrabold text-cyan-300 tabular-nums">{pct}%</td>
                                <td className="p-3.5 text-center">
                                  {totalDays === 0 ? (
                                    <span className="text-slate-500">No Record</span>
                                  ) : isShortage ? (
                                    <span className="bg-rose-500/15 text-rose-300 border border-rose-500/30 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                      <AlertTriangle size={11} /> Shortage (&lt;75%)
                                    </span>
                                  ) : (
                                    <span className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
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
            {activeTab === 'students' && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <h3 className="text-2xl font-extrabold text-white">Students Directory</h3>
                  <button onClick={() => setIsAdmissionModalOpen(true)} className="btn-primary px-4 py-2.5 text-xs flex items-center gap-2">
                    <Plus size={15} /> Add Student
                  </button>
                </div>

                <div className="flex bg-[#070b16] border border-white/[0.08] p-1 rounded-xl w-fit gap-1">
                  {[
                    { id: 'Active', label: 'Active', activeCls: 'bg-indigo-600 text-white' },
                    { id: 'Passout', label: 'Alumni', activeCls: 'bg-emerald-600 text-white' },
                    { id: 'Transferred', label: 'Transferred', activeCls: 'bg-rose-600 text-white' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setStudentStatusTab(tab.id)}
                      className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                        studentStatusTab === tab.id ? tab.activeCls : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-3 text-slate-500" size={16} />
                    <input
                      type="text"
                      placeholder="Search by name, roll, or Unique ID..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="input-premium pl-10"
                    />
                  </div>
                  <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                    <input type="file" accept=".csv" ref={fileInputRef} onChange={handleImportCSV} className="hidden" />
                    <button onClick={() => fileInputRef.current?.click()} className="btn-ghost px-3.5 py-2.5 text-xs text-amber-400 flex items-center gap-1.5 whitespace-nowrap">
                      <UploadCloud size={15} /> Import CSV
                    </button>
                    <button onClick={handleExportCSV} className="btn-ghost px-3.5 py-2.5 text-xs text-emerald-400 flex items-center gap-1.5 whitespace-nowrap">
                      <FileSpreadsheet size={15} /> Export CSV
                    </button>
                    <select onChange={(e) => setSelectedClassFilter(e.target.value)} value={selectedClassFilter} className="input-premium w-auto font-bold text-xs">
                      <option value="All">All Classes</option>
                      {activeClasses.map((cls) => <option key={cls} value={cls}>{cls}</option>)}
                    </select>
                    {selectedClassFilter !== 'All' && studentStatusTab === 'Active' && (
                      <button onClick={() => handleUpgradeClass(selectedClassFilter)} className="btn-emerald px-3.5 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap">
                        <ArrowUpCircle size={15} /> Promote {selectedClassFilter}
                      </button>
                    )}
                  </div>
                </div>

                <div className="glass-panel rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    {getFilteredStudents().length > 0 ? (
                      <table className="w-full text-left min-w-[700px]">
                        <thead className="bg-white/[0.04] text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/[0.08]">
                          <tr>
                            <th className="p-4">ID & Roll</th>
                            <th className="p-4">Student Info</th>
                            <th className="p-4">Class</th>
                            {studentStatusTab === 'Active' && <th className="p-4">Phone</th>}
                            {studentStatusTab === 'Passout' && <th className="p-4">Passout Year</th>}
                            {studentStatusTab === 'Transferred' && <th className="p-4">Transfer Details</th>}
                            <th className="p-4 text-center">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05] text-sm">
                          {getFilteredStudents().map((st) => (
                            <tr key={st.id} className="hover:bg-white/[0.03] transition">
                              <td className="p-4">
                                <p className="font-mono font-bold text-indigo-400 text-xs">ID: {st.unique_id || 'N/A'}</p>
                                <p className="text-xs text-slate-500 font-bold">Roll #{st.roll_no}</p>
                              </td>
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <img src={st.photo_url || 'https://via.placeholder.com/150'} alt="" className="w-9 h-9 rounded-xl object-cover border border-white/10" />
                                  <div>
                                    <p className="font-bold text-white">{st.name}</p>
                                    <p className="text-[11px] text-slate-400">DOB: {st.dob || 'N/A'}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="p-4">
                                <span className="bg-white/[0.06] text-slate-200 border border-white/10 px-2.5 py-1 rounded-lg text-xs font-semibold">
                                  {st.student_class}
                                </span>
                              </td>
                              {studentStatusTab === 'Active' && <td className="p-4 font-mono text-xs text-slate-300">{st.phone || '-'}</td>}
                              {studentStatusTab === 'Passout' && (
                                <td className="p-4">
                                  <span className="bg-emerald-500/15 text-emerald-300 font-bold px-2.5 py-1 rounded-lg text-xs">{st.passout_year}</span>
                                </td>
                              )}
                              {studentStatusTab === 'Transferred' && (
                                <td className="p-4">
                                  <p className="font-bold text-rose-400 text-xs">{st.transfer_date ? new Date(st.transfer_date).toLocaleDateString('en-IN') : '-'}</p>
                                  <p className="text-[11px] text-slate-400">{st.tc_reason || 'N/A'}</p>
                                </td>
                              )}
                              <td className="p-4 flex gap-2 justify-center">
                                {studentStatusTab === 'Active' ? (
                                  <>
                                    <button title="Transfer / Passout" onClick={() => setStatusModalStudent(st)} className="bg-white/[0.05] hover:bg-white/10 text-slate-300 p-2 rounded-xl transition">
                                      <FileOutput size={15} />
                                    </button>
                                    <button title="Edit" onClick={() => handleEditClick(st)} className="bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 p-2 rounded-xl transition">
                                      <Edit size={15} />
                                    </button>
                                  </>
                                ) : (
                                  <button onClick={() => setTcPrintData(st)} className="bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5">
                                    <Printer size={13} /> Print TC
                                  </button>
                                )}
                                {!teacherSession && (
                                  <button title="Delete" onClick={() => handleDeleteStudent(st.id, st.student_class)} className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 p-2 rounded-xl transition">
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-14 text-slate-500">
                        <Users size={40} className="mb-3 opacity-25" />
                        <p className="text-xs font-semibold">কোনো স্টুডেন্ট পাওয়া যায়নি।</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= STAFF TAB ================= */}
            {!teacherSession && activeTab === 'staff' && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h3 className="text-2xl font-extrabold text-white">Staff & Teachers</h3>
                    <p className="text-xs text-slate-400">Manage staff profiles, salaries, and teacher portal logins.</p>
                  </div>
                  <button
                    onClick={() => {
                      setStaffData({ id: null, name: '', role: 'Teacher', phone: '', password: '', salary: 0, status: 'Active' });
                      setIsStaffModalOpen(true);
                    }}
                    className="btn-primary px-4 py-2.5 text-xs flex items-center gap-2"
                  >
                    <Plus size={15} /> Add Staff / Teacher
                  </button>
                </div>

                <div className="glass-panel rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left min-w-[640px]">
                      <thead className="bg-white/[0.04] text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/[0.08]">
                        <tr>
                          <th className="p-4">Name & Role</th>
                          <th className="p-4">Login Mobile</th>
                          <th className="p-4">Password</th>
                          <th className="p-4">Monthly Salary</th>
                          <th className="p-4 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05] text-sm">
                        {staffList.map((stf) => (
                          <tr key={stf.id} className="hover:bg-white/[0.03] transition">
                            <td className="p-4">
                              <p className="font-bold text-white">{stf.name}</p>
                              <span className="text-[10px] text-purple-300 font-bold bg-purple-500/15 px-2 py-0.5 rounded mt-1 inline-block uppercase">
                                {stf.role}
                              </span>
                            </td>
                            <td className="p-4 font-mono text-xs text-slate-300">{stf.phone || '-'}</td>
                            <td className="p-4">
                              <div className="inline-flex items-center gap-2 bg-[#070b16] border border-white/10 px-2.5 py-1.5 rounded-lg">
                                <span className={`font-mono text-xs font-bold tracking-wider ${visibleStaffPasswords[stf.id] ? 'text-amber-300' : 'text-slate-400'}`}>
                                  {visibleStaffPasswords[stf.id] ? (stf.password || 'Not set') : '••••••••'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleStaffPasswordVisibility(stf.id)}
                                  aria-label={visibleStaffPasswords[stf.id] ? 'Hide password' : 'Show password'}
                                  title={visibleStaffPasswords[stf.id] ? 'Hide password' : 'Show password'}
                                  className="text-slate-400 hover:text-white transition p-0.5 rounded"
                                >
                                  {visibleStaffPasswords[stf.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                                </button>
                              </div>
                            </td>
                            <td className="p-4 font-extrabold text-emerald-400 tabular-nums">
                              ₹{Number(stf.salary || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="p-4 flex gap-2 justify-center">
                              <button onClick={() => { setStaffData(stf); setIsStaffModalOpen(true); }} className="bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 p-2 rounded-xl">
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
                                className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 p-2 rounded-xl"
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ================= CLASS CONFIG TAB ================= */}
            {!teacherSession && activeTab === 'class_mgmt' && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-2xl font-extrabold text-white">Academic & Fee Configurations</h3>

                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                  {classList.map((cls) => (
                    <button
                      key={cls}
                      onClick={() => fetchClassConfigDetails(cls)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                        selectedConfigClass === cls ? 'btn-amber' : 'bg-white/[0.04] text-slate-400 border border-white/[0.08] hover:text-white'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="glass-panel rounded-2xl p-6 space-y-4">
                    <h4 className="text-base font-bold text-amber-400 flex items-center gap-2">
                      <Calendar size={17} /> Session & Subjects ({selectedConfigClass})
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-slate-400 block mb-1">Academic Year</label>
                        <input type="text" value={classConfig.academic_year || ''} onChange={(e) => setClassConfig({ ...classConfig, academic_year: e.target.value })} className="input-premium font-bold" />
                      </div>
                      <div>
                        <label className="text-slate-400 block mb-1">Session Start Month</label>
                        <select value={classConfig.start_month || 1} onChange={(e) => setClassConfig({ ...classConfig, start_month: e.target.value })} className="input-premium">
                          {MONTHS_NAME.map((m, idx) => <option key={idx} value={idx + 1}>{m}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                      <div className="flex justify-between text-[11px] font-bold text-slate-400 px-1">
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
                            className="input-premium flex-1 text-xs"
                          />
                          <input
                            type="number"
                            value={sub.oral || 0}
                            onChange={(e) => {
                              const updated = [...(classConfig.subjects || [])];
                              updated[idx] = { ...updated[idx], oral: parseInt(e.target.value, 10) || 0 };
                              setClassConfig({ ...classConfig, subjects: updated });
                            }}
                            className="input-premium w-16 text-center text-xs px-2"
                          />
                          <input
                            type="number"
                            value={sub.theory || 0}
                            onChange={(e) => {
                              const updated = [...(classConfig.subjects || [])];
                              updated[idx] = { ...updated[idx], theory: parseInt(e.target.value, 10) || 0 };
                              setClassConfig({ ...classConfig, subjects: updated });
                            }}
                            className="input-premium w-16 text-center text-xs px-2"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveSubjectField(idx)}
                            className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 p-2 rounded-xl"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      <button type="button" onClick={handleAddSubjectField} className="btn-ghost w-full py-2.5 text-xs text-indigo-300">
                        + Add New Subject
                      </button>
                    </div>
                  </div>

                  <div className="glass-panel rounded-2xl p-6 space-y-4">
                    <h4 className="text-base font-bold text-emerald-400">Default Fee Structure (₹)</h4>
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
                          <label className="block text-slate-400 mb-1">{f.label}</label>
                          <input
                            type="number"
                            value={classConfig[f.key] || 0}
                            onChange={(e) => setClassConfig({ ...classConfig, [f.key]: e.target.value })}
                            className="input-premium font-bold tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <button onClick={handleSaveClassConfig} disabled={isProcessing} className="btn-emerald px-7 py-3 text-xs flex items-center gap-2">
                  {isProcessing ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                  Save Configuration for {selectedConfigClass}
                </button>
              </div>
            )}

            {/* ================= ERP BILLING TAB ================= */}
            {!teacherSession && activeTab === 'erp' && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-2xl font-extrabold text-white">ERP Billing & Fee Collection</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="glass-card rounded-2xl p-6 flex items-center gap-4">
                    <div className="p-3.5 bg-emerald-500/15 text-emerald-400 rounded-2xl"><DollarSign size={28} /></div>
                    <div>
                      <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Total Collected</p>
                      <h4 className="text-3xl font-extrabold text-emerald-400 mt-0.5 tabular-nums">
                        ₹{totalCollectedRevenue.toLocaleString('en-IN')}
                      </h4>
                    </div>
                  </div>

                  <div className="glass-card rounded-2xl p-6 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="p-3.5 bg-rose-500/15 text-rose-400 rounded-2xl"><AlertCircle size={28} /></div>
                      <div>
                        <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Total Pending Dues</p>
                        <h4 className="text-3xl font-extrabold text-rose-400 mt-0.5 tabular-nums">
                          ₹{totalPendingDue.toLocaleString('en-IN')}
                        </h4>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowOnlyPendingList(!showOnlyPendingList)}
                      className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap"
                    >
                      {showOnlyPendingList ? 'Back to Billing' : `Defaulters (${pendingTransactionsList.length})`}
                    </button>
                  </div>
                </div>

                {!showOnlyPendingList ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4 space-y-5">
                      <div className="glass-panel rounded-2xl p-5 space-y-5">
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-2 font-bold uppercase tracking-wider">1. Select Class</label>
                          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                            {activeClasses.map((c) => (
                              <button
                                key={c}
                                onClick={() => { setErpSelectedClass(c); setErpStudent(null); }}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                                  erpSelectedClass === c ? 'btn-primary' : 'bg-[#070b16] text-slate-400 border border-white/10'
                                }`}
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] text-slate-400 block mb-2 font-bold uppercase tracking-wider">2. Select Student</label>
                          <select
                            disabled={!erpSelectedClass}
                            value={erpStudent?.id ? String(erpStudent.id) : ''}
                            onChange={(e) => handleSelectErpStudent(students.find((s) => String(s.id) === String(e.target.value)))}
                            className="input-premium font-bold disabled:opacity-50"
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
                          <div className="pt-5 border-t border-white/[0.08] space-y-3">
                            <h5 className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                              <Settings size={14} /> Custom Fee Override
                            </h5>
                            <div>
                              <label className="text-[11px] text-slate-400 block mb-1">Monthly Tuition (₹)</label>
                              <input type="number" value={agreedFees.monthly} onChange={(e) => setAgreedFees({ ...agreedFees, monthly: e.target.value })} className="input-premium font-bold" />
                            </div>
                            <div>
                              <label className="text-[11px] text-slate-400 block mb-1">Admission Fee (₹)</label>
                              <input type="number" value={agreedFees.admission} onChange={(e) => setAgreedFees({ ...agreedFees, admission: e.target.value })} className="input-premium font-bold" />
                            </div>
                            <button onClick={saveAgreedFeesToDB} className="btn-ghost w-full py-2.5 text-xs">
                              Save Student Fee Profile
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {erpStudent && erpClassConfig && (
                      <div className="lg:col-span-8 space-y-6">
                        {/* Monthly Status Grid */}
                        <div className="glass-panel rounded-2xl p-5">
                          <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
                            <h4 className="text-sm font-bold text-indigo-300 flex items-center gap-2">
                              <Calendar size={16} /> Fee Status Tracker ({erpClassConfig.academic_year || '2026'})
                            </h4>
                            {(() => {
                              const admFee = agreedFees.admission;
                              const admPaid = erpTransactions.filter((tx) => tx.fee_type === 'Admission Fee').reduce((s, tx) => s + getPaidAmount(tx), 0);
                              const isPaid = admPaid >= admFee && admFee > 0;
                              return (
                                <span className={`px-3 py-1 rounded-xl border text-xs font-bold ${
                                  isPaid ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                }`}>
                                  Admission: {isPaid ? 'PAID' : `DUE ₹${Math.max(0, admFee - admPaid)}`}
                                </span>
                              );
                            })()}
                          </div>

                          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                            {MONTHS_NAME.map((m, idx) => {
                              const statusObj = getMonthlyStatus(idx);
                              return (
                                <div key={idx} className={`p-2.5 rounded-xl text-center flex flex-col justify-center items-center h-20 border ${statusObj.bg} ${statusObj.border}`}>
                                  <span className={`text-xs font-bold ${statusObj.text}`}>{m.substring(0, 3)}</span>
                                  <span className={`text-[10px] mt-1 font-bold px-2 py-0.5 rounded-full ${statusObj.badgeBg} ${statusObj.text}`}>
                                    {statusObj.label}
                                  </span>
                                  {statusObj.subText && <span className="text-[9px] mt-0.5 text-slate-400">{statusObj.subText}</span>}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Payment Collection Box */}
                        <div className="glass-panel rounded-2xl p-6 space-y-5">
                          <h4 className="text-base font-bold text-emerald-400">Collect Payment</h4>
                          <div className="flex flex-wrap gap-2">
                            {FEE_OPTIONS.map((fee) => (
                              <button
                                type="button"
                                key={fee}
                                onClick={() => toggleFeeType(fee)}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                                  erpSelectedFeeTypes.includes(fee)
                                    ? 'bg-indigo-600 text-white border-indigo-500'
                                    : 'bg-[#070b16] text-slate-400 border-white/10 hover:text-white'
                                }`}
                              >
                                {fee}
                              </button>
                            ))}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#070b16] p-4 rounded-xl border border-white/[0.08]">
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Arrears</span>
                              <p className="text-2xl font-extrabold text-rose-400 mt-1 tabular-nums">₹{erpBaseAmount}</p>
                            </div>
                            <div>
                              <label className="text-xs text-slate-400 block mb-1">Discount (₹)</label>
                              <input type="number" value={erpDiscount} onChange={(e) => handleDiscountChange(e.target.value)} className="input-premium font-bold" />
                            </div>
                          </div>

                          <div>
                            <label className="text-xs text-emerald-400 block mb-1.5 font-bold uppercase tracking-wider">
                              Amount Receiving Now (₹)
                            </label>
                            <input
                              type="number"
                              value={erpPaidAmount}
                              onChange={(e) => setErpPaidAmount(e.target.value)}
                              className="input-premium border-emerald-500/40 text-emerald-400 font-extrabold text-2xl py-3.5 tabular-nums"
                            />
                          </div>

                          <button onClick={handleCreateInvoice} disabled={isProcessing} className="btn-emerald w-full py-3.5 text-sm flex justify-center items-center gap-2">
                            {isProcessing ? <Loader2 className="animate-spin" size={18} /> : <CreditCard size={18} />}
                            Generate Official Fee Receipt
                          </button>
                        </div>

                        {/* History */}
                        <div className="glass-panel rounded-2xl p-6 space-y-4">
                          <h4 className="text-sm font-bold text-indigo-300">Transaction History</h4>
                          {erpTransactions.length > 0 ? (
                            <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
                              <table className="w-full text-left text-xs min-w-[480px]">
                                <thead className="bg-white/[0.04] text-slate-400">
                                  <tr>
                                    <th className="p-3">Date</th>
                                    <th className="p-3">Particulars</th>
                                    <th className="p-3 text-right">Paid</th>
                                    <th className="p-3 text-right">Balance</th>
                                    <th className="p-3 text-center">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.05]">
                                  {erpTransactions.map((tx) => (
                                    <tr key={tx.id} className="hover:bg-white/[0.03]">
                                      <td className="p-3 text-slate-400">{new Date(tx.created_at).toLocaleDateString('en-IN')}</td>
                                      <td className="p-3 font-bold text-white">{tx.fee_type}</td>
                                      <td className="p-3 text-right font-extrabold text-emerald-400 tabular-nums">₹{getPaidAmount(tx)}</td>
                                      <td className="p-3 text-right font-bold text-rose-400 tabular-nums">{tx.pending_amount > 0 ? `₹${tx.pending_amount}` : '-'}</td>
                                      <td className="p-3 flex justify-center gap-2">
                                        <button onClick={() => viewReceiptFromHistory(tx)} className="bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-300 p-1.5 rounded-lg">
                                          <Printer size={14} />
                                        </button>
                                        <button onClick={() => setEditingTx({ ...tx, paid_amount: getPaidAmount(tx) })} className="bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 p-1.5 rounded-lg">
                                          <Edit size={14} />
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500 text-center py-6 border border-dashed border-white/10 rounded-xl">
                              No transactions recorded yet.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="glass-panel rounded-2xl p-6 space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-base font-bold text-rose-400">Defaulters List</h4>
                      <button onClick={() => setShowOnlyPendingList(false)} className="btn-ghost px-3.5 py-1.5 text-xs">
                        Close List
                      </button>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
                      <table className="w-full text-left text-xs min-w-[580px]">
                        <thead className="bg-white/[0.04] text-slate-400 uppercase">
                          <tr>
                            <th className="p-3.5">Student</th>
                            <th className="p-3.5">Fee Head</th>
                            <th className="p-3.5 text-right">Due Amount</th>
                            <th className="p-3.5 text-center">Contact</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05] text-sm">
                          {pendingTransactionsList.map((tx, idx) => (
                            <tr key={idx} className="hover:bg-white/[0.03]">
                              <td className="p-3.5">
                                <p className="font-bold text-white">{tx.students?.name}</p>
                                <p className="text-xs text-slate-400">{tx.students?.student_class} · Roll #{tx.students?.roll_no}</p>
                              </td>
                              <td className="p-3.5 text-slate-300 text-xs font-semibold">{tx.fee_type}</td>
                              <td className="p-3.5 text-right font-extrabold text-rose-400 tabular-nums">₹{tx.pending_amount}</td>
                              <td className="p-3.5 text-center">
                                {tx.students?.phone ? (
                                  <a href={`tel:${tx.students.phone}`} className="bg-emerald-500/15 text-emerald-300 px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
                                    <PhoneCall size={13} /> Call Parent
                                  </a>
                                ) : (
                                  <span className="text-xs text-slate-500">No Phone</span>
                                )}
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

            {/* ================= PVC ID CARD TAB ================= */}
            {activeTab === 'idcard' && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-2xl font-extrabold text-white">PVC ID Card Generator (ISO CR80)</h3>

                <div className="glass-panel rounded-2xl p-6 space-y-6">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-2 font-bold uppercase tracking-wider">1. Select Class</label>
                    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                      {activeClasses.map((c) => (
                        <button
                          key={c}
                          onClick={() => { setIdSelectedClass(c); setSelectedIdStudent(null); }}
                          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                            idSelectedClass === c ? 'btn-primary' : 'bg-[#070b16] text-slate-400 border border-white/10'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-2 font-bold uppercase tracking-wider">2. Select Student</label>
                    <select
                      disabled={!idSelectedClass}
                      value={selectedIdStudent?.id ? String(selectedIdStudent.id) : ''}
                      onChange={(e) => setSelectedIdStudent(students.find((s) => String(s.id) === String(e.target.value)))}
                      className="input-premium font-bold max-w-md disabled:opacity-50"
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
                    <div className="pt-6 border-t border-white/[0.08] flex flex-col md:flex-row gap-8 items-center md:items-start">
                      {/* Card Live Preview */}
                      <div className="w-[204px] h-[323px] bg-gradient-to-br from-[#0f172a] via-[#131c38] to-[#0c1a36] overflow-hidden relative flex flex-col text-white rounded-2xl border border-indigo-400/35 shadow-2xl shrink-0">
                        <div className="w-full bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-2 pt-2.5 pb-2 text-center shadow-md">
                          <div className="flex items-center justify-between gap-1 px-1">
                            {school.logo_url ? (
                              <img src={school.logo_url} className="w-6 h-6 rounded-full border border-white bg-white object-contain" alt="Logo" />
                            ) : (
                              <School size={16} className="text-amber-300" />
                            )}
                            <div className="flex-1 truncate">
                              <h2 className="font-black text-[10px] uppercase tracking-wide text-white truncate leading-tight">
                                {school.school_name || 'SCHOOL NAME'}
                              </h2>
                              <p className="text-[5.5px] text-blue-100 truncate leading-none mt-0.5">
                                {school.address || 'Institution Address'}
                              </p>
                            </div>
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(portalUrl)}`}
                              className="w-6 h-6 rounded bg-white p-0.5"
                              alt="QR"
                            />
                          </div>
                        </div>

                        <div className="flex justify-center mt-2.5">
                          <div className="p-[2px] bg-gradient-to-tr from-cyan-400 via-indigo-400 to-amber-400 rounded-full">
                            <img src={selectedIdStudent.photo_url || 'https://via.placeholder.com/150'} className="w-14 h-14 rounded-full object-cover bg-slate-900" alt="Student" />
                          </div>
                        </div>

                        <div className="text-center w-full mt-1.5 px-2">
                          <h3 className="font-black text-[12px] leading-tight text-white">{selectedIdStudent.name}</h3>
                          <span className="inline-block mt-1 bg-amber-400 text-slate-950 font-black text-[8px] px-2.5 py-0.5 rounded-full">
                            {selectedIdStudent.student_class} · Roll #{selectedIdStudent.roll_no}
                          </span>
                        </div>

                        <div className="bg-slate-950/70 mx-2.5 rounded-xl p-2 text-[7.5px] space-y-1 mt-2 border border-white/10">
                          <div className="flex justify-between"><span className="text-slate-400">Student ID:</span><span className="font-black text-cyan-300">{selectedIdStudent.unique_id}</span></div>
                          <div className="flex justify-between"><span className="text-slate-400">DOB:</span><span className="font-bold text-slate-200">{selectedIdStudent.dob || 'N/A'}</span></div>
                          <div className="flex justify-between"><span className="text-slate-400">Blood Group:</span><span className="font-black text-rose-400">{selectedIdStudent.blood_group || 'N/A'}</span></div>
                          <div className="flex justify-between"><span className="text-slate-400">Emergency:</span><span className="font-bold text-emerald-300 truncate max-w-[85px]">{selectedIdStudent.phone || 'N/A'}</span></div>
                        </div>

                        {selectedIdStudent.unique_id && (
                          <div className="flex justify-center items-center mt-auto mb-2 bg-white px-2 py-0.5 mx-4 rounded h-6">
                            <img
                              src={`https://bwipjs-api.metafloor.com/?bcid=code128&text=${selectedIdStudent.unique_id}&scale=2&height=8&includetext=false`}
                              alt="barcode"
                              className="h-full w-full object-contain"
                            />
                          </div>
                        )}
                        <div className="w-full h-1.5 bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500"></div>
                      </div>

                      <div className="space-y-4">
                        <h4 className="text-xl font-extrabold text-white">ISO CR80 Print-Ready Layout</h4>
                        <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
                          Calibrated to exact 54 × 85.6 mm standard PVC card dimensions with live QR portal code and Code-128 attendance barcode.
                        </p>
                        <button onClick={() => setPrintIdCard(true)} className="btn-primary px-6 py-3 text-xs flex items-center gap-2">
                          <Printer size={16} /> Launch Print Preview
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ================= SCHOOL PROFILE TAB ================= */}
            {!teacherSession && activeTab === 'profile' && (
              <div className="space-y-6 animate-fade-in pb-10">
                <div className="flex justify-between items-center">
                  <h3 className="text-2xl font-extrabold text-white">School Profile & Branding</h3>
                  <button onClick={() => setEditSchool(!editSchool)} className="btn-primary px-4 py-2 text-xs flex items-center gap-1.5">
                    {editSchool ? <><X size={15} /> Cancel</> : <><Edit size={15} /> Edit Profile</>}
                  </button>
                </div>

                {editSchool ? (
                  <div className="glass-panel rounded-2xl p-6 sm:p-8">
                    <form onSubmit={handleUpdateSchool} className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">School Name *</label>
                          <input type="text" value={school.school_name || ''} onChange={(e) => setSchool({ ...school, school_name: e.target.value })} className="input-premium font-bold" required />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Established Year</label>
                          <input type="text" value={school.estd_year || ''} onChange={(e) => setSchool({ ...school, estd_year: e.target.value })} className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Logo URL</label>
                          <input type="url" value={school.logo_url || ''} onChange={(e) => setSchool({ ...school, logo_url: e.target.value })} className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Cover Banner URL</label>
                          <input type="url" value={school.cover_url || ''} onChange={(e) => setSchool({ ...school, cover_url: e.target.value })} className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Govt. Registration No</label>
                          <input type="text" value={school.reg_no || ''} onChange={(e) => setSchool({ ...school, reg_no: e.target.value })} className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Education Board</label>
                          <input type="text" value={school.board || ''} onChange={(e) => setSchool({ ...school, board: e.target.value })} placeholder="e.g. WBBSE / CBSE" className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Medium</label>
                          <select value={school.medium || ''} onChange={(e) => setSchool({ ...school, medium: e.target.value })} className="input-premium">
                            <option value="">Select Medium</option>
                            <option value="Bengali">Bengali</option>
                            <option value="English">English</option>
                            <option value="Hindi">Hindi</option>
                            <option value="Arabic">Arabic</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Principal / Headmaster</label>
                          <input type="text" value={school.principal_name || ''} onChange={(e) => setSchool({ ...school, principal_name: e.target.value })} className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Primary Phone</label>
                          <input type="text" value={school.phone || ''} onChange={(e) => setSchool({ ...school, phone: e.target.value })} className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Alternate / WhatsApp</label>
                          <input type="text" value={school.alternate_phone || ''} onChange={(e) => setSchool({ ...school, alternate_phone: e.target.value })} className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Official Email</label>
                          <input type="email" value={school.email || ''} onChange={(e) => setSchool({ ...school, email: e.target.value })} className="input-premium" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Website URL</label>
                          <input type="url" value={school.website || ''} onChange={(e) => setSchool({ ...school, website: e.target.value })} className="input-premium" />
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-xs text-slate-400 block mb-1">Full Postal Address</label>
                          <textarea rows={3} value={school.address || ''} onChange={(e) => setSchool({ ...school, address: e.target.value })} className="input-premium resize-none" />
                        </div>
                      </div>
                      <button type="submit" disabled={isProcessing} className="btn-emerald w-full py-3.5 text-sm flex justify-center items-center gap-2">
                        {isProcessing ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
                        Save School Settings
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="glass-panel rounded-3xl overflow-hidden">
                    <div
                      className="h-44 w-full bg-slate-800 relative"
                      style={{
                        backgroundImage: `url(${school.cover_url || 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?q=80&w=2070&auto=format&fit=crop'})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0c1222] via-[#0c1222]/50 to-transparent" />
                      <span className="absolute top-4 right-4 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 backdrop-blur-md">
                        <BadgeCheck size={13} /> Verified Campus
                      </span>
                    </div>

                    <div className="px-6 sm:px-8 pb-6 -mt-14 relative flex flex-col sm:flex-row gap-5 items-center sm:items-end border-b border-white/[0.08]">
                      <div className="w-28 h-28 rounded-2xl border-4 border-[#0c1222] bg-slate-900 shadow-2xl flex items-center justify-center overflow-hidden shrink-0">
                        {school.logo_url ? <img src={school.logo_url} alt="Logo" className="w-full h-full object-contain bg-white p-1" /> : <School className="text-slate-500" size={44} />}
                      </div>
                      <div className="text-center sm:text-left pb-1">
                        <h2 className="text-2xl font-extrabold text-white">{school.school_name || 'School Name Not Set'}</h2>
                        <p className="text-xs text-slate-400 mt-1 flex items-center justify-center sm:justify-start gap-1">
                          <MapPin size={13} className="text-cyan-400" /> {school.address || 'Address not configured'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 p-6 sm:p-8">
                      <div className="bg-[#070b16] border border-white/[0.07] p-5 rounded-2xl space-y-3.5 text-xs">
                        <h4 className="uppercase tracking-widest font-bold text-slate-400 border-b border-white/[0.07] pb-2">Contact</h4>
                        <p className="flex items-center gap-2.5"><PhoneCall size={15} className="text-indigo-400" /> <strong>{school.phone || 'N/A'}</strong></p>
                        <p className="flex items-center gap-2.5"><Phone size={15} className="text-amber-400" /> <span>{school.alternate_phone || 'N/A'}</span></p>
                        <p className="flex items-center gap-2.5"><Mail size={15} className="text-emerald-400" /> <span>{school.email || 'N/A'}</span></p>
                        <p className="flex items-center gap-2.5"><Globe size={15} className="text-cyan-400" /> <span>{school.website || 'N/A'}</span></p>
                      </div>

                      <div className="bg-[#070b16] border border-white/[0.07] p-5 rounded-2xl space-y-3.5 text-xs">
                        <h4 className="uppercase tracking-widest font-bold text-slate-400 border-b border-white/[0.07] pb-2">Academic</h4>
                        <p className="flex items-center gap-2.5"><FileText size={15} className="text-rose-400" /> Reg: <strong>{school.reg_no || 'N/A'}</strong></p>
                        <p className="flex items-center gap-2.5"><BookOpen size={15} className="text-indigo-400" /> Board: <strong>{school.board || 'N/A'}</strong></p>
                        <p className="flex items-center gap-2.5"><Globe size={15} className="text-emerald-400" /> Medium: <strong>{school.medium || 'N/A'}</strong></p>
                        <p className="flex items-center gap-2.5"><Calendar size={15} className="text-amber-400" /> Estd: <strong>{school.estd_year || 'N/A'}</strong></p>
                      </div>

                      <div className="bg-[#070b16] border border-white/[0.07] p-5 rounded-2xl flex flex-col justify-between text-xs">
                        <div className="space-y-3">
                          <h4 className="uppercase tracking-widest font-bold text-slate-400 border-b border-white/[0.07] pb-2">Administration</h4>
                          <p className="flex items-center gap-2.5"><UserCheck size={15} className="text-purple-400" /> Principal: <strong>{school.principal_name || 'N/A'}</strong></p>
                        </div>
                        <div className="mt-5 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                          <p className="text-[10px] uppercase font-bold text-indigo-300">Campus Snapshot</p>
                          <p className="text-slate-300 mt-1">Active Students: <strong className="text-white">{activeStudentsList.length}</strong></p>
                          <p className="text-slate-300 mt-0.5">Active Classes: <strong className="text-white">{activeClasses.length}</strong></p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </>
  );
}
