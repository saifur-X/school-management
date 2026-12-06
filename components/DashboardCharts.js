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
import { BarChart3, TrendingUp } from 'lucide-react';
import { useTheme } from './ThemeToggle';
import AnimatedCounter from './AnimatedCounter';

// Editorial Forest Green + Hot Pink Accent Palette (Light & Dark variants)
const LIGHT_BAR_COLORS = [
  '#0F172A', '#1E293B', '#2563EB', '#334155',
  '#0F172A', '#475569', '#60A5FA', '#1E293B',
];
const DARK_BAR_COLORS = [
  '#34D399', '#10B981', '#2563EB', '#2DD4BF',
  '#6EE7B7', '#059669', '#60A5FA', '#34D399',
];

export default function DashboardCharts({
  classData = [],
  totalCollected = 0,
  totalPending = 0,
  isTeacher = false,
}) {
  const { isDark } = useTheme();
  const barColors = isDark ? DARK_BAR_COLORS : LIGHT_BAR_COLORS;
  const totalFeePool = totalCollected + totalPending;
  const collectionPct = totalFeePool > 0 ? Math.round((totalCollected / totalFeePool) * 100) : 100;

  return (
    <div className={`grid grid-cols-1 ${isTeacher ? '' : 'lg:grid-cols-12'} gap-6`}>
      {/* Class-wise Enrollment Bar Chart (Butter Cream card) */}
      <div
        className={`${isTeacher ? 'col-span-1' : 'lg:col-span-8'} editorial-panel rounded-3xl p-6 stagger-item`}
        style={{ '--stagger': 6 }}
      >
        <div className="flex items-center justify-between mb-5 gap-3">
          <div>
            <h3 className="text-lg font-sans tracking-tight font-bold text-[#0F172A] flex items-center gap-2">
              <BarChart3 size={18} className="text-[#2563EB]" />
              Class-wise Student Strength
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">Active student distribution across classes</p>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#2563EB]/30 shrink-0">
            <AnimatedCounter value={classData.length} duration={800} /> Active Classes
          </span>
        </div>

        {classData.length > 0 ? (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(246, 239, 226, 0.1)" : "rgba(15, 23, 42, 0.1)"} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: isDark ? '#A8C0B5' : '#475569', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: isDark ? 'rgba(246, 239, 226, 0.15)' : 'rgba(15, 23, 42, 0.15)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: isDark ? '#A8C0B5' : '#475569', fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(246, 239, 226, 0.06)' : 'rgba(15, 23, 42, 0.05)' }}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(37, 99, 235, 0.45)',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: '#FFFFFF',
                    boxShadow: '0 14px 28px -8px rgba(15, 23, 42, 0.45)',
                    padding: '10px 14px',
                  }}
                  labelStyle={{
                    color: '#F4F7FB',
                    fontWeight: 700,
                    marginBottom: '4px',
                  }}
                  itemStyle={{
                    color: '#FFFFFF',
                    fontWeight: 600,
                  }}
                />
                <Bar dataKey="count" name="Students" radius={[10, 10, 0, 0]} maxBarSize={42}>
                  {classData.map((_, idx) => (
                    <Cell key={idx} fill={barColors[idx % barColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-52 flex flex-col items-center justify-center gap-3 text-center px-4 text-xs text-[#64748B] border border-dashed border-[#0F172A]/20 rounded-2xl bg-[#F8FAFC] empty-breathe-box">
            <div className="w-12 h-12 rounded-2xl bg-[#EDF2F7] text-[#2563EB] flex items-center justify-center shadow-sm empty-float-icon">
              <BarChart3 size={22} />
            </div>
            <div>
              <p className="font-semibold text-[#475569]">No active student data to visualize yet.</p>
              <p className="text-[11px] text-[#64748B] mt-0.5">Add students to see class-wise strength live.</p>
            </div>
          </div>
        )}
      </div>

      {/* Fee Collection Progress Card (30% Forest Green Feature Card) */}
      {!isTeacher && (
        <div
          className="lg:col-span-4 forest-panel rounded-3xl p-6 flex flex-col justify-between relative overflow-hidden stagger-item"
          style={{ '--stagger': 7 }}
        >
          {/* Subtle decorative sparkle */}
          <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#2563EB]/20 blur-2xl pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-sans tracking-tight font-bold text-[#F4F7FB] flex items-center gap-2">
                <TrendingUp size={18} className="text-[#2563EB]" />
                Fee Collection
              </h3>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#2563EB] text-white">
                Live
              </span>
            </div>
            <p className="text-xs text-[#F4F7FB]/70 mt-0.5">Collected revenue vs pending dues</p>
          </div>

          <div className="my-5 flex flex-col items-center relative z-10">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke="rgba(246, 239, 226, 0.14)"
                  strokeWidth="12"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke="url(#pinkFeeGrad)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  className="progress-ring-circle"
                  strokeDasharray={`${(collectionPct / 100) * 314.16} 314.16`}
                />
                <defs>
                  <linearGradient id="pinkFeeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#2563EB" />
                    <stop offset="100%" stopColor="#F4F7FB" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-sans tracking-tight font-extrabold text-[#FFFFFF] tabular-nums">
                  <AnimatedCounter value={collectionPct} suffix="%" duration={800} formatIndian={false} />
                </span>
                <span className="text-[10px] uppercase tracking-widest text-[#F4F7FB]/70 font-semibold">Collected</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#F4F7FB]/15 text-xs relative z-10">
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-[#F4F7FB]/80">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]"></span>
                Collected Revenue
              </span>
              <span className="font-bold text-[#FFFFFF] tabular-nums">
                <AnimatedCounter value={totalCollected} prefix="₹" duration={800} />
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-[#F4F7FB]/80">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F4F7FB]/50"></span>
                Pending Arrears
              </span>
              <span className="font-bold text-[#93C5FD] tabular-nums">
                <AnimatedCounter value={totalPending} prefix="₹" duration={800} />
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
