'use client';

import { School, Check, Award, ShieldCheck } from 'lucide-react';
import { normalizeImageUrl, getPhotoSrc, handleImgError } from '../lib/imageUrl';
import {
  MARKSHEET_TEMPLATES,
  GRADE_SCALE,
  getMarksheetTemplate,
  computeAutoRemark,
  calculateDefaultGrade,
} from '../lib/templates';

/**
 * Print-calibrated A4 Landscape Official Academic Transcript / Marksheet.
 * Supports 5 distinct school-wise templates, watermark, grade scale,
 * auto performance remarks, QR verification, and official seal + 3 signatures.
 */
export function MarksheetCard({
  school = {},
  student = {},
  subjects = [],
  marks = {},
  summary = { grandTotal: 0, maxTotal: 0, percentage: 0, grade: 'F', passed: false },
  examName = 'Final Examination',
  rankText = '-',
  templateId = 'imperial_gold',
  session = '2026-27',
  motto = '',
  showSeal = true,
  principalLabel = 'Principal / Headmaster',
  portalUrl = 'https://ims-school.app',
  calculateGrade = calculateDefaultGrade,
}) {
  const tpl = getMarksheetTemplate(templateId);
  const autoRemark = computeAutoRemark(summary.percentage || 0, Boolean(summary.passed));
  const isDouble = tpl.borderStyle === 'double';
  const isOrnate = tpl.borderStyle === 'ornate';
  const isMinimal = tpl.borderStyle === 'minimal';
  const qrData = `${portalUrl}?student=${encodeURIComponent(student.unique_id || student.id || '')}&exam=${encodeURIComponent(examName)}`;

  return (
    <div
      className="keep-light print-card relative overflow-hidden rounded-xl shadow-xl print:shadow-none flex flex-col justify-between max-w-5xl w-full"
      style={{
        backgroundColor: tpl.paper,
        border: isDouble
          ? `4px double ${tpl.primary}`
          : isOrnate
            ? `3px solid ${tpl.accent}`
            : isMinimal
              ? `1.5px solid ${tpl.primary}`
              : `3px solid ${tpl.primary}`,
        padding: isDouble ? '6px' : '0px',
        color: '#0F172A',
      }}
    >
      {/* Inner ornamental frame for double / ornate styles */}
      <div
        className="relative flex flex-col justify-between flex-1 p-5 sm:p-6 print:p-4 rounded-lg overflow-hidden"
        style={{
          border: isDouble
            ? `1.5px solid ${tpl.accent}`
            : isOrnate
              ? `1px dashed ${tpl.accent}`
              : 'none',
        }}
      >
        {/* Corner flourishes for ornate / double themes */}
        {(isDouble || isOrnate) && (
          <>
            <span className="pointer-events-none absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2" style={{ borderColor: tpl.accent }} />
            <span className="pointer-events-none absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2" style={{ borderColor: tpl.accent }} />
            <span className="pointer-events-none absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2" style={{ borderColor: tpl.accent }} />
            <span className="pointer-events-none absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2" style={{ borderColor: tpl.accent }} />
          </>
        )}

        {/* Top accent stripe for modern/minimal themes */}
        {!isDouble && !isOrnate && (
          <div
            className="absolute top-0 inset-x-0 h-[7px]"
            style={{ background: `linear-gradient(90deg, ${tpl.primary} 0%, ${tpl.accent} 100%)` }}
          />
        )}

        {/* Watermark logo */}
        {school.logo_url && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
            <img
              src={normalizeImageUrl(school.logo_url, 600)}
              referrerPolicy="no-referrer"
              onError={handleImgError(school.logo_url, false)}
              alt=""
              aria-hidden="true"
              className="w-64 h-64 object-contain opacity-[0.055] select-none"
            />
          </div>
        )}

        <div className="relative z-10 space-y-3">
          {/* HEADER CREST */}
          <div
            className="flex items-center justify-between gap-4 pb-3 border-b-2"
            style={{
              borderBottomColor: isMinimal ? '#E2E8F0' : tpl.primary,
              marginTop: !isDouble && !isOrnate ? '4px' : '0',
            }}
          >
            {/* Left Logo */}
            <div className="w-16 h-16 shrink-0 flex items-center justify-center">
              {school.logo_url ? (
                <img
                  src={normalizeImageUrl(school.logo_url, 500)}
                  referrerPolicy="no-referrer"
                  onError={handleImgError(school.logo_url, false)}
                  alt="School Logo"
                  className="w-16 h-16 object-contain rounded-xl bg-white p-1 border"
                  style={{ borderColor: `${tpl.accent}66` }}
                />
              ) : (
                <div
                  className="w-14 h-14 rounded-xl flex items-center justify-center text-white"
                  style={{ backgroundColor: tpl.primary }}
                >
                  <School size={28} />
                </div>
              )}
            </div>

            {/* Centered Institution Header */}
            <div className="flex-1 text-center min-w-0">
              {school.board && (
                <p className="text-[9.5px] font-bold uppercase tracking-[0.18em]" style={{ color: tpl.accent }}>
                  Affiliated to {school.board}{school.reg_no ? ` · Reg No: ${school.reg_no}` : ''}
                </p>
              )}
              <h2
                className={`${isDouble || isOrnate ? 'font-serif' : 'font-sans'} text-2xl sm:text-[26px] font-extrabold uppercase tracking-wide leading-tight`}
                style={{ color: tpl.primary }}
              >
                {school.school_name || 'SCHOOL MANAGEMENT SYSTEM'}
              </h2>
              <p className="text-[10.5px] font-medium text-slate-600 mt-0.5">
                {[school.address, school.phone ? `Tel: ${school.phone}` : '', school.email || ''].filter(Boolean).join('  |  ')}
              </p>
              {motto && <p className="text-[9.5px] italic text-slate-500 mt-0.5">&ldquo;{motto}&rdquo;</p>}
              <div
                className="inline-flex items-center gap-1.5 mt-1.5 px-4 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-[0.12em] text-white"
                style={{ backgroundColor: isMinimal ? tpl.accent : tpl.primary }}
              >
                <Award size={11} style={{ color: isMinimal ? '#FFFFFF' : '#FDE68A' }} />
                <span>Statement of Marks · {examName} ({session})</span>
              </div>
            </div>

            {/* Right Student Photo */}
            <div
              className="w-[64px] h-[74px] rounded-lg overflow-hidden bg-slate-100 shrink-0 border-2 flex items-center justify-center"
              style={{ borderColor: tpl.primary }}
            >
              <img
                src={getPhotoSrc(student.photo_url, 400)}
                referrerPolicy="no-referrer"
                onError={handleImgError(student.photo_url)}
                alt={student.name || 'Student'}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* STUDENT INFO GRID */}
          <div
            className="grid grid-cols-3 sm:grid-cols-6 gap-x-3 gap-y-1.5 rounded-lg px-3.5 py-2.5 text-[10.5px] border"
            style={{ backgroundColor: tpl.tint, borderColor: 'rgba(15,23,42,0.12)' }}
          >
            <div className="col-span-2">
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 block">Student Name</span>
              <span className="font-extrabold text-[12px]" style={{ color: tpl.primary }}>{student.name || 'N/A'}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 block">Class</span>
              <span className="font-bold text-slate-900">{student.student_class || '-'}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 block">Roll No.</span>
              <span className="font-extrabold font-mono" style={{ color: tpl.accent }}>#{student.roll_no ?? '-'}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 block">Student ID</span>
              <span className="font-bold font-mono text-slate-900">{student.unique_id || 'N/A'}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 block">Date of Birth</span>
              <span className="font-semibold text-slate-800">{student.dob || 'N/A'}</span>
            </div>
            <div className="col-span-2 pt-1 border-t border-slate-200/80">
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 block">Father&apos;s / Guardian&apos;s Name</span>
              <span className="font-bold text-slate-800">{student.father_name || 'N/A'}</span>
            </div>
            <div className="col-span-2 pt-1 border-t border-slate-200/80">
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 block">Mother&apos;s Name</span>
              <span className="font-semibold text-slate-700">{student.mother_name || 'N/A'}</span>
            </div>
            <div className="col-span-2 pt-1 border-t border-slate-200/80">
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 block">Academic Session</span>
              <span className="font-bold text-slate-800">{session}</span>
            </div>
          </div>

          {/* SUBJECT MARKS TABLE */}
          <div className="rounded-lg overflow-hidden border" style={{ borderColor: tpl.primary }}>
            <table className="w-full text-left text-[10.5px] border-collapse">
              <thead>
                <tr className="text-white" style={{ backgroundColor: tpl.primary }}>
                  <th className="py-2 px-3 font-bold uppercase tracking-wider text-[9.5px]">Subject</th>
                  <th className="py-2 px-2 text-center font-bold text-[9.5px]">Oral (Max)</th>
                  <th className="py-2 px-2 text-center font-bold text-[9.5px]">Oral (Obt)</th>
                  <th className="py-2 px-2 text-center font-bold text-[9.5px]">Theory (Max)</th>
                  <th className="py-2 px-2 text-center font-bold text-[9.5px]">Theory (Obt)</th>
                  <th className="py-2 px-2 text-center font-bold text-[9.5px]">Total</th>
                  <th className="py-2 px-2 text-center font-bold text-[9.5px] w-24">Performance</th>
                  <th className="py-2 px-2 text-center font-bold text-[9.5px]">Grade</th>
                </tr>
              </thead>
              <tbody>
                {subjects.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500 font-medium">
                      No subjects configured for this class yet.
                    </td>
                  </tr>
                )}
                {subjects.map((sub, idx) => {
                  const oralMax = Number(sub.oral) || 0;
                  const theoryMax = Number(sub.theory) || 0;
                  const subMax = oralMax + theoryMax;
                  const oral = Number(marks[`${sub.name}_oral`]) || 0;
                  const theory = Number(marks[`${sub.name}_theory`]) || 0;
                  const total = oral + theory;
                  const subPct = subMax > 0 ? Math.min(100, (total / subMax) * 100) : 0;
                  const subGrade = subMax > 0 ? calculateGrade(subPct) : '-';
                  const isPass = subMax > 0 ? subPct >= 33 : true;
                  return (
                    <tr
                      key={idx}
                      style={{
                        backgroundColor: idx % 2 === 1 ? tpl.tint : '#FFFFFF',
                        borderTop: '1px solid rgba(15,23,42,0.1)',
                      }}
                    >
                      <td className="py-1.5 px-3 font-bold text-slate-900">{sub.name}</td>
                      <td className="py-1.5 px-2 text-center tnum text-slate-500">{oralMax}</td>
                      <td className="py-1.5 px-2 text-center tnum font-semibold text-slate-800">{oral}</td>
                      <td className="py-1.5 px-2 text-center tnum text-slate-500">{theoryMax}</td>
                      <td className="py-1.5 px-2 text-center tnum font-semibold text-slate-800">{theory}</td>
                      <td className="py-1.5 px-2 text-center tnum font-extrabold" style={{ color: tpl.primary }}>
                        {total} <span className="font-normal text-slate-400">/ {subMax}</span>
                      </td>
                      <td className="py-1.5 px-2">
                        <div className="flex items-center gap-1.5">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${subPct}%`,
                                backgroundColor: isPass ? tpl.accent : '#BE123C',
                              }}
                            />
                          </div>
                          <span className="text-[9px] font-bold tnum w-7 text-right text-slate-600">
                            {subMax > 0 ? `${Math.round(subPct)}%` : '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-1.5 px-2 text-center">
                        <span
                          className="inline-block px-2 py-[1px] rounded text-[9.5px] font-black"
                          style={{
                            backgroundColor: subMax === 0 ? '#F1F5F9' : isPass ? tpl.tintAlt : '#FFF1F2',
                            color: subMax === 0 ? '#64748B' : isPass ? tpl.primary : '#BE123C',
                          }}
                        >
                          {subGrade}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* KPI SUMMARY STRIP */}
          <div className="grid grid-cols-5 gap-2">
            {[
              { label: 'Grand Total', value: `${summary.grandTotal} / ${summary.maxTotal}` },
              { label: 'Percentage', value: `${Number(summary.percentage || 0).toFixed(1)}%` },
              { label: 'Final Grade', value: summary.grade || '-' },
              { label: 'Class Rank', value: rankText || '-' },
              {
                label: 'Result Status',
                value: summary.passed ? 'PASSED' : 'IMPROVE',
                color: summary.passed ? '#065F46' : '#BE123C',
                bg: summary.passed ? '#ECFDF5' : '#FFF1F2',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg px-2.5 py-2 text-center border"
                style={{
                  backgroundColor: stat.bg || tpl.tintAlt,
                  borderColor: 'rgba(15,23,42,0.12)',
                }}
              >
                <p className="text-[8.5px] font-bold uppercase tracking-wider text-slate-500">{stat.label}</p>
                <p
                  className="text-sm font-black tnum leading-tight mt-0.5"
                  style={{ color: stat.color || tpl.primary }}
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {/* REMARK + GRADE LEGEND + QR */}
          <div className="flex items-stretch gap-3">
            <div className="flex-1 space-y-1.5">
              <div
                className="rounded-lg px-3 py-1.5 border text-[10px] flex items-center gap-2"
                style={{ backgroundColor: tpl.tint, borderColor: 'rgba(15,23,42,0.1)' }}
              >
                <span className="font-extrabold uppercase text-[9px] tracking-wider shrink-0" style={{ color: tpl.accent }}>
                  Teacher Remark:
                </span>
                <span className="italic text-slate-700 font-medium">{autoRemark}</span>
              </div>
              <div className="flex flex-wrap gap-1 items-center">
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-500 mr-1">Grade Scale:</span>
                {GRADE_SCALE.map((g) => (
                  <span
                    key={g.grade}
                    className="px-1.5 py-[1px] rounded text-[8px] font-bold border"
                    style={{ backgroundColor: g.bg, color: g.color, borderColor: `${g.color}28` }}
                  >
                    {g.grade}: {g.range}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="p-1 bg-white rounded-lg border border-slate-300">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(qrData)}`}
                  alt="Verify QR"
                  className="w-11 h-11"
                />
              </div>
              <div className="text-[8px] text-slate-500 leading-tight max-w-[70px]">
                <p className="font-bold text-slate-700 flex items-center gap-0.5">
                  <ShieldCheck size={9} style={{ color: tpl.accent }} /> Verified
                </p>
                <p>Scan to verify official record</p>
              </div>
            </div>
          </div>
        </div>

        {/* SIGNATURES & OFFICIAL SEAL */}
        <div className="relative z-10 flex justify-between items-end pt-6 px-6 text-[10px] font-bold text-slate-700">
          <div className="text-center w-36">
            <div className="border-b border-slate-700 mb-1" />
            <span>Class Teacher</span>
          </div>
          <div className="text-center w-36">
            <div className="border-b border-slate-700 mb-1" />
            <span>Exam Controller</span>
          </div>
          {showSeal && (
            <div
              className="w-16 h-16 rounded-full border-2 border-dashed flex flex-col items-center justify-center text-center leading-tight opacity-70 -mb-1"
              style={{ borderColor: tpl.accent, color: tpl.primary }}
            >
              <span className="text-[6px] font-extrabold uppercase tracking-wider">Official</span>
              <span className="text-[7px] font-black uppercase">Seal</span>
              <span className="text-[5.5px] font-semibold">{session}</span>
            </div>
          )}
          <div className="text-center w-40">
            <div className="border-b border-slate-700 mb-1" />
            <span>{principalLabel}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact 1-click Template Swatch Bar for Marksheet preview & Owner Panel.
 */
export function MarksheetTemplatePicker({ value, onChange, compact = false }) {
  return (
    <div className={`flex flex-wrap ${compact ? 'gap-1.5' : 'gap-2'}`}>
      {MARKSHEET_TEMPLATES.map((tpl) => {
        const active = tpl.id === value;
        return (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onChange(tpl.id)}
            title={`${tpl.name} — ${tpl.desc}`}
            className={`template-swatch inline-flex items-center gap-2 rounded-xl border transition ${
              compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
            } ${
              active
                ? 'bg-surface border-accent text-ink font-bold shadow-sm ring-2 ring-accent/25'
                : 'bg-surface-muted border-line-subtle text-ink-secondary hover:border-line-strong hover:text-ink'
            }`}
          >
            <span className="inline-flex items-center -space-x-1 shrink-0">
              {tpl.swatches.slice(0, 2).map((hex, i) => (
                <span
                  key={i}
                  className="w-3.5 h-3.5 rounded-full border border-white shadow-xs"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </span>
            <span className="whitespace-nowrap">{tpl.name}</span>
            {active && <Check size={12} className="text-accent shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}
