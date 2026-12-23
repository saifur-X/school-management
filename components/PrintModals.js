'use client';

import { useEffect, useState } from 'react';
import {
  X, Printer, School, Save, Loader2, FileOutput, Lock, ShieldCheck, CheckCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { normalizeImageUrl, getPhotoSrc, handleImgError } from '../lib/imageUrl';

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
  admitCardPrintData,
  setAdmitCardPrintData,
  isPasswordModalOpen,
  setIsPasswordModalOpen,
  isProcessing,
  showToast,
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);

  useEffect(() => {
    const isA4 = Boolean(receiptData || tcPrintData || selectedNoticeToPrint || admitCardPrintData);
    const isPvc = Boolean(printIdCard && selectedIdStudent);

    document.body.classList.toggle('printing-a4', isA4);
    document.body.classList.toggle('printing-pvc', isPvc);

    return () => {
      document.body.classList.remove('printing-a4', 'printing-pvc');
    };
  }, [receiptData, tcPrintData, selectedNoticeToPrint, admitCardPrintData, printIdCard, selectedIdStudent]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (receiptData && setReceiptData) setReceiptData(null);
      else if (editingTx && setEditingTx) setEditingTx(null);
      else if (statusModalStudent && setStatusModalStudent) setStatusModalStudent(null);
      else if (tcPrintData && setTcPrintData) setTcPrintData(null);
      else if (selectedNoticeToPrint && setSelectedNoticeToPrint) setSelectedNoticeToPrint(null);
      else if (printIdCard && setPrintIdCard) setPrintIdCard(false);
      else if (admitCardPrintData && setAdmitCardPrintData) setAdmitCardPrintData(null);
      else if (isPasswordModalOpen && setIsPasswordModalOpen) setIsPasswordModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    receiptData, setReceiptData, editingTx, setEditingTx, statusModalStudent, setStatusModalStudent,
    tcPrintData, setTcPrintData, selectedNoticeToPrint, setSelectedNoticeToPrint,
    printIdCard, setPrintIdCard, admitCardPrintData, setAdmitCardPrintData,
    isPasswordModalOpen, setIsPasswordModalOpen,
  ]);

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
        <div className="a4-print-overlay fixed inset-0 bg-[#162420]/75 backdrop-blur-md z-[80] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-2xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setReceiptData(null)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close
            </button>
            <button onClick={() => window.print()} className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print / Save PDF
            </button>
          </div>

          <div className="keep-light bg-white text-slate-900 max-w-2xl w-full rounded-3xl print:rounded-none shadow-2xl print:shadow-none p-8 border border-[#162420]/20 print:border-2 print:border-slate-900">
            <div className="flex items-center justify-between border-b-2 border-[#162420] pb-4 mb-6">
              <div className="flex items-center gap-4">
                {school.logo_url ? (
                  <img src={normalizeImageUrl(school.logo_url, 600)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="Logo" className="w-14 h-14 object-contain" />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-[#162420] text-[#F3F5F7] flex items-center justify-center">
                    <School size={28} />
                  </div>
                )}
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight text-[#162420]">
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
                <span className="inline-block bg-[#162420] text-[#F3F5F7] text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                  Fee Receipt
                </span>
                <p className="text-xs font-mono font-bold mt-2">#{receiptData.invoiceNo}</p>
                <p className="text-xs text-slate-500">Date: {receiptData.date}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-[#F6F8FA] border border-[#162420]/15 rounded-2xl p-4 mb-6 text-xs">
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
                <tr className="bg-[#E6F4F1] text-[#162420]">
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
                <tr className="bg-[#162420] text-[#F3F5F7] font-bold">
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
        <div className="fixed inset-0 bg-[#162420]/65 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="editorial-panel rounded-2xl max-w-md w-full p-6 relative max-h-[90dvh] overflow-y-auto overscroll-contain">
            <button onClick={() => setEditingTx(null)} className="absolute top-4 right-4 text-[#57564F] hover:text-[#162420] bg-[#E6F4F1] p-2 rounded-full">
              <X size={16} />
            </button>
            <h3 className="text-xl font-sans tracking-tight font-bold text-[#162420] mb-1">Edit Payment</h3>
            <p className="text-xs text-[#57564F] mb-5">{editingTx.fee_type}</p>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-[#57564F] font-semibold block mb-1">Payable Amount (₹)</label>
                <input type="number" value={editingTx.amount || 0} onChange={(e) => setEditingTx({ ...editingTx, amount: e.target.value })} className="input-editorial font-bold" />
              </div>
              <div>
                <label className="text-xs text-[#57564F] font-semibold block mb-1">Discount (₹)</label>
                <input type="number" value={editingTx.discount || 0} onChange={(e) => setEditingTx({ ...editingTx, discount: e.target.value })} className="input-editorial font-bold" />
              </div>
              <div>
                <label className="text-xs text-[#162420] font-bold block mb-1">Paid Amount (₹)</label>
                <input type="number" value={editingTx.paid_amount || 0} onChange={(e) => setEditingTx({ ...editingTx, paid_amount: e.target.value })} className="input-editorial font-bold border-[#0D6E5E]/50" />
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setEditingTx(null)} className="btn-outline-forest flex-1 py-2.5 text-xs">
                  Cancel
                </button>
                <button onClick={handleUpdateTx} disabled={isProcessing} className="btn-pink flex-1 py-2.5 text-xs flex items-center justify-center gap-2">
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
        <div className="fixed inset-0 bg-[#162420]/65 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="editorial-panel rounded-2xl max-w-md w-full p-6 relative max-h-[90dvh] overflow-y-auto overscroll-contain">
            <button onClick={() => setStatusModalStudent(null)} className="absolute top-4 right-4 text-[#57564F] hover:text-[#162420] bg-[#E6F4F1] p-2 rounded-full">
              <X size={16} />
            </button>
            <h3 className="text-xl font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2 mb-1">
              <FileOutput size={18} className="text-[#0D6E5E]" />
              Update Status / Issue TC
            </h3>
            <p className="text-xs text-[#57564F] mb-5">
              {statusModalStudent.name} ({statusModalStudent.student_class} · Roll #{statusModalStudent.roll_no})
            </p>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-[#162420] block mb-1.5 font-bold">Select New Status</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatusAction('Transferred')}
                    className={`py-2.5 rounded-full text-xs font-bold border transition ${
                      statusAction === 'Transferred'
                        ? 'bg-[#0D6E5E] text-white border-[#0D6E5E] shadow-pink-pop'
                        : 'bg-[#F6F8FA] text-[#57564F] border-[#162420]/15'
                    }`}
                  >
                    Transferred (TC)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusAction('Passout')}
                    className={`py-2.5 rounded-full text-xs font-bold border transition ${
                      statusAction === 'Passout'
                        ? 'bg-[#162420] text-[#F3F5F7] border-[#162420]'
                        : 'bg-[#F6F8FA] text-[#57564F] border-[#162420]/15'
                    }`}
                  >
                    Passout (Alumni)
                  </button>
                </div>
              </div>

              {statusAction === 'Transferred' && (
                <div>
                  <label className="text-xs text-[#162420] block mb-1.5 font-bold">Reason for Transfer</label>
                  <input
                    type="text"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="e.g. Family Relocation / Higher Studies"
                    className="input-editorial"
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button onClick={() => setStatusModalStudent(null)} className="btn-outline-forest flex-1 py-2.5 text-xs">
                  Cancel
                </button>
                <button onClick={handleChangeStatus} disabled={isProcessing} className="btn-pink flex-1 py-2.5 text-xs flex items-center justify-center gap-2">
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
        <div className="a4-print-overlay fixed inset-0 bg-[#162420]/75 backdrop-blur-md z-[80] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-3xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setTcPrintData(null)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close
            </button>
            <button onClick={() => window.print()} className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print / Save TC PDF
            </button>
          </div>

          <div className="keep-light bg-white text-slate-900 max-w-3xl w-full rounded-3xl print:rounded-none shadow-2xl print:shadow-none p-10 border-4 border-double border-[#162420]">
            <div className="text-center border-b-2 border-[#162420] pb-5 mb-6 relative">
              {school.logo_url && <img src={normalizeImageUrl(school.logo_url, 600)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="Logo" className="w-16 h-16 object-contain absolute left-0 top-0" />}
              <h1 className="text-2xl font-sans tracking-tight font-extrabold uppercase tracking-wider text-[#162420]">{school.school_name || 'SCHOOL NAME'}</h1>
              <p className="text-xs text-slate-600 mt-1">{school.address}</p>
              <p className="text-xs text-slate-600">
                {school.board ? `Affiliated to: ${school.board}` : ''} {school.reg_no ? `| Reg No: ${school.reg_no}` : ''}
              </p>
              <div className="mt-4 inline-block bg-[#162420] text-[#F3F5F7] px-5 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest">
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

            <div className="grid grid-cols-2 gap-3 bg-[#F6F8FA] border border-[#162420]/20 rounded-xl p-4 text-xs mb-6">
              <p><strong>Current Status:</strong> {tcPrintData.status}</p>
              <p><strong>Reason / Year:</strong> {tcPrintData.tc_reason || tcPrintData.passout_year || 'Completed Session'}</p>
              <p><strong>Conduct & Character:</strong> Good</p>
              <p><strong>Fee Dues Cleared:</strong> Yes</p>
            </div>

            <p className="text-xs text-slate-600 mb-14">We wish him/her every success in future academic endeavours.</p>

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
        <div className="a4-print-overlay fixed inset-0 bg-[#162420]/75 backdrop-blur-md z-[80] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <div className="max-w-3xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setSelectedNoticeToPrint(null)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close
            </button>
            <button onClick={() => window.print()} className="btn-pink px-5 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print / Download Notice PDF
            </button>
          </div>

          <div className="keep-light bg-white text-slate-900 max-w-3xl w-full rounded-3xl print:rounded-none shadow-2xl print:shadow-none p-10 border border-slate-300 print:border-0">
            <div className="flex items-center gap-5 border-b-2 border-[#162420] pb-5 mb-6">
              {school.logo_url ? (
                <img src={normalizeImageUrl(school.logo_url, 600)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="Logo" className="w-16 h-16 object-contain" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-[#162420] text-[#F3F5F7] flex items-center justify-center shrink-0">
                  <School size={30} />
                </div>
              )}
              <div className="flex-1 text-center">
                <h1 className="text-2xl font-sans tracking-tight font-extrabold uppercase tracking-wide text-[#162420]">
                  {school.school_name || 'OFFICIAL SCHOOL NOTICE'}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">{school.address}</p>
                <p className="text-xs text-slate-600">
                  {school.phone ? `Tel: ${school.phone}` : ''}{school.email ? ` | Email: ${school.email}` : ''}
                </p>
              </div>
            </div>

            <div className="flex justify-between items-center text-xs font-semibold text-slate-700 mb-6">
              <span>Audience: {selectedNoticeToPrint.target_class || 'All Classes'}</span>
              <span>Date: {selectedNoticeToPrint.publish_date}</span>
            </div>

            <div className="text-center mb-6">
              <span className="inline-block border-b-2 border-[#162420] pb-1 text-base font-black uppercase tracking-widest text-[#162420]">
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

      {/* 6. PVC ID CARD PRINT MODAL (Editorial Forest Green + Cream + Hot Pink CR80 — Strictly 1 Page) */}
      {printIdCard && selectedIdStudent && (
        <div className="pvc-print-container fixed inset-0 bg-[#162420]/85 backdrop-blur-md z-[85] flex flex-col items-center justify-center p-6">
          <style dangerouslySetInnerHTML={{ __html: `@media print { @page { size: 54mm 85.6mm; margin: 0; } }` }} />
          <div className="flex gap-3 mb-6 no-print">
            <button onClick={() => setPrintIdCard(false)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close
            </button>
            <button onClick={() => window.print()} className="btn-pink px-6 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print ISO CR80 Card
            </button>
          </div>

          <div className="keep-light pvc-card-print w-[204px] h-[323px] bg-[#162420] overflow-hidden relative flex flex-col text-[#F3F5F7] rounded-2xl border-2 border-[#F3F5F7]/30 shadow-2xl">
            {/* Header: Centered Logo ABOVE Full School Name (no truncation) + compact top-right QR */}
            <div className="w-full bg-[#F3F5F7] text-[#162420] px-2 pt-2 pb-1.5 text-center border-b-2 border-[#0D6E5E] relative flex flex-col items-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(portalUrl)}`}
                className="w-5 h-5 rounded bg-white p-0.5 absolute top-1.5 right-1.5 border border-[#162420]/15"
                alt="QR"
              />
              {school.logo_url ? (
                <img
                  src={normalizeImageUrl(school.logo_url, 400)}
                  referrerPolicy="no-referrer"
                  onError={handleImgError(school.logo_url, false)}
                  className="w-6 h-6 rounded-full border border-[#162420]/20 bg-white object-contain p-0.5 mb-1 shrink-0"
                  alt="Logo"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-[#162420] text-[#F3F5F7] flex items-center justify-center mb-1 shrink-0">
                  <School size={13} />
                </div>
              )}
              <h2 className="font-black text-[8.5px] uppercase tracking-wide text-[#162420] leading-[1.15] whitespace-normal break-words w-full px-1">
                {school.school_name || 'SCHOOL NAME'}
              </h2>
              {school.address && (
                <p className="text-[5.2px] text-[#57564F] leading-[1.18] mt-0.5 whitespace-normal break-words w-full px-1 line-clamp-2">
                  {school.address}
                </p>
              )}
              {(school.phone || school.alternate_phone || school.email) && (
                <p className="text-[5px] font-bold text-[#162420] leading-[1.2] mt-0.5 whitespace-normal break-words w-full px-1">
                  {[
                    [school.phone, school.alternate_phone].filter(Boolean).join(' / ')
                      ? `Tel: ${[school.phone, school.alternate_phone].filter(Boolean).join(' / ')}`
                      : '',
                    school.email || '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>

            <div className="flex justify-center mt-2">
              <div className="p-[2px] bg-[#0D6E5E] rounded-full shadow-md">
                <img
                  src={getPhotoSrc(selectedIdStudent.photo_url, 500)}
                  referrerPolicy="no-referrer"
                  onError={handleImgError(selectedIdStudent.photo_url)}
                  className="w-12 h-12 rounded-full object-cover bg-[#1E302B]"
                  alt="Student"
                />
              </div>
            </div>

            <div className="text-center w-full mt-1 px-2">
              <h3 className="font-sans tracking-tight font-bold text-[11px] leading-tight text-[#FFFFFF] break-words">{selectedIdStudent.name}</h3>
              <span className="inline-block mt-1 bg-[#0D6E5E] text-white font-bold text-[7.5px] px-2.5 py-0.5 rounded-full">
                {selectedIdStudent.student_class} · Roll #{selectedIdStudent.roll_no}
              </span>
            </div>

            <div className="bg-[#1E302B]/80 mx-2.5 rounded-xl px-2 py-1.5 text-[7px] space-y-1 mt-1.5 border border-[#F3F5F7]/15">
              <div className="flex justify-between">
                <span className="text-[#F3F5F7]/65">Student ID:</span>
                <span className="font-black text-[#5EEAD4]">{selectedIdStudent.unique_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#F3F5F7]/65">DOB:</span>
                <span className="font-bold text-[#F3F5F7]">{selectedIdStudent.dob || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#F3F5F7]/65">Blood Group:</span>
                <span className="font-black text-[#2DD4BF]">{selectedIdStudent.blood_group || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#F3F5F7]/65">Emergency:</span>
                <span className="font-bold text-[#F3F5F7] truncate max-w-[85px]">{selectedIdStudent.phone || 'N/A'}</span>
              </div>
            </div>

            {selectedIdStudent.unique_id && (
              <div className="flex justify-center items-center mt-auto mb-1.5 bg-[#FFFFFF] px-2 py-0.5 mx-4 rounded h-5">
                <img
                  src={`https://bwipjs-api.metafloor.com/?bcid=code128&text=${selectedIdStudent.unique_id}&scale=2&height=8&includetext=false`}
                  alt="barcode"
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <div className="w-full h-1.5 bg-[#0D6E5E] shrink-0"></div>
          </div>
        </div>
      )}

      {/* 7. ADMIN CHANGE PASSWORD MODAL */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 bg-[#162420]/65 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="editorial-panel rounded-2xl max-w-md w-full p-6 relative max-h-[90dvh] overflow-y-auto overscroll-contain">
            <button onClick={() => setIsPasswordModalOpen(false)} className="absolute top-4 right-4 text-[#57564F] hover:text-[#162420] bg-[#E6F4F1] p-2 rounded-full">
              <X size={16} />
            </button>
            <h3 className="text-xl font-sans tracking-tight font-bold text-[#162420] flex items-center gap-2 mb-1">
              <ShieldCheck size={20} className="text-[#0D6E5E]" />
              Change Admin Password
            </h3>
            <p className="text-xs text-[#57564F] mb-5">Update your administrator login password securely.</p>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="text-xs text-[#162420] block mb-1 font-bold">New Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-3 text-[#8A887E]" />
                  <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimum 6 characters" className="input-editorial pl-10" required />
                </div>
              </div>
              <div>
                <label className="text-xs text-[#162420] block mb-1 font-bold">Confirm New Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-3 text-[#8A887E]" />
                  <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter password" className="input-editorial pl-10" required />
                </div>
              </div>
              <button type="submit" disabled={pwLoading} className="btn-pink w-full py-3 text-xs flex items-center justify-center gap-2">
                {pwLoading ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
                Update Password
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 7. OFFICIAL EXAM ADMIT CARD A4 PRINT MODAL (2 Cards per A4 Portrait Page + Logo Watermark) */}
      {admitCardPrintData && admitCardPrintData.students?.length > 0 && (
        <div className="a4-print-overlay fixed inset-0 bg-[#162420]/80 backdrop-blur-md z-[85] overflow-y-auto p-4 print:p-0 print:bg-white flex flex-col items-center">
          <style dangerouslySetInnerHTML={{ __html: `@media print { @page { size: A4 portrait; margin: 7mm; } }` }} />
          <div className="max-w-3xl w-full flex justify-between items-center mb-4 no-print">
            <button onClick={() => setAdmitCardPrintData(null)} className="btn-outline-forest px-4 py-2 text-xs flex items-center gap-1.5">
              <X size={16} /> Close
            </button>
            <button onClick={() => window.print()} className="btn-pink px-6 py-2.5 text-xs flex items-center gap-2">
              <Printer size={16} /> Print / Save Admit Card PDF ({admitCardPrintData.students.length})
            </button>
          </div>

          <div className="w-full max-w-3xl space-y-6 print:space-y-0">
            {Array.from({ length: Math.ceil(admitCardPrintData.students.length / 2) }).map((_, pairIdx) => {
              const pair = admitCardPrintData.students.slice(pairIdx * 2, pairIdx * 2 + 2);
              const isLastPage = pairIdx === Math.ceil(admitCardPrintData.students.length / 2) - 1;
              return (
                <div
                  key={pairIdx}
                  className={`flex flex-col gap-5 print:gap-3 ${!isLastPage ? 'print:break-after-page' : ''}`}
                >
                  {pair.map((st, cardIdx) => (
                    <div key={st.id}>
                      <div className="keep-light relative overflow-hidden bg-white text-slate-900 rounded-2xl print:rounded-lg border-2 border-[#162420] shadow-xl print:shadow-none">
                        {/* Centered School Logo Watermark */}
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

                        {/* Cream Top Header */}
                        <div className="relative z-10 bg-[#F3F5F7] border-b-2 border-[#0D6E5E] px-5 py-3 flex items-center gap-3">
                          {school.logo_url ? (
                            <img
                              src={normalizeImageUrl(school.logo_url, 500)}
                              referrerPolicy="no-referrer"
                              onError={handleImgError(school.logo_url, false)}
                              alt="Logo"
                              className="w-12 h-12 rounded-xl bg-white p-1 object-contain border border-[#162420]/15 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-[#162420] text-[#F3F5F7] flex items-center justify-center shrink-0">
                              <School size={24} />
                            </div>
                          )}
                          <div className="flex-1 text-center pr-12">
                            <h2 className="text-base font-sans tracking-tight font-extrabold uppercase tracking-wide text-[#162420] leading-tight">
                              {school.school_name || 'SCHOOL MANAGEMENT SYSTEM'}
                            </h2>
                            <p className="text-[10px] text-[#57564F] font-medium">
                              {school.address || ''}
                              {school.phone ? ` | Tel: ${school.phone}` : ''}
                            </p>
                            <span className="inline-block mt-1 bg-[#162420] text-[#F3F5F7] px-4 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                              ADMIT CARD — {admitCardPrintData.examName || 'EXAMINATION'}
                            </span>
                          </div>
                        </div>

                        {/* Candidate Info + Student Photo */}
                        <div className="relative z-10 p-4 space-y-3">
                          <div className="flex gap-3 items-start">
                            <div className="flex-1 grid grid-cols-2 gap-x-3 gap-y-1.5 bg-[#F6F8FA]/90 border border-[#162420]/15 rounded-xl p-3 text-[11px]">
                              <p className="col-span-2">
                                <span className="text-slate-500">Candidate Name:</span>{' '}
                                <strong className="text-[#162420] text-xs">{st.name}</strong>
                              </p>
                              <p>
                                <span className="text-slate-500">Class:</span>{' '}
                                <strong className="text-[#162420]">{st.student_class}</strong>
                              </p>
                              <p>
                                <span className="text-slate-500">Roll No:</span>{' '}
                                <strong className="text-[#0A5A4D]">#{st.roll_no}</strong>
                              </p>
                              <p>
                                <span className="text-slate-500">Unique ID:</span>{' '}
                                <strong className="font-mono text-[#162420]">{st.unique_id || 'N/A'}</strong>
                              </p>
                              <p>
                                <span className="text-slate-500">DOB:</span>{' '}
                                <strong className="text-[#162420]">{st.dob || 'N/A'}</strong>
                              </p>
                              <p className="col-span-2">
                                <span className="text-slate-500">Father&apos;s Name:</span>{' '}
                                <strong className="text-[#162420]">{st.father_name || 'N/A'}</strong>
                              </p>
                              <p className="col-span-2 pt-1 border-t border-[#162420]/10 text-[10px] font-bold text-[#162420]">
                                {admitCardPrintData.startDate ? `Start: ${admitCardPrintData.startDate}` : ''}
                                {admitCardPrintData.timing ? `  |  Time: ${admitCardPrintData.timing}` : ''}
                                {admitCardPrintData.venue ? `  |  Venue: ${admitCardPrintData.venue}` : ''}
                              </p>
                            </div>

                            <div className="w-[82px] h-[96px] rounded-xl border-2 border-[#162420] bg-[#F6F8FA] overflow-hidden shrink-0 flex items-center justify-center">
                              <img
                                src={getPhotoSrc(st.photo_url, 400)}
                                referrerPolicy="no-referrer"
                                onError={handleImgError(st.photo_url)}
                                alt={st.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </div>

                          {/* Optional Subject Schedule Grid */}
                          {(admitCardPrintData.schedule || []).filter((s) => s.subject?.trim()).length > 0 && (
                            <div>
                              <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#162420] mb-1">
                                Examination Schedule
                              </p>
                              <div className="grid grid-cols-2 gap-1 text-[10px]">
                                {admitCardPrintData.schedule
                                  .filter((s) => s.subject?.trim())
                                  .slice(0, 8)
                                  .map((slot, sIdx) => (
                                    <div
                                      key={sIdx}
                                      className="flex justify-between items-center bg-[#F6F8FA]/90 border border-[#162420]/15 rounded px-2 py-1"
                                    >
                                      <span className="font-bold text-[#162420] truncate pr-2">{slot.subject}</span>
                                      <span className="text-[9px] text-slate-600 shrink-0">
                                        {[slot.date, slot.time].filter(Boolean).join(' · ') || 'As scheduled'}
                                      </span>
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}

                          {/* Instructions */}
                          <div className="text-[9px] text-slate-600 leading-snug border-t border-[#162420]/10 pt-2">
                            <span className="font-extrabold text-[#0A5A4D] uppercase mr-1">Instructions:</span>
                            Bring this Admit Card to every examination session. Report 15 minutes before scheduled time. Electronic gadgets are prohibited.
                          </div>

                          {/* 3 Signature Blocks */}
                          <div className="flex justify-between items-end pt-6 text-[10px] font-bold text-slate-800">
                            <div className="text-center border-t border-slate-700 pt-1 w-32">Candidate Signature</div>
                            <div className="text-center border-t border-slate-700 pt-1 w-32">Exam Controller</div>
                            <div className="text-center border-t border-slate-700 pt-1 w-36">
                              Principal Signature
                            </div>
                          </div>
                        </div>
                      </div>

                      {cardIdx === 0 && pair.length > 1 && (
                        <div className="border-t border-dashed border-slate-400 my-3 print:my-2" />
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

    </>
  );
}
