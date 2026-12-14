import React from 'react';

export type Severity = 'Low' | 'Medium' | 'High' | string;

const SEVERITY_CONFIG: Record<string, { label: string; badge: string }> = {
  Low: {
    label: 'Low',
    badge: 'bg-[#62DE3A] text-black',
  },
  Medium: {
    label: 'Medium',
    badge: 'bg-[#FFA332] text-black',
  },
  High: {
    label: 'High',
    badge: 'bg-[#FF5F64] text-black',
  },
  'Tier 1': {
    label: 'Tier 1',
    badge: 'bg-[#FF5F64] text-black',
  },
  'Tier 2': {
    label: 'Tier 2',
    badge: 'bg-[#FFA332] text-black',
  },
  'Tier 3': {
    label: 'Tier 3',
    badge: 'bg-[#FACC15] text-black',
  },
  'Tier 4': {
    label: 'Tier 4',
    badge: 'bg-[#62DE3A] text-black',
  },
};

export default function SeverityBadge({ severity }: { severity?: string | null }) {
  if (!severity || severity === '—') {
    return <span className="text-[#64748B] text-xs font-mono">—</span>;
  }

  // Normalize case (e.g., 'low', 'LOW', 'Low', 'tier 1' -> 'Tier 1')
  const trimmed = severity.trim();
  const tierMatch = trimmed.match(/^tier\s*([1-4])$/i);
  const key = tierMatch
    ? `Tier ${tierMatch[1]}`
    : trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
  const config = SEVERITY_CONFIG[key] || {
    label: severity,
    badge: 'bg-[#94A3B8] text-black',
  };

  return (
    <span
      className={`inline-flex items-center justify-center px-3 py-1 rounded-md text-xs font-semibold font-sans ${config.badge}`}
    >
      {config.label}
    </span>
  );
}
