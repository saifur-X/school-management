'use client';

import { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';

export const MODULE_HELP_TEXT = {
  dashboard: {
    title: 'Overview & Daily Summary',
    what: 'Shows your school’s live student count, fee collection, pending dues, class strength chart, notices, and upcoming birthdays (next 7 days).',
    how: 'Use Quick Action buttons to jump straight to Attendance, Fee Billing, Mark Entry, or Admission.',
  },
  students: {
    title: 'Students Directory & Prefixed Unique IDs',
    what: 'Add, edit, search, promote, or transfer students. Every new student automatically gets a Unique ID starting with your school’s 3-letter code (e.g. DPS260001) so data never mixes with other schools.',
    how: 'Share the Student ID + Date of Birth (default password) so parents can log in. Use row icons for TC, Bonafide/Character Certs, or PVC ID Cards.',
  },
  attendance: {
    title: 'Smart Daily Attendance & Barcode Scan',
    what: 'Record Present, Absent, Late, or Leave for students and staff. Mark Holidays/Exam Days, scan ID card barcodes, and print the Monthly 75% Register PDF.',
    how: 'Pick class & date → tap Mark All Present → change exceptions → Save. Tap WhatsApp icon next to absent students to notify parents.',
  },
  calendar: {
    title: 'Academic Calendar & Holiday Planner',
    what: 'Keep all Exams, Holidays, PTMs, and School Events in one place with live countdown badges (Today, In 5d). Syncs safely to your school cloud table.',
    how: 'Add title, date, category, and venue note → filter by category → click Print Schedule to post on the notice board.',
  },
  classroom: {
    title: 'Homework, Study Notes & Weekly Timetable',
    what: 'Publish daily assignments, Google Drive PDF notes, and YouTube links, plus maintain each class’s weekly period timetable.',
    how: 'Switch between Homework & Notes and Timetable tabs → pick class → save. Students immediately see it in their portal.',
  },
  admit_card: {
    title: 'Official Exam Admit Cards (2 per A4)',
    what: 'Generate single or bulk printable Exam Admit Cards with school watermark, student photo, exam routine, and 3 signature blocks.',
    how: 'Pick class → enter exam title, timing, venue, and subject dates → Generate → Print / Save PDF.',
  },
  idcard: {
    title: 'PVC CR80 ID Cards (6 Templates + 3D Flip)',
    what: 'Design ISO CR80 (54×85.6 mm) student and staff ID cards with your school’s chosen color template, QR code, blood group, Code-128 barcode, and matching back side.',
    how: 'Click any student to preview Front/Back flip & switch template, or print Bulk A4 Sheet (9 cards/page).',
  },
  library: {
    title: 'Library Catalog & Issue / Return Tracker',
    what: 'Track school books, available copy counts, student check-outs, due dates, and automatic OVERDUE warnings. Syncs to your school cloud database.',
    how: 'Add book titles on the left → issue to a student on the right → click Return when the book comes back.',
  },
  templates: {
    title: 'Design & Template Studio',
    what: 'Pick your school’s signature ID Card (6 themes) and Marksheet (5 themes) designs, session label, motto, official seal, and Principal title.',
    how: 'Click swatches to live-preview → click Save as School Default to apply across all printed PDFs and broadsheets.',
  },
  erp: {
    title: 'ERP Fee Billing, Dues & UPI Queue',
    what: 'Collect tuition/admission/exam fees with discounts, print official receipts, view 12-month fee tracker, send WhatsApp dues reminders, and verify student UPI payments.',
    how: 'Search a student to collect fees, or check the UPI Verification Queue to Approve/Reject student UTRs (screenshots auto-delete after verification).',
  },
  accounts: {
    title: 'Accounts Cashbook & Staff Payroll',
    what: 'Track school income vs expenses (rent, bills, supplies) and generate monthly staff salary records & printable salary slips.',
    how: 'Log expenses under Cashbook and process monthly teacher salaries under Payroll.',
  },
  visitors: {
    title: 'Visitor & Gate Pass Log',
    what: 'Improve campus safety by recording every visitor, issuing a printable Gate Pass slip (GP-xxxxx), and logging exact Check-Out time.',
    how: 'Fill visitor name/purpose → click Issue Pass → Print Slip → tap Check Out when they leave.',
  },
  staff: {
    title: 'Staff, Teachers & 9-Module Permissions',
    what: 'Manage teachers/accountants with auto-generated School-Prefixed Login IDs (e.g. DPST26001) + Passwords. Control exactly which modules each staff member can open.',
    how: 'Add staff → share their Login ID + Password → click the Permissions shield icon to apply presets (Teacher, Accountant, Attendance Only, All Access).',
  },
  class_mgmt: {
    title: 'Class, Subjects & Fee Structure Config',
    what: 'Central academic setup: define session start month, Tuition/Admission/Exam fees, and Oral + Theory max marks for every subject.',
    how: 'Configure this first every academic year — Billing, Mark Entry, and the Student Portal all calculate automatically from here.',
  },
  profile: {
    title: 'School Profile & Branding',
    what: 'Displays your school’s logo, cover banner, board, registration no., address, phones, and UPI ID used on receipts, ID cards, and marksheets.',
    how: 'If marked Read-Only, only the Software Owner can unlock profile editing from the Owner Panel.',
  },
  mark_entry: {
    title: 'Mark Entry Spreadsheet & Broadsheet PDF',
    what: 'Fast keyboard-friendly marks entry grid (Arrow keys + Enter) with auto-save on blur, live class ranks, unified grading scale (A+ 80%+), and themed Broadsheet PDFs.',
    how: 'Pick class & exam title → type Oral/Theory marks → click Print per student, Bulk Marksheets, or Broadsheet PDF.',
  },
  owner: {
    title: 'Software Owner / Developer Panel',
    what: 'Private control center to register schools, auto-generate unique 3-letter prefixes, School IDs, Admin Login IDs & Passwords, connect separate Supabase DBs, lock/unlock modules, and run safe JSON backups.',
    how: 'Add Client → auto-generated IDs & prefix keep every school 100% separated → share WhatsApp Handover Kit.',
  },
};

export default function SectionHelpCard({ moduleKey, defaultOpen = false, compact = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const info = MODULE_HELP_TEXT[moduleKey];
  if (!info) return null;

  return (
    <div className={`rounded-xl border border-line-subtle bg-surface-muted/75 ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'} no-print`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <HelpCircle size={14} className="text-accent shrink-0" />
          <span className="text-[11.5px] font-bold text-ink truncate">
            {info.title} <span className="font-normal text-ink-muted">— What this does</span>
          </span>
        </span>
        <span className="text-ink-muted shrink-0">
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>
      {open && (
        <div className="mt-2 pt-2 border-t border-line-subtle text-[11.5px] leading-relaxed text-ink-secondary space-y-1">
          <p><strong className="text-ink">Function:</strong> {info.what}</p>
          <p><strong className="text-accent-text">How to use:</strong> {info.how}</p>
        </div>
      )}
    </div>
  );
}
