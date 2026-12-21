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

const LIGHT_BAR_COLORS = [
  '#0F6B5D', '#3E6058', '#6D8A82', '#94ABA4',
  '#0F6B5D', '#3E6058', '#6D8A82', '#94ABA4',
];
const DARK_BAR_COLORS = [
  '#1FA892', '#3F6E65', '#5C827A', '#7A9993',
  '#1FA892', '#3F6E65', '#5C827A', '#7A9993',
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

  return (
    <div className={`grid grid-cols-1 ${isTeacher ? '' : 'lg:grid-cols-12'} gap-5`}>
      <div
        className={`${isTeacher ? 'col-span-1' : 'lg:col-span-8'} editorial-panel rounded-2xl p-6 stagger-item`}
        style={{ '--stagger': 6 }}
      >
        <div className="flex items-center justify-between mb-5 gap-3">
          <div>
            <h3 className="text-base font-sans tracking-tight font-bold text-[#141413] flex items-center gap-2">
              <BarChart3 size={17} className="text-[#0F6B5D]" />
              Class enrollment
            </h3>
            <p className="text-xs text-[#8A887E] mt-0.5">
              {onSelectClass ? 'Click any bar to open filtered Students list' : 'Active student distribution across classes'}
            </p>
          </div>
          <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-[#E6F3F0] text-[#0B4F45] border border-[#0F6B5D]/20 shrink-0 tnum">
            <AnimatedCounter value={classData.length} duration={700} /> Classes
          </span>
        </div>

        {classData.length > 0 ? (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,36,32,0.08)'} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: isDark ? '#A3A39B' : '#57564F', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(22,36,32,0.12)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: isDark ? '#A3A39B' : '#57564F', fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,107,93,0.06)' }}
                  contentStyle={{
                    backgroundColor: '#162420',
                    border: '1px solid rgba(45, 212, 191, 0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#FFFFFF',
                    padding: '8px 12px',
                  }}
                  labelStyle={{ color: '#F6F6F3', fontWeight: 700, marginBottom: '2px' }}
                  itemStyle={{ color: '#5EEAD4', fontWeight: 600 }}
                />
                <Bar
                  dataKey="count"
                  name="Students"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                  style={{ cursor: onSelectClass ? 'pointer' : 'default' }}
                  onClick={(entry) => {
                    if (onSelectClass && entry?.name) onSelectClass(entry.name);
                  }}
                >
                  {classData.map((_, idx) => (
                    <Cell key={idx} fill={barColors[idx % barColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-48 flex flex-col items-center justify-center gap-2 text-center px-4 text-xs text-[#8A887E] border border-dashed border-[#162420]/15 rounded-2xl bg-[#F1F1EC]">
            <BarChart3 size={20} className="text-[#0F6B5D]" />
            <p className="font-semibold text-[#57564F]">No active student data yet.</p>
          </div>
        )}
      </div>

      {!isTeacher && (
        <div
          className="lg:col-span-4 forest-panel rounded-2xl p-6 flex flex-col justify-between stagger-item"
          style={{ '--stagger': 7 }}
        >
          <div>
            <h3 className="text-base font-sans tracking-tight font-bold text-[#F6F6F3] flex items-center gap-2">
              <TrendingUp size={17} className="text-[#5EEAD4]" />
              Collection breakdown
            </h3>
            <p className="text-xs text-[#F6F6F3]/65 mt-0.5">Click values to drill down</p>
          </div>

          <div className="my-4 flex flex-col items-center">
            <button
              type="button"
              onClick={() => onSelectCollected && onSelectCollected()}
              className="relative w-32 h-32 flex items-center justify-center rounded-full hover:opacity-90 transition"
            >
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke="#2DD4BF"
                  strokeWidth="10"
                  strokeLinecap="round"
                  className="progress-ring-circle"
                  strokeDasharray={`${(collectionPct / 100) * 314.16} 314.16`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-[#FFFFFF] tnum">
                  <AnimatedCounter value={collectionPct} suffix="%" duration={700} formatIndian={false} />
                </span>
                <span className="text-[10px] uppercase tracking-wider text-[#F6F6F3]/65 font-semibold">Paid</span>
              </div>
            </button>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#F6F6F3]/15 text-xs">
            <button
              type="button"
              onClick={() => onSelectCollected && onSelectCollected()}
              className="w-full flex justify-between items-center rounded-lg px-2 py-1.5 hover:bg-white/10 transition"
            >
              <span className="flex items-center gap-2 text-[#F6F6F3]/80">
                <span className="w-2 h-2 rounded-sm bg-[#2DD4BF]" />
                Collected
              </span>
              <span className="font-bold text-[#FFFFFF] tnum">
                <AnimatedCounter value={totalCollected} prefix="₹" duration={700} />
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectPending && onSelectPending()}
              className="w-full flex justify-between items-center rounded-lg px-2 py-1.5 hover:bg-white/10 transition"
            >
              <span className="flex items-center gap-2 text-[#F6F6F3]/80">
                <span className="w-2 h-2 rounded-sm bg-[#FDA4AF]" />
                Pending →
              </span>
              <span className="font-bold text-[#FDA4AF] tnum">
                <AnimatedCounter value={totalPending} prefix="₹" duration={700} />
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
