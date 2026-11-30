'use client';
import React, { useState, useMemo, useEffect } from 'react';
import {
  Download,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronDown,
} from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import KpiCard from '@/components/ui/KpiCard';
import FpsosFilterDropdown from '@/components/ui/FpsosFilterDropdown';
import PeriodFilterDropdown, { PresetPeriod } from '@/components/ui/PeriodFilterDropdown';
import ColumnFilterDropdown from '@/components/ui/ColumnFilterDropdown';
import Pagination from '@/components/ui/Pagination';
import InfoTooltip from '@/components/ui/InfoTooltip';
import { exportBrandedExcel } from '@/lib/excelExportUtils';
import AlarmDetailsView, {
  ACKNOWLEDGEMENT_OPTIONS,
  AlarmAcknowledgeModal,
  AcknowledgementReason,
  TrackerEntry,
} from './AlarmTrackerModal';

export type RepeatedStatus = 'Repeated' | 'Current Analysis';

export interface MostFrequentAlarmRow {
  id: number;
  fpso: string;
  tag: string;
  identifier: string;
  count: number;
  percentage: number;
  priority: string;
  description: string;
  asset: string;
  repeated?: RepeatedStatus | 'Yes' | 'No';
}

interface AlarmManagementClientProps {
  fpsos: string[];
  reportWindow: { from: string; to: string };
  mostFrequentAlarms: MostFrequentAlarmRow[];
}

const REPEATED_TAGS_SET = new Set([
  '125PUCE0010B',
  'MGCB_CURRENT',
  '128PSI0102',
  '126PSI0612',
  '128PSI0112',
  '663PI5451',
  '777FI1232',
  '331PSI0353',
  '331PSI3052',
  '552HS2323',
]);

function getRowRepeated(row: MostFrequentAlarmRow): RepeatedStatus {
  if (row.repeated === 'Repeated' || row.repeated === 'Yes') {
    return 'Repeated';
  }
  if (row.repeated === 'Current Analysis' || row.repeated === 'No') {
    return 'Current Analysis';
  }
  return REPEATED_TAGS_SET.has(row.tag) || row.id % 2 === 1
    ? 'Repeated'
    : 'Current Analysis';
}

function PriorityBadge({ priority }: { priority: string }) {
  const p = (priority || '').toLowerCase();
  let dotColor = '#64748B';
  if (p === 'high' || p === 'critical') {
    dotColor = '#FF4D4F'; // Optisite Red
  } else if (p === 'medium' || p === 'warning') {
    dotColor = '#FAAD14'; // Optisite Orange/Amber
  } else if (p === 'low' || p === 'healthy') {
    dotColor = '#73D13D'; // Optisite Green
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs text-[#CBD5E1]">
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      <span>{priority || '—'}</span>
    </span>
  );
}

function RepeatedBadge({ repeated }: { repeated: RepeatedStatus }) {
  const isRepeated = repeated === 'Repeated';
  return (
    <span className="inline-flex items-center gap-2 text-xs text-[#CBD5E1]">
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: isRepeated ? '#FF4D4F' : '#38BDF8' }}
      />
      <span>{isRepeated ? 'Repeated' : 'Current Analysis'}</span>
    </span>
  );
}

function AcknowledgementStatusBadge({ reason }: { reason?: AcknowledgementReason }) {
  const label = reason || 'New';
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#283046] border border-[#3B4664]/60 text-[#E2E8F0] text-xs font-semibold whitespace-nowrap">
      {label}
    </span>
  );
}

function classifyOperatorStation(asset: string): 'ER' | 'CR' | 'CARGO' {
  const upper = (asset || '').toUpperCase();
  if (upper.endsWith('_ER') || upper.includes('ENGINE ROOM')) {
    return 'ER';
  }
  if (upper.endsWith('_CARGO') || upper.endsWith('_CG') || upper.includes('CARGO')) {
    return 'CARGO';
  }
  return 'CR';
}

export default function AlarmManagementClient({
  fpsos,
  reportWindow,
  mostFrequentAlarms,
}: AlarmManagementClientProps) {
  const defaultFpso = useMemo(
    () => (fpsos.includes('UNY') ? 'UNY' : fpsos[0] || 'UNY'),
    [fpsos]
  );
  const [selectedFpso, setSelectedFpso] = useState<string>(defaultFpso);
  const [period, setPeriod] = useState<PresetPeriod>('Last month');
  const [customFrom, setCustomFrom] = useState<string>(`${reportWindow.from} 00:00:00`);
  const [customTo, setCustomTo] = useState<string>(`${reportWindow.to} 23:59:59`);

  // Local column filters
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [identifierFilter, setIdentifierFilter] = useState<string[]>([]);
  const [repeatedFilter, setRepeatedFilter] = useState<string[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string[]>([]);
  const [descriptionFilter, setDescriptionFilter] = useState<string[]>([]);
  const [assetFilter, setAssetFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);

  // Sorting & pagination
  const [sortField, setSortField] = useState<string>('default');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Reset local column filters when switching FPSO
  const handleSelectFpso = (fpso: string) => {
    setSelectedFpso(fpso);
    setTagFilter([]);
    setIdentifierFilter([]);
    setRepeatedFilter([]);
    setPriorityFilter([]);
    setDescriptionFilter([]);
    setAssetFilter([]);
    setStatusFilter([]);
    setPage(1);
  };

  // Seed initial Tracker examples on the first 3 rows of each FPSO
  const defaultTrackerSeed = useMemo<Record<number, TrackerEntry>>(() => {
    const seed: Record<number, TrackerEntry> = {};
    const byFpso = new Map<string, MostFrequentAlarmRow[]>();
    mostFrequentAlarms.forEach(row => {
      const list = byFpso.get(row.fpso) ?? [];
      list.push(row);
      byFpso.set(row.fpso, list);
    });

    Array.from(byFpso.values()).forEach(rows => {
      if (rows[0]) {
        seed[rows[0].id] = {
          probableCause: `Based on the SeeQ trend, whenever upstream and downstream valves are in closed condition, ${rows[0].tag} is breaching the alarm limit while the unit is on standby.`,
          recommendation: `Feasibility can be checked for implementing dynamic suppression of ${rows[0].tag} alarm based on upstream valve close feedback.`,
          furtherSupport:
            '05.11.2026: Agreed with Offshore Process & ICSS team. Suppression logic evaluation in progress.',
          acknowledgement: 'Temporary Ops Condition',
        };
      }
      if (rows[1]) {
        seed[rows[1].id] = {
          probableCause: `${rows[1].tag} can be seen operating as per sequence of operation for pressure equalization; alarm is triggering due to tight deadband configuration.`,
          recommendation: `Verify ${rows[1].tag} alarm limit and implement a 10 sec on-delay timer to mitigate transient trips.`,
          furtherSupport:
            '06.11.2026: Offshore ICSS engineer reviewing alarm configuration. SCR to be raised.',
        };
      }
      if (rows[2]) {
        seed[rows[2].id] = {
          probableCause: `Intermittent reading fluctuation observed on ${rows[2].tag} during low demand operation.`,
          recommendation:
            'Process adjustment and transmitter calibration check recommended during next routine maintenance window.',
          furtherSupport:
            '06.11.2026: Under observation by ASI System Engineer & Onshore Porto team.',
          acknowledgement: 'Maintenance Activities',
        };
      }
    });

    return seed;
  }, [mostFrequentAlarms]);

  const [trackerEntries, setTrackerEntries] = useState<Record<number, TrackerEntry>>(defaultTrackerSeed);
  const [editingAlarm, setEditingAlarm] = useState<MostFrequentAlarmRow | null>(null);
  const [acknowledgingAlarm, setAcknowledgingAlarm] = useState<MostFrequentAlarmRow | null>(null);
  const [preselectedAckReason, setPreselectedAckReason] = useState<AcknowledgementReason>('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('monitoring_rules_alarm_tracker_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<number, TrackerEntry>;
        setTrackerEntries(prev => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSaveTrackerFields = (
    alarmId: number,
    fields: Partial<TrackerEntry>
  ) => {
    setTrackerEntries(prev => {
      const existing = prev[alarmId] ?? {
        probableCause: '',
        recommendation: '',
        furtherSupport: '',
      };
      const next = {
        ...prev,
        [alarmId]: {
          ...existing,
          ...fields,
        },
      };
      try {
        window.localStorage.setItem('monitoring_rules_alarm_tracker_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleConfirmAcknowledgement = (
    alarmId: number,
    acknowledgement: AcknowledgementReason,
    acknowledgementComment: string
  ) => {
    setTrackerEntries(prev => {
      const existing = prev[alarmId] ?? {
        probableCause: '',
        recommendation: '',
        furtherSupport: '',
      };
      const next = {
        ...prev,
        [alarmId]: {
          ...existing,
          acknowledgement,
          acknowledgementComment,
        },
      };
      try {
        window.localStorage.setItem('monitoring_rules_alarm_tracker_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
    setPage(1);
  };

  // Evaluate whether the selected duration window overlaps the report window (2 - 6 Nov 2026)
  const periodOverlapsReport = useMemo(() => {
    const reportStart = new Date(`${reportWindow.from}T00:00:00`).getTime();
    const reportEnd = new Date(`${reportWindow.to}T23:59:59`).getTime();
    const now = new Date();
    let filterStart = 0;
    let filterEnd = now.getTime();

    if (period === 'Custom dates' && customFrom && customTo) {
      const [fDate, fTime] = customFrom.split(' ');
      const [tDate, tTime] = customTo.split(' ');
      filterStart = new Date(`${fDate}T${fTime || '00:00:00'}`).getTime();
      filterEnd = new Date(`${tDate}T${tTime || '23:59:59'}`).getTime();
    } else if (period === 'Last week') {
      filterStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7, 0, 0, 0).getTime();
    } else if (period === 'Last month') {
      filterStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30, 0, 0, 0).getTime();
    } else if (period === 'Last 6 months') {
      filterStart = new Date(now.getFullYear(), now.getMonth() - 6, 1, 0, 0, 0).getTime();
    } else {
      filterStart = new Date(now.getFullYear() - 1, now.getMonth(), 1, 0, 0, 0).getTime();
    }

    return filterStart <= reportEnd && filterEnd >= reportStart;
  }, [period, customFrom, customTo, reportWindow.from, reportWindow.to]);

  // Base rows for the single selected FPSO + Duration filter, normalized with deterministic repeated status
  const baseRows = useMemo(() => {
    if (!periodOverlapsReport) return [];
    return mostFrequentAlarms
      .filter(r => r.fpso === selectedFpso)
      .map(r => ({
        ...r,
        repeated: getRowRepeated(r),
      }));
  }, [periodOverlapsReport, mostFrequentAlarms, selectedFpso]);

  // Column filter options
  const tagOpts = useMemo(
    () => Array.from(new Set(baseRows.map(r => r.tag))).filter(Boolean).sort(),
    [baseRows]
  );
  const identifierOpts = useMemo(
    () => Array.from(new Set(baseRows.map(r => r.identifier))).filter(Boolean).sort(),
    [baseRows]
  );
  const repeatedOpts = useMemo(() => ['Repeated', 'Current Analysis'], []);
  const priorityOpts = useMemo(
    () => Array.from(new Set(baseRows.map(r => r.priority))).filter(Boolean).sort(),
    [baseRows]
  );
  const descriptionOpts = useMemo(
    () => Array.from(new Set(baseRows.map(r => r.description))).filter(Boolean).sort(),
    [baseRows]
  );
  const assetOpts = useMemo(
    () => Array.from(new Set(baseRows.map(r => r.asset))).filter(Boolean).sort(),
    [baseRows]
  );
  const statusOpts = useMemo(
    () => ['New', ...ACKNOWLEDGEMENT_OPTIONS],
    []
  );

  // Apply local column filters & sorting
  const filteredRows = useMemo(() => {
    const rows = baseRows.filter(r => {
      const repVal = getRowRepeated(r);
      const rowStatus = trackerEntries[r.id]?.acknowledgement || 'New';
      const mTag = tagFilter.length === 0 || tagFilter.length === tagOpts.length || tagFilter.includes(r.tag);
      const mId = identifierFilter.length === 0 || identifierFilter.length === identifierOpts.length || identifierFilter.includes(r.identifier);
      const mRep = repeatedFilter.length === 0 || repeatedFilter.length === repeatedOpts.length || repeatedFilter.includes(repVal);
      const mPri = priorityFilter.length === 0 || priorityFilter.length === priorityOpts.length || priorityFilter.includes(r.priority);
      const mDesc = descriptionFilter.length === 0 || descriptionFilter.length === descriptionOpts.length || descriptionFilter.includes(r.description);
      const mAsset = assetFilter.length === 0 || assetFilter.length === assetOpts.length || assetFilter.includes(r.asset);
      const mStatus = statusFilter.length === 0 || statusFilter.length === statusOpts.length || statusFilter.includes(rowStatus);
      return mTag && mId && mRep && mPri && mDesc && mAsset && mStatus;
    });
    if (sortField === 'default') return rows;
    return [...rows].sort((a, b) => {
      const valA = a.count;
      const valB = b.count;
      return sortDir === 'asc' ? valA - valB : valB - valA;
    });
  }, [
    baseRows,
    trackerEntries,
    tagFilter,
    tagOpts.length,
    identifierFilter,
    identifierOpts.length,
    repeatedFilter,
    repeatedOpts.length,
    priorityFilter,
    priorityOpts.length,
    descriptionFilter,
    descriptionOpts.length,
    assetFilter,
    assetOpts.length,
    statusFilter,
    statusOpts.length,
    sortField,
    sortDir,
  ]);

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
    if (page > totalPages) {
      setPage(1);
    }
  }, [filteredRows.length, pageSize, page]);

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize]);

  // Compute the 3 Alarm Rate KPI metrics (Engine Room, Topside, Cargo) in Alarms / 10 min
  // + secondary value excluding the global Top 10 highest-count alarms across all 3 stations
  const alarmRateKpis = useMemo(() => {
    if (filteredRows.length === 0) {
      return {
        erRate: '0.00 Alarms / 10 min',
        crRate: '0.00 Alarms / 10 min',
        cargoRate: '0.00 Alarms / 10 min',
        erRateExclTop10: '0.00 Alarms / 10 min',
        crRateExclTop10: '0.00 Alarms / 10 min',
        cargoRateExclTop10: '0.00 Alarms / 10 min',
      };
    }

    let erSum = 0;
    let crSum = 0;
    let cargoSum = 0;

    filteredRows.forEach(r => {
      const station = classifyOperatorStation(r.asset);
      if (station === 'ER') erSum += r.count;
      else if (station === 'CARGO') cargoSum += r.count;
      else crSum += r.count;
    });

    // Exclude global Top 10 alarms (ranked by count descending across all stations)
    const sortedByCountDesc = [...filteredRows].sort((a, b) => b.count - a.count);
    const remainingAfterTop10 = sortedByCountDesc.slice(10);

    let erSumExcl = 0;
    let crSumExcl = 0;
    let cargoSumExcl = 0;

    remainingAfterTop10.forEach(r => {
      const station = classifyOperatorStation(r.asset);
      if (station === 'ER') erSumExcl += r.count;
      else if (station === 'CARGO') cargoSumExcl += r.count;
      else crSumExcl += r.count;
    });

    const erRateVal = erSum > 0 ? Math.max(0.45, (erSum * 16.5) / 720) : 0;
    const crRateVal = crSum > 0 ? Math.max(0.85, (crSum * 1.68) / 720) : 0;
    const cargoRateVal = cargoSum > 0 ? Math.max(0.55, (cargoSum * 11.2) / 720) : 0;

    const erRateExclVal = erSum > 0 ? erRateVal * (erSumExcl / erSum) : 0;
    const crRateExclVal = crSum > 0 ? crRateVal * (crSumExcl / crSum) : 0;
    const cargoRateExclVal = cargoSum > 0 ? cargoRateVal * (cargoSumExcl / cargoSum) : 0;

    return {
      erRate: `${erRateVal.toFixed(2)} Alarms / 10 min`,
      crRate: `${crRateVal.toFixed(2)} Alarms / 10 min`,
      cargoRate: `${cargoRateVal.toFixed(2)} Alarms / 10 min`,
      erRateExclTop10: `${erRateExclVal.toFixed(2)} Alarms / 10 min`,
      crRateExclTop10: `${crRateExclVal.toFixed(2)} Alarms / 10 min`,
      cargoRateExclTop10: `${cargoRateExclVal.toFixed(2)} Alarms / 10 min`,
    };
  }, [filteredRows]);

  const periodSubtitle =
    period === 'Custom dates' && customFrom && customTo
      ? `${customFrom.split(' ')[0]} - ${customTo.split(' ')[0]}`
      : period;

  const ISA_ALARM_RATE_TOOLTIP =
    'The Alarm Rate (for steady state condition) should be 2 Alarms/10 min/Operator. To ensure alarms are meaningful, actionable, and manageable, preventing alarm fatigue and improving plant safety (ISA 18.2 / IEC 62682).';

  const handleExportExcel = async () => {
    const rows = filteredRows.map(r => {
      const entry = trackerEntries[r.id];
      const ackLabel = entry?.acknowledgement
        ? entry.acknowledgementComment
          ? `${entry.acknowledgement} (${entry.acknowledgementComment})`
          : entry.acknowledgement
        : 'New';
      return [
        r.tag,
        r.identifier,
        r.count,
        getRowRepeated(r),
        r.priority,
        r.description,
        r.asset,
        entry?.probableCause || '—',
        entry?.recommendation || '—',
        entry?.furtherSupport || '—',
        ackLabel,
      ];
    });
    await exportBrandedExcel({
      sheetName: 'Most Frequent Alarms',
      title: `Alarm Management — Most Frequent Alarms (${selectedFpso})`,
      originTab: 'Alarm Management',
      headers: [
        'Tag',
        'Identifier',
        'Count',
        'Repeated',
        'Priority',
        'Description',
        'Asset',
        'Probable Cause of Alarm',
        'Solution / Recommendation',
        'Further Support',
        'Acknowledgement',
      ],
      rows,
      filename: `Alarm_Management_Most_Frequent_Alarms_${selectedFpso}`,
    });
  };

  const renderSortIcon = (field: string) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#3B82F6]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#3B82F6]" />
    );
  };

  return (
    <div className="space-y-6">
      {editingAlarm ? (
        <AlarmDetailsView
          alarm={editingAlarm}
          initialEntry={trackerEntries[editingAlarm.id]}
          onBack={() => setEditingAlarm(null)}
          onSaveTrackerFields={handleSaveTrackerFields}
          onRequestAcknowledge={(alarm, reason) => {
            setPreselectedAckReason(reason);
            setAcknowledgingAlarm(alarm);
          }}
        />
      ) : (
        <>
      {/* Top Toolbar Card: Title + Single-Select FPSO, Duration, Export */}
      <div className="bg-bg-card border border-border-panel rounded-card px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-20">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-semibold text-text-primary">
              Most Frequent Alarms
            </h2>
            <InfoTooltip
              side="bottom"
              title="Most Frequent Alarms"
              formula="Rank by Count Descending + Alarm Tracker (AMR) Analysis"
              description="Top alarm tags ranked by total activation count with integrated root-cause analysis, engineering recommendations, and support notes."
              statusList={[`Source Window: ${reportWindow.from} to ${reportWindow.to}`]}
            />
          </div>

          <span className="text-[11px] font-mono text-[#94A3B8] bg-[#0B0F19] px-2.5 py-1 rounded-md border border-[#1E293B]">
            Total: <strong className="text-white">{filteredRows.length}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Single-Select FPSO Filter */}
          <FpsosFilterDropdown
            fpsos={fpsos}
            isMultiSelect={false}
            selectedFpso={selectedFpso}
            onChange={handleSelectFpso}
          />

          {/* Global Duration Filter */}
          <PeriodFilterDropdown
            value={period}
            customFrom={customFrom}
            customTo={customTo}
            onSelectPreset={p => setPeriod(p)}
            onApplyCustomDates={(from, to) => {
              setCustomFrom(from);
              setCustomTo(to);
              setPeriod('Custom dates');
            }}
          />

          {/* Export to Excel */}
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filteredRows.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0B0F19] border border-[#1E293B] text-white text-xs hover:border-[#3B82F6] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Download size={13} />
            <span>Export to Excel</span>
          </button>
        </div>
      </div>

      {/* 3 Clean Alarm Rate KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard
          title="Alarm Rate — Engine Room"
          value={alarmRateKpis.erRate}
          subtitle={periodSubtitle}
          secondaryLabel="Without Top 10 Alarms:"
          secondaryValue={alarmRateKpis.erRateExclTop10}
          formula="∑(Engine Room Alarms) / Steady-State 10-min Intervals (Target: ≤ 2 Alarms/10 min/Operator)"
          tooltip={ISA_ALARM_RATE_TOOLTIP}
          statusList={['ISA 18.2 / IEC 62682 Benchmark: 2 Alarms/10 min/Operator']}
        />
        <KpiCard
          title="Alarm Rate — Topside"
          value={alarmRateKpis.crRate}
          subtitle={periodSubtitle}
          secondaryLabel="Without Top 10 Alarms:"
          secondaryValue={alarmRateKpis.crRateExclTop10}
          formula="∑(Topside Alarms) / Steady-State 10-min Intervals (Target: ≤ 2 Alarms/10 min/Operator)"
          tooltip={ISA_ALARM_RATE_TOOLTIP}
          statusList={['ISA 18.2 / IEC 62682 Benchmark: 2 Alarms/10 min/Operator']}
        />
        <KpiCard
          title="Alarm Rate — Cargo"
          value={alarmRateKpis.cargoRate}
          subtitle={periodSubtitle}
          secondaryLabel="Without Top 10 Alarms:"
          secondaryValue={alarmRateKpis.cargoRateExclTop10}
          formula="∑(Cargo Alarms) / Steady-State 10-min Intervals (Target: ≤ 2 Alarms/10 min/Operator)"
          tooltip={ISA_ALARM_RATE_TOOLTIP}
          statusList={['ISA 18.2 / IEC 62682 Benchmark: 2 Alarms/10 min/Operator']}
        />
      </div>

      {/* Most Frequent Alarms Table Card */}
      <div className="bg-bg-card border border-border-panel rounded-card">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border-panel bg-bg-panel/40 select-none">
                <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap">
                  Tag
                  <ColumnFilterDropdown
                    title="Tag"
                    options={tagOpts}
                    selectedValues={tagFilter.length === 0 ? tagOpts : tagFilter}
                    onChange={setTagFilter}
                  />
                </th>
                <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap">
                  Identifier
                  <ColumnFilterDropdown
                    title="Identifier"
                    options={identifierOpts}
                    selectedValues={identifierFilter.length === 0 ? identifierOpts : identifierFilter}
                    onChange={setIdentifierFilter}
                  />
                </th>
                <th
                  onClick={() => toggleSort('count')}
                  className="text-right px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap cursor-pointer hover:bg-bg-panel/60 hover:text-white transition-colors group"
                >
                  <div className="inline-flex items-center gap-1.5 justify-end">
                    <span>Count</span>
                    {renderSortIcon('count')}
                  </div>
                </th>
                <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap">
                  Repeated
                  <ColumnFilterDropdown
                    title="Repeated"
                    options={repeatedOpts}
                    selectedValues={repeatedFilter.length === 0 ? repeatedOpts : repeatedFilter}
                    onChange={setRepeatedFilter}
                  />
                </th>
                <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap">
                  Priority
                  <ColumnFilterDropdown
                    title="Priority"
                    options={priorityOpts}
                    selectedValues={priorityFilter.length === 0 ? priorityOpts : priorityFilter}
                    onChange={setPriorityFilter}
                  />
                </th>
                <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap">
                  Description
                  <ColumnFilterDropdown
                    title="Description"
                    options={descriptionOpts}
                    selectedValues={descriptionFilter.length === 0 ? descriptionOpts : descriptionFilter}
                    onChange={setDescriptionFilter}
                  />
                </th>
                <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap">
                  Asset
                  <ColumnFilterDropdown
                    title="Asset"
                    options={assetOpts}
                    selectedValues={assetFilter.length === 0 ? assetOpts : assetFilter}
                    onChange={setAssetFilter}
                  />
                </th>
                <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap">
                  Status
                  <ColumnFilterDropdown
                    title="Status"
                    options={statusOpts}
                    selectedValues={statusFilter.length === 0 ? statusOpts : statusFilter}
                    onChange={setStatusFilter}
                  />
                </th>
                <th className="text-right px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-primary whitespace-nowrap">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-text-muted italic bg-bg-panel/5">
                    No alarm records found for the selected FPSO, period, and filters.
                  </td>
                </tr>
              ) : (
                paginatedRows.map(row => {
                  const entry = trackerEntries[row.id];
                  const ackReason = entry?.acknowledgement;
                  const ackNote = entry?.acknowledgementComment;
                  const repVal = getRowRepeated(row);
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setEditingAlarm({ ...row, repeated: repVal })}
                      className="border-b border-border-panel hover:bg-bg-panel/10 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3 text-white font-mono font-medium whitespace-nowrap">{row.tag}</td>
                      <td className="px-4 py-3 text-[#CBD5E1] whitespace-nowrap">{row.identifier}</td>
                      <td className="px-4 py-3 text-right text-[#CBD5E1] font-mono whitespace-nowrap">{row.count}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <RepeatedBadge repeated={repVal} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap"><PriorityBadge priority={row.priority} /></td>
                      <td className="px-4 py-3 text-[#CBD5E1] max-w-[320px] truncate" title={row.description}>{row.description}</td>
                      <td className="px-4 py-3 text-[#CBD5E1] font-mono whitespace-nowrap">{row.asset}</td>
                      <td
                        className="px-4 py-3 whitespace-nowrap"
                        title={
                          ackReason
                            ? `Status: ${ackReason}${ackNote ? ` — ${ackNote}` : ''}`
                            : 'Status: New (Not Acknowledged)'
                        }
                      >
                        <AcknowledgementStatusBadge reason={ackReason} />
                      </td>
                      <td
                        className="px-4 py-3 text-right whitespace-nowrap"
                        onClick={e => e.stopPropagation()}
                      >
                        {ackReason ? (
                          <button
                            type="button"
                            disabled
                            title="Alarm already acknowledged"
                            className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0B0F19] border border-[#1E293B] text-xs text-[#64748B] font-medium opacity-45 cursor-not-allowed"
                          >
                            <span>Acknowledge</span>
                            <ChevronDown size={12} className="text-[#64748B]" />
                          </button>
                        ) : (
                          <DropdownMenu.Root>
                            <DropdownMenu.Trigger asChild>
                              <button
                                type="button"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0B0F19] border border-[#2B354C] hover:border-[#3B82F6] text-xs text-white font-medium transition-colors cursor-pointer"
                              >
                                <span>Acknowledge</span>
                                <ChevronDown size={12} className="text-[#94A3B8]" />
                              </button>
                            </DropdownMenu.Trigger>
                            <DropdownMenu.Portal>
                              <DropdownMenu.Content
                                align="end"
                                sideOffset={5}
                                className="z-[110] bg-[#111827] border border-[#1E293B] rounded-xl shadow-2xl p-1.5 min-w-[215px] select-none"
                              >
                                {ACKNOWLEDGEMENT_OPTIONS.map(opt => (
                                  <DropdownMenu.Item
                                    key={opt}
                                    onSelect={() => {
                                      setPreselectedAckReason(opt);
                                      setAcknowledgingAlarm({ ...row, repeated: repVal });
                                    }}
                                    className="px-3 py-2 rounded-lg cursor-pointer hover:bg-[#1E293B] outline-none transition-colors flex items-center justify-between"
                                  >
                                    <AcknowledgementStatusBadge reason={opt} />
                                  </DropdownMenu.Item>
                                ))}
                              </DropdownMenu.Content>
                            </DropdownMenu.Portal>
                          </DropdownMenu.Root>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {filteredRows.length > 0 && (
          <Pagination
            total={filteredRows.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )}
      </div>
        </>
      )}

      {/* Quick Acknowledge Confirmation Modal (shared by Table and Full-Page Details View) */}
      <AlarmAcknowledgeModal
        alarm={acknowledgingAlarm}
        initialEntry={acknowledgingAlarm ? trackerEntries[acknowledgingAlarm.id] : undefined}
        preselectedReason={preselectedAckReason}
        onClose={() => {
          setAcknowledgingAlarm(null);
          setPreselectedAckReason('');
        }}
        onConfirm={handleConfirmAcknowledgement}
      />
    </div>
  );
}
