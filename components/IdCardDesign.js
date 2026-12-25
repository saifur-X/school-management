'use client';

import { School, Phone, Droplet, ShieldCheck, Check } from 'lucide-react';
import { normalizeImageUrl, getPhotoSrc, handleImgError } from '../lib/imageUrl';
import { ID_CARD_TEMPLATES, getIdTemplate } from '../lib/templates';

/**
 * Calibrated ISO CR80 (54 x 85.6 mm -> 204 x 323 px) PVC ID Card Design.
 * Supports 6 distinct school-wise templates, Front & Back sides, Students & Staff.
 * Strictly light high-contrast body (.keep-light) so cards print crisp and save toner.
 */
export function IdCardFront({
  school = {},
  item = {},
  type = 'student', // 'student' | 'staff'
  templateId = 'royal_navy',
  portalUrl = 'https://ims-school.app',
  session = '2026-27',
  motto = '',
  principalLabel = 'Principal',
  showSlotGuide = false,
  className = '',
}) {
  const tpl = getIdTemplate(templateId);
  const isStaff = type === 'staff';
  const barcodeVal = isStaff
    ? String(item.phone || item.id || 'STF001')
    : String(item.unique_id || item.id || 'STU001');
  const initials = String(item.name || 'ST')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const headerClip =
    tpl.layout === 'wave'
      ? 'polygon(0 0, 100% 0, 100% 78%, 50% 98%, 0 78%)'
      : tpl.layout === 'angular'
        ? 'polygon(0 0, 100% 0, 100% 76%, 0 96%)'
        : 'none';

  const isLightMinimal = tpl.layout === 'minimal';

  return (
    <div
      className={`keep-light relative w-[204px] h-[323px] overflow-hidden flex flex-col justify-between rounded-[14px] select-none ${className}`}
      style={{
        backgroundColor: tpl.surface,
        border: `1.5px solid ${tpl.border}`,
        boxShadow: '0 10px 28px -12px rgba(15, 23, 42, 0.28)',
        color: '#0F172A',
      }}
    >
      {/* Lanyard slot visual guide (screen preview only) */}
      {showSlotGuide && (
        <div
          className="no-print absolute top-[5px] left-1/2 -translate-x-1/2 w-8 h-[4px] rounded-full z-30"
          style={{
            backgroundColor: isLightMinimal ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.28)',
            border: '0.5px solid rgba(15,23,42,0.12)',
          }}
        />
      )}

      {/* Subtle centered school logo watermark */}
      {school.logo_url && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
          <img
            src={normalizeImageUrl(school.logo_url, 320)}
            referrerPolicy="no-referrer"
            onError={handleImgError(school.logo_url, false)}
            alt=""
            aria-hidden="true"
            className="w-28 h-28 object-contain opacity-[0.045]"
          />
        </div>
      )}

      {/* TOP HEADER */}
      <div className="relative z-10 shrink-0">
        {isLightMinimal ? (
          <div
            className="px-2.5 pt-3 pb-2 text-center border-b-2 relative"
            style={{ backgroundColor: '#FFFFFF', borderBottomColor: tpl.accent }}
          >
            <div
              className="absolute top-0 left-0 right-0 h-[5px]"
              style={{ background: `linear-gradient(90deg, ${tpl.primary}, ${tpl.accent})` }}
            />
            <div className="flex items-center justify-center gap-1.5">
              {school.logo_url ? (
                <img
                  src={normalizeImageUrl(school.logo_url, 300)}
                  referrerPolicy="no-referrer"
                  onError={handleImgError(school.logo_url, false)}
                  alt=""
                  className="w-6 h-6 rounded-md object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                />
              ) : (
                <div
                  className="w-6 h-6 rounded-md flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: tpl.accent }}
                >
                  <School size={12} />
                </div>
              )}
              <div className="text-left min-w-0">
                <h2
                  className="font-extrabold text-[8px] uppercase leading-[1.15] tracking-tight break-words line-clamp-2"
                  style={{ color: tpl.primary }}
                >
                  {school.school_name || 'SCHOOL NAME'}
                </h2>
                {school.reg_no && (
                  <p className="text-[4.8px] font-semibold text-slate-500">Reg: {school.reg_no}</p>
                )}
              </div>
            </div>
            {school.address && (
              <p className="text-[4.8px] text-slate-500 leading-tight mt-0.5 line-clamp-1 px-1">
                {school.address}
              </p>
            )}
          </div>
        ) : (
          <div className="relative">
            {/* Accent backing strip for layered wave/angular depth */}
            {headerClip !== 'none' && (
              <div
                className="absolute inset-x-0 top-0 h-[84px]"
                style={{ backgroundColor: tpl.accent, clipPath: headerClip }}
              />
            )}
            <div
              className="relative px-2 pt-3 pb-3 text-center flex flex-col items-center"
              style={{
                background:
                  tpl.layout === 'split'
                    ? `linear-gradient(135deg, ${tpl.primaryDark} 0%, ${tpl.primary} 62%, ${tpl.accent} 100%)`
                    : `linear-gradient(180deg, ${tpl.primaryDark} 0%, ${tpl.primary} 100%)`,
                clipPath: headerClip !== 'none' ? headerClip : 'none',
                borderBottom: headerClip === 'none' ? `3px solid ${tpl.accent}` : 'none',
                minHeight: headerClip !== 'none' ? '80px' : '64px',
              }}
            >
              {/* Top-left session micro pill */}
              <span
                className="absolute top-1.5 left-2 text-[4.8px] font-bold uppercase tracking-wider px-1.5 py-[1px] rounded-full"
                style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}
              >
                {session}
              </span>

              {/* Top-right QR */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(portalUrl)}`}
                alt="QR"
                className="w-[18px] h-[18px] rounded-[3px] bg-white p-[1px] absolute top-1.5 right-1.5 shadow-sm"
              />

              {school.logo_url ? (
                <img
                  src={normalizeImageUrl(school.logo_url, 320)}
                  referrerPolicy="no-referrer"
                  onError={handleImgError(school.logo_url, false)}
                  alt=""
                  className="w-7 h-7 rounded-full bg-white object-contain p-[2px] border shadow-sm mb-0.5 shrink-0"
                  style={{ borderColor: tpl.accent }}
                />
              ) : (
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center mb-0.5 shrink-0 border"
                  style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderColor: tpl.accent, color: '#FFFFFF' }}
                >
                  <School size={13} />
                </div>
              )}

              <h2 className="font-extrabold text-[8px] uppercase tracking-[0.04em] text-white leading-[1.14] px-2 line-clamp-2">
                {school.school_name || 'SCHOOL NAME'}
              </h2>
              {school.address && (
                <p className="text-[4.8px] text-white/80 leading-[1.15] mt-[2px] px-3 line-clamp-1">
                  {school.address}
                </p>
              )}
              {(school.phone || school.board) && (
                <p className="text-[4.6px] font-semibold tracking-wide mt-[1px]" style={{ color: '#FDE68A' }}>
                  {[school.board || '', school.phone ? `Tel: ${school.phone}` : ''].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* PHOTO & IDENTITY */}
      <div className="relative z-10 flex flex-col items-center px-2.5 -mt-1.5 flex-1">
        <div
          className={`relative ${isLightMinimal ? 'mt-2 rounded-xl' : 'rounded-full'} p-[2.5px] shadow-md`}
          style={{
            background: `linear-gradient(135deg, ${tpl.accent}, ${tpl.primary})`,
          }}
        >
          {isStaff && !item.photo_url ? (
            <div
              className={`w-[58px] h-[58px] ${isLightMinimal ? 'rounded-[9px]' : 'rounded-full'} flex items-center justify-center font-black text-base text-white border-2 border-white`}
              style={{ backgroundColor: tpl.primary }}
            >
              {initials}
            </div>
          ) : (
            <img
              src={getPhotoSrc(item.photo_url, 400)}
              referrerPolicy="no-referrer"
              onError={handleImgError(item.photo_url)}
              alt={item.name || 'Photo'}
              className={`w-[58px] h-[58px] ${isLightMinimal ? 'rounded-[9px]' : 'rounded-full'} object-cover bg-slate-100 border-2 border-white`}
            />
          )}
          {!isStaff && item.blood_group && (
            <span
              className="absolute -bottom-0.5 -right-1 px-1.5 py-[1px] rounded-full text-[5.5px] font-black text-white shadow flex items-center gap-[1px]"
              style={{ backgroundColor: '#BE123C' }}
            >
              <Droplet size={5} fill="currentColor" />
              {item.blood_group}
            </span>
          )}
        </div>

        <h3
          className="font-extrabold text-[10.5px] tracking-tight text-center leading-[1.15] mt-1.5 px-1 line-clamp-2"
          style={{ color: tpl.primaryDark }}
        >
          {item.name || 'STUDENT NAME'}
        </h3>

        <span
          className="mt-1 px-2.5 py-[2px] rounded-full text-[6.5px] font-bold uppercase tracking-wider text-white shadow-sm"
          style={{ backgroundColor: isStaff ? tpl.primary : tpl.accent }}
        >
          {isStaff ? (item.role || 'STAFF') : `${item.student_class || 'Class'} · Roll #${item.roll_no ?? '-'}`}
        </span>

        {/* Structured Details Card */}
        <div
          className="w-full rounded-lg px-2 py-1.5 mt-2 text-[6.4px] space-y-[3px] border"
          style={{ backgroundColor: tpl.tint, borderColor: 'rgba(15,23,42,0.08)' }}
        >
          {isStaff ? (
            <>
              <div className="flex justify-between gap-1">
                <span className="text-slate-500 font-medium">Staff ID</span>
                <span className="font-mono font-extrabold" style={{ color: tpl.primary }}>
                  STF-{String(item.id || '0').slice(0, 6)}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-slate-500 font-medium">Mobile</span>
                <span className="font-mono font-bold text-slate-900">{item.phone || 'N/A'}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-slate-500 font-medium">Designation</span>
                <span className="font-bold text-slate-800 truncate">{item.role || 'Teacher'}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-slate-500 font-medium">Status</span>
                <span className="font-bold text-emerald-700">VERIFIED ACTIVE</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between gap-1">
                <span className="text-slate-500 font-medium">ID No.</span>
                <span className="font-mono font-extrabold" style={{ color: tpl.accentText }}>
                  {item.unique_id || 'N/A'}
                </span>
              </div>
              {item.father_name && (
                <div className="flex justify-between gap-1">
                  <span className="text-slate-500 font-medium shrink-0">Guardian</span>
                  <span className="font-bold text-slate-800 truncate">{item.father_name}</span>
                </div>
              )}
              <div className="flex justify-between gap-1">
                <span className="text-slate-500 font-medium">DOB</span>
                <span className="font-semibold text-slate-800">{item.dob || 'N/A'}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-slate-500 font-medium">Emergency</span>
                <span className="font-mono font-bold text-slate-900 truncate">{item.phone || 'N/A'}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* BARCODE + PRINCIPAL SIGN + FOOTER */}
      <div className="relative z-10 shrink-0 px-2.5 pb-1">
        <div className="flex items-end justify-between gap-2 mb-1">
          <div className="flex-1 bg-white border border-slate-200 rounded px-1 py-[2px] h-[22px] flex items-center justify-center">
            <img
              src={`https://bwipjs-api.metafloor.com/?bcid=code128&text=${encodeURIComponent(barcodeVal)}&scale=2&height=8&includetext=false`}
              alt="Barcode"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="w-[52px] text-center shrink-0">
            <div className="border-b border-slate-400 h-3" />
            <p className="text-[4.6px] font-bold uppercase tracking-wider text-slate-600 mt-[1px] truncate">
              {(principalLabel || 'Principal').split('/')[0].trim() || 'Principal'}
            </p>
          </div>
        </div>
        {motto && (
          <p className="text-[4.5px] text-center italic text-slate-500 truncate mb-[2px]">{motto}</p>
        )}
      </div>

      {/* Bottom color bar */}
      <div
        className="h-[6px] w-full shrink-0 flex"
        style={{ backgroundColor: tpl.primary }}
      >
        <div className="w-1/3 h-full" style={{ backgroundColor: tpl.accent }} />
      </div>
    </div>
  );
}

/**
 * Matching CR80 Back Side ID Card (Rules, Return Address, Emergency, QR Portal)
 */
export function IdCardBack({
  school = {},
  item = {},
  templateId = 'royal_navy',
  portalUrl = 'https://ims-school.app',
  session = '2026-27',
  className = '',
}) {
  const tpl = getIdTemplate(templateId);
  return (
    <div
      className={`keep-light relative w-[204px] h-[323px] overflow-hidden flex flex-col justify-between rounded-[14px] select-none ${className}`}
      style={{
        backgroundColor: tpl.surface,
        border: `1.5px solid ${tpl.border}`,
        boxShadow: '0 10px 28px -12px rgba(15, 23, 42, 0.28)',
        color: '#0F172A',
      }}
    >
      <div
        className="px-3 py-2.5 text-white flex items-center justify-between"
        style={{ background: `linear-gradient(135deg, ${tpl.primaryDark}, ${tpl.primary})`, borderBottom: `3px solid ${tpl.accent}` }}
      >
        <div className="min-w-0">
          <p className="text-[5.5px] font-bold uppercase tracking-[0.14em] opacity-80">Identity Card · Back</p>
          <p className="text-[8px] font-extrabold truncate">{school.school_name || 'SCHOOL NAME'}</p>
        </div>
        <ShieldCheck size={16} style={{ color: tpl.accent }} className="shrink-0" />
      </div>

      <div className="flex-1 px-3 py-2.5 flex flex-col justify-between text-[6.5px] leading-relaxed">
        <div className="space-y-1.5">
          <p className="text-[6px] font-extrabold uppercase tracking-wider" style={{ color: tpl.primary }}>
            Important Instructions
          </p>
          <ul className="space-y-1 text-slate-600 list-disc pl-3">
            <li>This card is mandatory on campus during school hours &amp; examinations.</li>
            <li>Non-transferable. Any loss must be reported immediately to the school office.</li>
            <li>Valid strictly for academic session <strong>{session}</strong>.</li>
          </ul>
        </div>

        <div className="flex flex-col items-center my-2">
          <div className="p-1.5 rounded-xl bg-white border border-slate-200 shadow-sm">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(portalUrl)}`}
              alt="Portal QR"
              className="w-16 h-16"
            />
          </div>
          <p className="text-[5.2px] font-bold uppercase tracking-wider text-slate-500 mt-1">
            Scan for Digital Verification
          </p>
        </div>

        <div
          className="rounded-lg p-2 border space-y-1"
          style={{ backgroundColor: tpl.tint, borderColor: 'rgba(15,23,42,0.08)' }}
        >
          <p className="text-[5.6px] font-extrabold uppercase tracking-wider" style={{ color: tpl.accentText }}>
            If Found, Please Return To
          </p>
          <p className="font-bold text-slate-900 leading-snug">{school.school_name || 'School Office'}</p>
          {school.address && <p className="text-slate-600 leading-snug">{school.address}</p>}
          {(school.phone || school.alternate_phone) && (
            <p className="font-mono font-bold text-slate-800 flex items-center gap-1 pt-0.5">
              <Phone size={8} style={{ color: tpl.accent }} />
              {[school.phone, school.alternate_phone].filter(Boolean).join(' / ')}
            </p>
          )}
          {school.email && <p className="text-slate-500 truncate">{school.email}</p>}
          {item.address && (
            <p className="text-[5.5px] text-slate-500 border-t border-slate-200 pt-1 mt-1 truncate">
              Cardholder: {item.address}
            </p>
          )}
        </div>
      </div>

      <div className="h-[6px] w-full shrink-0" style={{ backgroundColor: tpl.primary }} />
    </div>
  );
}

/**
 * Compact 1-click Template Swatch Bar for ID Card modals and Owner Panel.
 */
export function IdCardTemplatePicker({ value, onChange, compact = false }) {
  return (
    <div className={`flex flex-wrap ${compact ? 'gap-1.5' : 'gap-2'}`}>
      {ID_CARD_TEMPLATES.map((tpl) => {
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
