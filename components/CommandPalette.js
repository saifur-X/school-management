'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search, X, User, Briefcase, QrCode, Bell, Users, CalendarCheck,
  DollarSign, CreditCard, FileText, Settings, Building, Sun, Moon,
  RefreshCw, Plus, ArrowRight, FileSpreadsheet, AlignJustify,
} from 'lucide-react';
import { useTheme } from './ThemeToggle';

export default function CommandPalette({
  isOpen,
  onClose,
  students = [],
  staffList = [],
  upiRequests = [],
  notices = [],
  can,
  density,
  onToggleDensity,
  onRefresh,
  onInspectStudent,
  onInspectStaff,
  onOpenNotice,
  onNavigate,
  onOpenErpMode,
  onOpenAdmission,
  onOpenNoticeModal,
}) {
  const { isDark, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    if (can('students') || can('erp') || can('attendance')) {
      const activeSts = students.filter((s) => !s.status || String(s.status).toLowerCase() === 'active');
      activeSts
        .filter(
          (s) =>
            !q ||
            (s.name || '').toLowerCase().includes(q) ||
            String(s.unique_id || '').toLowerCase().includes(q) ||
            String(s.roll_no || '') === q ||
            (s.student_class || '').toLowerCase().includes(q) ||
            String(s.phone || '').includes(q)
        )
        .slice(0, q ? 6 : 4)
        .forEach((s) => {
          list.push({
            id: `st_${s.id}`,
            group: 'Students',
            title: s.name,
            subtitle: `${s.student_class} · Roll #${s.roll_no} · ID ${s.unique_id || 'N/A'}`,
            badge: 'Profile',
            icon: User,
            action: () => {
              onClose();
              onInspectStudent(s);
            },
          });
        });
    }

    if (can('erp')) {
      upiRequests
        .filter(
          (u) =>
            (q &&
              (String(u.utr_number || '').toLowerCase().includes(q) ||
                String(u.student_name || '').toLowerCase().includes(q))) ||
            (!q && String(u.status || '').toLowerCase() === 'pending')
        )
        .slice(0, 4)
        .forEach((u) => {
          list.push({
            id: `upi_${u.id}`,
            group: 'UPI Verifications',
            title: `${u.student_name || 'Student'} · ₹${u.amount}`,
            subtitle: `${u.fee_type} · UTR ${u.utr_number}`,
            badge: u.status,
            icon: QrCode,
            action: () => {
              onClose();
              onOpenErpMode('upi');
            },
          });
        });
    }

    if (can('staff') && q) {
      staffList
        .filter(
          (stf) =>
            (stf.name || '').toLowerCase().includes(q) ||
            (stf.role || '').toLowerCase().includes(q) ||
            String(stf.phone || '').includes(q)
        )
        .slice(0, 4)
        .forEach((stf) => {
          list.push({
            id: `stf_${stf.id}`,
            group: 'Staff',
            title: stf.name,
            subtitle: `${stf.role} · ${stf.phone || 'N/A'}`,
            badge: 'Inspect',
            icon: Briefcase,
            action: () => {
              onClose();
              onInspectStaff(stf);
            },
          });
        });
    }

    if (q) {
      notices
        .filter((n) => (n.title || '').toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((n) => {
          list.push({
            id: `n_${n.id}`,
            group: 'Notices',
            title: n.title,
            subtitle: `${n.target_class || 'All'} · ${n.publish_date}`,
            badge: 'PDF',
            icon: Bell,
            action: () => {
              onClose();
              onOpenNotice(n);
            },
          });
        });
    }

    const actions = [
      can('students') && { id: 'act_adm', group: 'Actions', title: 'New Student Admission', subtitle: 'Open admission form', badge: 'New', icon: Plus, action: () => { onClose(); onOpenAdmission(); } },
      can('notices') && { id: 'act_not', group: 'Actions', title: 'Publish Official Notice', subtitle: 'Create notice letterhead PDF', badge: 'New', icon: Bell, action: () => { onClose(); onOpenNoticeModal(); } },
      can('students') && { id: 'nav_st', group: 'Navigation', title: 'Students Directory', subtitle: 'Browse, filter, bulk promote', badge: 'Go', icon: Users, action: () => { onClose(); onNavigate('students'); } },
      can('attendance') && { id: 'nav_att', group: 'Navigation', title: 'Smart Attendance', subtitle: 'Daily sheet & barcode scanner', badge: 'Go', icon: CalendarCheck, action: () => { onClose(); onNavigate('attendance'); } },
      can('erp') && { id: 'nav_erp', group: 'Navigation', title: 'ERP Billing & Collect Fees', subtitle: 'Invoices & receipts', badge: 'Go', icon: DollarSign, action: () => { onClose(); onOpenErpMode('billing'); } },
      can('erp') && { id: 'nav_paid', group: 'Navigation', title: 'Paid Fee Ledger', subtitle: 'All collected payments', badge: 'Paid', icon: DollarSign, action: () => { onClose(); onOpenErpMode('paid'); } },
      can('erp') && { id: 'nav_def', group: 'Navigation', title: 'Fee Defaulters List', subtitle: 'Highest dues first', badge: 'Due', icon: DollarSign, action: () => { onClose(); onOpenErpMode('defaulters'); } },
      can('erp') && { id: 'nav_upi', group: 'Navigation', title: 'UPI Verification Queue', subtitle: 'Review payment screenshots', badge: 'Verify', icon: QrCode, action: () => { onClose(); onOpenErpMode('upi'); } },
      (can('mark_entry') || can('idcard')) && { id: 'nav_admit', group: 'Navigation', title: 'Exam Admit Cards', subtitle: 'Single & bulk A4 PDF', badge: 'Go', icon: FileText, action: () => { onClose(); onNavigate('admit_card'); } },
      can('idcard') && { id: 'nav_id', group: 'Navigation', title: 'PVC ID Cards', subtitle: 'CR80 & bulk 9/A4 sheets', badge: 'Go', icon: CreditCard, action: () => { onClose(); onNavigate('idcard'); } },
      can('mark_entry') && { id: 'nav_mk', group: 'Navigation', title: 'Mark Entry & Transcripts', subtitle: 'Spreadsheet-style mark entry', badge: 'Go', icon: FileSpreadsheet, action: () => { onClose(); window.location.href = '/mark-entry'; } },
      can('class_mgmt') && { id: 'nav_cc', group: 'Navigation', title: 'Class & Fee Config', subtitle: 'Subjects & default fees', badge: 'Go', icon: Settings, action: () => { onClose(); onNavigate('class_mgmt'); } },
      can('profile') && { id: 'nav_prof', group: 'Navigation', title: 'School Profile & Reset', subtitle: 'Branding & UPI ID', badge: 'Go', icon: Building, action: () => { onClose(); onNavigate('profile'); } },
      { id: 'sys_theme', group: 'System', title: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode', subtitle: 'Toggle workspace appearance', badge: 'Theme', icon: isDark ? Sun : Moon, action: () => { toggleTheme(); onClose(); } },
      { id: 'sys_den', group: 'System', title: density === 'compact' ? 'Table Density: Comfortable' : 'Table Density: Compact', subtitle: 'Adjust row spacing across tables', badge: 'View', icon: AlignJustify, action: () => { onToggleDensity(); onClose(); } },
      { id: 'sys_ref', group: 'System', title: 'Sync Database Now', subtitle: 'Refresh live Supabase records', badge: 'Sync', icon: RefreshCw, action: () => { onRefresh(); onClose(); } },
    ].filter(Boolean);

    actions
      .filter((a) => !q || a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q))
      .slice(0, q ? 6 : 8)
      .forEach((a) => list.push(a));

    return list;
  }, [query, students, staffList, upiRequests, notices, isDark, density, can, onClose, onInspectStudent, onInspectStaff, onOpenNotice, onNavigate, onOpenErpMode, onOpenAdmission, onOpenNoticeModal, toggleTheme, onToggleDensity, onRefresh]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(Math.max(0, results.length - 1), i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && results[activeIdx]) {
        e.preventDefault();
        results[activeIdx].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, results, activeIdx, onClose]);

  if (!isOpen) return null;

  const grouped = {};
  results.forEach((r, idx) => {
    if (!grouped[r.group]) grouped[r.group] = [];
    grouped[r.group].push({ ...r, _idx: idx });
  });

  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[90] flex items-start justify-center pt-[10vh] px-4"
      onClick={onClose}
    >
      <div
        className="editorial-panel w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line-subtle">
          <Search size={17} className="text-accent shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search student, roll, ID, UTR, notice, or command..."
            className="flex-1 bg-transparent text-sm outline-none text-ink placeholder:text-ink-muted"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-surface-muted border border-line-subtle rounded text-ink-muted">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-lg hover:bg-surface-hover text-ink-muted hover:text-ink transition"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-muted">
              No matching results for &ldquo;{query}&rdquo;
            </div>
          ) : (
            Object.entries(grouped).map(([group, rows]) => (
              <div key={group}>
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  {group}
                </p>
                <div className="space-y-0.5">
                  {rows.map((r) => {
                    const Icon = r.icon;
                    const active = r._idx === activeIdx;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onMouseEnter={() => setActiveIdx(r._idx)}
                        onClick={r.action}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                          active ? 'bg-accent-soft text-accent-text' : 'hover:bg-surface-muted text-ink'
                        }`}
                      >
                        <span className="p-1.5 rounded-lg bg-surface border border-line-subtle text-accent shrink-0">
                          <Icon size={14} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{r.title}</p>
                          <p className="text-[11px] text-ink-muted truncate">{r.subtitle}</p>
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-surface border border-line-subtle text-ink-secondary shrink-0">
                          {r.badge}
                        </span>
                        {active && <ArrowRight size={13} className="text-accent shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
