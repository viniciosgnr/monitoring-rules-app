'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import EquipmentBadge from '@/components/ui/EquipmentBadge';
import StatusBadge from '@/components/ui/StatusBadge';
import KpiCard from '@/components/ui/KpiCard';
import ColumnFilterDropdown from '@/components/ui/ColumnFilterDropdown';
import EventDetailsModal from '@/components/alert-review/EventDetailsModal';
import RejectEventModal from '@/components/alert-review/RejectEventModal';
import GroupAlertsModal from '@/components/alert-review/GroupAlertsModal';
import { updateAlertStatus, groupAlerts } from '@/app/actions/alerts';
import { ChevronDown, ChevronRight, Check, ArrowUpDown, ArrowUp, ArrowDown, Download, X } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { exportBrandedExcel } from '@/lib/excelExportUtils';
import { formatAlertRef } from '@/lib/systemUtils';
import type { Status } from '@/components/ui/StatusBadge';

interface AlertRow {
  id: number;
  fpso: string;
  equipmentCode: string;
  ruleName: string;
  ruleDescription?: string | null;
  timeseries?: string;
  system?: string;
  subsystem?: string;
  type?: string;
  source?: string;
  endDate: string;
  endDateRaw?: string;
  triggeredAt: string;
  triggeredAtRaw?: string;
  reviewedAt: string;
  reviewedBy: string;
  status: Status;
  severity?: string | null;
  tier?: string | null;
  focalPoint?: string | null;
  validationIndicator?: string | null;
  reportedBy?: string | null;
  mainAsset?: string | null;
  eventId?: string | null;
  eventDescription?: string | null;
  comment?: string | null;
  eventRef?: string | null;
  [key: string]: unknown;
}

const STATUS_ORDER: Record<string, number> = {
  new:                    0,
  to_be_validated:        0,
  review_in_progress:     1,
  validation_in_progress: 1,
  eligible_for_em:        2,
  validated:              2,
  rejected:               3,
};

export const CATEGORY_ORDER: Record<string, number> = {
  'Spike': 1,
  'Surge (Threshold)': 2,
  'Trend': 3,
  'Normalized dP ( step change, spike, trend)': 4,
  'Drift': 5,
  'AI/ML': 6,
  'Seeq': 98,
  'PreWarningOps': 99,
  'Pre Warnings Ops': 99,
};

export function sortCategories(a: string, b: string): number {
  const orderA = CATEGORY_ORDER[a] ?? 50;
  const orderB = CATEGORY_ORDER[b] ?? 50;
  if (orderA !== orderB) return orderA - orderB;
  return a.localeCompare(b);
}

function TimeseriesCell({ timeseries }: { timeseries?: string | null }) {
  if (!timeseries || !timeseries.trim()) {
    return <span className="text-[#64748B] text-xs font-mono">—</span>;
  }
  const tags = timeseries.split(/[,;]\s*/).map(t => t.trim()).filter(Boolean);
  if (tags.length === 0) {
    return <span className="text-[#64748B] text-xs font-mono">—</span>;
  }
  if (tags.length === 1) {
    return (
      <span className="text-[#94A3B8] font-mono text-xs font-normal max-w-[130px] truncate inline-block align-middle" title={tags[0]}>
        {tags[0]}
      </span>
    );
  }
  const firstTag = tags[0];
  const remainingCount = tags.length - 1;
  const allTagsTooltip = tags.join(', ');

  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap" title={allTagsTooltip}>
      <span className="text-[#94A3B8] font-mono text-xs font-normal max-w-[120px] truncate inline-block align-middle">
        {firstTag}
      </span>
      <span className="px-1 py-0.5 rounded text-[10px] font-mono text-[#94A3B8] bg-[#1E293B]/60 border border-[#334155]/40 cursor-pointer hover:text-white flex-shrink-0">
        +{remainingCount}
      </span>
    </div>
  );
}

export function getFriendlyRuleName(ruleName: string): string {
  const name = ruleName.toUpperCase();
  if (name.includes('SPK') || name.includes('SPIKE')) return 'Spike';
  if (name.includes('SURG') || name.includes('THR') || name.includes('VIB_THR') || name.includes('MGN')) return 'Surge (Threshold)';
  if (name.includes('TRND') || name.includes('TREND') || name.includes('DEV') || name.includes('TEMP_DEV')) return 'Trend';
  if (name.includes('FOUL') || name.includes('DP') || name.includes('HTEX') || name.includes('NORM')) return 'Normalized dP ( step change, spike, trend)';
  if (name.includes('DRFT') || name.includes('DRIFT')) return 'Drift';
  if (name.includes('ML') || name.includes('AI')) return 'AI/ML';
  return ruleName;
}

export function getCategory(row: AlertRow): string {
  if (row.source === 'Seeq') return 'Seeq';
  if (row.source === 'Pre Warnings Ops' || row.source === 'PreWarningOps') return 'PreWarningOps';
  return getFriendlyRuleName(row.ruleName);
}

const SOURCES = ['Monitoring Rules Engine', 'Seeq', 'Pre Warnings Ops'];

function getSource(row: AlertRow): string {
  if (row.source) return row.source;
  const idx = (row.id ?? 1) % 3;
  return SOURCES[idx];
}

export function generateNextGroupRef(fpsoCode: string, existingAlerts: AlertRow[]): string {
  const prefix = (fpsoCode || 'UNY').replace(/\s+/g, '');
  const year = '26';
  const regex = new RegExp(`^(?:MRM-)?${prefix}${year}-(?:GRP|EVT)-(\\d+)`, 'i');
  let maxSeq = 0;
  for (const a of existingAlerts) {
    if (a.eventId) {
      const match = a.eventId.match(regex);
      if (match) {
        const seq = parseInt(match[1], 10);
        if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
      }
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(2, '0');
  return `MRM-${prefix}${year}-GRP-${nextSeq}`;
}

export const generateNextEventId = generateNextGroupRef;

export function generateNextEventRef(fpsoCode: string, existingAlerts: AlertRow[]): string {
  const prefix = (fpsoCode || 'UNY').replace(/\s+/g, '');
  const year = '26';
  const regex = new RegExp(`^(?:MRM-)?${prefix}${year}-EVT-(\\d+)`, 'i');
  let maxSeq = 0;
  for (const a of existingAlerts) {
    const candidate = a.eventRef || (a.eventId && a.eventId.includes('EVT') ? a.eventId : null);
    if (candidate) {
      const match = candidate.match(regex);
      if (match) {
        const seq = parseInt(match[1], 10);
        if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
      }
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(2, '0');
  return `${prefix}${year}-EVT-${nextSeq}`;
}

function CategoryFilterDropdown({
  categories,
  selectedCategories,
  onChange,
}: {
  categories: string[];
  selectedCategories: string[];
  onChange: (cats: string[]) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const allSelected = selectedCategories.length === 0 || selectedCategories.length === categories.length;

  function handleToggleAll() {
    if (allSelected) {
      onChange([]);
    } else {
      onChange([...categories]);
    }
  }

  function handleToggleOne(cat: string) {
    if (selectedCategories.length === 0) {
      onChange([cat]);
      return;
    }
    if (selectedCategories.includes(cat)) {
      const next = selectedCategories.filter(c => c !== cat);
      onChange(next);
    } else {
      onChange([...selectedCategories, cat]);
    }
  }

  const label = selectedCategories.length === 0 || selectedCategories.length === categories.length
    ? 'All Categories'
    : `Category (${selectedCategories.length})`;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-normal rounded-lg bg-[#0B0F19] border border-[#1E293B] text-white hover:border-[#3B82F6] transition-colors cursor-pointer"
      >
        <span>{label}</span>
        <ChevronDown size={13} className="text-[#94A3B8]" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-[#111827] border border-[#1E293B] rounded-2xl shadow-2xl z-50 p-3 select-none">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-2 mb-2">
            <span className="text-xs font-medium text-white">Filter Category</span>
            <button
              onClick={handleToggleAll}
              className="text-[11px] text-[#3B82F6] hover:underline cursor-pointer"
            >
              {allSelected ? 'Clear' : 'Select All'}
            </button>
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {categories.map(cat => {
              const isChecked = selectedCategories.length === 0 || selectedCategories.includes(cat);
              return (
                <label
                  key={cat}
                  onClick={() => handleToggleOne(cat)}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#1E293B]/50 cursor-pointer text-xs text-[#E2E8F0]"
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    readOnly
                    className="rounded border-[#1E293B] bg-[#0B0F19] text-[#3B82F6] focus:ring-0 cursor-pointer"
                  />
                  <span className="truncate">{cat}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

import FpsosFilterDropdown from '@/components/ui/FpsosFilterDropdown';

export type StatusScope = 'for_validation' | 'validated_alerts' | 'rejected_alerts';

export default function AlertTable({
  rows,
  initialScope = 'for_validation',
}: {
  rows: AlertRow[];
  initialScope?: StatusScope;
}) {
  const router = useRouter();
  const [data, setData]                       = useState(rows);
  const allFpsos = useMemo(() => {
    return Array.from(new Set(rows.map(r => r.fpso))).filter(Boolean).sort();
  }, [rows]);
  const [selectedFpsos, setSelectedFpsos]     = useState<string[]>([]);

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});
  const [statusScope, setStatusScope]         = useState<StatusScope>(initialScope);
  const [selectedAlertDetails, setSelectedAlertDetails] = useState<AlertRow | null>(null);
  const [pendingRejectAlertId, setPendingRejectAlertId]   = useState<number | null>(null);
  const [selectedAlertIds, setSelectedAlertIds]           = useState<Set<number>>(new Set());
  const [showGroupModal, setShowGroupModal]               = useState<boolean>(false);
  const [selectedGroupEventId, setSelectedGroupEventId]   = useState<string | null>(null);
  const [showExportModal, setShowExportModal]             = useState<boolean>(false);
  const [sortField, setSortField]       = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    setSelectedAlertIds(new Set());
  }, [statusScope]);

  useEffect(() => {
    setData(rows);
  }, [rows]);

  useEffect(() => {
    if (initialScope) {
      setStatusScope(initialScope);
    }
  }, [initialScope]);

  function handleSort(field: string) {
    if (sortField === field) {
      if (sortDirection === 'desc') {
        setSortDirection('asc');
      } else {
        setSortField(null);
        setSortDirection('desc');
      }
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  }

  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    data.forEach(r => cats.add(getCategory(r)));
    ['Spike', 'Surge (Threshold)', 'Trend', 'Normalized dP ( step change, spike, trend)', 'Drift', 'AI/ML', 'Seeq', 'PreWarningOps'].forEach(c => cats.add(c));
    return Array.from(cats).filter(Boolean).sort(sortCategories);
  }, [data]);

  const [expandedRules, setExpandedRules] = useState<Set<string>>(() => {
    const s = new Set<string>();
    rows.forEach(r => s.add(getCategory(r)));
    s.add('Seeq');
    s.add('PreWarningOps');
    return s;
  });

  useEffect(() => {
    setData(rows);
  }, [rows]);

  function toggleRule(ruleName: string) {
    setExpandedRules(prev => {
      const next = new Set(prev);
      if (next.has(ruleName)) { next.delete(ruleName); } else { next.add(ruleName); }
      return next;
    });
  }

  async function handleStatus(id: number, status: Status, comment?: string, severity?: string) {
    if (status === 'rejected') {
      setPendingRejectAlertId(id);
      return;
    }

    const targetRow = data.find(r => r.id === id);
    const isValidated = status === 'validated' || status === 'eligible_for_em';
    const isValidationInProgress = status === 'validation_in_progress' || status === 'review_in_progress';
    const reviewedBy = (isValidated || isValidationInProgress) ? 'smetzner@slb.com' : (targetRow?.reviewedBy || '');
    const reviewedAt = isValidated ? new Date().toLocaleString('pt-BR') : '';
    const finalComment = comment !== undefined ? comment : (targetRow?.comment ?? null);
    const finalSeverity = severity || targetRow?.severity || targetRow?.tier;
    setData(d => d.map(r => r.id === id ? {
      ...r,
      status,
      reviewedBy,
      reviewedAt,
      severity: finalSeverity,
      comment: finalComment,
    } : r));
    if (selectedAlertDetails?.id === id) {
      if (isValidated) {
        setSelectedAlertDetails(null);
      } else {
        setSelectedAlertDetails(prev => prev ? {
          ...prev,
          status,
          reviewedBy,
          reviewedAt,
          severity: finalSeverity,
          comment: finalComment,
        } : null);
      }
    }
    await updateAlertStatus(id, status, finalSeverity ?? undefined, finalComment ?? undefined);
  }

  async function handleConfirmRejection(reasons: string[], comment: string) {
    if (!pendingRejectAlertId) return;
    const targetId = pendingRejectAlertId;
    const reviewedBy = 'smetzner@slb.com';
    const reviewedAt = new Date().toLocaleString('pt-BR');
    const fullComment = reasons.length > 0 ? `${reasons.join(', ')}${comment ? ` - ${comment}` : ''}` : comment;

    setData(d => d.map(r => r.id === targetId ? {
      ...r,
      status: 'rejected' as Status,
      reviewedBy,
      reviewedAt,
      comment: fullComment,
      severity: null,
      eventId: null,
      eventRef: null,
      eventDescription: null,
    } : r));
    if (selectedAlertDetails?.id === targetId) {
      setSelectedAlertDetails(null);
    }
    await updateAlertStatus(targetId, 'rejected', undefined, fullComment);
    setPendingRejectAlertId(null);
  }

  const enrichedRows = useMemo(() => {
    return data.map(r => ({
      ...r,
      eventId: r.eventId || null,
      source: r.source || getSource(r),
    }));
  }, [data]);

  const globalFilteredRows = useMemo(() => {
    return enrichedRows.filter(r => {
      if ((r.status as string) === 'closed') return false;
      if (selectedFpsos.length > 0 && !selectedFpsos.includes(r.fpso)) {
        return false;
      }

      if (selectedCategories.length > 0 && selectedCategories.length < allCategories.length) {
        const cat = getCategory(r);
        if (!selectedCategories.includes(cat)) return false;
      }

      return true;
    });
  }, [enrichedRows, selectedFpsos, selectedCategories, allCategories]);

  // Reactive KPIs synced with global filters (FPSO, Time, Categories)
  const kpiToBeValidated = useMemo(() => {
    return globalFilteredRows.filter(r => r.status === 'to_be_validated' || r.status === 'new').length;
  }, [globalFilteredRows]);

  const kpiInProgress = useMemo(() => {
    return globalFilteredRows.filter(r => r.status === 'validation_in_progress' || r.status === 'review_in_progress').length;
  }, [globalFilteredRows]);

  const kpiTotalForValidation = useMemo(() => {
    return kpiToBeValidated + kpiInProgress;
  }, [kpiToBeValidated, kpiInProgress]);

  const validatedAlertsList = useMemo(() => {
    return globalFilteredRows.filter(r => r.status === 'validated' || r.status === 'eligible_for_em');
  }, [globalFilteredRows]);

  const kpiUnreleased = useMemo(() => {
    return validatedAlertsList.filter(r => !r.eventId).length;
  }, [validatedAlertsList]);

  const kpiReleased = useMemo(() => {
    return validatedAlertsList.filter(r => Boolean(r.eventId)).length;
  }, [validatedAlertsList]);

  const kpiTotalValidated = validatedAlertsList.length;

  const kpiRejectedCount = useMemo(() => {
    return globalFilteredRows.filter(r => r.status === 'rejected').length;
  }, [globalFilteredRows]);

  const kpiRejectionRate = useMemo(() => {
    const totalReviewed = kpiTotalValidated + kpiRejectedCount;
    return totalReviewed > 0 ? ((kpiRejectedCount / totalReviewed) * 100).toFixed(1) + '%' : '—';
  }, [kpiTotalValidated, kpiRejectedCount]);

  const kpiTopRejectedCategory = useMemo(() => {
    const rejectedAlerts = globalFilteredRows.filter(r => r.status === 'rejected');
    if (rejectedAlerts.length === 0) return { category: '—', subtitle: 'No rejected alerts' };

    const counts: Record<string, number> = {};
    for (const r of rejectedAlerts) {
      const cat = getCategory(r) || 'General';
      counts[cat] = (counts[cat] || 0) + 1;
    }

    let topCat = '—';
    let maxCount = 0;
    for (const [cat, cnt] of Object.entries(counts)) {
      if (cnt > maxCount) {
        maxCount = cnt;
        topCat = cat;
      }
    }

    const pct = ((maxCount / rejectedAlerts.length) * 100).toFixed(0);
    return {
      category: topCat,
      subtitle: `${maxCount} alert${maxCount > 1 ? 's' : ''} (${pct}%)`,
    };
  }, [globalFilteredRows]);

  const scopedRows = useMemo(() => {
    if (statusScope === 'for_validation') {
      return globalFilteredRows.filter(
        r =>
          r.status === 'to_be_validated' ||
          r.status === 'new' ||
          r.status === 'validation_in_progress' ||
          r.status === 'review_in_progress'
      );
    }
    if (statusScope === 'validated_alerts') {
      return globalFilteredRows.filter(r => r.status === 'validated' || r.status === 'eligible_for_em');
    }
    return globalFilteredRows.filter(r => r.status === 'rejected');
  }, [globalFilteredRows, statusScope]);

  const columnOptions = useMemo(() => {
    const opts: Record<string, string[]> = {
      fpso: Array.from(new Set(scopedRows.map(r => r.fpso))).filter(Boolean).sort(),
      alertId: Array.from(new Set(scopedRows.map(r => formatAlertRef(r.id, r.ruleName, r.source)))).filter(Boolean).sort(),
      equipmentCode: Array.from(new Set(scopedRows.map(r => r.equipmentCode))).filter(Boolean).sort(),
      timeseries: Array.from(new Set(scopedRows.map(r => r.timeseries || '—'))).filter(Boolean).sort(),
      system: Array.from(new Set(scopedRows.map(r => r.system || '—'))).filter(Boolean).sort(),
      subsystem: Array.from(new Set(scopedRows.map(r => r.subsystem || '—'))).filter(Boolean).sort(),
      eventId: Array.from(new Set(scopedRows.map(r => r.eventId || '—'))).filter(Boolean).sort(),
      eventRef: Array.from(new Set(scopedRows.map(r => r.eventRef || '—'))).filter(Boolean).sort(),
      ruleName: Array.from(new Set(scopedRows.map(r => r.ruleName))).filter(Boolean).sort(),
      source: Array.from(new Set(scopedRows.map(r => r.source))).filter(Boolean).sort(),
      triggeredAt: Array.from(new Set(scopedRows.map(r => r.triggeredAt ? r.triggeredAt.split(',')[0].trim() : ''))).filter(Boolean).sort(),
      endDate: Array.from(new Set(scopedRows.map(r => r.endDate ? r.endDate.split(',')[0].trim() : ''))).filter(Boolean).sort(),
      reviewedAt: Array.from(new Set(scopedRows.map(r => r.reviewedAt ? r.reviewedAt.split(',')[0].trim() : '—'))).filter(Boolean).sort(),
      status: Array.from(new Set(scopedRows.map(r => r.status))).filter(Boolean).sort(),
      comment: Array.from(new Set(scopedRows.map(r => r.comment || '—'))).filter(Boolean).sort(),
    };
    return opts;
  }, [scopedRows]);

  const filtered = useMemo(() => {
    return scopedRows.filter(r => {
      const colMatch = Object.entries(selectedFilters).every(([colKey, selectedList]) => {
        if (!selectedList || selectedList.length === 0) return true;
        const options = columnOptions[colKey] || [];
        if (selectedList.length === options.length) return true;

        let val = String((r as Record<string, unknown>)[colKey] ?? '');
        if (colKey === 'alertId') {
          val = formatAlertRef(r.id, r.ruleName, r.source);
        } else if (colKey === 'triggeredAt') {
          val = r.triggeredAt ? r.triggeredAt.split(',')[0].trim() : '';
        } else if (colKey === 'endDate') {
          val = r.endDate ? r.endDate.split(',')[0].trim() : '';
        } else if (colKey === 'reviewedAt') {
          val = r.reviewedAt ? r.reviewedAt.split(',')[0].trim() : '—';
        } else if (colKey === 'eventRef') {
          val = r.eventRef || '—';
        } else if (colKey === 'eventId') {
          val = r.eventId || '—';
        } else if (colKey === 'timeseries') {
          val = r.timeseries || '—';
        } else if (colKey === 'system') {
          val = r.system || '—';
        } else if (colKey === 'subsystem') {
          val = r.subsystem || '—';
        } else if (colKey === 'ruleName') {
          val = r.ruleName;
        } else if (colKey === 'comment') {
          val = r.comment || '—';
        }
        return selectedList.includes(val);
      });
      return colMatch;
    });
  }, [scopedRows, selectedFilters, columnOptions]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof enrichedRows[0][]>();
    for (const row of filtered) {
      const friendlyName = getCategory(row);
      const arr = map.get(friendlyName) ?? [];
      arr.push(row);
      map.set(friendlyName, arr);
    }
    for (const arr of Array.from(map.values())) {
      arr.sort((a, b) => {
        if (sortField) {
          const aVal = (a as Record<string, unknown>)[sortField];
          const bVal = (b as Record<string, unknown>)[sortField];
          if (sortField === 'alertId') {
            return sortDirection === 'asc' ? a.id - b.id : b.id - a.id;
          }
          if (sortField === 'eventRef' || sortField === 'eventId') {
            const aVal = a.eventRef || a.eventId || '';
            const bVal = b.eventRef || b.eventId || '';
            return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
          }
          if (sortField === 'triggeredAt') {
            const aTime = a.triggeredAtRaw ? new Date(a.triggeredAtRaw).getTime() : 0;
            const bTime = b.triggeredAtRaw ? new Date(b.triggeredAtRaw).getTime() : 0;
            return sortDirection === 'asc' ? aTime - bTime : bTime - aTime;
          }
          if (sortField === 'endDate') {
            const aDate = a.endDate ? new Date(a.endDate).getTime() : 0;
            const bDate = b.endDate ? new Date(b.endDate).getTime() : 0;
            return sortDirection === 'asc' ? aDate - bDate : bDate - aDate;
          }
          if (sortField === 'reviewedAt') {
            const aDate = a.reviewedAt ? new Date(a.reviewedAt).getTime() : 0;
            const bDate = b.reviewedAt ? new Date(b.reviewedAt).getTime() : 0;
            return sortDirection === 'asc' ? aDate - bDate : bDate - aDate;
          }
          const aStr = String(aVal ?? '');
          const bStr = String(bVal ?? '');
          return sortDirection === 'asc' ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
        }

        if (statusScope === 'validated_alerts') {
          const aUnreleased = !a.eventId;
          const bUnreleased = !b.eventId;
          if (aUnreleased && !bUnreleased) return -1;
          if (!aUnreleased && bUnreleased) return 1;

          const aTime = a.triggeredAtRaw ? new Date(a.triggeredAtRaw).getTime() : 0;
          const bTime = b.triggeredAtRaw ? new Date(b.triggeredAtRaw).getTime() : 0;
          return bTime - aTime;
        }

        const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
        if (statusDiff !== 0) return statusDiff;

        const aTime = a.triggeredAtRaw ? new Date(a.triggeredAtRaw).getTime() : 0;
        const bTime = b.triggeredAtRaw ? new Date(b.triggeredAtRaw).getTime() : 0;
        return bTime - aTime;
      });
    }
    return Array.from(map.entries()).sort(([catA], [catB]) => {
      return sortCategories(catA, catB);
    });
  }, [filtered, sortField, sortDirection, statusScope]);

  function TableColumnFilter({ field, label }: { field: string; label: string }) {
    const opts = columnOptions[field] || [];
    const currentSelected = selectedFilters[field] ?? opts;

    return (
      <ColumnFilterDropdown
        title={label}
        options={opts}
        selectedValues={currentSelected}
        onChange={(newSelected) => {
          setSelectedFilters(prev => ({
            ...prev,
            [field]: newSelected,
          }));
        }}
        placeholder="Filter..."
      />
    );
  }

  const toggleSelectAlert = (id: number) => {
    const alertRow = data.find(r => r.id === id);
    if (alertRow?.eventId) return;

    setSelectedAlertIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedAlertsForGrouping = useMemo(() => {
    return data.filter(r => selectedAlertIds.has(r.id));
  }, [data, selectedAlertIds]);

  const selectedGroupAlerts = useMemo(() => {
    if (!selectedGroupEventId) return [];
    return data.filter(r => r.eventId === selectedGroupEventId);
  }, [data, selectedGroupEventId]);

  const currentGeneratedEventId = useMemo(() => {
    const fpsoForEvent = selectedAlertsForGrouping[0]?.fpso || selectedFpsos[0] || 'UNY';
    return generateNextEventId(fpsoForEvent, data);
  }, [selectedAlertsForGrouping, selectedFpsos, data]);

  const currentGeneratedEventRef = useMemo(() => {
    const fpsoForEvent = selectedAlertsForGrouping[0]?.fpso || selectedFpsos[0] || 'UNY';
    return generateNextEventRef(fpsoForEvent, data);
  }, [selectedAlertsForGrouping, selectedFpsos, data]);

  const handleConfirmGrouping = async (
    generatedEventId: string,
    description: string,
    severity: string,
    generatedEventRef?: string,
    extra?: {
      mainAsset: string;
      tier: string;
      tierLabel: string;
      focalPoint: string;
      focalPointEmail: string;
      validationIndicator: 'VALNR-0002';
      reportedBy: string;
      lodRef: 'LOD 1';
    }
  ) => {
    const idsToGroup = Array.from(selectedAlertIds);
    const finalEventRef = generatedEventRef || currentGeneratedEventRef;
    const savedTier = extra?.tierLabel || extra?.tier || null;
    setData(prev =>
      prev.map(r =>
        idsToGroup.includes(r.id)
          ? {
              ...r,
              eventId: generatedEventId,
              eventRef: finalEventRef,
              eventDescription: description,
              severity,
              mainAsset: extra?.mainAsset ?? r.mainAsset ?? r.equipmentCode ?? null,
              tier: savedTier ?? r.tier ?? null,
              focalPoint: extra?.focalPoint ?? r.focalPoint ?? null,
              validationIndicator: extra?.validationIndicator ?? 'VALNR-0002',
              reportedBy: extra?.reportedBy ?? r.reportedBy ?? null,
            }
          : r
      )
    );
    await groupAlerts(idsToGroup, generatedEventId, description, severity, finalEventRef, {
      mainAsset: extra?.mainAsset,
      tier: savedTier ?? undefined,
      focalPoint: extra?.focalPoint,
      validationIndicator: extra?.validationIndicator ?? 'VALNR-0002',
      reportedBy: extra?.reportedBy,
    });
    setSelectedAlertIds(new Set());
  };

  const totalRows = filtered.length;

  function downloadExcel() {
    const isValidationTab = statusScope === 'for_validation';
    const isValidatedTab = statusScope === 'validated_alerts';

    const sheetName = isValidationTab
      ? 'To be Reviewed'
      : isValidatedTab
      ? 'Eligible for Event Manager'
      : 'Rejected Alerts';
    const originTab = `Alert Review - ${sheetName}`;
    const filename = isValidationTab
      ? 'alerts_to_be_reviewed.xlsx'
      : isValidatedTab
      ? 'alerts_eligible_for_em.xlsx'
      : 'alerts_rejected.xlsx';

    const headers = isValidationTab
      ? ['FPSO', 'Alert Ref.', 'Asset', 'Timeseries', 'System', 'Subsystem', 'Source', 'Creation Date', 'Status', 'Monitoring Rule ID']
      : isValidatedTab
      ? ['FPSO', 'Event Ref.', 'Alert Ref.', 'Asset', 'Timeseries', 'System', 'Subsystem', 'Source', 'Start Date', 'End Date', 'Monitoring Rule ID']
      : ['FPSO', 'Alert Ref.', 'Assets', 'Timeseries', 'System', 'Subsystem', 'Source', 'Start Date', 'End Date', 'Monitoring Rule ID', 'Justification'];

    const STATUS_TEXT: Record<string, string> = {
      to_be_validated: 'New',
      new: 'New',
      validation_in_progress: 'Review in Progress',
      review_in_progress: 'Review in Progress',
      validated: 'Eligible for Event Manager',
      eligible_for_em: 'Eligible for Event Manager',
      rejected: 'Rejected',
    };

    const dataRows = filtered.map(row => {
      const formattedAlertRef = formatAlertRef(row.id, row.ruleName, row.source);
      if (isValidationTab) {
        return [
          row.fpso || '',
          formattedAlertRef,
          row.equipmentCode || '',
          row.timeseries || '',
          row.system || '',
          row.subsystem || '',
          row.source || '',
          row.triggeredAt || '',
          STATUS_TEXT[row.status] || row.status || '',
          row.ruleName || '',
        ];
      }
      if (isValidatedTab) {
        return [
          row.fpso || '',
          row.eventRef || row.eventId || '—',
          formattedAlertRef,
          row.equipmentCode || '',
          row.timeseries || '',
          row.system || '',
          row.subsystem || '',
          row.source || '',
          row.triggeredAt || '',
          row.endDate || '—',
          row.ruleName || '',
        ];
      }
      return [
        row.fpso || '',
        formattedAlertRef,
        row.equipmentCode || '',
        row.timeseries || '',
        row.system || '',
        row.subsystem || '',
        row.source || '',
        row.triggeredAt || '',
        row.endDate || '—',
        row.ruleName || '',
        row.comment || '—',
      ];
    });

    exportBrandedExcel({
      sheetName,
      title: 'Monitoring Rules Management',
      originTab,
      headers,
      rows: dataRows,
      filename,
    });
  }

  const cols: [string, string][] = useMemo(() => {
    if (statusScope === 'validated_alerts') {
      return [
        ['fpso', 'FPSO'],
        ['eventRef', 'Event Ref.'],
        ['alertId', 'Alert Ref.'],
        ['equipmentCode', 'Assets'],
        ['timeseries', 'Timeseries'],
        ['system', 'System'],
        ['subsystem', 'Subsystem'],
        ['source', 'Source'],
        ['triggeredAt', 'Start Date'],
        ['endDate', 'End Date'],
        ['ruleName', 'Monitoring Rule ID'],
      ];
    }
    if (statusScope === 'rejected_alerts') {
      return [
        ['fpso', 'FPSO'],
        ['alertId', 'Alert Ref.'],
        ['equipmentCode', 'Assets'],
        ['timeseries', 'Timeseries'],
        ['system', 'System'],
        ['subsystem', 'Subsystem'],
        ['source', 'Source'],
        ['triggeredAt', 'Start Date'],
        ['endDate', 'End Date'],
        ['ruleName', 'Monitoring Rule ID'],
        ['comment', 'Justification'],
      ];
    }
    return [
      ['fpso', 'FPSO'],
      ['alertId', 'Alert Ref.'],
      ['equipmentCode', 'Assets'],
      ['timeseries', 'Timeseries'],
      ['system', 'System'],
      ['subsystem', 'Subsystem'],
      ['source', 'Source'],
      ['triggeredAt', 'Creation Date'],
      ['status', 'Status'],
      ['ruleName', 'Monitoring Rule ID'],
    ];
  }, [statusScope]);

  return (
    <>
      {/* ── Global Controls Header (Subtabs & Filters above KPIs) ── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4 flex-wrap">
          {/* Status Scope Selector Tabs matching SLB Figma design */}
          <div className="flex bg-[#0B0F19] border border-[#1E293B] rounded-full p-1 text-xs select-none font-sans">
            <button
              onClick={() => setStatusScope('for_validation')}
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full transition-all cursor-pointer font-semibold ${
                statusScope === 'for_validation'
                  ? 'bg-[#1E293B] text-[#3B82F6] shadow-sm'
                  : 'text-[#E2E8F0] hover:text-white'
              }`}
            >
              {statusScope === 'for_validation' && <Check size={13} className="text-[#3B82F6] stroke-[3]" />}
              <span>To be Reviewed</span>
            </button>

            <button
              onClick={() => setStatusScope('validated_alerts')}
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full transition-all cursor-pointer font-semibold ${
                statusScope === 'validated_alerts'
                  ? 'bg-[#1E293B] text-[#3B82F6] shadow-sm'
                  : 'text-[#E2E8F0] hover:text-white'
              }`}
            >
              {statusScope === 'validated_alerts' && <Check size={13} className="text-[#3B82F6] stroke-[3]" />}
              <span>Eligible for Event Manager</span>
            </button>

            <button
              onClick={() => setStatusScope('rejected_alerts')}
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full transition-all cursor-pointer font-semibold ${
                statusScope === 'rejected_alerts'
                  ? 'bg-[#1E293B] text-[#3B82F6] shadow-sm'
                  : 'text-[#E2E8F0] hover:text-white'
              }`}
            >
              {statusScope === 'rejected_alerts' && <Check size={13} className="text-[#3B82F6] stroke-[3]" />}
              <span>Rejected Alerts</span>
            </button>
          </div>

          <span className="text-xs font-normal text-[#94A3B8]">({totalRows} alerts)</span>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Category Filter Dropdown */}
          <CategoryFilterDropdown
            categories={allCategories}
            selectedCategories={selectedCategories}
            onChange={(newCats) => setSelectedCategories(newCats)}
          />

          {/* Multi-select FPSO Filter */}
          <FpsosFilterDropdown
            fpsos={allFpsos}
            isMultiSelect={true}
            selectedFpsos={selectedFpsos}
            onMultiChange={(newFpsos) => setSelectedFpsos(newFpsos)}
            baseLabel="FPSO"
            showFilterIcon={false}
          />

          {/* Export to Excel Button */}
          <button
            onClick={() => setShowExportModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-normal rounded-lg bg-transparent border border-[#1E293B] text-white hover:border-[#3B82F6] hover:text-[#3B82F6] transition-colors cursor-pointer"
          >
            <Download size={13} />
            Export to excel
          </button>
        </div>
      </div>

      {/* ── Dynamic KPI Cards synced with global filters (FPSO, Time Period, Categories) and active subtab ── */}
      <div className="flex gap-4">
        {statusScope === 'for_validation' ? (
          <>
            <KpiCard
              title="New"
              value={kpiToBeValidated}
              subtitle="No review started"
              tooltip="Alerts that have been triggered and no review activity has started."
            />
            <KpiCard
              title="Review in progress"
              value={kpiInProgress}
              subtitle="Under investigation"
              tooltip="Alerts currently being investigated or reviewed by an operator."
            />
            <KpiCard
              title="Total alerts"
              value={kpiTotalForValidation}
              subtitle="To be Reviewed"
              tooltip="Total number of alerts awaiting review or currently under review for the selected filters."
            />
          </>
        ) : statusScope === 'validated_alerts' ? (
          <>
            <KpiCard
              title="Unreleased alerts"
              value={kpiUnreleased}
              subtitle="Pending release"
              tooltip="Alerts eligible for Event Manager that have not yet been grouped or released."
            />
            <KpiCard
              title="Released alerts"
              value={kpiReleased}
              subtitle="Released to Event Manager"
              tooltip="Alerts that have been grouped and released to Event Manager."
            />
            <KpiCard
              title="Total eligible"
              value={kpiTotalValidated}
              subtitle="Eligible for Event Manager"
              tooltip="Total number of alerts eligible for Event Manager (both released and unreleased) for the selected filters."
            />
          </>
        ) : (
          <>
            <KpiCard
              title="Rejected alerts"
              value={kpiRejectedCount}
              subtitle="Active filters"
              tooltip="Total number of rejected alerts (false alarms or dismissed) matching the active filters."
            />
            <KpiCard
              title="Rejection Rate"
              value={kpiRejectionRate}
              subtitle="Of reviewed alerts"
              tooltip="Proportion of alerts rejected relative to total reviewed alerts: Rejected / (Eligible + Rejected)."
            />
            <KpiCard
              title="Top Category"
              value={kpiTopRejectedCategory.category}
              subtitle={kpiTopRejectedCategory.subtitle}
              tooltip="Monitoring rule category with the highest volume of rejected alerts."
            />
          </>
        )}
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-2xl overflow-hidden shadow-sm">
        {/* Table Card Header Toolbar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#1E293B] bg-[#0B0F19]/40 flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-white">
              {statusScope === 'for_validation' ? 'To be Reviewed' : statusScope === 'validated_alerts' ? 'Eligible for Event Manager' : 'Rejected Alerts'}
            </span>
            {statusScope === 'validated_alerts' && selectedAlertIds.size > 0 && (
              <span className="text-xs text-[#94A3B8]">
                ({selectedAlertIds.size} alert{selectedAlertIds.size !== 1 ? 's' : ''} selected)
              </span>
            )}
          </div>
          {statusScope === 'validated_alerts' && (
            <button
              type="button"
              disabled={selectedAlertIds.size === 0}
              onClick={() => setShowGroupModal(true)}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedAlertIds.size > 0
                  ? 'bg-[#60A5FA] hover:bg-[#3B82F6] text-[#0B0F19] cursor-pointer shadow-sm'
                  : 'bg-[#1E293B]/60 text-[#64748B] border border-[#1E293B] cursor-not-allowed opacity-60'
              }`}
            >
              <span>Release to Event Manager {selectedAlertIds.size > 0 ? `(${selectedAlertIds.size})` : ''}</span>
            </button>
          )}
        </div>

        {/* ── Table ── */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#1E293B] bg-[#0B0F19]/40">
                {/* Spacer column */}
                {statusScope === 'validated_alerts' ? (
                  <th className="w-10 px-3 py-3" />
                ) : (
                  <th className="w-8 px-3 py-3" />
                )}
                {cols.map(([field, label]) => {
                  const isSortable = field === 'alertId' || field === 'eventRef' || field === 'eventId' || field === 'triggeredAt' || field === 'endDate';
                  const isCurrentSort = sortField === field;
                  return (
                    <th key={field} className="text-left px-2.5 py-2.5 text-xs font-normal text-[#94A3B8] whitespace-nowrap">
                      <div
                        className={`inline-flex items-center gap-1.5 ${isSortable ? 'cursor-pointer hover:text-white transition-colors select-none' : ''}`}
                        onClick={() => isSortable && handleSort(field)}
                      >
                        <span>{label}</span>
                        {isSortable && (
                          <span className="text-[#64748B] hover:text-white">
                            {isCurrentSort ? (
                              sortDirection === 'asc' ? <ArrowUp size={12} className="text-[#3B82F6]" /> : <ArrowDown size={12} className="text-[#3B82F6]" />
                            ) : (
                              <ArrowUpDown size={12} />
                            )}
                          </span>
                        )}
                      </div>
                      {field !== 'fpso' && <TableColumnFilter field={field} label={label} />}
                    </th>
                  );
                })}
                <th className="px-2.5 py-2.5 text-center sticky right-0 bg-[#0F1623] z-10 shadow-[-6px_0_10px_-3px_rgba(0,0,0,0.4)]" />
              </tr>
            </thead>
            <tbody>
              {groups.map(([ruleName, ruleRows]) => {
                const isExpanded = expandedRules.has(ruleName);
                const totalCount = ruleRows.length;

                return (
                  <React.Fragment key={ruleName}>
                    {/* ── Group header row ── */}
                    <tr
                      className="border-b border-[#1E293B] bg-[#151D2E] cursor-pointer hover:bg-[#1A2438] transition-colors select-none"
                      onClick={() => toggleRule(ruleName)}
                    >
                      <td className="px-3 py-3 text-center">
                        {isExpanded
                          ? <ChevronDown size={14} className="text-[#94A3B8] inline" />
                          : <ChevronRight size={14} className="text-[#94A3B8] inline" />
                        }
                      </td>
                      <td colSpan={cols.length + 1} className="px-1 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-medium text-white">{ruleName}</span>
                          <span className="px-2 py-0.5 rounded-md bg-[#1E293B] border border-[#334155]/40 text-[#94A3B8] text-[11px] font-medium font-sans">
                            {totalCount} alert{totalCount !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </td>
                    </tr>

                    {/* ── Individual alert rows ── */}
                    {isExpanded && ruleRows.map(row => (
                      <tr key={row.id} className="border-b border-[#1E293B] bg-[#0F1623] hover:bg-[#1A2335] transition-colors">
                        {/* Checkbox column on Validated Alerts, Indent spacer on For Validation */}
                        {statusScope === 'validated_alerts' ? (
                          <td className="px-3 py-3 text-center" onClick={e => e.stopPropagation()}>
                            {row.eventId ? (
                              <input
                                type="checkbox"
                                disabled
                                checked={false}
                                tabIndex={-1}
                                className="rounded border-[#334155] bg-[#0B0F19] text-[#3B82F6] opacity-30 cursor-not-allowed pointer-events-none"
                              />
                            ) : (
                              <input
                                type="checkbox"
                                checked={selectedAlertIds.has(row.id)}
                                onChange={() => toggleSelectAlert(row.id)}
                                className="rounded border-[#334155] bg-[#0B0F19] text-[#3B82F6] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#3B82F6]"
                              />
                            )}
                          </td>
                        ) : (
                          <td className="px-3 py-3">
                            <div className="w-px h-4 bg-[#1E293B] mx-auto" />
                          </td>
                        )}

                        {/* FPSO */}
                        <td className="px-2.5 py-2.5 text-white font-medium text-xs font-mono">{row.fpso}</td>

                        {/* Event Ref - only on Validated Alerts */}
                        {statusScope === 'validated_alerts' && (
                          <td className="px-2.5 py-2.5 font-mono text-xs whitespace-nowrap">
                            {row.eventRef ? (
                              <button
                                type="button"
                                onClick={() => setSelectedGroupEventId(row.eventId || null)}
                                className="text-[#38BDF8] hover:underline cursor-pointer font-mono font-medium text-xs transition-colors"
                              >
                                {row.eventRef}
                              </button>
                            ) : row.eventId ? (
                              <button
                                type="button"
                                onClick={() => setSelectedGroupEventId(row.eventId || null)}
                                className="text-[#38BDF8] hover:underline cursor-pointer font-mono font-medium text-xs transition-colors"
                              >
                                {row.eventId}
                              </button>
                            ) : (
                              <span className="text-[#64748B]">—</span>
                            )}
                          </td>
                        )}

                        {/* Alert ID */}
                        <td className="px-2.5 py-2.5 text-white font-mono text-xs whitespace-nowrap">
                          {formatAlertRef(row.id, row.ruleName, row.source)}
                        </td>

                        {/* Asset */}
                        <td className="px-2.5 py-2.5"><EquipmentBadge code={row.equipmentCode} /></td>

                        {/* Timeseries */}
                        <td className="px-2.5 py-2.5">
                          <TimeseriesCell timeseries={row.timeseries} />
                        </td>

                        {/* System */}
                        <td className="px-2.5 py-2.5 text-[#94A3B8] text-xs whitespace-nowrap">{row.system || '—'}</td>

                        {/* Subsystem */}
                        <td className="px-2.5 py-2.5 text-[#94A3B8] text-xs whitespace-nowrap">{row.subsystem || '—'}</td>

                        {/* Source */}
                        <td className="px-2.5 py-2.5 text-[#94A3B8] text-xs font-medium whitespace-nowrap">{row.source}</td>

                        {/* Date & Status columns for For Validation */}
                        {statusScope === 'for_validation' && (
                          <>
                            {/* Creation Date / Triggered At */}
                            <td className="px-2.5 py-2.5 text-[#94A3B8] text-xs whitespace-nowrap">{row.triggeredAt}</td>

                            {/* Status Badge */}
                            <td className="px-2.5 py-2.5">
                              <StatusBadge status={row.status} />
                            </td>
                          </>
                        )}

                        {/* Date columns for Validated Alerts */}
                        {statusScope === 'validated_alerts' && (
                          <>
                            {/* Start Date */}
                            <td className="px-2.5 py-2.5 text-[#94A3B8] text-xs whitespace-nowrap">{row.triggeredAt}</td>

                            {/* End Date */}
                            <td className="px-2.5 py-2.5 text-[#94A3B8] text-xs whitespace-nowrap">{row.endDate || '—'}</td>
                          </>
                        )}

                        {/* Date columns for Rejected Alerts */}
                        {statusScope === 'rejected_alerts' && (
                          <>
                            {/* Start Date */}
                            <td className="px-2.5 py-2.5 text-[#94A3B8] text-xs whitespace-nowrap">{row.triggeredAt}</td>

                            {/* End Date */}
                            <td className="px-2.5 py-2.5 text-[#94A3B8] text-xs whitespace-nowrap">{row.endDate || '—'}</td>
                          </>
                        )}

                        {/* MR ID */}
                        <td className="px-2.5 py-2.5 text-white font-mono text-xs whitespace-nowrap font-medium">
                          {row.ruleName}
                        </td>

                        {/* Justification column for Rejected Alerts */}
                        {statusScope === 'rejected_alerts' && (
                          <td className="px-2.5 py-2.5 text-xs text-[#E2E8F0]">
                            <div className="max-w-[220px] truncate select-text" title={row.comment || '—'}>
                              {row.comment || '—'}
                            </div>
                          </td>
                        )}

                        {/* Action Column: Validate / Details button */}
                        <td className="px-2.5 py-2.5 text-center sticky right-0 bg-[#0F1623] z-10 shadow-[-6px_0_10px_-3px_rgba(0,0,0,0.4)]">
                          <button
                            onClick={() => {
                              router.push(`/alert-review/${row.id}?from=${statusScope}`);
                            }}
                            className="px-3 py-1 text-xs rounded-full border border-[#1E293B] text-white hover:border-[#3B82F6] hover:text-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap bg-[#0F1623]"
                          >
                            {statusScope === 'for_validation' ? 'Review' : 'Details'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}

              {groups.length === 0 && (
                <tr>
                  <td colSpan={cols.length + 2} className="px-4 py-8 text-center text-[#64748B] text-xs">
                    No alerts found matching selected criteria
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Group Alerts Modal */}
      <GroupAlertsModal
        open={showGroupModal}
        onClose={() => setShowGroupModal(false)}
        selectedAlerts={selectedAlertsForGrouping}
        generatedEventId={currentGeneratedEventId}
        generatedEventRef={currentGeneratedEventRef}
        onConfirm={handleConfirmGrouping}
      />

      {/* Event Group Details Modal (View Mode) */}
      <GroupAlertsModal
        open={!!selectedGroupEventId}
        onClose={() => setSelectedGroupEventId(null)}
        selectedAlerts={selectedGroupAlerts}
        generatedEventId={selectedGroupEventId || ''}
        mode="view"
        initialMainAsset={selectedGroupAlerts[0]?.mainAsset || selectedGroupAlerts[0]?.equipmentCode || null}
        initialTier={selectedGroupAlerts[0]?.tier || selectedGroupAlerts[0]?.severity || ''}
        initialSeverity={selectedGroupAlerts[0]?.severity || selectedGroupAlerts[0]?.tier || ''}
        initialDescription={selectedGroupAlerts[0]?.eventDescription || ''}
        initialFocalPoint={selectedGroupAlerts[0]?.focalPoint || null}
      />

      {/* Event Details Modal */}
      <EventDetailsModal
        open={!!selectedAlertDetails}
        onClose={() => {
          setSelectedAlertDetails(null);
        }}
        alert={selectedAlertDetails}
        allAlerts={data}
        statusScope={statusScope}
        onStatusChange={handleStatus}
      />

      {/* Reject Event Modal */}
      <RejectEventModal
        open={pendingRejectAlertId !== null}
        onClose={() => setPendingRejectAlertId(null)}
        onSubmit={handleConfirmRejection}
      />

      {/* Export Confirmation modal matching MR Database */}
      <Dialog.Root open={showExportModal} onOpenChange={setShowExportModal}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[450px] bg-[#111827] rounded-2xl border border-[#1E293B] p-6 shadow-2xl select-none">
            <div className="flex items-center justify-between mb-4">
              <Dialog.Title className="text-base font-semibold text-white">
                Export Alerts to Excel
              </Dialog.Title>
              <Dialog.Close className="text-[#64748B] hover:text-white transition-colors cursor-pointer">
                <X size={18} />
              </Dialog.Close>
            </div>
            <p className="text-xs text-[#94A3B8] mb-6 leading-relaxed">
              Are you sure you want to download the current {statusScope === 'for_validation' ? 'To be Reviewed' : statusScope === 'validated_alerts' ? 'Eligible for Event Manager' : 'Rejected Alerts'} alerts? This will export all filtered records in Excel (.xlsx) format.
            </p>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#1E293B]">
              <button
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 text-xs rounded-full border border-[#1E293B] text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => { downloadExcel(); setShowExportModal(false); }}
                className="px-4 py-2 text-xs rounded-full bg-[#3B82F6] text-white font-medium hover:bg-[#2563EB] transition-colors cursor-pointer"
              >
                Download
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
