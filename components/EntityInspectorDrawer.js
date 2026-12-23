'use client';

import { useState, useEffect } from 'react';
import {
  X, PhoneCall, MessageCircle, Edit, Printer, CreditCard, Shield,
  Eye, EyeOff, Loader2, FileText, Award, FileOutput,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getPhotoSrc, handleImgError } from '../lib/imageUrl';
import { countEnabledPermissions, PERMISSION_MODULES } from '../lib/permissions';

const FEE_HEADS = [
  'Admission Fee', 'Tuition Fee', 'Term 1 Exam Fee',
  'Term 2 Exam Fee', 'Term 3 Exam Fee', 'Custom Fee',
];

export function StudentInspectorDrawer({
  student,
  school,
  classConfig = {},
  transactions = [],
  upiRequests = [],
  can,
  onClose,
  onEdit,
  onCollectFee,
  onOpenIdCard,
  onOpenAdmitCard,
  onOpenCert,
  onPrintTc,
  onPrintReceipt,
  showToast,
}) {
  const [tab, setTab] = useState('overview');
  const [attRows, setAttRows] = useState([]);
  const [markRows, setMarkRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!student?.id) return;
    setTab('overview');
    setLoading(true);
    Promise.all([
      supabase.from('attendance').select('*').eq('student_id', student.id).order('date', { ascending: false }),
      supabase.from('marksheets').select('*').eq('student_id', student.id),
    ]).then(([aRes, mRes]) => {
      setAttRows(aRes.data || []);
      setMarkRows(mRes.data || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [student?.id]);

  if (!student) return null;

  const studentTx = (transactions || []).filter((t) => String(t.student_id) === String(student.id));
  const studentUpi = (upiRequests || []).filter((u) => String(u.student_id) === String(student.id));
  const currentMonth = new Date().getMonth() + 1;
  const startM = Number(classConfig?.start_month) || 1;
  const activeMonths = Math.max(1, currentMonth - startM + 1);
  const aMonthly = student.agreed_monthly_fee != null && student.agreed_monthly_fee !== '' ? Number(student.agreed_monthly_fee) : Number(classConfig?.tuition_fee || 0);
  const aAdm = student.agreed_admission_fee != null && student.agreed_admission_fee !== '' ? Number(student.agreed_admission_fee) : Number(classConfig?.admission_fee || 0);

  const expectedForHead = (h) => {
    if (h === 'Tuition Fee') return aMonthly * activeMonths;
    if (h === 'Admission Fee') return aAdm;
    if (h === 'Term 1 Exam Fee') return Number(classConfig?.exam1_fee || 0);
    if (h === 'Term 2 Exam Fee') return Number(classConfig?.exam2_fee || 0);
    if (h === 'Term 3 Exam Fee') return Number(classConfig?.exam3_fee || 0);
    return Number(classConfig?.custom_fee || 0);
  };
  const settledForTx = (tx) => (tx.paid_amount != null ? Number(tx.paid_amount) : Number(tx.final_amount || 0)) + Number(tx.discount || 0);

  const feeStatuses = FEE_HEADS.map((h) => {
    const exp = expectedForHead(h);
    const set = studentTx.filter((t) => String(t.fee_type || '').toLowerCase() === h.toLowerCase()).reduce((s, t) => s + settledForTx(t), 0);
    const due = Math.max(0, exp - set);
    const isPaid = (exp > 0 && due <= 0) || (set > 0 && due <= 0);
    const isPending = !isPaid && studentUpi.some((u) => String(u.fee_type || '').toLowerCase() === h.toLowerCase() && String(u.status || '').toLowerCase() === 'pending');
    return { feeType: h, exp, set, due: isPaid ? 0 : due, isPaid, isPending };
  }).filter((c) => c.exp > 0 || c.set > 0 || c.isPending || c.feeType === 'Tuition Fee');

  const totalPaid = studentTx.reduce((s, t) => s + (t.paid_amount != null ? Number(t.paid_amount) : Number(t.final_amount || 0)), 0);
  const totalDue = feeStatuses.reduce((s, c) => s + c.due, 0);

  const attTotal = attRows.length;
  const attPres = attRows.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const attPct = attTotal > 0 ? Math.round((attPres / attTotal) * 100) : 100;
  const todayIso = new Date().toISOString().split('T')[0];
  const todayAtt = attRows.find((a) => a.date === todayIso)?.status;

  const markToday = async (status) => {
    const { error } = await supabase.from('attendance').upsert(
      { student_id: student.id, class_name: student.student_class, date: todayIso, status },
      { onConflict: 'student_id, date' }
    );
    if (!error) {
      setAttRows((prev) => {
        const rest = prev.filter((r) => r.date !== todayIso);
        return [{ student_id: student.id, class_name: student.student_class, date: todayIso, status }, ...rest];
      });
      showToast(`${student.name} marked ${status} today`);
    } else showToast(error.message, 'error');
  };

  const cleanPhone = String(student.phone || '').replace(/[^0-9]/g, '');
  const waNum = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  return (
    <div className="fixed inset-0 z-[85] flex justify-end bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="drawer-slide-in w-full max-w-md h-[100dvh] bg-surface border-l border-line-subtle shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-line-subtle flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={getPhotoSrc(student.photo_url, 400)}
              referrerPolicy="no-referrer"
              onError={handleImgError(student.photo_url)}
              alt=""
              className="w-12 h-12 rounded-xl object-cover border border-line-subtle bg-surface-muted shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-ink truncate">{student.name}</h3>
              <p className="text-xs text-ink-secondary tnum truncate">
                {student.student_class} · Roll #{student.roll_no} · ID {student.unique_id || 'N/A'}
              </p>
              <div className="flex gap-1.5 mt-1.5">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {student.status || 'Active'}
                </span>
                {can('erp') && (
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md tnum border ${totalDue === 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                    {totalDue === 0 ? 'Fees Clear' : `Due ₹${totalDue.toLocaleString('en-IN')}`}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close drawer" className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-hover text-ink-secondary transition">
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-[#162420]/10 flex gap-2 shrink-0">
          {student.phone && (
            <>
              <a href={`tel:${student.phone}`} className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                <PhoneCall size={13} /> Call
              </a>
              <a href={`https://wa.me/${waNum}?text=${encodeURIComponent(`Hello, regarding ${student.name} (${student.student_class}, Roll #${student.roll_no}). - ${school.school_name || 'i MS School'}`)}`} target="_blank" rel="noopener noreferrer" className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                <MessageCircle size={13} /> WhatsApp
              </a>
            </>
          )}
          {can('erp') && (
            <button type="button" onClick={() => { onClose(); onCollectFee(student); }} className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-[#E6F4F1] text-[#0A5A4D] text-xs font-bold border border-[#0D6E5E]/25">
              <CreditCard size={13} /> Collect
            </button>
          )}
        </div>

        <div className="px-5 pt-3 pb-2 shrink-0">
          <div className="grid grid-cols-5 bg-[#F6F8FA] p-1 rounded-xl border border-[#162420]/10 text-[11px] font-bold">
            {[
              { id: 'overview', label: 'Info' },
              { id: 'attendance', label: 'Attend' },
              { id: 'fees', label: 'Fees' },
              { id: 'marks', label: 'Marks' },
              { id: 'docs', label: 'Docs' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1.5 rounded-lg transition ${tab === t.id ? 'bg-[#FFFFFF] text-[#141413] shadow-sm' : 'text-[#8A887E]'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3 text-xs">
          {tab === 'overview' && (
            <>
              <div className="bg-[#F6F8FA] border border-[#162420]/10 rounded-2xl p-4 space-y-2.5">
                {[
                  ["Father's Name", student.father_name || '-'],
                  ["Mother's Name", student.mother_name || '-'],
                  ['Date of Birth', student.dob || '-'],
                  ['Phone', student.phone || '-'],
                  ['Blood Group', student.blood_group || '-'],
                  ['Gender / Category', `${student.gender || '-'} · ${student.category || 'General'}`],
                  ['Address', student.address || '-'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <span className="text-[#8A887E]">{k}</span>
                    <span className="font-semibold text-[#141413] text-right tnum">{v}</span>
                  </div>
                ))}
              </div>
              {can('students') && (
                <button type="button" onClick={() => { onClose(); onEdit(student); }} className="w-full py-2.5 rounded-xl border border-[#162420]/20 font-bold text-[#141413] flex items-center justify-center gap-2 hover:bg-[#F6F8FA]">
                  <Edit size={14} className="text-[#0D6E5E]" /> Edit Full Profile
                </button>
              )}
            </>
          )}

          {tab === 'attendance' && (
            loading ? <div className="py-10 flex justify-center"><Loader2 className="animate-spin text-[#0D6E5E]" size={20} /></div> : (
              <>
                <div className="bg-[#F6F8FA] rounded-2xl p-4 flex items-center justify-between border border-[#162420]/10">
                  <div>
                    <p className="text-[11px] text-[#8A887E]">Attendance Rate</p>
                    <p className={`text-2xl font-bold tnum ${attPct >= 75 ? 'text-emerald-700' : 'text-rose-700'}`}>{attPct}%</p>
                  </div>
                  <p className="text-[#57564F] font-semibold tnum">{attPres} / {attTotal} days</p>
                </div>
                {can('attendance') && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#57564F]">Mark Today ({todayIso})</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['Present', 'Absent', 'Late', 'Leave'].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => markToday(s)}
                          className={`py-2 rounded-xl font-bold text-[11px] border transition ${todayAtt === s ? 'bg-[#162420] text-white border-[#162420]' : 'bg-[#FFFFFF] text-[#57564F] border-[#162420]/15'}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="space-y-1.5">
                  {attRows.slice(0, 10).map((r) => (
                    <div key={`${r.date}_${r.id || ''}`} className="flex justify-between px-3 py-2 rounded-xl bg-[#F6F8FA]">
                      <span className="font-mono text-[#141413]">{r.date}</span>
                      <span className={`font-bold ${r.status === 'Present' ? 'text-emerald-700' : r.status === 'Absent' ? 'text-rose-700' : 'text-amber-700'}`}>{r.status}</span>
                    </div>
                  ))}
                  {attRows.length === 0 && <p className="text-center text-[#8A887E] py-4">No attendance logged yet.</p>}
                </div>
              </>
            )
          )}

          {tab === 'fees' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                  <p className="text-[10px] text-emerald-700 font-semibold">Paid</p>
                  <p className="text-lg font-bold text-emerald-800 tnum">₹{totalPaid.toLocaleString('en-IN')}</p>
                </div>
                <div className={`rounded-xl border p-3 ${totalDue === 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
                  <p className={`text-[10px] font-semibold ${totalDue === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>Due</p>
                  <p className={`text-lg font-bold tnum ${totalDue === 0 ? 'text-emerald-800' : 'text-rose-800'}`}>₹{totalDue.toLocaleString('en-IN')}</p>
                </div>
              </div>
              {feeStatuses.map((c) => (
                <div key={c.feeType} className="flex justify-between items-center px-3 py-2.5 rounded-xl bg-[#F6F8FA] border border-[#162420]/10">
                  <span className="font-semibold text-[#141413]">{c.feeType}</span>
                  {c.isPaid ? <span className="text-emerald-700 font-bold">PAID ✓</span> : c.isPending ? <span className="text-amber-700 font-bold">VERIFYING</span> : <span className="text-rose-700 font-bold tnum">Due ₹{c.due.toLocaleString('en-IN')}</span>}
                </div>
              ))}
              {studentTx.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <p className="text-[10px] uppercase tracking-wider font-bold text-[#8A887E]">Receipts</p>
                  {studentTx.slice(0, 6).map((tx) => (
                    <div key={tx.id} className="flex justify-between items-center px-3 py-2 rounded-xl bg-[#F6F8FA]">
                      <div>
                        <p className="font-semibold text-[#141413]">{tx.fee_type}</p>
                        <p className="text-[10px] text-emerald-700 tnum">{String(tx.created_at || '').slice(0, 10)} · ₹{(tx.paid_amount != null ? Number(tx.paid_amount) : Number(tx.final_amount || 0)).toLocaleString('en-IN')}</p>
                      </div>
                      <button type="button" onClick={() => onPrintReceipt(tx, student)} className="px-2.5 py-1 rounded-full bg-white border border-[#162420]/15 text-[10px] font-bold flex items-center gap-1">
                        <Printer size={11} className="text-[#0D6E5E]" /> PDF
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'marks' && (
            loading ? <div className="py-10 flex justify-center"><Loader2 className="animate-spin text-[#0D6E5E]" size={20} /></div> : (
              markRows.length === 0 ? <p className="text-center text-[#8A887E] py-8">No exam marks published yet.</p> : markRows.map((m, i) => (
                <div key={i} className="bg-[#F6F8FA] border border-[#162420]/10 rounded-2xl p-4 space-y-2">
                  <p className="font-bold text-[#141413]">{m.exam_name}</p>
                  {Object.keys(m.marks_data || {}).filter((k) => k.endsWith('_theory')).map((k) => {
                    const sub = k.replace('_theory', '');
                    const tot = (Number(m.marks_data[`${sub}_oral`]) || 0) + (Number(m.marks_data[`${sub}_theory`]) || 0);
                    return (
                      <div key={sub} className="flex justify-between text-[#57564F]">
                        <span>{sub}</span>
                        <span className="font-bold text-[#141413] tnum">{tot}</span>
                      </div>
                    );
                  })}
                </div>
              ))
            )
          )}

          {tab === 'docs' && (
            <div className="space-y-2">
              {[
                { title: 'PVC ID Card (CR80)', sub: '54 × 85.6 mm print layout', icon: CreditCard, fn: () => onOpenIdCard(student) },
                { title: 'Exam Admit Card', sub: 'A4 portrait with photo & watermark', icon: FileText, fn: () => onOpenAdmitCard(student) },
                { title: 'Bonafide / Character Cert', sub: 'Official letterhead A4 PDF', icon: Award, fn: () => onOpenCert(student) },
                { title: 'Transfer Certificate (TC)', sub: 'School leaving A4 PDF', icon: FileOutput, fn: () => onPrintTc(student) },
              ].map((d) => {
                const Icon = d.icon;
                return (
                  <button
                    key={d.title}
                    type="button"
                    onClick={() => { onClose(); d.fn(); }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#F6F8FA] hover:bg-[#E6F4F1] border border-[#162420]/10 text-left transition"
                  >
                    <span className="p-2 rounded-xl bg-white border border-[#162420]/10 text-[#0D6E5E]"><Icon size={16} /></span>
                    <div className="flex-1">
                      <p className="font-bold text-[#141413]">{d.title}</p>
                      <p className="text-[11px] text-[#8A887E]">{d.sub}</p>
                    </div>
                    <Printer size={14} className="text-[#57564F]" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function StaffInspectorDrawer({
  staff,
  isTeacher,
  onClose,
  onOpenAccess,
  onOpenEdit,
  onOpenPayroll,
}) {
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    if (!staff) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [staff, onClose]);

  if (!staff) return null;
  const enabledCount = countEnabledPermissions(staff);

  return (
    <div className="fixed inset-0 z-[85] flex justify-end bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="drawer-slide-in w-full max-w-sm h-[100dvh] bg-surface border-l border-line-subtle shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-ink">{staff.name}</h3>
            <p className="text-xs text-ink-secondary">{staff.role} · ₹{Number(staff.salary || 0).toLocaleString('en-IN')}/mo</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close drawer" className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-hover text-ink-secondary transition">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs flex-1 overflow-y-auto">
          <div className="bg-[#F6F8FA] border border-[#162420]/10 rounded-2xl p-4 space-y-2.5">
            <div className="flex justify-between"><span className="text-[#8A887E]">Mobile (Login ID)</span><span className="font-mono font-bold text-[#141413]">{staff.phone || '-'}</span></div>
            <div className="flex justify-between"><span className="text-[#8A887E]">Status</span><span className="font-bold text-emerald-700">{staff.status || 'Active'}</span></div>
            <div className="flex justify-between"><span className="text-[#8A887E]">Module Access</span><span className="font-bold text-[#0D6E5E] tnum">{enabledCount} / {PERMISSION_MODULES.length}</span></div>
            {!isTeacher && (
              <div className="flex justify-between items-center">
                <span className="text-[#8A887E]">Password</span>
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#141413]">
                  {showPw ? (staff.password || 'Not set') : '••••••••'}
                  <button type="button" onClick={() => setShowPw(!showPw)} className="text-[#0D6E5E]">
                    {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {staff.phone && (
              <a href={`tel:${staff.phone}`} className="py-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold flex items-center justify-center gap-1.5">
                <PhoneCall size={14} /> Call
              </a>
            )}
            {!isTeacher && (
              <>
                <button type="button" onClick={() => { onClose(); onOpenAccess(staff); }} className="py-2.5 rounded-xl bg-[#E6F4F1] text-[#0A5A4D] border border-[#0D6E5E]/25 font-bold flex items-center justify-center gap-1.5">
                  <Shield size={14} /> Access
                </button>
                <button type="button" onClick={() => { onClose(); onOpenEdit(staff); }} className="py-2.5 rounded-xl bg-[#F6F8FA] text-[#141413] border border-[#162420]/15 font-bold flex items-center justify-center gap-1.5">
                  <Edit size={14} /> Edit
                </button>
                <button type="button" onClick={() => { onClose(); onOpenPayroll(); }} className="py-2.5 rounded-xl bg-[#F6F8FA] text-[#141413] border border-[#162420]/15 font-bold flex items-center justify-center gap-1.5">
                  <CreditCard size={14} /> Payroll
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
