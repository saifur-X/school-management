'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { BarChart3, TrendingUp, ArrowUpRight } from 'lucide-react';
import { useTheme } from './ThemeToggle';
import AnimatedCounter from './AnimatedCounter';

const LIGHT_BAR_COLORS = [
  '#0D6E5E', '#1E8272', '#359686', '#56AA9B',
  '#0D6E5E', '#1E8272', '#359686', '#56AA9B',
];
const DARK_BAR_COLORS = [
  '#14B8A6', '#2DD4BF', '#0D9488', '#5EEAD4',
  '#14B8A6', '#2DD4BF', '#0D9488', '#5EEAD4',
];

export default function DashboardCharts({
  classData = [],
  totalCollected = 0,
  totalPending = 0,
  isTeacher = false,
  onSelectClass = null,
  onSelectCollected = null,
  onSelectPending = null,
}) {
  const { isDark } = useTheme();
  const barColors = isDark ? DARK_BAR_COLORS : LIGHT_BAR_COLORS;
  const totalFeePool = totalCollected + totalPending;
  const collectionPct = totalFeePool > 0 ? Math.round((totalCollected / totalFeePool) * 100) : 100;
  const circumference = 2 * Math.PI * 48;

  return (
    <div className={`grid grid-cols-1 ${isTeacher ? '' : 'lg:grid-cols-12'} gap-5`}>
      <div
        className={`${isTeacher ? 'col-span-1' : 'lg:col-span-8'} editorial-panel rounded-2xl p-6 stagger-item`}
        style={{ '--stagger': 5 }}
      >
        <div className="flex items-start justify-between mb-5 gap-3">
          <div>
            <h3 className="text-[15px] font-bold tracking-tight text-ink flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-accent-soft text-accent-text">
                <BarChart3 size={15} />
              </span>
              Class Enrollment
            </h3>
            <p className="text-xs text-ink-muted mt-1">
              {onSelectClass ? 'Select a class bar to filter the Students directory' : 'Active student distribution across classes'}
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-surface-muted text-ink-secondary border border-line-subtle shrink-0 tnum">
            <AnimatedCounter value={classData.length} duration={600} /> {classData.length === 1 ? 'Class' : 'Classes'}
          </span>
        </div>

        {classData.length > 0 ? (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? 'rgba(226,232,240,0.07)' : 'rgba(15,23,42,0.06)'}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11, fontWeight: 500 }}
                  axisLine={{ stroke: isDark ? 'rgba(226,232,240,0.1)' : 'rgba(15,23,42,0.1)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(45,212,191,0.06)' : 'rgba(13,110,94,0.06)' }}
                  contentStyle={{
                    backgroundColor: '#0E1F1C',
                    border: '1px solid rgba(45, 212, 191, 0.3)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                    padding: '8px 12px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
                  }}
                  labelStyle={{ color: '#F8FAFC', fontWeight: 600, marginBottom: '2px' }}
                  itemStyle={{ color: '#5EEAD4', fontWeight: 600 }}
                />
                <Bar
                  dataKey="count"
                  name="Students"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                  style={{ cursor: onSelectClass ? 'pointer' : 'default' }}
                  onClick={(entry) => {
                    if (onSelectClass && entry?.name) onSelectClass(entry.name);
                  }}
                >
                  {classData.map((entry, idx) => (
                    <Cell key={entry.name || idx} fill={barColors[idx % barColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-52 flex flex-col items-center justify-center gap-2 text-center px-4 text-xs text-ink-muted border border-dashed border-line-strong rounded-xl bg-surface-muted">
            <BarChart3 size={20} className="text-accent" />
            <p className="font-medium text-ink-secondary">No active student enrollment yet.</p>
          </div>
        )}
      </div>

      {!isTeacher && (
        <div
          className="lg:col-span-4 forest-panel rounded-2xl p-6 flex flex-col justify-between stagger-item"
          style={{ '--stagger': 6 }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-bold tracking-tight text-white flex items-center gap-2">
                <TrendingUp size={16} className="text-teal-300" />
                Fee Collection
              </h3>
              <p className="text-xs text-slate-300/70 mt-1">Real-time collection ratio</p>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/10 text-teal-200">
              Live
            </span>
          </div>

          <div className="my-5 flex flex-col items-center">
            <button
              type="button"
              onClick={() => onSelectCollected && onSelectCollected()}
              className="relative w-32 h-32 flex items-center justify-center rounded-full hover:opacity-95 transition focus:outline-none focus:ring-2 focus:ring-teal-400/50"
            >
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="none"
                  stroke="#2DD4BF"
                  strokeWidth="10"
                  strokeLinecap="round"
                  className="progress-ring-circle"
                  strokeDasharray={`${(Math.min(100, Math.max(0, collectionPct)) / 100) * circumference} ${circumference}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-white tnum">
                  <AnimatedCounter value={collectionPct} suffix="%" duration={650} formatIndian={false} />
                </span>
                <span className="text-[10px] uppercase tracking-wider text-slate-300/70 font-semibold">Collected</span>
              </div>
            </button>
          </div>

          <div className="space-y-1.5 pt-3.5 border-t border-white/10 text-xs">
            <button
              type="button"
              onClick={() => onSelectCollected && onSelectCollected()}
              className="w-full flex justify-between items-center rounded-xl px-3 py-2 bg-white/[0.04] hover:bg-white/10 transition group"
            >
              <span className="flex items-center gap-2 text-slate-200 font-medium">
                <span className="w-2 h-2 rounded-full bg-teal-400" />
                Collected
              </span>
              <span className="font-bold text-white tnum flex items-center gap-1">
                <AnimatedCounter value={totalCollected} prefix="₹" duration={650} />
                <ArrowUpRight size={12} className="text-teal-300 opacity-70 group-hover:opacity-100" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectPending && onSelectPending()}
              className="w-full flex justify-between items-center rounded-xl px-3 py-2 bg-white/[0.04] hover:bg-white/10 transition group"
            >
              <span className="flex items-center gap-2 text-slate-200 font-medium">
                <span className="w-2 h-2 rounded-full bg-rose-300" />
                Pending Dues
              </span>
              <span className="font-bold text-rose-300 tnum flex items-center gap-1">
                <AnimatedCounter value={totalPending} prefix="₹" duration={650} />
                <ArrowUpRight size={12} className="opacity-70 group-hover:opacity-100" />
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
