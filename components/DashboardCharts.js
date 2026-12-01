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

const BAR_COLORS = [
  '#6366f1', '#3b82f6', '#06b6d4', '#10b981',
  '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6',
];

export default function DashboardCharts({
  classData = [],
  totalCollected = 0,
  totalPending = 0,
  isTeacher = false,
}) {
  const totalFeePool = totalCollected + totalPending;
  const collectionPct = totalFeePool > 0 ? Math.round((totalCollected / totalFeePool) * 100) : 100;

  return (
    <div className={`grid grid-cols-1 ${isTeacher ? '' : 'lg:grid-cols-12'} gap-6`}>
      {/* Class-wise Enrollment Bar Chart */}
      <div className={`${isTeacher ? 'col-span-1' : 'lg:col-span-8'} glass-panel rounded-2xl p-6`}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <BarChart3 size={18} className="text-indigo-400" />
              Class-wise Student Strength
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Active student distribution across classes</p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
            {classData.length} Active Classes
          </span>
        </div>

        {classData.length > 0 ? (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#ffffff',
                    boxShadow: '0 12px 28px -6px rgba(0, 0, 0, 0.65)',
                    padding: '10px 14px',
                  }}
                  labelStyle={{
                    color: '#f8fafc',
                    fontWeight: 700,
                    marginBottom: '4px',
                  }}
                  itemStyle={{
                    color: '#ffffff',
                    fontWeight: 600,
                  }}
                />
                <Bar dataKey="count" name="Students" radius={[8, 8, 0, 0]} maxBarSize={42}>
                  {classData.map((_, idx) => (
                    <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-52 flex items-center justify-center text-xs text-slate-500 border border-dashed border-white/10 rounded-xl">
            No active student data to visualize yet.
          </div>
        )}
      </div>

      {/* Fee Collection Progress Card (Admin only) */}
      {!isTeacher && (
        <div className="lg:col-span-4 glass-panel rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp size={18} className="text-emerald-400" />
              Fee Collection Health
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Collected revenue vs pending dues</p>
          </div>

          <div className="my-6 flex flex-col items-center">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke="rgba(255,255,255,0.07)"
                  strokeWidth="12"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke="url(#feeGrad)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${(collectionPct / 100) * 314.16} 314.16`}
                />
                <defs>
                  <linearGradient id="feeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#06b6d4" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-extrabold text-white tabular-nums">{collectionPct}%</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Collected</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-white/[0.08] text-xs">
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                Collected Revenue
              </span>
              <span className="font-bold text-emerald-400 tabular-nums">₹{totalCollected.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400"></span>
                Pending Arrears
              </span>
              <span className="font-bold text-rose-400 tabular-nums">₹{totalPending.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
