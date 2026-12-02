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
  '#16382B', '#23523F', '#FF3EA5', '#2D6A52',
  '#16382B', '#3E7B62', '#FF63B6', '#1F4A39',
];
const DARK_BAR_COLORS = [
  '#34D399', '#10B981', '#FF3EA5', '#2DD4BF',
  '#6EE7B7', '#059669', '#FF63B6', '#34D399',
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
            <h3 className="text-lg font-serif font-bold text-[#16382B] flex items-center gap-2">
              <BarChart3 size={18} className="text-[#FF3EA5]" />
              Class-wise Student Strength
            </h3>
            <p className="text-xs text-[#486357] mt-0.5">Active student distribution across classes</p>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#FFE4F2] text-[#C81B78] border border-[#FF3EA5]/30 shrink-0">
            <AnimatedCounter value={classData.length} duration={800} /> Active Classes
          </span>
        </div>

        {classData.length > 0 ? (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(246, 239, 226, 0.1)" : "rgba(22, 56, 43, 0.1)"} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: isDark ? '#A8C0B5' : '#486357', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: isDark ? 'rgba(246, 239, 226, 0.15)' : 'rgba(22, 56, 43, 0.15)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: isDark ? '#A8C0B5' : '#486357', fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(246, 239, 226, 0.06)' : 'rgba(22, 56, 43, 0.05)' }}
                  contentStyle={{
                    backgroundColor: '#16382B',
                    border: '1px solid rgba(255, 62, 165, 0.45)',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: '#FFFDF8',
                    boxShadow: '0 14px 28px -8px rgba(22, 56, 43, 0.45)',
                    padding: '10px 14px',
                  }}
                  labelStyle={{
                    color: '#F6EFE2',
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
          <div className="h-52 flex flex-col items-center justify-center gap-3 text-center px-4 text-xs text-[#647F73] border border-dashed border-[#16382B]/20 rounded-2xl bg-[#FAF5EA] empty-breathe-box">
            <div className="w-12 h-12 rounded-2xl bg-[#EFE6D5] text-[#FF3EA5] flex items-center justify-center shadow-sm empty-float-icon">
              <BarChart3 size={22} />
            </div>
            <div>
              <p className="font-semibold text-[#486357]">No active student data to visualize yet.</p>
              <p className="text-[11px] text-[#647F73] mt-0.5">Add students to see class-wise strength live.</p>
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
          <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#FF3EA5]/20 blur-2xl pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-serif font-bold text-[#F6EFE2] flex items-center gap-2">
                <TrendingUp size={18} className="text-[#FF3EA5]" />
                Fee Collection
              </h3>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FF3EA5] text-white">
                Live
              </span>
            </div>
            <p className="text-xs text-[#F6EFE2]/70 mt-0.5">Collected revenue vs pending dues</p>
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
                    <stop offset="0%" stopColor="#FF3EA5" />
                    <stop offset="100%" stopColor="#F6EFE2" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-serif font-extrabold text-[#FFFDF8] tabular-nums">
                  <AnimatedCounter value={collectionPct} suffix="%" duration={800} formatIndian={false} />
                </span>
                <span className="text-[10px] uppercase tracking-widest text-[#F6EFE2]/70 font-semibold">Collected</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#F6EFE2]/15 text-xs relative z-10">
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-[#F6EFE2]/80">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF3EA5]"></span>
                Collected Revenue
              </span>
              <span className="font-bold text-[#FFFDF8] tabular-nums">
                <AnimatedCounter value={totalCollected} prefix="₹" duration={800} />
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-[#F6EFE2]/80">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F6EFE2]/50"></span>
                Pending Arrears
              </span>
              <span className="font-bold text-[#FF8DC7] tabular-nums">
                <AnimatedCounter value={totalPending} prefix="₹" duration={800} />
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
