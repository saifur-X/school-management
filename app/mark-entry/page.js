'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { normalizeImageUrl, handleImgError } from '../../lib/imageUrl';
import { hasStaffPermission } from '../../lib/permissions';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ThemeToggle from '../../components/ThemeToggle';
import {
  ArrowLeft, Printer, X, Save, CheckCircle2, AlertCircle, Loader2, Award, FileSpreadsheet, ShieldAlert,
} from 'lucide-react';

export default function MarkEntryPage() {
  const [authorized, setAuthorized] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [activeClasses, setActiveClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [examName, setExamName] = useState('Annual Examination 2026');
  const [debouncedExamName, setDebouncedExamName] = useState('Annual Examination 2026');
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState({});
  const [school, setSchool] = useState({});
  const [printData, setPrintData] = useState(null);
  const [broadsheetOpen, setBroadsheetOpen] = useState(false);
  const [loadingClass, setLoadingClass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const toastTimerRef = useRef(null);

  const router = useRouter();
  const { viewMode, setViewMode, isMobileView, screenIsMobile } = useViewMode();

  const showToast = (message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ show: true, message, type });
    toastTimerRef.current = setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedExamName(examName), 450);
    return () => clearTimeout(timer);
  }, [examName]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (printData) setPrintData(null);
        else if (broadsheetOpen) setBroadsheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [printData, broadsheetOpen]);

  useEffect(() => {
    const verifyAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          setAuthorized(true);
          fetchInitialData();
          return;
        }
      } catch (_) {}

      const localTeacher = typeof window !== 'undefined' ? localStorage.getItem('teacher_session') : null;
      if (localTeacher) {
        try {
          let teacher = JSON.parse(localTeacher);
          if (teacher?.id) {
            const { data: fresh } = await supabase
              .from('staff')
              .select('*')
              .eq('id', teacher.id)
              .maybeSingle();
            if (fresh) {
              teacher = fresh;
              try {
                localStorage.setItem('teacher_session', JSON.stringify(fresh));
              } catch (_) {}
            }
          }
          if (teacher.status && String(teacher.status).trim().toLowerCase() !== 'active') {
            localStorage.removeItem('teacher_session');
            router.replace('/login');
            return;
          }
          if (!hasStaffPermission(teacher, 'mark_entry')) {
            setAccessDenied(true);
            return;
          }
          setAuthorized(true);
          fetchInitialData();
          return;
        } catch {
          localStorage.removeItem('teacher_session');
        }
      }
      router.replace('/login');
    };
    verifyAuth();
  }, [router]);

  useEffect(() => {
    if (authorized && selectedClass) {
      fetchClassData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorized, selectedClass, debouncedExamName]);

  const fetchInitialData = async () => {
    const [{ data: schoolData }, { data: stData }] = await Promise.all([
      supabase.from('school_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('students').select('student_class, status'),
    ]);
    if (schoolData) setSchool(schoolData);

    if (stData && stData.length > 0) {
      const activeOnly = stData.filter(
        (s) => !s.status || String(s.status).trim().toLowerCase() === 'active'
      );
      const active = [...new Set(activeOnly.map((s) => s.student_class?.trim()).filter(Boolean))];
      setActiveClasses(active);
      if (active.length > 0) setSelectedClass(active[0]);
    }
  };

  const fetchClassData = async () => {
    setLoadingClass(true);
    try {
      const [{ data: configData }, { data: studentData }, { data: savedMarksData }] = await Promise.all([
        supabase.from('class_configs').select('subjects').eq('class_name', selectedClass).maybeSingle(),
        supabase.from('students').select('*').eq('student_class', selectedClass).order('roll_no', { ascending: true }),
        supabase.from('marksheets').select('*').eq('class_name', selectedClass).eq('exam_name', debouncedExamName),
      ]);

      if (configData && Array.isArray(configData.subjects) && configData.subjects.length > 0) {
        setSubjects(configData.subjects);
      } else {
        setSubjects([
          { name: 'Bengali', oral: 20, theory: 80 },
          { name: 'English', oral: 20, theory: 80 },
          { name: 'Mathematics', oral: 20, theory: 80 },
        ]);
      }

      const activeStudents = (studentData || []).filter(
        (s) => !s.status || String(s.status).trim().toLowerCase() === 'active'
      );
      setStudents(activeStudents);

      if (savedMarksData && savedMarksData.length > 0) {
        const loadedMarksObj = {};
        savedMarksData.forEach((row) => {
          loadedMarksObj[row.student_id] = row.marks_data || {};
        });
        setMarks(loadedMarksObj);
      } else {
        setMarks({});
      }
    } catch (_) {
      showToast('Failed to load class marks.', 'error');
    } finally {
      setLoadingClass(false);
    }
  };

  const handleGridKeyDown = (e, rowIdx, colIdx) => {
    const key = e.key;
    if (!['Enter', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(key)) return;
    let nextRow = rowIdx;
    let nextCol = colIdx;
    if (key === 'Enter' || key === 'ArrowDown') nextRow += 1;
    else if (key === 'ArrowUp') nextRow -= 1;
    else if (key === 'ArrowRight') nextCol += 1;
    else if (key === 'ArrowLeft') nextCol -= 1;
    const selector = `input[data-grid-row="${nextRow}"][data-grid-col="${nextCol}"]`;
    const target = document.querySelector(selector);
    if (target) {
      e.preventDefault();
      target.focus();
      target.select?.();
    }
  };

  const handleMarkChange = (stId, subName, type, val, maxMark) => {
    // Allow valid integers and decimals (e.g. 18.5)
    let numVal = val === '' ? '' : Number(val);
    if (numVal !== '' && !Number.isFinite(numVal)) numVal = '';
    if (numVal !== '' && numVal > maxMark) {
      showToast(`${subName} (${type}) maximum marks is ${maxMark}.`, 'error');
      numVal = maxMark;
    } else if (numVal !== '' && numVal < 0) {
      numVal = 0;
    }

    setMarks((prev) => ({
      ...prev,
      [stId]: { ...(prev[stId] || {}), [`${subName}_${type}`]: numVal },
    }));
  };

  const handleAutoSave = async (stId) => {
    const studentMarks = marks[stId];
    if (!studentMarks) return;
    setSaveStatus('Saving...');
    try {
      const { error } = await supabase
        .from('marksheets')
        .upsert(
          [{ student_id: stId, class_name: selectedClass, exam_name: examName, marks_data: studentMarks }],
          { onConflict: 'student_id,exam_name' }
        );
      if (!error) {
        setSaveStatus('Saved');
        setTimeout(() => setSaveStatus(''), 2000);
      } else {
        setSaveStatus('');
        showToast('Auto-save error: ' + error.message, 'error');
      }
    } catch (_) {
      setSaveStatus('');
    }
  };

  const handleSaveAllMarks = async () => {
    setSaving(true);
    try {
      const markEntries = Object.keys(marks)
        .filter((studentId) => marks[studentId] && Object.keys(marks[studentId]).length > 0)
        .map((studentId) => ({
          student_id: studentId,
          class_name: selectedClass,
          exam_name: examName,
          marks_data: marks[studentId],
        }));

      if (markEntries.length === 0) {
        showToast('No marks entered yet.', 'error');
        return;
      }

      const { error } = await supabase
        .from('marksheets')
        .upsert(markEntries, { onConflict: 'student_id,exam_name' });

      if (error) showToast('Save failed: ' + error.message, 'error');
      else showToast('All marks saved successfully.');
    } catch (err) {
      showToast('Save failed: ' + (err?.message || 'Unexpected error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const calculateGrade = (pct) => {
    if (pct >= 80) return 'A+';
    if (pct >= 70) return 'A';
    if (pct >= 60) return 'A-';
    if (pct >= 50) return 'B';
    if (pct >= 40) return 'C';
    if (pct >= 33) return 'D';
    return 'F';
  };

  const computeStudentSummary = (stId) => {
    const m = marks[stId] || {};
    let grandTotal = 0;
    let maxTotal = 0;
    let hasFailed = false;

    subjects.forEach((sub) => {
      const oralMax = Number(sub.oral) || 0;
      const theoryMax = Number(sub.theory) || 0;
      const subMax = oralMax + theoryMax;
      const oral = Number(m[`${sub.name}_oral`]) || 0;
      const theory = Number(m[`${sub.name}_theory`]) || 0;
      const total = oral + theory;
      const subPct = subMax > 0 ? (total / subMax) * 100 : 0;
      if (subMax > 0 && subPct < 33) hasFailed = true;
      grandTotal += total;
      maxTotal += subMax;
    });

    const percentage = maxTotal > 0 ? (grandTotal / maxTotal) * 100 : 0;
    return {
      grandTotal,
      maxTotal,
      percentage,
      grade: hasFailed ? 'F' : calculateGrade(percentage),
      passed: !hasFailed && maxTotal > 0 && grandTotal > 0,
    };
  };

  const toOrdinal = (n) => {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    if (n % 10 === 1) return `${n}st`;
    if (n % 10 === 2) return `${n}nd`;
    if (n % 10 === 3) return `${n}rd`;
    return `${n}th`;
  };

  const classRankMap = (() => {
    const rows = students.map((st) => ({ id: st.id, ...computeStudentSummary(st.id) }));
    const passedSorted = rows.filter((r) => r.passed).sort((a, b) => b.grandTotal - a.grandTotal);
    const map = {};
    let rank = 0;
    let prev = -1;
    passedSorted.forEach((item, idx) => {
      if (item.grandTotal !== prev) {
        rank = idx + 1;
        prev = item.grandTotal;
      }
      map[item.id] = rank;
    });
    return map;
  })();

  if (accessDenied) {
    return (
      <div className="min-h-screen cream-canvas flex items-center justify-center p-4">
        <div className="editorial-panel rounded-2xl max-w-md w-full p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-accent-soft text-accent-text flex items-center justify-center">
            <ShieldAlert size={24} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Access Restricted</h1>
          <p className="text-xs text-ink-muted leading-relaxed">
            Your account does not have permission for Mark Entry &amp; Transcripts. Contact your administrator.
          </p>
          <Link href="/" className="btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-2">
            <ArrowLeft size={14} /> Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen cream-canvas flex items-center justify-center text-ink-secondary font-medium text-sm">
        <Loader2 className="animate-spin mr-2 text-accent" size={18} /> Verifying access...
      </div>
    );
  }

  return (
    <div
      className={`marksheet-page-shell min-h-screen cream-canvas text-ink ${isMobileView ? 'p-3.5' : 'p-6 lg:p-8'} font-sans ${
        viewMode === 'mobile' && !screenIsMobile ? 'max-w-[440px] mx-auto border-x border-line-subtle shadow-elevated' : ''
      } ${viewMode === 'desktop' && screenIsMobile ? 'min-w-[1040px]' : ''}`}
    >
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page { size: A4 landscape; margin: 6mm; }
          html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; min-height: 0 !important; height: auto !important; background: #ffffff !important; color: #0F172A !important; overflow: visible !important; }
          .no-print { display: none !important; }
          .marksheet-page-shell { min-height: 0 !important; height: auto !important; padding: 0 !important; margin: 0 !important; max-width: none !important; min-width: 0 !important; border: none !important; box-shadow: none !important; background: #ffffff !important; }
          .marksheet-print-overlay { position: static !important; inset: auto !important; width: 100% !important; height: auto !important; min-height: 0 !important; overflow: visible !important; padding: 0 !important; margin: 0 !important; display: block !important; background: #ffffff !important; }
          .print-wrapper { width: 100% !important; height: auto !important; margin: 0 !important; padding: 0 !important; display: block !important; page-break-inside: avoid !important; break-inside: avoid !important; }
          .print-wrapper:not(:last-child) { page-break-after: always !important; break-after: page !important; }
          .print-card { width: 100% !important; max-width: 100% !important; min-height: 185mm !important; height: auto !important; border: 3px solid #0E1F1C !important; border-radius: 10px !important; padding: 14px 18px !important; box-sizing: border-box !important; box-shadow: none !important; margin: 0 !important; display: flex !important; flex-direction: column !important; justify-content: space-between !important; }
        }
      ` }} />

      {toast.show && (
        <div
          className={`fixed bottom-5 right-5 z-[90] px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-semibold no-print animate-fade-in ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-[#0E1F1C] text-white border border-teal-400/35'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} className="text-teal-300" />}
          {toast.message}
        </div>
      )}

      {/* PRINT MARKSHEET OVERLAY */}
      {printData && (
        <div className="marksheet-print-overlay fixed inset-0 bg-slate-950/75 text-slate-900 z-50 overflow-y-auto p-4 print:p-0 print:bg-white print:overflow-visible flex flex-col items-center">
          <div className="max-w-5xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setPrintData(null)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={15} /> Close Preview
            </button>
            <button onClick={() => window.print()} className="btn-primary px-5 py-2.5 text-xs flex items-center gap-2">
              <Printer size={15} /> Print / Save PDF
            </button>
          </div>

          {printData.map((st) => {
            const m = marks[st.id] || {};
            const summary = computeStudentSummary(st.id);

            return (
              <div key={st.id} className="keep-light print-wrapper bg-white mb-8 print:mb-0">
                <div className="print-card relative overflow-hidden bg-white border-4 border-[#0E1F1C] p-6 rounded-xl shadow-xl flex flex-col justify-between max-w-5xl w-full">
                  {school.logo_url && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                      <img
                        src={normalizeImageUrl(school.logo_url, 600)}
                        referrerPolicy="no-referrer"
                        onError={handleImgError(school.logo_url, false)}
                        alt=""
                        aria-hidden="true"
                        className="w-72 h-72 object-contain opacity-[0.07] select-none"
                      />
                    </div>
                  )}
                  <div className="relative z-10">
                    <div className="flex flex-col items-center text-center border-b-2 border-[#0E1F1C] pb-2.5 mb-3">
                      {school.logo_url && (
                        <img
                          src={normalizeImageUrl(school.logo_url, 600)}
                          referrerPolicy="no-referrer"
                          onError={handleImgError(school.logo_url, false)}
                          className="w-14 h-14 object-contain mb-1.5 rounded-xl"
                          alt="Logo"
                        />
                      )}
                      <h2 className="text-2xl font-extrabold uppercase tracking-wider text-[#0E1F1C] leading-tight">
                        {school.school_name || 'SCHOOL MANAGEMENT SYSTEM'}
                      </h2>
                      <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                        {school.address} {school.phone ? `| Contact: ${school.phone}` : ''}
                      </p>
                      <div className="mt-1.5 inline-block bg-[#0E1F1C] text-white font-bold px-4 py-0.5 rounded-full text-[11px] uppercase tracking-wider">
                        OFFICIAL ACADEMIC TRANSCRIPT — {examName}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] mb-3 bg-[#F3F5F7] p-3 rounded-lg border border-slate-300">
                      <p><strong>Student Name:</strong> {st.name}</p>
                      <p><strong>Roll No:</strong> #{st.roll_no}</p>
                      <p><strong>Class:</strong> {st.student_class}</p>
                      <p><strong>Father&apos;s Name:</strong> {st.father_name || 'N/A'}</p>
                      <p><strong>Date of Birth:</strong> {st.dob || 'N/A'}</p>
                      <p><strong>Student ID:</strong> {st.unique_id || 'N/A'}</p>
                    </div>

                    <table className="w-full text-left text-[11px] border-collapse border border-slate-900 mb-3">
                      <thead>
                        <tr className="bg-[#E6F4F1] text-[#0E1F1C] border-b border-slate-900">
                          <th className="p-2 border-r border-slate-900">Subject</th>
                          <th className="p-2 border-r border-slate-900 text-center">Oral (Max)</th>
                          <th className="p-2 border-r border-slate-900 text-center">Oral (Obt)</th>
                          <th className="p-2 border-r border-slate-900 text-center">Theory (Max)</th>
                          <th className="p-2 border-r border-slate-900 text-center">Theory (Obt)</th>
                          <th className="p-2 border-r border-slate-900 text-center">Total (Obt / Max)</th>
                          <th className="p-2 text-center">Grade</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subjects.map((sub, idx) => {
                          const oralMax = Number(sub.oral) || 0;
                          const theoryMax = Number(sub.theory) || 0;
                          const subMax = oralMax + theoryMax;
                          const oral = Number(m[`${sub.name}_oral`]) || 0;
                          const theory = Number(m[`${sub.name}_theory`]) || 0;
                          const total = oral + theory;
                          const subPct = subMax > 0 ? (total / subMax) * 100 : 0;
                          return (
                            <tr key={idx} className="border-b border-slate-900">
                              <td className="p-2 border-r border-slate-900 font-bold">{sub.name}</td>
                              <td className="p-2 border-r border-slate-900 text-center tnum">{oralMax}</td>
                              <td className="p-2 border-r border-slate-900 text-center font-medium tnum">{oral}</td>
                              <td className="p-2 border-r border-slate-900 text-center tnum">{theoryMax}</td>
                              <td className="p-2 border-r border-slate-900 text-center font-medium tnum">{theory}</td>
                              <td className="p-2 border-r border-slate-900 text-center font-black tnum">{total} / {subMax}</td>
                              <td className="p-2 text-center font-black text-[#0E1F1C]">{calculateGrade(subPct)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    <div className="grid grid-cols-5 gap-2 bg-[#F3F5F7] p-3 rounded-lg border border-slate-300 text-[11px]">
                      <p><strong>Grand Total:</strong> {summary.grandTotal} / {summary.maxTotal}</p>
                      <p><strong>Percentage:</strong> {summary.percentage.toFixed(1)}%</p>
                      <p><strong>Final Grade:</strong> <span className="font-black">{summary.grade}</span></p>
                      <p><strong>Class Rank:</strong> <span className="text-[#0A5A4D] font-black">{classRankMap[st.id] ? toOrdinal(classRankMap[st.id]) : '-'}</span></p>
                      <p>
                        <strong>Result:</strong>{' '}
                        <span className={`font-black ${summary.passed ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {summary.passed ? 'PASSED' : 'NEEDS IMPROVEMENT'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="text-center pt-2 border-t border-dashed border-slate-400 mt-3 flex justify-between items-end px-10">
                    <div className="text-center">
                      <div className="w-32 border-b border-slate-900 mb-1"></div>
                      <p className="text-[10px] text-slate-600 font-bold">Class Teacher</p>
                    </div>
                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-2">Computer-generated academic record</p>
                    <div className="text-center">
                      <div className="w-32 border-b border-slate-900 mb-1"></div>
                      <p className="text-[10px] text-slate-600 font-bold">Principal Signature</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MASTER BROADSHEET PRINT OVERLAY */}
      {broadsheetOpen && (
        <div className="marksheet-print-overlay fixed inset-0 bg-slate-950/75 text-slate-900 z-50 overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-6xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setBroadsheetOpen(false)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={15} /> Close Broadsheet
            </button>
            <button onClick={() => window.print()} className="btn-primary px-5 py-2.5 text-xs flex items-center gap-2">
              <Printer size={15} /> Print / Save Broadsheet PDF
            </button>
          </div>
          <div className="keep-light print-wrapper bg-white max-w-6xl w-full">
            <div className="print-card relative overflow-hidden bg-white border-4 border-[#0E1F1C] p-6 rounded-xl shadow-xl w-full">
              {school.logo_url && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                  <img src={normalizeImageUrl(school.logo_url, 600)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="" className="w-72 h-72 object-contain opacity-[0.07]" />
                </div>
              )}
              <div className="relative z-10">
                <div className="text-center border-b-2 border-[#0E1F1C] pb-3 mb-4">
                  <h2 className="text-xl font-extrabold uppercase text-[#0E1F1C]">{school.school_name || 'i MS SCHOOL'}</h2>
                  <p className="text-xs font-bold text-[#0A5A4D] uppercase tracking-wider mt-0.5">
                    MASTER TABULATION / BROADSHEET REGISTER — {selectedClass} · {examName}
                  </p>
                </div>
                <table className="w-full text-[11px] border-collapse border border-slate-900">
                  <thead>
                    <tr className="bg-[#E6F4F1] text-[#0E1F1C]">
                      <th className="p-2 border border-slate-900 text-center">Roll</th>
                      <th className="p-2 border border-slate-900 text-left">Student Name</th>
                      {subjects.map((sub, i) => (
                        <th key={i} className="p-2 border border-slate-900 text-center">{sub.name}</th>
                      ))}
                      <th className="p-2 border border-slate-900 text-center">Total</th>
                      <th className="p-2 border border-slate-900 text-center">%</th>
                      <th className="p-2 border border-slate-900 text-center">Grade</th>
                      <th className="p-2 border border-slate-900 text-center">Rank</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((st) => {
                      const m = marks[st.id] || {};
                      const sum = computeStudentSummary(st.id);
                      const r = classRankMap[st.id];
                      return (
                        <tr key={st.id}>
                          <td className="p-1.5 border border-slate-900 text-center font-bold tnum">#{st.roll_no}</td>
                          <td className="p-1.5 border border-slate-900 font-bold">{st.name}</td>
                          {subjects.map((sub, i) => {
                            const tot = (Number(m[`${sub.name}_oral`]) || 0) + (Number(m[`${sub.name}_theory`]) || 0);
                            return <td key={i} className="p-1.5 border border-slate-900 text-center tnum">{tot}</td>;
                          })}
                          <td className="p-1.5 border border-slate-900 text-center font-black tnum">{sum.grandTotal}/{sum.maxTotal}</td>
                          <td className="p-1.5 border border-slate-900 text-center tnum">{sum.percentage.toFixed(1)}%</td>
                          <td className="p-1.5 border border-slate-900 text-center font-black">{sum.grade}</td>
                          <td className={`p-1.5 border border-slate-900 text-center font-black ${r ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {r ? toOrdinal(r) : 'FAIL'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="flex justify-between items-end pt-10 px-8 text-[11px] font-bold text-slate-700">
                  <span className="border-t border-slate-800 pt-1 px-4">Class Teacher</span>
                  <span className="border-t border-slate-800 pt-1 px-4">Principal Signature</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MAIN INTERFACE */}
      <div className="max-w-7xl mx-auto no-print space-y-5">
        <div className="editorial-panel rounded-2xl px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Link href="/" className="btn-outline-forest px-3.5 py-2 text-xs inline-flex items-center gap-1.5 shrink-0">
              <ArrowLeft size={14} /> Dashboard
            </Link>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-ink flex items-center gap-2">
                <FileSpreadsheet size={18} className="text-accent" />
                Mark Entry &amp; Transcripts
              </h1>
              <p className="text-xs text-ink-muted">Arrow keys to navigate cells · Auto-saves on blur · Live rank calculation</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {saveStatus && (
              <div className="flex items-center gap-1.5 font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-lg text-xs">
                <CheckCircle2 size={13} /> {saveStatus}
              </div>
            )}
            <ThemeToggle compact={isMobileView} />
            <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} compact={isMobileView} />
          </div>
        </div>

        {/* Class Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {activeClasses.length > 0 ? (
            activeClasses.map((cls) => (
              <button
                key={cls}
                onClick={() => setSelectedClass(cls)}
                className={`px-3.5 py-1.5 rounded-xl font-semibold text-xs whitespace-nowrap transition ${
                  selectedClass === cls
                    ? 'bg-accent text-white shadow-sm'
                    : 'bg-surface text-ink-secondary border border-line-subtle hover:border-accent-border hover:text-ink'
                }`}
              >
                {cls}
              </button>
            ))
          ) : (
            <div className="text-xs text-ink-muted font-medium px-2">No active classes found.</div>
          )}
        </div>

        {selectedClass && (
          <div className="editorial-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row gap-3 justify-between bg-surface-muted p-4 rounded-xl border border-line-subtle">
              <div className="flex-1 min-w-0">
                <label htmlFor="exam-title" className="text-[11px] uppercase tracking-wider font-semibold text-ink-muted block mb-1">
                  Examination Title
                </label>
                <input
                  id="exam-title"
                  type="text"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  className="input-editorial font-semibold bg-surface"
                />
              </div>
              <div className="flex items-end gap-2 flex-wrap">
                <button onClick={handleSaveAllMarks} disabled={saving} className="btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5">
                  {saving ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} />}
                  Save All Marks
                </button>
                <button onClick={() => setPrintData(students)} className="btn-forest px-4 py-2.5 text-xs flex items-center gap-1.5">
                  <Printer size={14} /> Bulk Marksheets ({students.length})
                </button>
                <button onClick={() => setBroadsheetOpen(true)} className="btn-outline-forest px-4 py-2.5 text-xs flex items-center gap-1.5">
                  <Award size={14} className="text-accent" /> Broadsheet PDF
                </button>
              </div>
            </div>

            {loadingClass ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-ink-muted">
                <Loader2 className="animate-spin text-accent" size={16} /> Loading {selectedClass} marks...
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line-subtle">
                <table className="w-full text-left text-xs border-collapse min-w-[850px]">
                  <thead className="bg-surface-muted text-ink border-b border-line-subtle">
                    <tr>
                      <th className="p-3.5 border-r border-line-subtle sticky left-0 z-10 bg-surface-muted min-w-[200px]">
                        Roll &amp; Student
                      </th>
                      {subjects.map((sub, idx) => (
                        <th key={idx} className="p-3 text-center border-r border-line-subtle">
                          <span className="font-semibold text-ink">{sub.name}</span>
                          <div className="text-[10px] text-accent-text font-medium mt-0.5 tnum">
                            O: {sub.oral} · T: {sub.theory}
                          </div>
                        </th>
                      ))}
                      <th className="p-3 text-center border-r border-line-subtle">Total &amp; Grade</th>
                      <th className="p-3 text-center">Print</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle bg-surface">
                    {students.map((st, rowIdx) => {
                      const m = marks[st.id] || {};
                      const summary = computeStudentSummary(st.id);
                      return (
                        <tr key={st.id} className="hover:bg-surface-muted/70 transition">
                          <td className="p-3 font-medium border-r border-line-subtle sticky left-0 z-10 bg-surface">
                            <span className="text-accent font-bold mr-1.5 tnum">#{st.roll_no}</span>
                            <span className="text-ink font-semibold">{st.name}</span>
                          </td>
                          {subjects.map((sub, idx) => (
                            <td key={idx} className="p-2 text-center border-r border-line-subtle">
                              <div className="flex gap-1.5 justify-center">
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  max={Number(sub.oral) || 0}
                                  placeholder="O"
                                  data-grid-row={rowIdx}
                                  data-grid-col={idx * 2}
                                  onKeyDown={(e) => handleGridKeyDown(e, rowIdx, idx * 2)}
                                  value={m[`${sub.name}_oral`] !== undefined ? m[`${sub.name}_oral`] : ''}
                                  onChange={(e) => handleMarkChange(st.id, sub.name, 'oral', e.target.value, Number(sub.oral) || 0)}
                                  onBlur={() => handleAutoSave(st.id)}
                                  className="w-14 bg-surface-muted border border-line-subtle text-center py-1.5 rounded-lg font-semibold text-ink focus:bg-surface focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none tnum"
                                />
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  max={Number(sub.theory) || 0}
                                  placeholder="T"
                                  data-grid-row={rowIdx}
                                  data-grid-col={idx * 2 + 1}
                                  onKeyDown={(e) => handleGridKeyDown(e, rowIdx, idx * 2 + 1)}
                                  value={m[`${sub.name}_theory`] !== undefined ? m[`${sub.name}_theory`] : ''}
                                  onChange={(e) => handleMarkChange(st.id, sub.name, 'theory', e.target.value, Number(sub.theory) || 0)}
                                  onBlur={() => handleAutoSave(st.id)}
                                  className="w-14 bg-surface-muted border border-line-subtle text-center py-1.5 rounded-lg font-semibold text-ink focus:bg-surface focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none tnum"
                                />
                              </div>
                            </td>
                          ))}
                          <td className="p-2.5 text-center border-r border-line-subtle tnum">
                            <p className="font-bold text-ink">{summary.grandTotal}/{summary.maxTotal}</p>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md mt-1 ${
                                summary.passed
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {summary.percentage.toFixed(0)}% · {summary.grade}
                            </span>
                            {classRankMap[st.id] && (
                              <span className="block mt-0.5 text-[10px] font-semibold text-accent-text">
                                Rank {toOrdinal(classRankMap[st.id])}
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-center">
                            <button onClick={() => setPrintData([st])} className="btn-outline-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1">
                              <Printer size={12} /> Print
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {students.length === 0 && (
                      <tr>
                        <td colSpan={subjects.length + 3} className="py-10 text-center text-ink-muted">
                          No active students in {selectedClass}.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
