'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Palette, CalendarDays, DoorOpen, BookOpen, Cake,
  Save, Loader2, Plus, Trash2, CheckCircle2, Clock,
  RotateCcw, Printer, MessageCircle, Search, ArrowRightLeft,
  Sparkles, RefreshCw, BookMarked, UserCheck,
} from 'lucide-react';
import {
  ID_CARD_TEMPLATES,
  MARKSHEET_TEMPLATES,
  DEFAULT_TEMPLATE_SETTINGS,
  normalizeTemplateSettings,
  saveSchoolTemplateSettings,
} from '../lib/templates';
import { IdCardFront, IdCardBack } from './IdCardDesign';
import { MarksheetCard } from './MarksheetDesign';

const SAMPLE_STUDENT = {
  id: 1,
  unique_id: 26001,
  roll_no: 1,
  name: 'Aarav Sharma',
  father_name: 'Rajesh Sharma',
  mother_name: 'Sunita Sharma',
  dob: '2014-05-12',
  student_class: 'Class 6',
  blood_group: 'O+',
  phone: '9830011223',
  address: '12 Park Avenue, Kolkata',
};

const SAMPLE_SUBJECTS = [
  { name: 'Mathematics', oral: 20, theory: 80 },
  { name: 'English', oral: 20, theory: 80 },
  { name: 'Science', oral: 20, theory: 80 },
  { name: 'Social Studies', oral: 20, theory: 80 },
];

const SAMPLE_MARKS = {
  Mathematics_oral: 19, Mathematics_theory: 74,
  English_oral: 18, English_theory: 70,
  Science_oral: 19, Science_theory: 72,
  'Social Studies_oral': 17, 'Social Studies_theory': 66,
};

// =========================================================================
// 1. SCHOOL-WISE TEMPLATE STUDIO (ID CARDS + MARKSHEETS)
// =========================================================================
export function TemplateStudioPanel({
  school = {},
  portalUrl = 'https://ims-school.app',
  templateSettings = DEFAULT_TEMPLATE_SETTINGS,
  onSettingsChange,
  clientCode = '',
  showToast,
}) {
  const [draft, setDraft] = useState(normalizeTemplateSettings(templateSettings));
  const [saving, setSaving] = useState(false);
  const [flipPreview, setFlipPreview] = useState(false);
  const [previewTab, setPreviewTab] = useState('id'); // 'id' | 'marksheet'

  useEffect(() => {
    setDraft(normalizeTemplateSettings(templateSettings));
  }, [templateSettings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await saveSchoolTemplateSettings(draft, clientCode);
      onSettingsChange?.(res.settings);
      showToast?.(
        res.savedToDb
          ? 'School templates saved & synced to cloud!'
          : 'Templates saved for this school portal!'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 tab-content-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-accent-soft text-accent">
              <Palette size={20} />
            </span>
            Design &amp; Template Studio
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Choose signature ID Card &amp; Marksheet styles for <strong>{school.school_name || 'your school'}</strong> — applies across single &amp; bulk PDFs.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-2"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Save as School Default
        </button>
      </div>

      {/* Preview Mode Switcher */}
      <div className="inline-flex bg-surface-muted p-1 rounded-xl border border-line-subtle gap-1">
        {[
          { id: 'id', label: `ID Card Themes (${ID_CARD_TEMPLATES.length})` },
          { id: 'marksheet', label: `Marksheet Themes (${MARKSHEET_TEMPLATES.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setPreviewTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              previewTab === t.id
                ? 'bg-surface text-ink shadow-sm border border-line-subtle'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {previewTab === 'id' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {ID_CARD_TEMPLATES.map((tpl, i) => {
              const active = draft.id_card_template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, id_card_template: tpl.id })}
                  style={{ '--stagger': i }}
                  className={`stagger-item text-left rounded-2xl p-4 border transition-all kpi-card-pro ${
                    active
                      ? 'bg-surface border-accent ring-2 ring-accent/20 shadow-elevated'
                      : 'bg-surface border-line-subtle hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5">
                      {tpl.swatches.map((hex, sIdx) => (
                        <span
                          key={sIdx}
                          className="w-5 h-5 rounded-full border border-slate-300/70 shadow-xs"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    {active && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent-soft text-accent-text">
                        <CheckCircle2 size={11} /> Active
                      </span>
                    )}
                  </div>
                  <div
                    className="h-2.5 w-full rounded-full mb-2.5"
                    style={{ background: `linear-gradient(90deg, ${tpl.primary} 0%, ${tpl.accent} 100%)` }}
                  />
                  <p className="text-sm font-bold text-ink">{tpl.name}</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">{tpl.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="xl:col-span-5 editorial-panel rounded-2xl p-6 flex flex-col items-center justify-center gap-4">
            <div className="flex items-center justify-between w-full">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">Live CR80 Preview</span>
              <button
                type="button"
                onClick={() => setFlipPreview(!flipPreview)}
                className="btn-outline-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1.5"
              >
                <RefreshCw size={12} /> {flipPreview ? 'Show Front' : 'Flip to Back'}
              </button>
            </div>
            <div className="py-2 flex justify-center">
              <div className={`id-flip-scene ${flipPreview ? 'is-flipped' : ''}`}>
                <div className="id-flip-inner">
                  <div className="id-flip-face">
                    <IdCardFront
                      school={school}
                      item={SAMPLE_STUDENT}
                      type="student"
                      templateId={draft.id_card_template}
                      portalUrl={portalUrl}
                      session={draft.academic_session}
                      motto={draft.school_motto}
                      principalLabel={draft.principal_label}
                      showSlotGuide
                    />
                  </div>
                  <div className="id-flip-face id-flip-back">
                    <IdCardBack
                      school={school}
                      item={SAMPLE_STUDENT}
                      templateId={draft.id_card_template}
                      portalUrl={portalUrl}
                      session={draft.academic_session}
                    />
                  </div>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-ink-muted text-center">Exact ISO CR80 (54 × 85.6 mm) · Click &ldquo;Flip to Back&rdquo; to preview return card.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {MARKSHEET_TEMPLATES.map((tpl, i) => {
              const active = draft.marksheet_template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, marksheet_template: tpl.id })}
                  style={{ '--stagger': i }}
                  className={`stagger-item text-left rounded-2xl p-3.5 border transition-all kpi-card-pro ${
                    active
                      ? 'bg-surface border-accent ring-2 ring-accent/20 shadow-elevated'
                      : 'bg-surface border-line-subtle hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1">
                      {tpl.swatches.slice(0, 2).map((hex, sIdx) => (
                        <span key={sIdx} className="w-4 h-4 rounded-full border border-slate-300/70" style={{ backgroundColor: hex }} />
                      ))}
                    </span>
                    {active && <CheckCircle2 size={14} className="text-accent" />}
                  </div>
                  <div
                    className="h-2 rounded-full mb-2"
                    style={{ background: `linear-gradient(90deg, ${tpl.primary}, ${tpl.accent})` }}
                  />
                  <p className="text-xs font-bold text-ink">{tpl.name}</p>
                  <p className="text-[10.5px] text-ink-muted mt-0.5 leading-snug">{tpl.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="editorial-panel rounded-2xl p-4 sm:p-6 overflow-x-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3">Live Marksheet Preview (Sample Student)</p>
            <div className="min-w-[780px]">
              <MarksheetCard
                school={school}
                student={SAMPLE_STUDENT}
                subjects={SAMPLE_SUBJECTS}
                marks={SAMPLE_MARKS}
                summary={{ grandTotal: 355, maxTotal: 400, percentage: 88.75, grade: 'A+', passed: true }}
                examName="Annual Examination"
                rankText="1st"
                templateId={draft.marksheet_template}
                session={draft.academic_session}
                motto={draft.school_motto}
                showSeal={draft.show_seal}
                principalLabel={draft.principal_label}
                portalUrl={portalUrl}
              />
            </div>
          </div>
        </div>
      )}

      {/* Shared Document Branding Controls */}
      <div className="editorial-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-ink flex items-center gap-2">
          <Sparkles size={15} className="text-accent" /> Shared Document Options (ID Cards &amp; Marksheets)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Academic Session</label>
            <input
              type="text"
              value={draft.academic_session}
              onChange={(e) => setDraft({ ...draft, academic_session: e.target.value })}
              placeholder="e.g. 2026-27"
              className="input-editorial font-semibold"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Principal Signature Title</label>
            <input
              type="text"
              value={draft.principal_label}
              onChange={(e) => setDraft({ ...draft, principal_label: e.target.value })}
              placeholder="Principal / Headmaster"
              className="input-editorial"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School Motto (Footer)</label>
            <input
              type="text"
              value={draft.school_motto}
              onChange={(e) => setDraft({ ...draft, school_motto: e.target.value })}
              placeholder="Knowledge · Discipline · Excellence"
              className="input-editorial"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-5 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(draft.show_seal)}
              onChange={(e) => setDraft({ ...draft, show_seal: e.target.checked })}
              className="w-4 h-4 accent-[#0D6E5E]"
            />
            Show Official Seal Circle on Marksheets
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(draft.show_id_back)}
              onChange={(e) => setDraft({ ...draft, show_id_back: e.target.checked })}
              className="w-4 h-4 accent-[#0D6E5E]"
            />
            Include Back-Side ID Card in Previews
          </label>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 2. ACADEMIC CALENDAR & HOLIDAY PLANNER
// =========================================================================
const EVENT_TYPES = [
  { id: 'Exam', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { id: 'Holiday', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  { id: 'PTM', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { id: 'Event', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
];

export function AcademicCalendarPanel({ school = {}, showToast }) {
  const storageKey = `ims_calendar_events_${(school.client_code || 'default').toLowerCase()}`;
  const [events, setEvents] = useState([]);
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState({ title: '', event_date: '', category: 'Exam', note: '' });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setEvents(JSON.parse(raw));
      else {
        setEvents([
          { id: 'ev_1', title: 'Annual Sports Meet', event_date: '2027-01-18', category: 'Event', note: 'Main playground · 8:30 AM' },
          { id: 'ev_2', title: 'Republic Day Holiday', event_date: '2027-01-26', category: 'Holiday', note: 'Flag hoisting at 8:00 AM' },
          { id: 'ev_3', title: 'Unit Test II Begins', event_date: '2027-02-05', category: 'Exam', note: 'All active classes' },
          { id: 'ev_4', title: 'Parent-Teacher Meeting', event_date: '2027-02-20', category: 'PTM', note: '10:00 AM – 1:30 PM' },
        ]);
      }
    } catch (_) {}
  }, [storageKey]);

  const persist = (next) => {
    setEvents(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch (_) {}
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.event_date) return;
    const item = { id: `ev_${Date.now()}`, ...form, title: form.title.trim() };
    persist([...events, item].sort((a, b) => a.event_date.localeCompare(b.event_date)));
    setForm({ title: '', event_date: '', category: 'Exam', note: '' });
    showToast?.('Event added to academic calendar!');
  };

  const filtered = filter === 'All' ? events : events.filter((e) => e.category === filter);

  const daysUntil = (dateStr) => {
    if (!dateStr) return null;
    const d = new Date(`${String(dateStr).split('T')[0]}T00:00:00`);
    if (Number.isNaN(d.getTime())) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.round((d - now) / 86400000);
  };

  return (
    <div className="space-y-6 tab-content-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-accent-soft text-accent"><CalendarDays size={20} /></span>
            Academic Calendar &amp; Events
          </h1>
          <p className="text-xs text-ink-muted mt-1">Plan exams, PTMs, holidays &amp; annual programs with instant countdowns.</p>
        </div>
        <button type="button" onClick={() => window.print()} className="btn-outline-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 no-print">
          <Printer size={14} /> Print Schedule
        </button>
      </div>

      <form onSubmit={handleAdd} className="editorial-panel rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 no-print">
        <input
          type="text"
          placeholder="Event / Exam / Holiday title *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="input-editorial md:col-span-4 font-semibold"
          required
        />
        <input
          type="date"
          value={form.event_date}
          onChange={(e) => setForm({ ...form, event_date: e.target.value })}
          className="input-editorial md:col-span-2"
          required
        />
        <select
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          className="input-editorial md:col-span-2 font-semibold"
        >
          {EVENT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}
        </select>
        <input
          type="text"
          placeholder="Short note / venue"
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          className="input-editorial md:col-span-2"
        />
        <button type="submit" className="btn-primary md:col-span-2 py-2.5 text-xs inline-flex items-center justify-center gap-1.5">
          <Plus size={14} /> Add Event
        </button>
      </form>

      <div className="flex flex-wrap gap-2 no-print">
        {['All', ...EVENT_TYPES.map((t) => t.id)].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
              filter === cat ? 'bg-accent text-white border-accent shadow-sm' : 'bg-surface text-ink-secondary border-line-subtle hover:text-ink'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((ev, i) => {
          const style = EVENT_TYPES.find((t) => t.id === ev.category)?.color || EVENT_TYPES[0].color;
          const diff = daysUntil(ev.event_date);
          return (
            <div key={ev.id} style={{ '--stagger': i }} className="stagger-item editorial-card kpi-card-pro rounded-2xl p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${style}`}>{ev.category}</span>
                <button
                  type="button"
                  onClick={() => persist(events.filter((x) => x.id !== ev.id))}
                  className="text-ink-muted hover:text-rose-600 p-1 no-print"
                  title="Remove"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <div>
                <h3 className="text-base font-bold text-ink">{ev.title}</h3>
                <p className="text-xs text-ink-muted mt-1">{ev.note || 'Campus schedule'}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-line-subtle text-xs">
                <span className="font-mono font-semibold text-ink">{ev.event_date}</span>
                <span className={`font-bold ${diff === null || diff < 0 ? 'text-ink-muted' : diff <= 7 ? 'text-rose-600' : 'text-accent'}`}>
                  {diff === null ? 'Scheduled' : diff === 0 ? 'Today' : diff > 0 ? `In ${diff}d` : `${Math.abs(diff)}d ago`}
                </span>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full editorial-panel rounded-2xl p-10 text-center text-xs text-ink-muted">
            No events in this category yet. Add your first exam, PTM, or holiday above!
          </div>
        )}
      </div>
    </div>
  );
}

// =========================================================================
// 3. VISITOR & GATE PASS LOG
// =========================================================================
export function VisitorGatePassPanel({ school = {}, showToast }) {
  const storageKey = `ims_visitors_${(school.client_code || 'default').toLowerCase()}`;
  const [visitors, setVisitors] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', purpose: 'Parent Inquiry', meeting_with: 'Principal', id_proof: '' });
  const [activeSlip, setActiveSlip] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setVisitors(JSON.parse(raw));
    } catch (_) {}
  }, [storageKey]);

  const persist = (next) => {
    setVisitors(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch (_) {}
  };

  const handleLogVisitor = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const passNo = `GP-${String(Date.now()).slice(-5)}`;
    const entry = {
      id: `v_${Date.now()}`,
      pass_no: passNo,
      ...form,
      name: form.name.trim(),
      in_time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: new Date().toISOString().slice(0, 10),
      out_time: '',
      status: 'Inside',
    };
    persist([entry, ...visitors]);
    setForm({ name: '', phone: '', purpose: 'Parent Inquiry', meeting_with: 'Principal', id_proof: '' });
    setActiveSlip(entry);
    showToast?.(`Gate Pass ${passNo} issued!`);
  };

  const markOut = (id) => {
    const out = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    persist(visitors.map((v) => (v.id === id ? { ...v, out_time: out, status: 'Checked Out' } : v)));
    showToast?.('Visitor marked Checked Out.');
  };

  const insideCount = visitors.filter((v) => v.status === 'Inside').length;

  return (
    <div className="space-y-6 tab-content-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-accent-soft text-accent"><DoorOpen size={20} /></span>
            Visitor &amp; Gate Pass Log
          </h1>
          <p className="text-xs text-ink-muted mt-1">Track campus visitors safely and issue instant printable gate passes.</p>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5">
          <UserCheck size={14} /> {insideCount} Inside Campus Now
        </span>
      </div>

      <form onSubmit={handleLogVisitor} className="editorial-panel rounded-2xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3">
        <input type="text" placeholder="Visitor Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-editorial font-semibold" required />
        <input type="tel" placeholder="Mobile Number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-editorial font-mono" />
        <select value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="input-editorial">
          <option>Parent Inquiry</option>
          <option>Admission</option>
          <option>Fee Payment</option>
          <option>Official Delivery</option>
          <option>Meeting</option>
        </select>
        <input type="text" placeholder="Meeting With" value={form.meeting_with} onChange={(e) => setForm({ ...form, meeting_with: e.target.value })} className="input-editorial" />
        <input type="text" placeholder="ID / Vehicle No." value={form.id_proof} onChange={(e) => setForm({ ...form, id_proof: e.target.value })} className="input-editorial" />
        <button type="submit" className="btn-primary py-2.5 text-xs inline-flex items-center justify-center gap-1.5">
          <Plus size={14} /> Issue Pass
        </button>
      </form>

      {activeSlip && (
        <div className="keep-light editorial-panel rounded-2xl p-5 max-w-md border-2 border-[#0E1F1C] bg-white text-slate-900 modal-spring-in">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#0D6E5E]">{school.school_name || 'Campus'} · Gate Pass</p>
              <h3 className="text-lg font-mono font-black text-slate-900">{activeSlip.pass_no}</h3>
            </div>
            <div className="flex gap-1.5 no-print">
              <button type="button" onClick={() => window.print()} className="btn-primary px-3 py-1.5 text-[11px] inline-flex items-center gap-1">
                <Printer size={12} /> Print
              </button>
              <button type="button" onClick={() => setActiveSlip(null)} className="btn-outline-forest px-2.5 py-1.5 text-[11px]">Close</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <p><span className="text-slate-500">Visitor:</span> <strong>{activeSlip.name}</strong></p>
            <p><span className="text-slate-500">Phone:</span> <strong>{activeSlip.phone || '-'}</strong></p>
            <p><span className="text-slate-500">Purpose:</span> <strong>{activeSlip.purpose}</strong></p>
            <p><span className="text-slate-500">Meet:</span> <strong>{activeSlip.meeting_with}</strong></p>
            <p><span className="text-slate-500">In Time:</span> <strong className="font-mono">{activeSlip.in_time}</strong></p>
            <p><span className="text-slate-500">Date:</span> <strong className="font-mono">{activeSlip.date}</strong></p>
          </div>
        </div>
      )}

      <div className="editorial-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-muted text-ink-secondary uppercase text-[10.5px] tracking-wider border-b border-line-subtle">
              <tr>
                <th className="p-3.5">Pass #</th>
                <th className="p-3.5">Visitor</th>
                <th className="p-3.5">Purpose</th>
                <th className="p-3.5">Meeting</th>
                <th className="p-3.5">In / Out</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {visitors.map((v) => (
                <tr key={v.id} className="hover:bg-surface-muted/60 transition">
                  <td className="p-3.5 font-mono font-bold text-accent">{v.pass_no}</td>
                  <td className="p-3.5">
                    <p className="font-semibold text-ink">{v.name}</p>
                    <p className="text-[10.5px] text-ink-muted font-mono">{v.phone || 'No phone'}</p>
                  </td>
                  <td className="p-3.5 text-ink-secondary">{v.purpose}</td>
                  <td className="p-3.5 text-ink">{v.meeting_with}</td>
                  <td className="p-3.5 font-mono text-[11px]">{v.in_time} → {v.out_time || 'Active'}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      v.status === 'Inside' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-surface-muted text-ink-muted'
                    }`}>
                      {v.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                    <button type="button" onClick={() => setActiveSlip(v)} className="btn-outline-forest px-2.5 py-1 text-[10.5px]">Slip</button>
                    {v.status === 'Inside' && (
                      <button type="button" onClick={() => markOut(v.id)} className="btn-primary px-2.5 py-1 text-[10.5px]">Check Out</button>
                    )}
                  </td>
                </tr>
              ))}
              {visitors.length === 0 && (
                <tr><td colSpan={7} className="p-8 text-center text-ink-muted">No visitors logged yet today.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 4. LIBRARY CATALOG & ISSUE/RETURN TRACKER
// =========================================================================
export function LibraryManagerPanel({ school = {}, students = [], showToast }) {
  const booksKey = `ims_library_books_${(school.client_code || 'default').toLowerCase()}`;
  const issuesKey = `ims_library_issues_${(school.client_code || 'default').toLowerCase()}`;
  const [books, setBooks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [q, setQ] = useState('');
  const [bookForm, setBookForm] = useState({ title: '', author: '', code: '', copies: 1 });
  const [issueForm, setIssueForm] = useState({ book_id: '', student_name: '', due_date: '' });

  useEffect(() => {
    try {
      const b = localStorage.getItem(booksKey);
      const iss = localStorage.getItem(issuesKey);
      if (b) setBooks(JSON.parse(b));
      else {
        setBooks([
          { id: 'bk_1', title: 'NCERT Mathematics Class 10', author: 'NCERT', code: 'LIB-101', copies: 8 },
          { id: 'bk_2', title: 'Oxford Advanced Dictionary', author: 'Oxford', code: 'LIB-102', copies: 4 },
        ]);
      }
      if (iss) setIssues(JSON.parse(iss));
    } catch (_) {}
  }, [booksKey, issuesKey]);

  const saveBooks = (next) => { setBooks(next); try { localStorage.setItem(booksKey, JSON.stringify(next)); } catch (_) {} };
  const saveIssues = (next) => { setIssues(next); try { localStorage.setItem(issuesKey, JSON.stringify(next)); } catch (_) {} };

  const addBook = (e) => {
    e.preventDefault();
    if (!bookForm.title.trim()) return;
    saveBooks([{ id: `bk_${Date.now()}`, ...bookForm, title: bookForm.title.trim(), copies: Number(bookForm.copies) || 1 }, ...books]);
    setBookForm({ title: '', author: '', code: '', copies: 1 });
    showToast?.('Book added to catalog!');
  };

  const issueBook = (e) => {
    e.preventDefault();
    const book = books.find((b) => b.id === issueForm.book_id);
    if (!book || !issueForm.student_name.trim()) return;
    const due = issueForm.due_date || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    saveIssues([{
      id: `iss_${Date.now()}`,
      book_id: book.id,
      book_title: book.title,
      student_name: issueForm.student_name.trim(),
      issued_at: new Date().toISOString().slice(0, 10),
      due_date: due,
      returned: false,
    }, ...issues]);
    setIssueForm({ book_id: '', student_name: '', due_date: '' });
    showToast?.(`Issued "${book.title}"!`);
  };

  const returnBook = (id) => {
    saveIssues(issues.map((i) => (i.id === id ? { ...i, returned: true, returned_at: new Date().toISOString().slice(0, 10) } : i)));
    showToast?.('Book marked returned!');
  };

  const today = new Date().toISOString().slice(0, 10);
  const filteredBooks = books.filter((b) => !q.trim() || `${b.title} ${b.author} ${b.code}`.toLowerCase().includes(q.toLowerCase()));
  const activeIssues = issues.filter((i) => !i.returned);

  return (
    <div className="space-y-6 tab-content-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-accent-soft text-accent"><BookOpen size={20} /></span>
            Library Catalog &amp; Circulation
          </h1>
          <p className="text-xs text-ink-muted mt-1">Manage books, issue to students, and monitor overdue returns.</p>
        </div>
        <div className="flex gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-full bg-surface border border-line-subtle text-ink">{books.length} Titles</span>
          <span className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800">{activeIssues.length} Issued Out</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={addBook} className="editorial-panel rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-ink flex items-center gap-1.5"><BookMarked size={15} className="text-accent" /> Add New Book</h3>
          <div className="grid grid-cols-2 gap-2.5">
            <input type="text" placeholder="Book Title *" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} className="input-editorial col-span-2 font-semibold" required />
            <input type="text" placeholder="Author / Publisher" value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} className="input-editorial" />
            <div className="flex gap-2">
              <input type="text" placeholder="Code" value={bookForm.code} onChange={(e) => setBookForm({ ...bookForm, code: e.target.value })} className="input-editorial font-mono flex-1" />
              <input type="number" min="1" placeholder="Qty" value={bookForm.copies} onChange={(e) => setBookForm({ ...bookForm, copies: e.target.value })} className="input-editorial w-16 text-center" />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full py-2.5 text-xs inline-flex items-center justify-center gap-1.5">
            <Plus size={14} /> Add to Library
          </button>
        </form>

        <form onSubmit={issueBook} className="editorial-panel rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-ink flex items-center gap-1.5"><ArrowRightLeft size={15} className="text-accent" /> Issue Book to Student</h3>
          <select value={issueForm.book_id} onChange={(e) => setIssueForm({ ...issueForm, book_id: e.target.value })} className="input-editorial font-semibold" required>
            <option value="">Select Book...</option>
            {books.map((b) => <option key={b.id} value={b.id}>{b.title} ({b.code || 'No code'})</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              list="ims-lib-students"
              placeholder="Student Name *"
              value={issueForm.student_name}
              onChange={(e) => setIssueForm({ ...issueForm, student_name: e.target.value })}
              className="input-editorial"
              required
            />
            <datalist id="ims-lib-students">
              {students.slice(0, 120).map((s) => <option key={s.id} value={`${s.name} (${s.student_class})`} />)}
            </datalist>
            <input type="date" value={issueForm.due_date} onChange={(e) => setIssueForm({ ...issueForm, due_date: e.target.value })} className="input-editorial" />
          </div>
          <button type="submit" className="btn-forest w-full py-2.5 text-xs inline-flex items-center justify-center gap-1.5">
            <ArrowRightLeft size={14} /> Confirm Issue
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="editorial-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">Book Catalog</h3>
            <div className="relative w-44">
              <Search size={13} className="absolute left-2.5 top-2 text-ink-muted" />
              <input type="text" placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} className="input-editorial pl-8 py-1.5 text-[11px]" />
            </div>
          </div>
          <div className="divide-y divide-line-subtle max-h-72 overflow-y-auto">
            {filteredBooks.map((b) => {
              const out = activeIssues.filter((i) => i.book_id === b.id).length;
              const avail = Math.max(0, Number(b.copies || 1) - out);
              return (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-ink truncate">{b.title}</p>
                    <p className="text-[10.5px] text-ink-muted">{b.author || 'Unknown'} {b.code ? `· ${b.code}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${avail > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {avail}/{b.copies} avail
                    </span>
                    <button type="button" onClick={() => saveBooks(books.filter((x) => x.id !== b.id))} className="text-ink-muted hover:text-rose-600">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredBooks.length === 0 && (
              <p className="py-6 text-center text-xs text-ink-muted">No books match your search.</p>
            )}
          </div>
        </div>

        <div className="editorial-panel rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-ink">Active Issued Books ({activeIssues.length})</h3>
          <div className="divide-y divide-line-subtle max-h-72 overflow-y-auto">
            {activeIssues.map((iss) => {
              const overdue = iss.due_date && iss.due_date < today;
              return (
                <div key={iss.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-ink truncate">{iss.book_title}</p>
                    <p className="text-[10.5px] text-ink-muted flex items-center gap-1.5">
                      <span>{iss.student_name}</span>
                      <span className={overdue ? 'text-rose-600 font-bold' : ''}>
                        {overdue ? '· OVERDUE' : `· Due ${iss.due_date}`}
                      </span>
                    </p>
                  </div>
                  <button type="button" onClick={() => returnBook(iss.id)} className="btn-outline-forest px-2.5 py-1 text-[10.5px] inline-flex items-center gap-1 shrink-0">
                    <RotateCcw size={11} /> Return
                  </button>
                </div>
              );
            })}
            {activeIssues.length === 0 && (
              <p className="py-6 text-center text-xs text-ink-muted">No books currently issued out.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 5. DASHBOARD UPCOMING BIRTHDAYS WIDGET (1-Tap WhatsApp Wish)
// =========================================================================
export function BirthdaysWidget({ students = [], schoolName = 'Our School' }) {
  const upcoming = useMemo(() => {
    const now = new Date();
    const list = [];
    students.forEach((s) => {
      if (!s.dob || (s.status && String(s.status).toLowerCase() !== 'active')) return;
      const dateOnly = String(s.dob).split('T')[0].trim();
      const parts = dateOnly.split('-');
      if (parts.length !== 3) return;
      const mo = Number(parts[1]) - 1;
      const rawDay = Number(parts[2]);
      if (!Number.isInteger(mo) || !Number.isInteger(rawDay) || mo < 0 || mo > 11 || rawDay < 1 || rawDay > 31) return;
      const year = now.getFullYear();
      const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      const dayForYear = (y) => (mo === 1 && rawDay === 29 && !isLeap(y) ? 28 : rawDay);
      let next = new Date(year, mo, dayForYear(year));
      const todayStart = new Date(year, now.getMonth(), now.getDate());
      if (next < todayStart) next = new Date(year + 1, mo, dayForYear(year + 1));
      const diff = Math.round((next - todayStart) / 86400000);
      if (diff >= 0 && diff <= 7) list.push({ ...s, daysLeft: diff });
    });
    return list.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 4);
  }, [students]);

  if (upcoming.length === 0) return null;

  return (
    <div className="editorial-panel rounded-2xl p-5 stagger-item">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-ink flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200"><Cake size={15} /></span>
          Upcoming Birthdays (Next 7 Days)
        </h3>
        <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-text">{upcoming.length}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {upcoming.map((s) => {
          const clean = String(s.phone || '').replace(/\D/g, '');
          const waPhone = clean.length === 10 ? `91${clean}` : clean;
          const msg = `Happy Birthday ${s.name}! Wishing you joy, health & bright success from ${schoolName}.`;
          return (
            <div key={s.id} className="rounded-xl bg-surface-muted border border-line-subtle p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink truncate">{s.name}</p>
                <p className="text-[10.5px] text-ink-muted">{s.student_class} · <strong className={s.daysLeft === 0 ? 'text-rose-600' : 'text-accent'}>{s.daysLeft === 0 ? 'Today!' : `In ${s.daysLeft}d`}</strong></p>
              </div>
              {waPhone && (
                <a
                  href={`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0 transition"
                  title="Send Birthday Wish on WhatsApp"
                >
                  <MessageCircle size={13} />
                </a>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
