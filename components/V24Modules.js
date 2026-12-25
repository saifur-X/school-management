'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { normalizeImageUrl, getPhotoSrc, handleImgError } from '../lib/imageUrl';
import {
  Plus, Trash2, Printer, X, School, DollarSign, BookOpen, Calendar, Link as LinkIcon,
  Clock, CheckCircle, AlertCircle, QrCode, Loader2, Award, Briefcase, UploadCloud, Sparkles, Receipt, Save, Lock,
} from 'lucide-react';
import { IdCardFront, IdCardTemplatePicker } from './IdCardDesign';
import { DEFAULT_TEMPLATE_SETTINGS, saveSchoolTemplateSettings } from '../lib/templates';
import { hashCredential } from '../lib/idSystem';

const EXPENSE_CATEGORIES = ['Electricity', 'Stationery', 'Maintenance', 'Salary', 'Events', 'Internet', 'Misc'];
const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ==============================================================
// 1. ACCOUNTS CASHBOOK & STAFF PAYROLL PANEL (Admin/Accountant)
// ==============================================================
export function AccountsPayrollPanel({ school, totalFeeIncome, staffList, showToast }) {
  const [subTab, setSubTab] = useState('cashbook');
  const [expenses, setExpenses] = useState([]);
  const [expForm, setExpForm] = useState({
    title: '', category: 'Electricity', amount: '', expense_date: new Date().toISOString().split('T')[0], notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [printCashbook, setPrintCashbook] = useState(false);

  const [payMonth, setPayMonth] = useState(new Date().toISOString().slice(0, 7));
  const [payrollRows, setPayrollRows] = useState([]);
  const [staffAtt, setStaffAtt] = useState([]);
  const [payEdits, setPayEdits] = useState({});
  const [printPayslip, setPrintPayslip] = useState(null);

  const loadExpenses = async () => {
    try {
      const { data } = await supabase.from('school_expenses').select('*').order('expense_date', { ascending: false });
      if (data) setExpenses(data);
    } catch (_) {}
  };

  const loadPayroll = async (ym) => {
    try {
      const [yr, mo] = ym.split('-').map(Number);
      const lastDay = new Date(yr, mo, 0).getDate();
      const [{ data: pData }, { data: aData }] = await Promise.all([
        supabase.from('staff_payroll').select('*').eq('salary_month', ym),
        supabase.from('attendance').select('*').eq('class_name', 'STAFF').gte('date', `${ym}-01`).lte('date', `${ym}-${String(lastDay).padStart(2, '0')}`),
      ]);
      setPayrollRows(pData || []);
      setStaffAtt(aData || []);
    } catch (_) {}
  };

  useEffect(() => { loadExpenses(); }, []);
  useEffect(() => { if (subTab === 'payroll') loadPayroll(payMonth); }, [subTab, payMonth]);

  useEffect(() => {
    const isA4 = Boolean(printCashbook || printPayslip);
    document.body.classList.toggle('printing-a4', isA4);
    return () => document.body.classList.remove('printing-a4');
  }, [printCashbook, printPayslip]);

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!expForm.title || Number(expForm.amount) <= 0) return showToast('Enter title and amount.', 'error');
    setSaving(true);
    const { error } = await supabase.from('school_expenses').insert([{
      title: expForm.title.trim(),
      category: expForm.category,
      amount: Number(expForm.amount),
      expense_date: expForm.expense_date,
      notes: expForm.notes.trim(),
    }]);
    if (error) showToast('Run supabase_v2.4_migration.sql first: ' + error.message, 'error');
    else {
      showToast('Expense recorded!');
      setExpForm({ title: '', category: 'Electricity', amount: '', expense_date: new Date().toISOString().split('T')[0], notes: '' });
      loadExpenses();
    }
    setSaving(false);
  };

  const handleDeleteExpense = async (id) => {
    const { error } = await supabase.from('school_expenses').delete().eq('id', id);
    if (!error) { showToast('Expense deleted.'); loadExpenses(); }
  };

  const handlePayStaff = async (stf) => {
    setSaving(true);
    const edit = payEdits[stf.id] || {};
    const bonus = Math.max(0, Number(edit.bonus || 0) || 0);
    const deduction = Math.max(0, Number(edit.deduction || 0) || 0);
    const base = Math.max(0, Number(stf.salary || 0) || 0);
    const net = Math.max(0, base + bonus - deduction);
    const recs = staffAtt.filter((a) => String(a.student_id) === String(stf.id));
    const pres = recs.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const abs = recs.filter((a) => a.status === 'Absent').length;
    const payload = {
      staff_id: String(stf.id),
      staff_name: stf.name,
      staff_role: stf.role || 'Teacher',
      salary_month: payMonth,
      base_salary: base,
      bonus,
      deduction,
      net_salary: net,
      present_days: pres,
      absent_days: abs,
      status: 'Paid',
      paid_date: new Date().toISOString().split('T')[0],
    };
    const { error } = await supabase.from('staff_payroll').upsert(payload, { onConflict: 'staff_id,salary_month' });
    if (error) showToast('Run supabase_v2.4_migration.sql first: ' + error.message, 'error');
    else {
      showToast(`Salary marked Paid for ${stf.name}!`);
      setPrintPayslip(payload);
      loadPayroll(payMonth);
    }
    setSaving(false);
  };

  const totalExp = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const netBalance = totalFeeIncome - totalExp;
  const activeStaff = staffList.filter((s) => !s.status || String(s.status).toLowerCase() === 'active');

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cashbook P&L Print Modal */}
      {printCashbook && (
        <div className="a4-print-overlay fixed inset-0 bg-[#162420]/80 backdrop-blur-md z-[85] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-3xl w-full flex justify-between mb-4 no-print">
            <button onClick={() => setPrintCashbook(false)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"><X size={15} /> Close</button>
            <button onClick={() => window.print()} className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2"><Printer size={15} /> Print Cashbook PDF</button>
          </div>
          <div className="keep-light bg-white text-slate-900 max-w-3xl w-full rounded-2xl print:rounded-none p-8 border-2 border-[#162420]">
            <div className="text-center border-b-2 border-[#162420] pb-4 mb-5">
              <h1 className="text-xl font-sans tracking-tight font-extrabold uppercase text-[#162420]">{school.school_name || 'i MS SCHOOL'}</h1>
              <p className="text-xs font-bold text-[#0A5A4D] uppercase mt-1">Financial Cashbook — Income vs Expense P&amp;L Report</p>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-6 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><p className="text-slate-500">Fee Income</p><p className="text-lg font-extrabold text-emerald-800">₹{totalFeeIncome.toLocaleString('en-IN')}</p></div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200"><p className="text-slate-500">Total Expenses</p><p className="text-lg font-extrabold text-rose-700">₹{totalExp.toLocaleString('en-IN')}</p></div>
              <div className="p-3 rounded-xl bg-[#F6F8FA] border border-[#162420]/20"><p className="text-slate-500">Net Balance</p><p className="text-lg font-extrabold text-[#162420]">₹{netBalance.toLocaleString('en-IN')}</p></div>
            </div>
            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead><tr className="bg-[#E6F4F1] text-[#162420]"><th className="p-2 border border-slate-300 text-left">Date</th><th className="p-2 border border-slate-300 text-left">Title</th><th className="p-2 border border-slate-300 text-left">Category</th><th className="p-2 border border-slate-300 text-right">Amount</th></tr></thead>
              <tbody>
                {expenses.map((ex) => (
                  <tr key={ex.id}><td className="p-2 border border-slate-300">{ex.expense_date}</td><td className="p-2 border border-slate-300 font-bold">{ex.title}</td><td className="p-2 border border-slate-300">{ex.category}</td><td className="p-2 border border-slate-300 text-right font-bold text-rose-700">₹{Number(ex.amount).toLocaleString('en-IN')}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payslip Print Modal */}
      {printPayslip && (
        <div className="a4-print-overlay fixed inset-0 bg-[#162420]/80 backdrop-blur-md z-[85] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-2xl w-full flex justify-between mb-4 no-print">
            <button onClick={() => setPrintPayslip(null)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"><X size={15} /> Close</button>
            <button onClick={() => window.print()} className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2"><Printer size={15} /> Print Payslip PDF</button>
          </div>
          <div className="keep-light bg-white text-slate-900 max-w-2xl w-full rounded-2xl print:rounded-none p-8 border-2 border-[#162420]">
            <div className="flex justify-between items-center border-b-2 border-[#162420] pb-4 mb-5">
              <div><h2 className="text-lg font-sans tracking-tight font-extrabold uppercase text-[#162420]">{school.school_name || 'i MS SCHOOL'}</h2><p className="text-xs text-slate-500">{school.address}</p></div>
              <div className="text-right"><span className="bg-[#162420] text-[#F3F5F7] px-3 py-1 rounded-full text-[10px] font-bold">SALARY PAYSLIP</span><p className="text-xs font-mono font-bold mt-1">{printPayslip.salary_month}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-2 bg-[#F6F8FA] p-4 rounded-xl text-xs mb-5 border border-[#162420]/15">
              <p><strong>Employee:</strong> {printPayslip.staff_name}</p>
              <p><strong>Role:</strong> {printPayslip.staff_role}</p>
              <p><strong>Attendance:</strong> {printPayslip.present_days}P / {printPayslip.absent_days}A</p>
              <p><strong>Paid Date:</strong> {printPayslip.paid_date}</p>
            </div>
            <table className="w-full text-xs border-collapse border border-slate-300 mb-8">
              <tbody>
                <tr><td className="p-2.5 border border-slate-300">Basic Monthly Salary</td><td className="p-2.5 border border-slate-300 text-right font-bold">₹{Number(printPayslip.base_salary).toLocaleString('en-IN')}</td></tr>
                <tr><td className="p-2.5 border border-slate-300">Bonus / Allowances (+)</td><td className="p-2.5 border border-slate-300 text-right font-bold text-emerald-700">₹{Number(printPayslip.bonus).toLocaleString('en-IN')}</td></tr>
                <tr><td className="p-2.5 border border-slate-300">Deductions (-)</td><td className="p-2.5 border border-slate-300 text-right font-bold text-rose-700">₹{Number(printPayslip.deduction).toLocaleString('en-IN')}</td></tr>
                <tr className="bg-[#162420] text-[#F3F5F7] font-bold"><td className="p-3">NET SALARY PAID</td><td className="p-3 text-right text-sm">₹{Number(printPayslip.net_salary).toLocaleString('en-IN')}</td></tr>
              </tbody>
            </table>
            <div className="flex justify-between pt-8 text-xs font-bold text-slate-700">
              <span className="border-t border-slate-700 pt-1 px-4">Employee Signature</span>
              <span className="border-t border-slate-700 pt-1 px-4">Principal / Accounts</span>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h3 className="font-sans tracking-tight text-2xl sm:text-[26px] font-bold text-ink">Accounts &amp; Payroll</h3>
          <p className="text-xs text-ink-muted mt-0.5">Manage school expenses, cashbook P&amp;L, and monthly staff salaries.</p>
        </div>
        <div className="bg-surface-muted p-1 rounded-xl border border-line-subtle flex flex-wrap gap-1">
          <button onClick={() => setSubTab('cashbook')} className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${subTab === 'cashbook' ? 'bg-surface text-ink shadow-sm border border-line-subtle' : 'text-ink-muted hover:text-ink'}`}>Expense Cashbook</button>
          <button onClick={() => setSubTab('payroll')} className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${subTab === 'payroll' ? 'bg-surface text-ink shadow-sm border border-line-subtle' : 'text-ink-muted hover:text-ink'}`}>Staff Payroll</button>
        </div>
      </div>

      {subTab === 'cashbook' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="forest-panel rounded-2xl p-5"><p className="text-[11px] uppercase tracking-wider text-slate-300/75 font-semibold">Total Fee Income</p><h4 className="text-2xl font-bold text-white mt-1 tnum">₹{totalFeeIncome.toLocaleString('en-IN')}</h4></div>
            <div className="editorial-card rounded-2xl p-5"><p className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Total Expenses</p><h4 className="text-2xl font-bold text-rose-600 mt-1 tnum">₹{totalExp.toLocaleString('en-IN')}</h4></div>
            <div className="editorial-card rounded-2xl p-5 flex justify-between items-center gap-3">
              <div><p className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Net Balance</p><h4 className="text-2xl font-bold text-ink mt-1 tnum">₹{netBalance.toLocaleString('en-IN')}</h4></div>
              <button onClick={() => setPrintCashbook(true)} className="btn-pink px-4 py-2 text-xs flex items-center gap-1.5 shrink-0"><Printer size={14} /> P&amp;L PDF</button>
            </div>
          </div>

          <form onSubmit={handleAddExpense} className="editorial-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div className="lg:col-span-2"><label className="text-[11px] font-semibold text-ink-secondary block mb-1">Expense Title *</label><input type="text" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} placeholder="e.g. Electricity Bill / Stationery" className="input-editorial" required /></div>
            <div><label className="text-[11px] font-semibold text-ink-secondary block mb-1">Category</label><select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="input-editorial">{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className="text-[11px] font-semibold text-ink-secondary block mb-1">Date</label><input type="date" value={expForm.expense_date} onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} className="input-editorial" required /></div>
            <div><label className="text-[11px] font-semibold text-ink-secondary block mb-1">Amount (₹) *</label><input type="number" min="1" step="any" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="input-editorial font-bold tnum" required /></div>
            <button type="submit" disabled={saving} className="btn-pink py-2.5 text-xs flex justify-center items-center gap-1.5"><Plus size={15} /> Add Expense</button>
          </form>

          <div className="editorial-panel rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[560px]">
              <thead className="bg-[#E6F4F1] text-[#162420] uppercase"><tr><th className="p-3.5">Date</th><th className="p-3.5">Title</th><th className="p-3.5">Category</th><th className="p-3.5 text-right">Amount</th><th className="p-3.5 text-center">Action</th></tr></thead>
              <tbody className="divide-y divide-[#162420]/10 bg-[#FFFFFF]">
                {expenses.map((ex) => (
                  <tr key={ex.id}><td className="p-3.5 font-mono">{ex.expense_date}</td><td className="p-3.5 font-bold text-[#162420]">{ex.title}</td><td className="p-3.5">{ex.category}</td><td className="p-3.5 text-right font-extrabold text-rose-700">₹{Number(ex.amount).toLocaleString('en-IN')}</td><td className="p-3.5 text-center"><button onClick={() => handleDeleteExpense(ex.id)} className="bg-rose-100 text-rose-700 p-1.5 rounded-full"><Trash2 size={13} /></button></td></tr>
                ))}
                {expenses.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-[#8A887E]">No expenses recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="editorial-panel rounded-2xl p-4 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#162420]">Payroll Month:</span>
            <input type="month" value={payMonth} onChange={(e) => setPayMonth(e.target.value)} className="input-editorial w-auto font-bold" />
          </div>
          <div className="editorial-panel rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="bg-[#E6F4F1] text-[#162420] uppercase"><tr><th className="p-3.5">Staff</th><th className="p-3.5 text-center">Att (P/A)</th><th className="p-3.5 text-right">Base ₹</th><th className="p-3.5 text-center">Bonus ₹</th><th className="p-3.5 text-center">Deduction ₹</th><th className="p-3.5 text-center">Action</th></tr></thead>
              <tbody className="divide-y divide-[#162420]/10 bg-[#FFFFFF]">
                {activeStaff.map((stf) => {
                  const paidRow = payrollRows.find((p) => String(p.staff_id) === String(stf.id));
                  const recs = staffAtt.filter((a) => String(a.student_id) === String(stf.id));
                  const pres = recs.filter((a) => a.status === 'Present' || a.status === 'Late').length;
                  const abs = recs.filter((a) => a.status === 'Absent').length;
                  const ed = payEdits[stf.id] || { bonus: paidRow?.bonus || 0, deduction: paidRow?.deduction || 0 };
                  return (
                    <tr key={stf.id}>
                      <td className="p-3.5"><p className="font-bold text-[#162420]">{stf.name}</p><p className="text-[10px] text-[#8A887E]">{stf.role}</p></td>
                      <td className="p-3.5 text-center font-bold">{pres}P / {abs}A</td>
                      <td className="p-3.5 text-right font-bold">₹{Number(stf.salary || 0).toLocaleString('en-IN')}</td>
                      <td className="p-3.5 text-center"><input type="number" value={ed.bonus} onChange={(e) => setPayEdits({ ...payEdits, [stf.id]: { ...ed, bonus: e.target.value } })} className="input-editorial w-20 text-center py-1 text-xs" /></td>
                      <td className="p-3.5 text-center"><input type="number" value={ed.deduction} onChange={(e) => setPayEdits({ ...payEdits, [stf.id]: { ...ed, deduction: e.target.value } })} className="input-editorial w-20 text-center py-1 text-xs" /></td>
                      <td className="p-3.5 text-center">
                        <div className="inline-flex gap-2">
                          <button onClick={() => handlePayStaff(stf)} disabled={saving} className="btn-pink px-3 py-1.5 text-[11px]">{paidRow ? 'Update Pay' : 'Pay Salary'}</button>
                          {paidRow && <button onClick={() => setPrintPayslip(paidRow)} className="btn-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1"><Printer size={12} /> Slip</button>}
                        </div>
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
  );
}

// ==============================================================
// 2. HOMEWORK & WEEKLY TIMETABLE PANEL (Admin / Teacher)
// ==============================================================
export function HomeworkTimetablePanel({ school, classList, teacherName, showToast }) {
  const [subTab, setSubTab] = useState('homework');
  const [selectedClass, setSelectedClass] = useState(classList[0] || 'Class 1');

  useEffect(() => {
    if (classList.length > 0 && !classList.includes(selectedClass)) {
      setSelectedClass(classList[0]);
    }
  }, [classList, selectedClass]);
  const [homeworkList, setHomeworkList] = useState([]);
  const [timetableList, setTimetableList] = useState([]);
  const [hwForm, setHwForm] = useState({ subject: '', title: '', description: '', attachment_url: '', due_date: new Date().toISOString().split('T')[0] });
  const [ttForm, setTtForm] = useState({ day_of_week: 'Monday', period_no: 1, time_slot: '10:30 - 11:15', subject: '', teacher_name: '' });
  const [printTimetable, setPrintTimetable] = useState(false);

  const loadAll = async () => {
    try {
      const [{ data: h }, { data: t }] = await Promise.all([
        supabase.from('homework').select('*').order('created_at', { ascending: false }),
        supabase.from('timetables').select('*').order('period_no', { ascending: true }),
      ]);
      if (h) setHomeworkList(h);
      if (t) setTimetableList(t);
    } catch (_) {}
  };

  useEffect(() => { loadAll(); }, []);
  useEffect(() => {
    document.body.classList.toggle('printing-a4', printTimetable);
    return () => document.body.classList.remove('printing-a4');
  }, [printTimetable]);

  const handlePostHw = async (e) => {
    e.preventDefault();
    if (!hwForm.title) return showToast('Homework title required.', 'error');
    const { error } = await supabase.from('homework').insert([{ ...hwForm, class_name: selectedClass, teacher_name: teacherName || 'Administrator' }]);
    if (error) showToast('Run supabase_v2.4_migration.sql first: ' + error.message, 'error');
    else {
      showToast('Homework posted!');
      setHwForm({ subject: '', title: '', description: '', attachment_url: '', due_date: new Date().toISOString().split('T')[0] });
      loadAll();
    }
  };

  const handleAddPeriod = async (e) => {
    e.preventDefault();
    if (!ttForm.subject) return showToast('Subject required.', 'error');
    const { error } = await supabase.from('timetables').insert([{ ...ttForm, period_no: Number(ttForm.period_no) || 1, class_name: selectedClass }]);
    if (error) showToast('Run supabase_v2.4_migration.sql first: ' + error.message, 'error');
    else {
      showToast('Period added to timetable!');
      setTtForm({ ...ttForm, subject: '', period_no: (Number(ttForm.period_no) || 1) + 1 });
      loadAll();
    }
  };

  const clsHw = homeworkList.filter((h) => String(h.class_name).toLowerCase() === String(selectedClass).toLowerCase());
  const clsTt = timetableList.filter((t) => String(t.class_name).toLowerCase() === String(selectedClass).toLowerCase());
  const periods = Array.from(new Set(clsTt.map((t) => t.period_no))).sort((a, b) => a - b);

  return (
    <div className="space-y-6 animate-fade-in">
      {printTimetable && (
        <div className="a4-print-overlay fixed inset-0 bg-[#162420]/80 backdrop-blur-md z-[85] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-5xl w-full flex justify-between mb-4 no-print">
            <button onClick={() => setPrintTimetable(false)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"><X size={15} /> Close</button>
            <button onClick={() => window.print()} className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2"><Printer size={15} /> Print Timetable PDF</button>
          </div>
          <div className="keep-light bg-white text-slate-900 max-w-5xl w-full rounded-2xl print:rounded-none p-8 border-2 border-[#162420]">
            <div className="text-center border-b-2 border-[#162420] pb-3 mb-5">
              <h1 className="text-xl font-sans tracking-tight font-extrabold uppercase text-[#162420]">{school.school_name || 'i MS SCHOOL'}</h1>
              <p className="text-xs font-bold text-[#0A5A4D] uppercase mt-1">WEEKLY CLASS TIMETABLE — {selectedClass}</p>
            </div>
            <table className="w-full text-xs border-collapse border border-slate-800">
              <thead>
                <tr className="bg-[#E6F4F1] text-[#162420]">
                  <th className="p-2 border border-slate-800">DAY</th>
                  {(periods.length ? periods : [1, 2, 3, 4, 5, 6]).map((p) => <th key={p} className="p-2 border border-slate-800">Period {p}</th>)}
                </tr>
              </thead>
              <tbody>
                {WEEK_DAYS.map((day) => (
                  <tr key={day}>
                    <td className="p-2 border border-slate-800 font-bold bg-[#F6F8FA]">{day}</td>
                    {(periods.length ? periods : [1, 2, 3, 4, 5, 6]).map((p) => {
                      const slot = clsTt.find((s) => s.day_of_week === day && Number(s.period_no) === Number(p));
                      return (
                        <td key={p} className="p-2 border border-slate-800 text-center">
                          {slot ? (<><p className="font-bold text-[#162420]">{slot.subject}</p><p className="text-[10px] text-[#0A5A4D]">{slot.time_slot}</p><p className="text-[10px] text-slate-500">{slot.teacher_name}</p></>) : '-'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h3 className="font-sans tracking-tight text-2xl sm:text-[26px] font-bold text-ink">Classroom Tools</h3>
          <p className="text-xs text-ink-muted mt-0.5">Publish daily homework notes and manage weekly class timetables.</p>
        </div>
        <div className="bg-surface-muted p-1 rounded-xl border border-line-subtle flex flex-wrap gap-1">
          <button onClick={() => setSubTab('homework')} className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${subTab === 'homework' ? 'bg-surface text-ink shadow-sm border border-line-subtle' : 'text-ink-muted hover:text-ink'}`}>Homework &amp; Notes</button>
          <button onClick={() => setSubTab('timetable')} className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${subTab === 'timetable' ? 'bg-surface text-ink shadow-sm border border-line-subtle' : 'text-ink-muted hover:text-ink'}`}>Weekly Timetable</button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {classList.map((cls) => (
          <button key={cls} onClick={() => setSelectedClass(cls)} className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap ${selectedClass === cls ? 'bg-[#0D6E5E] text-white' : 'bg-[#FFFFFF] text-[#57564F] border border-[#162420]/15'}`}>{cls}</button>
        ))}
      </div>

      {subTab === 'homework' ? (
        <div className="space-y-5">
          <form onSubmit={handlePostHw} className="editorial-panel rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
            <input type="text" placeholder="Subject (e.g. Math / Bengali)" value={hwForm.subject} onChange={(e) => setHwForm({ ...hwForm, subject: e.target.value })} className="input-editorial" />
            <input type="text" placeholder="Homework Title *" value={hwForm.title} onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })} className="input-editorial font-bold" required />
            <input type="text" placeholder="Google Drive PDF / YouTube Video Link (Optional)" value={hwForm.attachment_url} onChange={(e) => setHwForm({ ...hwForm, attachment_url: e.target.value })} className="input-editorial" />
            <input type="date" value={hwForm.due_date} onChange={(e) => setHwForm({ ...hwForm, due_date: e.target.value })} className="input-editorial" />
            <textarea rows={2} placeholder="Homework instructions..." value={hwForm.description} onChange={(e) => setHwForm({ ...hwForm, description: e.target.value })} className="input-editorial md:col-span-2 resize-none" />
            <button type="submit" className="btn-pink py-2.5 text-xs md:col-span-2">Post Homework for {selectedClass}</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {clsHw.map((hw) => (
              <div key={hw.id} className="editorial-card rounded-2xl p-4 space-y-2">
                <div className="flex justify-between items-center"><span className="text-[10px] font-bold bg-[#E6F4F1] text-[#0A5A4D] px-2.5 py-0.5 rounded-full">{hw.subject || 'General'}</span><button onClick={async () => { await supabase.from('homework').delete().eq('id', hw.id); loadAll(); }} className="text-rose-600 p-1"><Trash2 size={14} /></button></div>
                <h4 className="font-bold text-[#162420] text-sm">{hw.title}</h4>
                <p className="text-xs text-[#57564F]">{hw.description}</p>
                <div className="flex justify-between items-center pt-2 text-[11px]">
                  <span className="text-[#8A887E]">Due: {hw.due_date || 'N/A'}</span>
                  {hw.attachment_url && <a href={hw.attachment_url} target="_blank" rel="noopener noreferrer" className="btn-forest px-3 py-1 text-[10px] inline-flex items-center gap-1"><LinkIcon size={11} /> Open Link</a>}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleAddPeriod} className="editorial-panel rounded-2xl p-5 grid grid-cols-2 md:grid-cols-6 gap-2.5 items-end">
            <select value={ttForm.day_of_week} onChange={(e) => setTtForm({ ...ttForm, day_of_week: e.target.value })} className="input-editorial text-xs">{WEEK_DAYS.map((d) => <option key={d} value={d}>{d}</option>)}</select>
            <input type="number" min={1} max={10} value={ttForm.period_no} onChange={(e) => setTtForm({ ...ttForm, period_no: e.target.value })} placeholder="Period #" className="input-editorial text-xs" />
            <input type="text" value={ttForm.time_slot} onChange={(e) => setTtForm({ ...ttForm, time_slot: e.target.value })} placeholder="10:30 - 11:15" className="input-editorial text-xs" />
            <input type="text" value={ttForm.subject} onChange={(e) => setTtForm({ ...ttForm, subject: e.target.value })} placeholder="Subject *" className="input-editorial text-xs font-bold" required />
            <input type="text" value={ttForm.teacher_name} onChange={(e) => setTtForm({ ...ttForm, teacher_name: e.target.value })} placeholder="Teacher" className="input-editorial text-xs" />
            <div className="flex gap-2">
              <button type="submit" className="btn-pink flex-1 py-2.5 text-xs">Add</button>
              <button type="button" onClick={() => setPrintTimetable(true)} className="btn-forest px-3 py-2.5 text-xs"><Printer size={14} /></button>
            </div>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {WEEK_DAYS.map((day) => {
              const slots = clsTt.filter((s) => s.day_of_week === day).sort((a, b) => a.period_no - b.period_no);
              return (
                <div key={day} className="editorial-panel rounded-2xl p-4 space-y-2">
                  <h4 className="font-sans tracking-tight font-bold text-sm text-[#162420] border-b border-[#162420]/15 pb-1.5">{day}</h4>
                  {slots.length === 0 ? <p className="text-[11px] text-[#8A887E]">No periods</p> : slots.map((s) => (
                    <div key={s.id} className="flex justify-between items-center bg-[#F6F8FA] p-2 rounded-xl text-xs">
                      <div><p className="font-bold text-[#162420]">P{s.period_no} · {s.subject}</p><p className="text-[10px] text-[#8A887E]">{s.time_slot} · {s.teacher_name}</p></div>
                      <button onClick={async () => { await supabase.from('timetables').delete().eq('id', s.id); loadAll(); }} className="text-rose-600 p-1"><Trash2 size={13} /></button>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ==============================================================
// 3. STUDENT PORTAL V2.4 EXTRAS (UPI QR Pay + Homework + Timetable)
// ==============================================================
const FEE_CATEGORIES = [
  'Admission Fee', 'Tuition Fee', 'Term 1 Exam Fee',
  'Term 2 Exam Fee', 'Term 3 Exam Fee', 'Custom Fee',
];

function extractUtrFromOcrText(rawText) {
  if (!rawText) return '';
  const norm = String(rawText).replace(/\r/g, '\n').replace(/[\u200B-\u200D\uFEFF]/g, '');

  // 1. Labeled UTR / UPI Ref / RRN / Transaction ID
  const labeled = /(?:UTR(?:\s*(?:No|Number|ID))?|UPI\s*(?:Ref(?:erence)?|Transaction|Txn)\s*(?:No|Number|ID)?|Ref(?:erence)?\s*(?:No|Number|ID)|Bank\s*Ref(?:\s*No)?|RRN)\s*[:\-#.]?\s*\n?\s*([0-9][0-9\s\-]{10,16}[0-9])/gi;
  let m;
  while ((m = labeled.exec(norm)) !== null) {
    const digits = m[1].replace(/[^0-9]/g, '');
    if (digits.length === 12) return digits;
    if (digits.length >= 12 && digits.length <= 16) return digits.slice(0, 12);
  }

  // 2. Keyword-adjacent lines
  const lines = norm.split('\n').map((s) => s.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    if (/(utr|upi\s*ref|ref\s*no|reference|transaction\s*id|txn\s*id|rrn)/i.test(lines[i])) {
      const win = lines[i] + ' ' + (lines[i + 1] || '');
      const sp = win.match(/\b([0-9]{4}[\s\-]?[0-9]{4}[\s\-]?[0-9]{4})\b/);
      if (sp) {
        const clean = sp[1].replace(/[^0-9]/g, '');
        if (clean.length === 12) return clean;
      }
    }
  }

  // 3. Standalone 12-digit numeric UTR (deprioritize 91XXXXXXXXXX mobile numbers)
  const twelveMatches = Array.from(norm.matchAll(/(?<!\d)(\d{12})(?!\d)/g)).map((x) => x[1]);
  const nonPhone = twelveMatches.find((num) => !num.startsWith('91'));
  if (nonPhone) return nonPhone;
  if (twelveMatches.length > 0) return twelveMatches[0];

  // 4. Spaced 12-digit groups
  const grouped = norm.match(/(?<!\d)(\d{4}[\s\-]\d{4}[\s\-]\d{4})(?!\d)/);
  if (grouped) {
    const clean = grouped[1].replace(/[^0-9]/g, '');
    if (clean.length === 12) return clean;
  }

  // 5. Fallback alphanumeric PhonePe/GPay txn ID
  const alpha = norm.match(/\b(T\d{14,22}|CIC[A-Za-z0-9]{10,24})\b/);
  return alpha ? alpha[1] : '';
}

function loadTesseractCdn() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('No window'));
    if (window.Tesseract) return resolve(window.Tesseract);
    const existing = document.querySelector('script[data-tesseract-ocr="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Tesseract));
      existing.addEventListener('error', reject);
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.async = true;
    s.dataset.tesseractOcr = '1';
    s.onload = () => resolve(window.Tesseract);
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function compressImageToDataUrl(file, maxDim = 760, quality = 0.62) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function StudentV24Panels({ school, student, classConfig = {}, transactions = [], totalDue = 0, showToast, onPaymentSubmitted }) {
  const [selectedFeeType, setSelectedFeeType] = useState('Tuition Fee');
  const [amount, setAmount] = useState(totalDue > 0 ? totalDue : 500);
  const [utr, setUtr] = useState('');
  const [screenshotData, setScreenshotData] = useState('');
  const [scanningOcr, setScanningOcr] = useState(false);
  const [ocrDetected, setOcrDetected] = useState(false);
  const [upiRows, setUpiRows] = useState([]);
  const [hwRows, setHwRows] = useState([]);
  const [ttRows, setTtRows] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [newPortalPw, setNewPortalPw] = useState('');
  const [confirmPortalPw, setConfirmPortalPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const handleUpdateStudentPassword = async (e) => {
    e.preventDefault();
    if (newPortalPw.trim().length < 6) {
      showToast?.('Password kompokkhe 6 character hote hobe!', 'error');
      return;
    }
    if (newPortalPw.trim() !== confirmPortalPw.trim()) {
      showToast?.('Duto password milche na!', 'error');
      return;
    }
    setPwSaving(true);
    try {
      const hashed = await hashCredential(newPortalPw.trim());
      const { error } = await supabase
        .from('students')
        .update({ portal_password_hash: hashed })
        .eq('id', student.id);
      if (error) {
        if (String(error.message || '').toLowerCase().includes('portal_password_hash')) {
          showToast?.('Custom password enable korte school admin ke v6.0 SQL run korte bolun.', 'error');
        } else {
          showToast?.('Update failed: ' + error.message, 'error');
        }
        return;
      }
      try {
        const saved = localStorage.getItem('student_session');
        if (saved) {
          const parsed = JSON.parse(saved);
          localStorage.setItem('student_session', JSON.stringify({ ...parsed, portal_password_hash: hashed }));
        }
      } catch (_) {}
      setNewPortalPw('');
      setConfirmPortalPw('');
      showToast?.('Tomar portal password change hoye geche! Ebar ID + notun password diye login korbe.');
    } finally {
      setPwSaving(false);
    }
  };

  const loadExtras = async () => {
    try {
      const [{ data: u }, { data: h }, { data: t }] = await Promise.all([
        supabase.from('upi_payments').select('*').eq('student_id', String(student.id)).order('created_at', { ascending: false }),
        supabase.from('homework').select('*').eq('class_name', student.student_class).order('created_at', { ascending: false }),
        supabase.from('timetables').select('*').eq('class_name', student.student_class).order('period_no', { ascending: true }),
      ]);
      if (u) setUpiRows(u);
      if (h) setHwRows(h);
      if (t) setTtRows(t);
    } catch (_) {}
  };

  useEffect(() => { loadExtras(); }, [student?.id]);

  // Compute exact per-category PAID / VERIFYING / DUE status
  const currentMonth = new Date().getMonth() + 1;
  const startM = Number(classConfig?.start_month) || 1;
  const activeMonths = Math.max(1, currentMonth - startM + 1);
  const aMonthly =
    student?.agreed_monthly_fee !== null && student?.agreed_monthly_fee !== '' && student?.agreed_monthly_fee !== undefined
      ? Number(student.agreed_monthly_fee)
      : Number(classConfig?.tuition_fee || 0);
  const aAdmission =
    student?.agreed_admission_fee !== null && student?.agreed_admission_fee !== '' && student?.agreed_admission_fee !== undefined
      ? Number(student.agreed_admission_fee)
      : Number(classConfig?.admission_fee || 0);

  const expectedForHead = (head) => {
    if (head === 'Tuition Fee') return aMonthly * activeMonths;
    if (head === 'Admission Fee') return aAdmission;
    if (head === 'Term 1 Exam Fee') return Number(classConfig?.exam1_fee || 0);
    if (head === 'Term 2 Exam Fee') return Number(classConfig?.exam2_fee || 0);
    if (head === 'Term 3 Exam Fee') return Number(classConfig?.exam3_fee || 0);
    return Number(classConfig?.custom_fee || 0);
  };

  const categoryStatuses = FEE_CATEGORIES.map((head) => {
    const expected = expectedForHead(head);
    const settled = (transactions || [])
      .filter((tx) => String(tx.fee_type || '').toLowerCase() === head.toLowerCase())
      .reduce((s, tx) => s + (tx.paid_amount != null ? Number(tx.paid_amount) : Number(tx.final_amount || 0)) + Number(tx.discount || 0), 0);
    const due = Math.max(0, expected - settled);
    const isPaid = (expected > 0 && due <= 0) || (settled > 0 && due <= 0);
    const isPendingVerification = !isPaid && upiRows.some(
      (r) => String(r.fee_type || '').toLowerCase() === head.toLowerCase() && String(r.status || '').toLowerCase() === 'pending'
    );
    return { feeType: head, expected, settled, due: isPaid ? 0 : due, isPaid, isPendingVerification };
  }).filter((c) => c.expected > 0 || c.settled > 0 || c.isPendingVerification || c.feeType === 'Tuition Fee');

  const unpaidCategories = categoryStatuses.filter((c) => !c.isPaid);
  const allFeesPaid = unpaidCategories.length === 0;
  const activeCategory = categoryStatuses.find((c) => c.feeType === selectedFeeType) || unpaidCategories[0] || categoryStatuses[0];

  useEffect(() => {
    const curr = unpaidCategories.find((c) => c.feeType === selectedFeeType);
    const target = curr || unpaidCategories[0];
    if (target && !curr) {
      setSelectedFeeType(target.feeType);
      if (target.due > 0) setAmount(target.due);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions.length, upiRows.length, selectedFeeType]);

  const formattedUpiAmount = Math.max(0, Number(amount) || 0).toFixed(2);
  const upiUri = school.upi_id
    ? `upi://pay?pa=${encodeURIComponent(school.upi_id.trim())}&pn=${encodeURIComponent(school.school_name || 'i MS School')}&am=${formattedUpiAmount}&cu=INR&tn=${encodeURIComponent(`${selectedFeeType.slice(0, 12)}_${student.unique_id}`)}`
    : '';

  const handleScreenshotUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanningOcr(true);
    setOcrDetected(false);
    try {
      const compressed = await compressImageToDataUrl(file, 760, 0.62);
      setScreenshotData(compressed);
      try {
        const Tesseract = await loadTesseractCdn();
        const { data } = await Tesseract.recognize(compressed, 'eng');
        const detectedUtr = extractUtrFromOcrText(data?.text || '');
        if (detectedUtr) {
          setUtr(detectedUtr);
          setOcrDetected(true);
          showToast(`UTR auto-detected from screenshot: ${detectedUtr}`);
        } else {
          showToast('Screenshot uploaded! Could not read UTR clearly — please type UTR manually.');
        }
      } catch (_) {
        showToast('Screenshot uploaded! Please enter the 12-digit UTR manually.');
      }
    } catch (_) {
      showToast('Failed to read screenshot file.', 'error');
    } finally {
      setScanningOcr(false);
      e.target.value = '';
    }
  };

  const submitUtr = async (e) => {
    e.preventDefault();
    const cleanUtr = utr.trim();
    if (!cleanUtr || cleanUtr.length < 6) return showToast('Enter a valid 12-digit UTR number.', 'error');
    if (activeCategory?.isPaid) return showToast(`${selectedFeeType} is already PAID!`, 'error');
    if (activeCategory?.isPendingVerification) return showToast(`${selectedFeeType} verification is already pending.`, 'error');
    if (upiRows.some((r) => String(r.utr_number || '').trim().toLowerCase() === cleanUtr.toLowerCase() && String(r.status || '').toLowerCase() !== 'rejected')) {
      return showToast('This UTR number has already been submitted.', 'error');
    }

    setSubmitting(true);
    const baseRow = {
      student_id: String(student.id),
      student_name: student.name,
      student_class: student.student_class,
      fee_type: selectedFeeType || 'Tuition Fee',
      amount: Number(amount) || 0,
      utr_number: cleanUtr,
      status: 'Pending',
    };
    const fullRow = screenshotData ? { ...baseRow, screenshot_data: screenshotData } : baseRow;
    let { error } = await supabase.from('upi_payments').insert([fullRow]);
    if (error && String(error.message || '').toLowerCase().includes('screenshot')) {
      const retry = await supabase.from('upi_payments').insert([baseRow]);
      error = retry.error;
    }
    if (error) showToast('UPI submit failed: ' + error.message, 'error');
    else {
      showToast(`Submitted ${selectedFeeType}! Screenshot will auto-delete after Admin verification.`);
      setUtr('');
      setScreenshotData('');
      setOcrDetected(false);
      await loadExtras();
      if (onPaymentSubmitted) onPaymentSubmitted();
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      {/* Category-wise Paid / Due Status Grid (Paid categories NEVER show Due) */}
      {categoryStatuses.length > 0 && (
        <div className="editorial-panel rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
            <Receipt size={18} className="text-[#0D6E5E]" /> Fee Category Status
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categoryStatuses.map((cat) => (
              <div
                key={cat.feeType}
                className={`rounded-2xl p-4 border flex items-center justify-between gap-2 ${
                  cat.isPaid
                    ? 'bg-emerald-50 border-emerald-300'
                    : cat.isPendingVerification
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-[#F6F8FA] border-[#162420]/15'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-[#162420]">{cat.feeType}</p>
                  <p className="text-[11px] text-[#57564F] mt-0.5">
                    {cat.isPaid
                      ? `Paid ₹${cat.settled.toLocaleString('en-IN')} · No Due`
                      : `Paid ₹${cat.settled.toLocaleString('en-IN')} / ₹${cat.expected.toLocaleString('en-IN')}`}
                  </p>
                </div>
                {cat.isPaid ? (
                  <span className="bg-emerald-600 text-white px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0">
                    PAID ✓
                  </span>
                ) : cat.isPendingVerification ? (
                  <span className="bg-amber-200/70 text-amber-900 px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0">
                    VERIFYING
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setSelectedFeeType(cat.feeType); setAmount(cat.due); }}
                    className="bg-[#E6F4F1] text-[#0A5A4D] border border-[#0D6E5E]/35 px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0"
                  >
                    DUE ₹{cat.due.toLocaleString('en-IN')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {school.upi_id && (
        <div className="editorial-panel rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
            <QrCode size={18} className="text-[#0D6E5E]" /> UPI Fee Payment &amp; Screenshot Verification
          </h3>

          {allFeesPaid ? (
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex items-center gap-3">
              <CheckCircle size={24} className="text-emerald-700 shrink-0" />
              <div>
                <p className="font-bold text-sm text-emerald-800">All Fees Paid!</p>
                <p className="text-xs text-emerald-700">No pending dues remaining in any fee category.</p>
              </div>
            </div>
          ) : (
            <>
              {/* Category Selector Chips */}
              <div className="flex flex-wrap gap-2">
                {categoryStatuses.map((cat) => {
                  const sel = selectedFeeType === cat.feeType && !cat.isPaid;
                  return (
                    <button
                      key={cat.feeType}
                      type="button"
                      disabled={cat.isPaid}
                      onClick={() => { setSelectedFeeType(cat.feeType); if (cat.due > 0) setAmount(cat.due); }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                        cat.isPaid
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 cursor-default'
                          : sel
                            ? 'bg-[#0D6E5E] text-white border-[#0D6E5E]'
                            : cat.isPendingVerification
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-[#F6F8FA] text-[#162420] border-[#162420]/15'
                      }`}
                    >
                      {cat.isPaid
                        ? `${cat.feeType} ✓ Paid`
                        : cat.isPendingVerification
                          ? `${cat.feeType} (Verifying)`
                          : `${cat.feeType} · ₹${cat.due}`}
                    </button>
                  );
                })}
              </div>

              {activeCategory?.isPendingVerification ? (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs font-semibold text-amber-900">
                  Your {selectedFeeType} screenshot &amp; UTR are submitted and awaiting Admin verification.
                </div>
              ) : (
                <div className="flex flex-col md:flex-row gap-6 items-start">
                  <div className="bg-white p-3 rounded-2xl border border-[#162420]/15 shrink-0 text-center mx-auto md:mx-0">
                    <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiUri)}`} alt="UPI QR" className="w-40 h-40 object-contain" />
                    <p className="text-[10px] font-mono font-bold text-[#162420] mt-1">{school.upi_id}</p>
                    <a href={upiUri} className="btn-forest px-4 py-1.5 text-[11px] inline-block mt-2">Open UPI App</a>
                  </div>

                  <form onSubmit={submitUtr} className="flex-1 w-full space-y-3">
                    {/* Screenshot Upload + Automatic OCR UTR Box */}
                    <div className="bg-[#F6F8FA] border border-[#0D6E5E]/30 rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#162420] flex items-center gap-1.5">
                          <Sparkles size={14} className="text-[#0D6E5E]" /> Upload Payment Screenshot (Auto-UTR OCR)
                        </span>
                        {screenshotData && (
                          <button type="button" onClick={() => { setScreenshotData(''); setOcrDetected(false); }} className="text-[11px] font-bold text-rose-600">
                            Remove
                          </button>
                        )}
                      </div>
                      <label className="cursor-pointer flex items-center justify-center gap-2 border-2 border-dashed border-[#0D6E5E]/45 hover:border-[#0D6E5E] rounded-xl py-2.5 px-3 text-xs font-bold text-[#0A5A4D] bg-white/80 transition">
                        {scanningOcr ? (
                          <><Loader2 size={15} className="animate-spin" /> Scanning screenshot for UTR...</>
                        ) : (
                          <><UploadCloud size={15} /> {screenshotData ? 'Change Payment Screenshot' : 'Choose Payment Screenshot'}</>
                        )}
                        <input type="file" accept="image/*" onChange={handleScreenshotUpload} disabled={scanningOcr} className="hidden" />
                      </label>
                      {screenshotData && (
                        <div className="flex items-center gap-3">
                          <img src={screenshotData} alt="Payment proof" className="w-14 h-14 rounded-xl object-cover border border-[#162420]/20 shrink-0" />
                          <div className="text-[11px]">
                            <p className={`font-bold ${ocrDetected ? 'text-emerald-700' : 'text-[#162420]'}`}>
                              {ocrDetected ? 'UTR auto-detected from screenshot ✓' : 'Screenshot attached'}
                            </p>
                            <p className="text-[#8A887E]">Auto-deletes right after Admin verifies your payment.</p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-[#57564F] block mb-1">Amount (₹)</label>
                        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="input-editorial font-bold" required />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-[#57564F] block mb-1">12-Digit UTR / Ref No *</label>
                        <input type="text" value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="Auto-filled from screenshot" className="input-editorial font-mono" required />
                      </div>
                    </div>

                    <button type="submit" disabled={submitting || scanningOcr} className="btn-pink px-5 py-2.5 text-xs w-full sm:w-auto">
                      {submitting ? 'Submitting...' : `Submit ${selectedFeeType} for Verification`}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}

          {upiRows.length > 0 && (
            <div className="pt-2 border-t border-[#162420]/10 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A887E]">Recent Verification History</p>
              {upiRows.slice(0, 4).map((r) => {
                const isDone = r.status === 'Approved' || r.status === 'Rejected';
                return (
                  <div key={r.id} className="flex flex-wrap justify-between items-center gap-2 text-xs bg-[#F6F8FA] px-3 py-2 rounded-xl">
                    <span className="font-mono">
                      <strong>{r.fee_type}</strong> · ₹{r.amount} · UTR {r.utr_number}
                      {isDone && <span className="text-[#8A887E] font-sans ml-1.5">(Screenshot deleted ✓)</span>}
                    </span>
                    <span className={`font-bold ${r.status === 'Approved' ? 'text-emerald-700' : r.status === 'Rejected' ? 'text-rose-700' : 'text-amber-700'}`}>
                      {r.status === 'Approved' ? 'PAID ✓' : r.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="editorial-panel rounded-2xl p-6 space-y-3">
          <h3 className="text-lg font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2"><BookOpen size={18} className="text-[#0D6E5E]" /> Homework &amp; Study Notes</h3>
          {hwRows.length === 0 ? <p className="text-xs text-[#8A887E]">No homework assigned for {student.student_class}.</p> : hwRows.map((hw) => (
            <div key={hw.id} className="bg-[#F6F8FA] border border-[#162420]/15 p-4 rounded-2xl space-y-1.5">
              <div className="flex justify-between text-[10px]"><span className="font-bold text-[#0A5A4D] uppercase">{hw.subject}</span><span className="text-[#8A887E]">Due: {hw.due_date || 'N/A'}</span></div>
              <p className="font-bold text-sm text-[#162420]">{hw.title}</p>
              <p className="text-xs text-[#57564F]">{hw.description}</p>
              {hw.attachment_url && <a href={hw.attachment_url} target="_blank" rel="noopener noreferrer" className="btn-forest px-3 py-1 text-[10px] inline-flex items-center gap-1 mt-1"><LinkIcon size={11} /> Open Notes / Video</a>}
            </div>
          ))}
        </div>

        <div className="editorial-panel rounded-2xl p-6 space-y-3">
          <h3 className="text-lg font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2"><Clock size={18} className="text-[#0D6E5E]" /> Weekly Class Timetable</h3>
          {ttRows.length === 0 ? <p className="text-xs text-[#8A887E]">No class timetable published yet.</p> : (
            <div className="space-y-2">
              {WEEK_DAYS.map((day) => {
                const slots = ttRows.filter((s) => s.day_of_week === day);
                if (slots.length === 0) return null;
                return (
                  <div key={day} className="bg-[#F6F8FA] p-3 rounded-2xl border border-[#162420]/10">
                    <p className="text-xs font-bold text-[#162420] mb-1.5">{day}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {slots.map((s) => (
                        <span key={s.id} className="bg-white border border-[#162420]/15 px-2.5 py-1 rounded-xl text-[11px]">
                          <strong>P{s.period_no}:</strong> {s.subject} <span className="text-[#0A5A4D]">({s.time_slot})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Change My Student Portal Password (replaces default DOB login) */}
      <form onSubmit={handleUpdateStudentPassword} className="editorial-panel rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2">
              <Lock size={16} className="text-[#0D6E5E]" /> Change My Portal Password
            </h3>
            <p className="text-xs text-[#57564F] mt-0.5">
              Your Student Login ID is <strong className="font-mono text-[#0D6E5E]">{student.unique_id || student.id}</strong>. Set a private password to replace your default Date of Birth login.
            </p>
          </div>
          {student.portal_password_hash && (
            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
              Custom Password Active
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
          <div>
            <label className="text-[11px] font-bold text-[#162420] block mb-1">New Password (6+ chars)</label>
            <input
              type="password"
              value={newPortalPw}
              onChange={(e) => setNewPortalPw(e.target.value)}
              placeholder="Enter new password"
              className="input-editorial font-mono text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#162420] block mb-1">Confirm Password</label>
            <input
              type="password"
              value={confirmPortalPw}
              onChange={(e) => setConfirmPortalPw(e.target.value)}
              placeholder="Repeat password"
              className="input-editorial font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={pwSaving}
            className="btn-primary py-2.5 text-xs flex items-center justify-center gap-1.5"
          >
            {pwSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Update Password
          </button>
        </div>
      </form>
    </div>
  );
}

// ==============================================================
// 4. BONAFIDE & CHARACTER CERTIFICATE PRINT MODAL
// ==============================================================
export function CertificatePrintModal({ school, certModalData, onClose }) {
  const [certType, setCertType] = useState('BONAFIDE');
  const [purpose, setPurpose] = useState('Scholarship / Bank Account / Official Verification');

  useEffect(() => {
    document.body.classList.toggle('printing-a4', Boolean(certModalData));
    return () => document.body.classList.remove('printing-a4');
  }, [certModalData]);

  if (!certModalData) return null;
  const st = certModalData;
  const isBonafide = certType === 'BONAFIDE';

  return (
    <div className="a4-print-overlay fixed inset-0 bg-[#162420]/80 backdrop-blur-md z-[85] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
      <div className="max-w-3xl w-full flex flex-wrap justify-between items-center gap-2 mb-4 no-print">
        <button onClick={onClose} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"><X size={15} /> Close</button>
        <div className="flex gap-2 items-center">
          <button onClick={() => setCertType('BONAFIDE')} className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${isBonafide ? 'bg-[#162420] text-[#F3F5F7]' : 'bg-white text-[#162420]'}`}>Bonafide</button>
          <button onClick={() => setCertType('CHARACTER')} className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${!isBonafide ? 'bg-[#162420] text-[#F3F5F7]' : 'bg-white text-[#162420]'}`}>Character</button>
          {isBonafide && <input type="text" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Purpose..." className="input-editorial py-1.5 text-xs w-48" />}
          <button onClick={() => window.print()} className="btn-pink px-5 py-2 text-xs flex items-center gap-1.5"><Printer size={15} /> Print PDF</button>
        </div>
      </div>

      <div className="keep-light relative overflow-hidden bg-white text-slate-900 max-w-3xl w-full rounded-3xl print:rounded-none shadow-2xl print:shadow-none p-10 border-4 border-double border-[#162420]">
        {school.logo_url && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
            <img src={normalizeImageUrl(school.logo_url, 600)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="" className="w-64 h-64 object-contain opacity-[0.08]" />
          </div>
        )}
        <div className="relative z-10">
          <div className="text-center border-b-2 border-[#162420] pb-5 mb-6">
            {school.logo_url && <img src={normalizeImageUrl(school.logo_url, 500)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="Logo" className="w-16 h-16 object-contain mx-auto mb-2" />}
            <h1 className="text-2xl font-sans tracking-tight font-extrabold uppercase text-[#162420]">{school.school_name || 'i MS SCHOOL'}</h1>
            <p className="text-xs text-slate-600 mt-1">{school.address}</p>
            <div className="mt-4 inline-block bg-[#162420] text-[#F3F5F7] px-6 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest">
              {isBonafide ? 'BONAFIDE STUDENT CERTIFICATE' : 'CHARACTER & CONDUCT CERTIFICATE'}
            </div>
          </div>

          <div className="flex justify-between text-xs font-bold mb-8">
            <span>Ref No: {isBonafide ? 'BF' : 'CH'}-{st.unique_id || '0000'}</span>
            <span>Date: {new Date().toLocaleDateString('en-IN')}</span>
          </div>

          <p className="text-center font-bold text-sm text-[#162420] underline mb-6">TO WHOMSOEVER IT MAY CONCERN</p>

          <p className="text-sm leading-8 text-slate-800 text-justify mb-6">
            {isBonafide ? (
              <>This is to certify that <strong>{st.name}</strong>, son/daughter of <strong>{st.father_name || 'N/A'}</strong> and <strong>{st.mother_name || 'N/A'}</strong>, bearing Student Unique ID <strong>{st.unique_id || 'N/A'}</strong>, is a bonafide student of this institution currently enrolled in <strong>{st.student_class}</strong> (Roll No. #{st.roll_no}). According to our school admission register, his/her Date of Birth is <strong>{st.dob || 'N/A'}</strong>.</>
            ) : (
              <>This is to certify that <strong>{st.name}</strong>, son/daughter of <strong>{st.father_name || 'N/A'}</strong> and <strong>{st.mother_name || 'N/A'}</strong>, bearing Student Unique ID <strong>{st.unique_id || 'N/A'}</strong>, of <strong>{st.student_class}</strong> (Roll No. #{st.roll_no}), has been a disciplined and sincere student of our institution. To the best of my knowledge, he/she bears a <strong>GOOD</strong> moral character and conduct.</>
            )}
          </p>

          {isBonafide && purpose && (
            <div className="bg-[#F6F8FA] border border-[#162420]/20 rounded-xl p-3.5 text-xs mb-6">
              <strong>Purpose of Issue:</strong> {purpose}
            </div>
          )}

          <p className="text-xs text-slate-600 mb-16">We wish him/her every success in all future endeavours.</p>

          <div className="flex justify-between items-end pt-8 text-xs font-bold">
            <div className="text-center"><div className="w-36 border-b border-slate-900 mb-1"></div><p>School Seal / Office</p></div>
            <div className="text-center"><div className="w-40 border-b border-slate-900 mb-1"></div><p>Principal / Headmaster</p>{school.principal_name && <p className="text-[11px] font-normal text-slate-600">{school.principal_name}</p>}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==============================================================
// 5. BULK PVC ID CARD A4 SHEET PRINT MODAL (9 CR80 Cards/Page — Students & Staff)
// ==============================================================
export function BulkIdPrintModal({
  school,
  portalUrl,
  bulkIdData,
  onClose,
  templateSettings = DEFAULT_TEMPLATE_SETTINGS,
  onTemplateChange,
  clientCode = '',
  showToast,
}) {
  const [tplId, setTplId] = useState(templateSettings?.id_card_template || 'royal_navy');
  useEffect(() => {
    if (templateSettings?.id_card_template) setTplId(templateSettings.id_card_template);
  }, [templateSettings?.id_card_template]);

  useEffect(() => {
    document.body.classList.toggle('printing-a4', Boolean(bulkIdData));
    return () => document.body.classList.remove('printing-a4');
  }, [bulkIdData]);

  if (!bulkIdData || !bulkIdData.items?.length) return null;
  const { type, items } = bulkIdData; // type: 'students' | 'staff'
  const pages = [];
  for (let i = 0; i < items.length; i += 9) pages.push(items.slice(i, i + 9));

  return (
    <div className="a4-print-overlay fixed inset-0 bg-[#0E1F1C]/88 backdrop-blur-md z-[85] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
      <style dangerouslySetInnerHTML={{ __html: `@media print { @page { size: A4 portrait; margin: 6mm; } }` }} />
      <div className="max-w-4xl w-full mb-4 no-print bg-surface/95 backdrop-blur rounded-2xl border border-line-subtle p-3.5 shadow-xl space-y-2.5 modal-spring-in">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <button onClick={onClose} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5"><X size={15} /> Close</button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const res = await saveSchoolTemplateSettings(
                  { ...templateSettings, id_card_template: tplId },
                  clientCode || school?.client_code || ''
                );
                onTemplateChange?.(res.settings);
                showToast?.('Bulk ID template saved as school default!');
              }}
              className="btn-outline-forest px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Save size={13} /> Save Default
            </button>
            <button onClick={() => window.print()} className="btn-primary px-6 py-2 text-xs flex items-center gap-2">
              <Printer size={15} /> Print Bulk Sheet ({items.length} Cards)
            </button>
          </div>
        </div>
        <IdCardTemplatePicker value={tplId} onChange={setTplId} compact />
      </div>
      {pages.map((batch, pIdx) => (
        <div
          key={pIdx}
          className={`keep-light bg-white p-4 grid grid-cols-3 gap-4 justify-items-center mb-6 print:mb-0 rounded-xl shadow-xl print:shadow-none ${pIdx < pages.length - 1 ? 'print:break-after-page' : ''}`}
        >
          {batch.map((item) => (
            <div key={item.id} className="p-[2px] border border-dashed border-slate-300 rounded-[16px]">
              <IdCardFront
                school={school}
                item={item}
                type={type === 'staff' ? 'staff' : 'student'}
                templateId={tplId}
                portalUrl={portalUrl}
                session={templateSettings?.academic_session || '2026-27'}
                motto={templateSettings?.school_motto || ''}
                principalLabel={templateSettings?.principal_label || 'Principal'}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
