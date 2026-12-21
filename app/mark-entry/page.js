'use client';

import { useState, useEffect } from 'react';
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
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState({});
  const [school, setSchool] = useState({});
  const [printData, setPrintData] = useState(null);
  const [broadsheetOpen, setBroadsheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const router = useRouter();
  const { viewMode, setViewMode, isMobileView, screenIsMobile } = useViewMode();

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  useEffect(() => {
    const verifyAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setAuthorized(true);
        fetchInitialData();
        return;
      }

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
  }, [authorized, selectedClass, examName]);

  const fetchInitialData = async () => {
    const { data: schoolData } = await supabase.from('school_settings').select('*').eq('id', 1).maybeSingle();
    if (schoolData) setSchool(schoolData);

    const { data: stData } = await supabase.from('students').select('student_class, status');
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
    const { data: configData } = await supabase
      .from('class_configs')
      .select('subjects')
      .eq('class_name', selectedClass)
      .maybeSingle();

    if (configData && Array.isArray(configData.subjects) && configData.subjects.length > 0) {
      setSubjects(configData.subjects);
    } else {
      setSubjects([
        { name: 'Bengali', oral: 20, theory: 80 },
        { name: 'English', oral: 20, theory: 80 },
        { name: 'Mathematics', oral: 20, theory: 80 },
      ]);
    }

    const { data: studentData } = await supabase
      .from('students')
      .select('*')
      .eq('student_class', selectedClass)
      .order('roll_no', { ascending: true });

    const activeStudents = (studentData || []).filter(
      (s) => !s.status || String(s.status).trim().toLowerCase() === 'active'
    );
    setStudents(activeStudents);

    const { data: savedMarksData } = await supabase
      .from('marksheets')
      .select('*')
      .eq('class_name', selectedClass)
      .eq('exam_name', examName);

    if (savedMarksData && savedMarksData.length > 0) {
      const loadedMarksObj = {};
      savedMarksData.forEach((row) => {
        loadedMarksObj[row.student_id] = row.marks_data || {};
      });
      setMarks(loadedMarksObj);
    } else {
      setMarks({});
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
    let numVal = val === '' ? '' : parseInt(val, 10);
    if (numVal !== '' && Number.isNaN(numVal)) numVal = '';
    if (numVal !== '' && numVal > maxMark) {
      showToast(`${subName} (${type}) er maximum marks ${maxMark}!`, 'error');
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
    const { error } = await supabase
      .from('marksheets')
      .upsert(
        [{ student_id: stId, class_name: selectedClass, exam_name: examName, marks_data: studentMarks }],
        { onConflict: 'student_id,exam_name' }
      );
    if (!error) {
      setSaveStatus('Auto-saved');
      setTimeout(() => setSaveStatus(''), 2000);
    } else {
      setSaveStatus('');
      showToast('Auto-save error: ' + error.message, 'error');
    }
  };

  const handleSaveAllMarks = async () => {
    setSaving(true);
    const markEntries = Object.keys(marks).map((studentId) => ({
      student_id: studentId,
      class_name: selectedClass,
      exam_name: examName,
      marks_data: marks[studentId],
    }));

    if (markEntries.length === 0) {
      showToast('Kono marks input dewa hoyni!', 'error');
      setSaving(false);
      return;
    }

    const { error } = await supabase
      .from('marksheets')
      .upsert(markEntries, { onConflict: 'student_id,exam_name' });

    if (error) showToast('Save failed: ' + error.message, 'error');
    else showToast('Shob marks database-e safely save hoyeche!');
    setSaving(false);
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
        <div className="editorial-panel rounded-3xl max-w-md w-full p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E6F3F0] text-[#0F6B5D] flex items-center justify-center">
            <ShieldAlert size={28} />
          </div>
          <h2 className="font-sans tracking-tight text-2xl font-bold text-[#162420]">Access Restricted</h2>
          <p className="text-xs text-[#57564F] leading-relaxed">
            Tomar account-e Mark Entry & Transcripts access off kora ache. Admin-er sathe jogajog koro.
          </p>
          <Link href="/" className="btn-pink px-6 py-2.5 text-xs inline-flex items-center gap-2">
            <ArrowLeft size={14} /> Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen cream-canvas flex items-center justify-center text-[#162420] font-semibold">
        <Loader2 className="animate-spin mr-2 text-[#0F6B5D]" size={20} /> Verifying access...
      </div>
    );
  }

  return (
    <div className={`marksheet-page-shell min-h-screen cream-canvas text-[#162420] ${isMobileView ? "p-3.5" : "p-6 md:p-8"} font-sans ${viewMode === "mobile" && !screenIsMobile ? "max-w-[440px] mx-auto border-x border-[#162420]/15 shadow-editorial-lg" : ""} ${viewMode === "desktop" && screenIsMobile ? "min-w-[1040px]" : ""}`}>
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page { size: A4 landscape; margin: 6mm; }
          html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; min-height: 0 !important; height: auto !important; background: #ffffff !important; color: #162420 !important; overflow: visible !important; }
          .no-print { display: none !important; }
          .marksheet-page-shell { min-height: 0 !important; height: auto !important; padding: 0 !important; margin: 0 !important; max-width: none !important; min-width: 0 !important; border: none !important; box-shadow: none !important; background: #ffffff !important; }
          .marksheet-print-overlay { position: static !important; inset: auto !important; width: 100% !important; height: auto !important; min-height: 0 !important; overflow: visible !important; padding: 0 !important; margin: 0 !important; display: block !important; background: #ffffff !important; }
          .print-wrapper { width: 100% !important; height: auto !important; margin: 0 !important; padding: 0 !important; display: block !important; page-break-inside: avoid !important; break-inside: avoid !important; }
          .print-wrapper:not(:last-child) { page-break-after: always !important; break-after: page !important; }
          .print-card { width: 100% !important; max-width: 100% !important; min-height: 185mm !important; height: auto !important; border: 3px solid #162420 !important; border-radius: 10px !important; padding: 14px 18px !important; box-sizing: border-box !important; box-shadow: none !important; margin: 0 !important; display: flex !important; flex-direction: column !important; justify-content: space-between !important; }
        }
      ` }} />

      {/* Toast */}
      {toast.show && (
        <div className={`fixed bottom-5 right-5 z-[90] px-5 py-3.5 rounded-full shadow-xl flex items-center gap-2.5 text-xs font-bold no-print ${
          toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-[#162420] text-[#F6F6F3] border border-[#0F6B5D]/50'
        }`}>
          {toast.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} className="text-[#0F6B5D]" />}
          {toast.message}
        </div>
      )}

      {/* PRINT MARKSHEET OVERLAY */}
      {printData && (
        <div className="marksheet-print-overlay fixed inset-0 bg-white text-slate-900 z-50 overflow-y-auto p-4 print:p-0 print:overflow-visible flex flex-col items-center">
          <div className="max-w-5xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setPrintData(null)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close Preview
            </button>
            <button onClick={() => window.print()} className="btn-pink px-6 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print / Save PDF
            </button>
          </div>

          {printData.map((st) => {
            const m = marks[st.id] || {};
            const summary = computeStudentSummary(st.id);

            return (
              <div key={st.id} className="keep-light print-wrapper bg-white mb-8 print:mb-0">
                <div className="print-card relative overflow-hidden bg-white border-4 border-[#162420] p-6 rounded-xl shadow-xl flex flex-col justify-between max-w-5xl w-full">
                  {school.logo_url && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                      <img
                        src={normalizeImageUrl(school.logo_url, 600)}
                        referrerPolicy="no-referrer"
                        onError={handleImgError(school.logo_url, false)}
                        alt=""
                        aria-hidden="true"
                        className="w-72 h-72 object-contain opacity-[0.08] select-none"
                      />
                    </div>
                  )}
                  <div className="relative z-10">
                    <div className="flex flex-col items-center text-center border-b-2 border-[#162420] pb-2.5 mb-3">
                      {school.logo_url && (
                        <img
                          src={normalizeImageUrl(school.logo_url, 600)}
                          referrerPolicy="no-referrer"
                          onError={handleImgError(school.logo_url, false)}
                          className="w-14 h-14 object-contain mb-1.5 rounded-xl"
                          alt="Logo"
                        />
                      )}
                      <h1 className="text-2xl font-sans tracking-tight font-extrabold uppercase tracking-wider text-[#162420] leading-tight">
                        {school.school_name || 'SCHOOL MANAGEMENT SYSTEM'}
                      </h1>
                      <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                        {school.address} {school.phone ? `| Contact: ${school.phone}` : ''}
                      </p>
                      <div className="mt-1.5 inline-block bg-[#162420] text-[#F6F6F3] font-bold px-4 py-0.5 rounded-full text-[11px] uppercase tracking-wider">
                        OFFICIAL ACADEMIC TRANSCRIPT — {examName}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] mb-3 bg-[#F1F1EC] p-3 rounded-lg border border-[#162420]/20">
                      <p><strong>Student Name:</strong> {st.name}</p>
                      <p><strong>Roll No:</strong> #{st.roll_no}</p>
                      <p><strong>Class:</strong> {st.student_class}</p>
                      <p><strong>Father&apos;s Name:</strong> {st.father_name || 'N/A'}</p>
                      <p><strong>Date of Birth:</strong> {st.dob || 'N/A'}</p>
                      <p><strong>Student ID:</strong> {st.unique_id || 'N/A'}</p>
                    </div>

                    <table className="w-full text-left text-[11px] border-collapse border border-slate-900 mb-3">
                      <thead>
                        <tr className="bg-[#E6F3F0] text-[#162420] border-b border-slate-900">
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
                              <td className="p-2 border-r border-slate-900 text-center">{oralMax}</td>
                              <td className="p-2 border-r border-slate-900 text-center font-medium">{oral}</td>
                              <td className="p-2 border-r border-slate-900 text-center">{theoryMax}</td>
                              <td className="p-2 border-r border-slate-900 text-center font-medium">{theory}</td>
                              <td className="p-2 border-r border-slate-900 text-center font-black">{total} / {subMax}</td>
                              <td className="p-2 text-center font-black text-[#162420]">{calculateGrade(subPct)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    <div className="grid grid-cols-5 gap-2 bg-[#F1F1EC] p-3 rounded-lg border border-[#162420]/20 text-[11px]">
                      <p><strong>Grand Total:</strong> {summary.grandTotal} / {summary.maxTotal}</p>
                      <p><strong>Percentage:</strong> {summary.percentage.toFixed(1)}%</p>
                      <p><strong>Final Grade:</strong> <span className="text-[#162420] font-black">{summary.grade}</span></p>
                      <p><strong>Class Rank:</strong> <span className="text-[#0B4F45] font-black">{classRankMap[st.id] ? toOrdinal(classRankMap[st.id]) : '-'}</span></p>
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

      {/* MASTER BROADSHEET / TABULATION PRINT OVERLAY */}
      {broadsheetOpen && (
        <div className="marksheet-print-overlay fixed inset-0 bg-white text-slate-900 z-50 overflow-y-auto p-4 print:p-0 flex flex-col items-center">
          <div className="max-w-6xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setBroadsheetOpen(false)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close Broadsheet
            </button>
            <button onClick={() => window.print()} className="btn-pink px-6 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print / Save Broadsheet PDF
            </button>
          </div>
          <div className="keep-light print-wrapper bg-white max-w-6xl w-full">
            <div className="print-card relative overflow-hidden bg-white border-4 border-[#162420] p-6 rounded-xl shadow-xl w-full">
              {school.logo_url && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                  <img src={normalizeImageUrl(school.logo_url, 600)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="" className="w-72 h-72 object-contain opacity-[0.07]" />
                </div>
              )}
              <div className="relative z-10">
                <div className="text-center border-b-2 border-[#162420] pb-3 mb-4">
                  <h1 className="text-xl font-sans tracking-tight font-extrabold uppercase text-[#162420]">{school.school_name || 'i MS SCHOOL'}</h1>
                  <p className="text-xs font-bold text-[#0B4F45] uppercase tracking-wider mt-0.5">
                    MASTER TABULATION / BROADSHEET REGISTER — {selectedClass} · {examName}
                  </p>
                </div>
                <table className="w-full text-[11px] border-collapse border border-slate-900">
                  <thead>
                    <tr className="bg-[#E6F3F0] text-[#162420]">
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
                          <td className="p-1.5 border border-slate-900 text-center font-bold">#{st.roll_no}</td>
                          <td className="p-1.5 border border-slate-900 font-bold">{st.name}</td>
                          {subjects.map((sub, i) => {
                            const tot = (Number(m[`${sub.name}_oral`]) || 0) + (Number(m[`${sub.name}_theory`]) || 0);
                            return <td key={i} className="p-1.5 border border-slate-900 text-center tabular-nums">{tot}</td>;
                          })}
                          <td className="p-1.5 border border-slate-900 text-center font-black tabular-nums">{sum.grandTotal}/{sum.maxTotal}</td>
                          <td className="p-1.5 border border-slate-900 text-center tabular-nums">{sum.percentage.toFixed(1)}%</td>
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
      <div className="max-w-7xl mx-auto no-print space-y-6">
        <div className="editorial-panel rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="btn-outline-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer relative z-10"
            >
              <ArrowLeft size={15} /> Dashboard
            </Link>
            <div>
              <h1 className="text-xl sm:text-2xl font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
                <FileSpreadsheet size={20} className="text-[#0F6B5D]" />
                Mark Entry & <span className="italic text-[#0F6B5D]">Transcripts</span>
              </h1>
              <p className="text-xs text-[#57564F]">Auto-saves on field blur · Dynamic percentage & grade calculation</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {saveStatus && (
              <div className="flex items-center gap-2 text-[#162420] font-bold bg-[#DCFCE7] border border-emerald-600/25 px-3.5 py-1.5 rounded-full text-xs">
                <CheckCircle2 size={14} className="text-emerald-700" /> {saveStatus}
              </div>
            )}
            <ThemeToggle compact={isMobileView} />
            <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} compact={isMobileView} />
          </div>
        </div>

        {/* Class Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {activeClasses.length > 0 ? (
            activeClasses.map((cls) => (
              <button
                key={cls}
                onClick={() => setSelectedClass(cls)}
                className={`px-4 py-2 rounded-full font-bold text-xs whitespace-nowrap transition-all ${
                  selectedClass === cls
                    ? 'bg-[#162420] text-[#F6F6F3] shadow-forest-pop'
                    : 'bg-[#FFFFFF] text-[#57564F] border border-[#162420]/15 hover:border-[#162420]/40 hover:text-[#162420]'
                }`}
              >
                {cls}
              </button>
            ))
          ) : (
            <div className="text-xs text-[#8A887E] font-semibold px-2">Kono active class pawa jayni.</div>
          )}
        </div>

        {selectedClass && (
          <div className="editorial-panel rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row gap-3 justify-between bg-[#F1F1EC] p-4 rounded-2xl border border-[#162420]/15">
              <div className="flex-1">
                <label className="text-[10px] uppercase tracking-wider font-bold text-[#57564F] block mb-1">
                  Examination Title
                </label>
                <input type="text" value={examName} onChange={(e) => setExamName(e.target.value)} className="input-editorial font-bold bg-[#FFFFFF]" />
              </div>
              <div className="flex items-end gap-2.5 flex-wrap">
                <button onClick={handleSaveAllMarks} disabled={saving} className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2">
                  {saving ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
                  Save All Marks
                </button>
                <button onClick={() => setPrintData(students)} className="btn-forest px-5 py-2.5 text-xs flex items-center gap-2">
                  <Printer size={15} /> Bulk Marksheets ({students.length})
                </button>
                <button onClick={() => setBroadsheetOpen(true)} className="btn-outline-forest px-4 py-2.5 text-xs flex items-center gap-2">
                  <Award size={15} className="text-[#0F6B5D]" /> Broadsheet / Rank PDF
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#162420]/15">
              <table className="w-full text-left text-xs border-collapse min-w-[850px]">
                <thead className="bg-[#E6F3F0] text-[#162420] border-b border-[#162420]/15">
                  <tr>
                    <th className="p-3.5 border-r border-[#162420]/10">Roll & Student</th>
                    {subjects.map((sub, idx) => (
                      <th key={idx} className="p-3.5 text-center border-r border-[#162420]/10">
                        <span className="font-bold text-[#162420]">{sub.name}</span>
                        <div className="text-[10px] text-[#0B4F45] font-bold mt-0.5">
                          O: {sub.oral} | T: {sub.theory}
                        </div>
                      </th>
                    ))}
                    <th className="p-3.5 text-center border-r border-[#162420]/10">Total & %</th>
                    <th className="p-3.5 text-center">Transcript</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162420]/10 bg-[#FFFFFF]">
                  {students.map((st, rowIdx) => {
                    const m = marks[st.id] || {};
                    const summary = computeStudentSummary(st.id);
                    return (
                      <tr key={st.id} className="hover:bg-[#F1F1EC] transition">
                        <td className="p-3 font-medium border-r border-[#162420]/10 min-w-[200px]">
                          <span className="text-[#0F6B5D] font-extrabold mr-1.5">#{st.roll_no}</span>
                          <span className="text-[#162420] font-bold">{st.name}</span>
                        </td>
                        {subjects.map((sub, idx) => (
                          <td key={idx} className="p-2.5 text-center border-r border-[#162420]/10">
                            <div className="flex gap-1.5 justify-center">
                              <input
                                type="number"
                                placeholder="O"
                                data-grid-row={rowIdx}
                                data-grid-col={idx * 2}
                                onKeyDown={(e) => handleGridKeyDown(e, rowIdx, idx * 2)}
                                value={m[`${sub.name}_oral`] !== undefined ? m[`${sub.name}_oral`] : ''}
                                onChange={(e) => handleMarkChange(st.id, sub.name, 'oral', e.target.value, Number(sub.oral) || 0)}
                                onBlur={() => handleAutoSave(st.id)}
                                className="w-14 bg-[#F1F1EC] border border-[#162420]/20 text-center py-1.5 rounded-lg font-bold text-[#162420] focus:bg-white focus:border-[#0F6B5D] outline-none tabular-nums"
                              />
                              <input
                                type="number"
                                placeholder="T"
                                data-grid-row={rowIdx}
                                data-grid-col={idx * 2 + 1}
                                onKeyDown={(e) => handleGridKeyDown(e, rowIdx, idx * 2 + 1)}
                                value={m[`${sub.name}_theory`] !== undefined ? m[`${sub.name}_theory`] : ''}
                                onChange={(e) => handleMarkChange(st.id, sub.name, 'theory', e.target.value, Number(sub.theory) || 0)}
                                onBlur={() => handleAutoSave(st.id)}
                                className="w-14 bg-[#F1F1EC] border border-[#162420]/20 text-center py-1.5 rounded-lg font-bold text-[#162420] focus:bg-white focus:border-[#0F6B5D] outline-none tabular-nums"
                              />
                            </div>
                          </td>
                        ))}
                        <td className="p-3 text-center border-r border-[#162420]/10 tabular-nums">
                          <p className="font-extrabold text-[#162420]">{summary.grandTotal}/{summary.maxTotal}</p>
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full mt-1 ${
                            summary.passed
                              ? 'bg-[#DCFCE7] text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}>
                            <Award size={10} /> {summary.percentage.toFixed(0)}% ({summary.grade})
                          </span>
                          {classRankMap[st.id] && (
                            <span className="block mt-1 text-[10px] font-extrabold text-[#0B4F45]">
                              Rank: {toOrdinal(classRankMap[st.id])}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          <button onClick={() => setPrintData([st])} className="btn-forest px-3.5 py-1.5 text-[11px] inline-flex items-center gap-1">
                            <Printer size={12} /> Print
                          </button>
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
    </div>
  );
}
