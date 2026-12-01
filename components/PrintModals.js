'use client';

import { useEffect, useState } from 'react';
import {
  X, Printer, School, Save, Loader2, FileOutput, Lock, ShieldCheck, CheckCircle, AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function PrintModals({
  school,
  portalUrl,
  receiptData,
  setReceiptData,
  editingTx,
  setEditingTx,
  handleUpdateTx,
  statusModalStudent,
  setStatusModalStudent,
  statusAction,
  setStatusAction,
  statusReason,
  setStatusReason,
  handleChangeStatus,
  tcPrintData,
  setTcPrintData,
  selectedNoticeToPrint,
  setSelectedNoticeToPrint,
  printIdCard,
  setPrintIdCard,
  selectedIdStudent,
  isPasswordModalOpen,
  setIsPasswordModalOpen,
  isProcessing,
  showToast,
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);

  // Sync print body classes for clean print layouts
  useEffect(() => {
    const isA4 = Boolean(receiptData || tcPrintData || selectedNoticeToPrint);
    const isPvc = Boolean(printIdCard && selectedIdStudent);

    document.body.classList.toggle('printing-a4', isA4);
    document.body.classList.toggle('printing-pvc', isPvc);

    return () => {
      document.body.classList.remove('printing-a4', 'printing-pvc');
    };
  }, [receiptData, tcPrintData, selectedNoticeToPrint, printIdCard, selectedIdStudent]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      return showToast('Password kompokkhe 6 character hote hobe!', 'error');
    }
    if (newPassword !== confirmPassword) {
      return showToast('Duto password milche na!', 'error');
    }
    setPwLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      showToast('Password update failed: ' + error.message, 'error');
    } else {
      showToast('Admin password successfully updated!');
      setNewPassword('');
      setConfirmPassword('');
      setIsPasswordModalOpen(false);
    }
    setPwLoading(false);
  };

  return (
    <>
      {/* 1. OFFICIAL FEE RECEIPT MODAL */}
      {receiptData && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[80] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-2xl w-full flex justify-between items-center mb-4 no-print">
            <button
              onClick={() => setReceiptData(null)}
              className="btn-ghost px-4 py-2 text-xs flex items-center gap-1.5"
            >
              <X size={16} /> Close
            </button>
            <button
              onClick={() => window.print()}
              className="btn-primary px-5 py-2.5 text-xs flex items-center gap-2"
            >
              <Printer size={16} /> Print / Save PDF
            </button>
          </div>

          <div className="bg-white text-slate-900 max-w-2xl w-full rounded-2xl print:rounded-none shadow-2xl print:shadow-none p-8 border border-slate-200 print:border-2 print:border-slate-900">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-6">
              <div className="flex items-center gap-4">
                {school.logo_url ? (
                  <img src={school.logo_url} alt="Logo" className="w-14 h-14 object-contain" />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                    <School size={28} />
                  </div>
                )}
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                    {school.school_name || 'SCHOOL MANAGEMENT SYSTEM'}
                  </h2>
                  <p className="text-xs text-slate-600">{school.address || 'School Address'}</p>
                  <p className="text-xs text-slate-600">
                    {school.phone ? `Phone: ${school.phone}` : ''}
                    {school.email ? ` | Email: ${school.email}` : ''}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block bg-slate-900 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded">
                  Fee Receipt
                </span>
                <p className="text-xs font-mono font-bold mt-2">#{receiptData.invoiceNo}</p>
                <p className="text-xs text-slate-500">Date: {receiptData.date}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6 text-xs">
              <div>
                <span className="text-slate-500">Student Name:</span>
                <p className="font-bold text-slate-900 text-sm">{receiptData.student?.name}</p>
              </div>
              <div>
                <span className="text-slate-500">Class & Roll:</span>
                <p className="font-bold text-slate-900 text-sm">
                  {receiptData.student?.student_class} (Roll #{receiptData.student?.roll_no})
                </p>
              </div>
              <div>
                <span className="text-slate-500">Student Unique ID:</span>
                <p className="font-mono font-bold text-slate-800">{receiptData.student?.unique_id || 'N/A'}</p>
              </div>
              <div>
                <span className="text-slate-500">Guardian Contact:</span>
                <p className="font-mono font-semibold text-slate-800">{receiptData.student?.phone || 'N/A'}</p>
              </div>
            </div>

            <table className="w-full text-xs border-collapse border border-slate-300 mb-6">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="p-2.5 text-left border border-slate-300">Particulars</th>
                  <th className="p-2.5 text-right border border-slate-300">Payable (₹)</th>
                  <th className="p-2.5 text-right border border-slate-300">Discount (₹)</th>
                  <th className="p-2.5 text-right border border-slate-300">Paid Now (₹)</th>
                </tr>
              </thead>
              <tbody>
                {(receiptData.items || []).map((item, i) => (
                  <tr key={i}>
                    <td className="p-2.5 border border-slate-300 font-semibold">{item.feeType}</td>
                    <td className="p-2.5 border border-slate-300 text-right tabular-nums">₹{item.base}</td>
                    <td className="p-2.5 border border-slate-300 text-right tabular-nums">₹{item.discount || 0}</td>
                    <td className="p-2.5 border border-slate-300 text-right font-bold tabular-nums">₹{item.paid}</td>
                  </tr>
                ))}
                <tr className="bg-slate-900 text-white font-bold">
                  <td colSpan={3} className="p-3 text-right uppercase tracking-wider text-xs">
                    Total Received
                  </td>
                  <td className="p-3 text-right text-sm tabular-nums">
                    ₹{Number(receiptData.totalPaid || 0).toLocaleString('en-IN')}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="flex justify-between items-end pt-10 text-xs">
              <div className="text-slate-500">
                <p className="font-semibold text-emerald-700 flex items-center gap-1">
                  <CheckCircle size={14} /> Payment Verified
                </p>
                <p className="text-[10px] mt-1">Computer generated receipt — valid without seal.</p>
              </div>
              <div className="text-center">
                <div className="w-40 border-b border-slate-900 mb-1"></div>
                <p className="font-bold text-slate-700">Authorized Signatory</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. EDIT TRANSACTION MODAL */}
      {editingTx && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="glass-panel rounded-2xl max-w-md w-full p-6 relative">
            <button
              onClick={() => setEditingTx(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white bg-white/5 p-2 rounded-xl"
            >
              <X size={16} />
            </button>
            <h3 className="text-lg font-bold text-white mb-1">Edit Payment Transaction</h3>
            <p className="text-xs text-slate-400 mb-5">{editingTx.fee_type}</p>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Payable Amount (₹)</label>
                <input
                  type="number"
                  value={editingTx.amount || 0}
                  onChange={(e) => setEditingTx({ ...editingTx, amount: e.target.value })}
                  className="input-premium font-bold"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Discount (₹)</label>
                <input
                  type="number"
                  value={editingTx.discount || 0}
                  onChange={(e) => setEditingTx({ ...editingTx, discount: e.target.value })}
                  className="input-premium font-bold"
                />
              </div>
              <div>
                <label className="text-xs text-emerald-400 block mb-1 font-semibold">Paid Amount (₹)</label>
                <input
                  type="number"
                  value={editingTx.paid_amount || 0}
                  onChange={(e) => setEditingTx({ ...editingTx, paid_amount: e.target.value })}
                  className="input-premium font-bold text-emerald-300 border-emerald-500/40"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setEditingTx(null)} className="btn-ghost flex-1 py-2.5 text-xs">
                  Cancel
                </button>
                <button
                  onClick={handleUpdateTx}
                  disabled={isProcessing}
                  className="btn-emerald flex-1 py-2.5 text-xs flex items-center justify-center gap-2"
                >
                  {isProcessing ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} />}
                  Update Payment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. STUDENT STATUS / TRANSFER MODAL */}
      {statusModalStudent && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="glass-panel rounded-2xl max-w-md w-full p-6 relative">
            <button
              onClick={() => setStatusModalStudent(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white bg-white/5 p-2 rounded-xl"
            >
              <X size={16} />
            </button>
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-1">
              <FileOutput size={18} className="text-rose-400" />
              Update Student Status / Issue TC
            </h3>
            <p className="text-xs text-slate-400 mb-5">
              {statusModalStudent.name} ({statusModalStudent.student_class} · Roll #{statusModalStudent.roll_no})
            </p>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-slate-300 block mb-1.5 font-semibold">Select New Status</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatusAction('Transferred')}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                      statusAction === 'Transferred'
                        ? 'bg-rose-600 text-white border-rose-500'
                        : 'bg-white/[0.03] text-slate-400 border-white/10'
                    }`}
                  >
                    Transferred (TC)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusAction('Passout')}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                      statusAction === 'Passout'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-white/[0.03] text-slate-400 border-white/10'
                    }`}
                  >
                    Passout (Alumni)
                  </button>
                </div>
              </div>

              {statusAction === 'Transferred' && (
                <div>
                  <label className="text-xs text-slate-300 block mb-1.5 font-semibold">Reason for Transfer</label>
                  <input
                    type="text"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="e.g. Family Relocation / Higher Studies"
                    className="input-premium"
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button onClick={() => setStatusModalStudent(null)} className="btn-ghost flex-1 py-2.5 text-xs">
                  Cancel
                </button>
                <button
                  onClick={handleChangeStatus}
                  disabled={isProcessing}
                  className="btn-primary flex-1 py-2.5 text-xs flex items-center justify-center gap-2"
                >
                  {isProcessing ? <Loader2 className="animate-spin" size={14} /> : <CheckCircle size={14} />}
                  Confirm Status
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. TRANSFER CERTIFICATE (TC) PRINT MODAL */}
      {tcPrintData && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[80] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-3xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setTcPrintData(null)} className="btn-ghost px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close
            </button>
            <button onClick={() => window.print()} className="btn-primary px-5 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print / Save TC PDF
            </button>
          </div>

          <div className="bg-white text-slate-900 max-w-3xl w-full rounded-2xl print:rounded-none shadow-2xl print:shadow-none p-10 border-4 border-double border-slate-900">
            <div className="text-center border-b-2 border-slate-900 pb-5 mb-6 relative">
              {school.logo_url && (
                <img src={school.logo_url} alt="Logo" className="w-16 h-16 object-contain absolute left-0 top-0" />
              )}
              <h1 className="text-2xl font-black uppercase tracking-wider">{school.school_name || 'SCHOOL NAME'}</h1>
              <p className="text-xs text-slate-600 mt-1">{school.address}</p>
              <p className="text-xs text-slate-600">
                {school.board ? `Affiliated to: ${school.board}` : ''}{' '}
                {school.reg_no ? `| Reg No: ${school.reg_no}` : ''}
              </p>
              <div className="mt-4 inline-block bg-slate-900 text-white px-5 py-1.5 rounded text-xs font-bold uppercase tracking-widest">
                {tcPrintData.status === 'Passout' ? 'School Leaving / Character Certificate' : 'Transfer Certificate (TC)'}
              </div>
            </div>

            <div className="flex justify-between text-xs font-semibold mb-6">
              <span>Certificate No: TC-{tcPrintData.unique_id || '0000'}</span>
              <span>Date of Issue: {new Date().toLocaleDateString('en-IN')}</span>
            </div>

            <p className="text-sm leading-7 text-slate-800 mb-6 text-justify">
              This is to certify that <strong>{tcPrintData.name}</strong>, son/daughter of{' '}
              <strong>{tcPrintData.father_name || 'N/A'}</strong> and{' '}
              <strong>{tcPrintData.mother_name || 'N/A'}</strong>, bearing Student Unique ID{' '}
              <strong>{tcPrintData.unique_id || 'N/A'}</strong>, was a bonafide student of this institution in{' '}
              <strong>{tcPrintData.student_class}</strong> (Roll No. #{tcPrintData.roll_no}). According to our school
              admission register, his/her Date of Birth is <strong>{tcPrintData.dob || 'N/A'}</strong>.
            </p>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-300 rounded-xl p-4 text-xs mb-6">
              <p><strong>Current Status:</strong> {tcPrintData.status}</p>
              <p><strong>Reason / Year:</strong> {tcPrintData.tc_reason || tcPrintData.passout_year || 'Completed Session'}</p>
              <p><strong>Conduct & Character:</strong> Good</p>
              <p><strong>Fee Dues Cleared:</strong> Yes</p>
            </div>

            <p className="text-xs text-slate-600 mb-14">
              We wish him/her every success in future academic endeavours.
            </p>

            <div className="flex justify-between items-end pt-8 text-xs">
              <div className="text-center">
                <div className="w-36 border-b border-slate-900 mb-1"></div>
                <p className="font-bold">Class Teacher / Clerk</p>
              </div>
              <div className="text-center">
                <div className="w-40 border-b border-slate-900 mb-1"></div>
                <p className="font-bold">Principal / Headmaster</p>
                {school.principal_name && <p className="text-[11px] text-slate-600">{school.principal_name}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. OFFICIAL NOTICE LETTERHEAD PRINT MODAL */}
      {selectedNoticeToPrint && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[80] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-3xl w-full flex justify-between items-center mb-4 no-print">
            <button
              onClick={() => setSelectedNoticeToPrint(null)}
              className="btn-ghost px-4 py-2 text-xs flex items-center gap-1.5"
            >
              <X size={16} /> Close
            </button>
            <button onClick={() => window.print()} className="btn-primary px-5 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print / Download Notice PDF
            </button>
          </div>

          <div className="bg-white text-slate-900 max-w-3xl w-full rounded-2xl print:rounded-none shadow-2xl print:shadow-none p-10 border border-slate-300 print:border-0">
            <div className="flex items-center gap-5 border-b-2 border-slate-900 pb-5 mb-6">
              {school.logo_url ? (
                <img src={school.logo_url} alt="Logo" className="w-16 h-16 object-contain" />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <School size={30} />
                </div>
              )}
              <div className="flex-1 text-center">
                <h1 className="text-2xl font-black uppercase tracking-wide text-slate-900">
                  {school.school_name || 'OFFICIAL SCHOOL NOTICE'}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">{school.address}</p>
                <p className="text-xs text-slate-600">
                  {school.phone ? `Tel: ${school.phone}` : ''}
                  {school.email ? ` | Email: ${school.email}` : ''}
                </p>
              </div>
            </div>

            <div className="flex justify-between items-center text-xs font-semibold text-slate-700 mb-6">
              <span>Audience: {selectedNoticeToPrint.target_class || 'All Classes'}</span>
              <span>Date: {selectedNoticeToPrint.publish_date}</span>
            </div>

            <div className="text-center mb-6">
              <span className="inline-block border-b-2 border-slate-900 pb-1 text-base font-black uppercase tracking-widest">
                NOTICE
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-3">{selectedNoticeToPrint.title}</h2>
            </div>

            <div className="text-sm leading-7 text-slate-800 whitespace-pre-line min-h-[220px] mb-12">
              {selectedNoticeToPrint.content}
            </div>

            <div className="flex justify-end pt-8 text-xs">
              <div className="text-center">
                <div className="w-44 border-b border-slate-900 mb-1"></div>
                <p className="font-bold">Principal / Head of Institution</p>
                <p className="text-[11px] text-slate-600">{school.principal_name || school.school_name}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. PVC ID CARD PRINT MODAL (ISO CR80) */}
      {printIdCard && selectedIdStudent && (
        <div className="pvc-print-container fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[85] flex flex-col items-center justify-center p-6">
          <div className="flex gap-3 mb-6 no-print">
            <button onClick={() => setPrintIdCard(false)} className="btn-ghost px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close
            </button>
            <button onClick={() => window.print()} className="btn-primary px-6 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print ISO CR80 Card
            </button>
          </div>

          <div className="pvc-card-print w-[204px] h-[323px] bg-gradient-to-br from-[#0f172a] via-[#131c38] to-[#0c1a36] overflow-hidden relative flex flex-col text-white rounded-2xl border border-indigo-400/40 shadow-2xl">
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
                <img
                  src={selectedIdStudent.photo_url || 'https://via.placeholder.com/150'}
                  className="w-14 h-14 rounded-full object-cover bg-slate-900"
                  alt="Student"
                />
              </div>
            </div>

            <div className="text-center w-full mt-1.5 px-2">
              <h3 className="font-black text-[12px] leading-tight text-white">{selectedIdStudent.name}</h3>
              <span className="inline-block mt-1 bg-amber-400 text-slate-950 font-black text-[8px] px-2.5 py-0.5 rounded-full">
                {selectedIdStudent.student_class} · Roll #{selectedIdStudent.roll_no}
              </span>
            </div>

            <div className="bg-slate-950/70 mx-2.5 rounded-xl p-2 text-[7.5px] space-y-1 mt-2 border border-white/10">
              <div className="flex justify-between">
                <span className="text-slate-400">Student ID:</span>
                <span className="font-black text-cyan-300">{selectedIdStudent.unique_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">DOB:</span>
                <span className="font-bold text-slate-200">{selectedIdStudent.dob || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Blood Group:</span>
                <span className="font-black text-rose-400">{selectedIdStudent.blood_group || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Emergency:</span>
                <span className="font-bold text-emerald-300 truncate max-w-[85px]">{selectedIdStudent.phone || 'N/A'}</span>
              </div>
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
        </div>
      )}

      {/* 7. ADMIN CHANGE PASSWORD MODAL (Fixes broken /change-password 404 route) */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="glass-panel rounded-2xl max-w-md w-full p-6 relative">
            <button
              onClick={() => setIsPasswordModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white bg-white/5 p-2 rounded-xl"
            >
              <X size={16} />
            </button>
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-1">
              <ShieldCheck size={20} className="text-indigo-400" />
              Change Admin Password
            </h3>
            <p className="text-xs text-slate-400 mb-5">Update your Supabase administrator login password securely.</p>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="text-xs text-slate-300 block mb-1 font-semibold">New Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="input-premium pl-10"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-300 block mb-1 font-semibold">Confirm New Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="input-premium pl-10"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={pwLoading}
                className="btn-primary w-full py-3 text-xs flex items-center justify-center gap-2"
              >
                {pwLoading ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
                Update Password
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
