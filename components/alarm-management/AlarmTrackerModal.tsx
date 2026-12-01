'use client';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  X,
  Check,
  ExternalLink,
  CheckCircle2,
  ChevronDown,
  ArrowLeft,
  Info,
  PlusCircle,
} from 'lucide-react';
import SeverityBadge from '@/components/ui/SeverityBadge';
import type { MostFrequentAlarmRow } from './AlarmManagementClient';

export const ACKNOWLEDGEMENT_OPTIONS = [
  'Temporary Ops Condition',
  'Maintenance Activities',
  'Others',
] as const;

export type AcknowledgementReason = (typeof ACKNOWLEDGEMENT_OPTIONS)[number] | '';

export interface TrackerEntry {
  probableCause: string;
  recommendation: string;
  furtherSupport: string;
  acknowledgement?: AcknowledgementReason;
  acknowledgementComment?: string;
  eventRef?: string;
  eventSeverity?: string;
  eventDescription?: string;
}

interface AlarmDetailsViewProps {
  alarm: MostFrequentAlarmRow;
  initialEntry?: TrackerEntry;
  trackerHistory: Array<{
    alarm: MostFrequentAlarmRow;
    entry?: TrackerEntry;
  }>;
  onBack: () => void;
  onSaveTrackerFields: (
    alarmId: number,
    fields: Partial<TrackerEntry>
  ) => void;
  onRequestAcknowledge: (alarm: MostFrequentAlarmRow, reason: AcknowledgementReason) => void;
}

interface AlarmAcknowledgeModalProps {
  alarm: MostFrequentAlarmRow | null;
  initialEntry?: TrackerEntry;
  preselectedReason?: AcknowledgementReason;
  onClose: () => void;
  onConfirm: (
    alarmId: number,
    acknowledgement: AcknowledgementReason,
    acknowledgementComment: string
  ) => void;
}

function PriorityDot({ priority }: { priority: string }) {
  const p = (priority || '').toLowerCase();
  let dotColor = '#64748B';
  if (p === 'high' || p === 'critical') dotColor = '#FF4D4F';
  else if (p === 'medium' || p === 'warning') dotColor = '#FAAD14';
  else if (p === 'low' || p === 'healthy') dotColor = '#73D13D';

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[#E2E8F0]">
      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
      <span>{priority || '—'}</span>
    </span>
  );
}

export function AlarmAcknowledgeModal({
  alarm,
  initialEntry,
  preselectedReason,
  onClose,
  onConfirm,
}: AlarmAcknowledgeModalProps) {
  const [reason, setReason] = useState<AcknowledgementReason>('Temporary Ops Condition');
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (alarm) {
      setReason(
        preselectedReason !== undefined && preselectedReason !== ''
          ? preselectedReason
          : initialEntry?.acknowledgement || 'Temporary Ops Condition'
      );
      setComment(initialEntry?.acknowledgementComment || '');
    }
  }, [alarm, initialEntry, preselectedReason]);

  if (!alarm) return null;

  const isOthersMissingComment = reason === 'Others' && comment.trim().length === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason || isOthersMissingComment) return;
    onConfirm(alarm.id, reason, comment.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#161923] border border-[#2B3142] rounded-xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#2B3142] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#3B82F6]" />
            <h3 className="text-sm font-semibold text-white">Acknowledge Alarm</h3>
            <span className="px-2 py-0.5 rounded bg-[#232838] border border-[#334155] text-[11px] font-mono text-white">
              {alarm.tag}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-white transition-colors p-1 rounded-md hover:bg-[#232838] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-[#94A3B8]">
            Confirm acknowledgement status and enter comment for{' '}
            <strong className="text-white font-mono">{alarm.tag}</strong> ({alarm.identifier}):
          </p>

          <div>
            <label className="block text-xs font-semibold text-white mb-1.5">
              Status
            </label>
            <div className="relative">
              <select
                value={reason}
                onChange={e => setReason(e.target.value as AcknowledgementReason)}
                className="w-full appearance-none rounded-lg bg-[#0B0F19] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none px-3.5 py-2.5 pr-9 text-xs text-white cursor-pointer"
              >
                {ACKNOWLEDGEMENT_OPTIONS.map(opt => (
                  <option key={opt} value={opt} className="bg-[#161923] text-white">
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="text-[#94A3B8] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-white">
                {reason === 'Others' ? 'Comment (Required)' : 'Comment'}
              </label>
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={e => setComment(e.target.value)}
              className="w-full rounded-lg bg-[#0B0F19] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none px-3.5 py-2 text-xs text-white resize-y"
            />
          </div>

          {/* Footer */}
          <div className="pt-2 border-t border-[#2B3142] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-full border border-[#334155] text-xs text-[#CBD5E1] hover:text-white hover:border-[#475569] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!reason || isOthersMissingComment}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-40 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Confirm</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateAlarmEventModalProps {
  open: boolean;
  alarm: MostFrequentAlarmRow;
  generatedEventRef: string;
  initialSeverity?: string;
  initialDescription?: string;
  onClose: () => void;
  onConfirm: (eventRef: string, severity: string, description: string) => void;
}

function CreateAlarmEventModal({
  open,
  alarm,
  generatedEventRef,
  initialSeverity,
  initialDescription,
  onClose,
  onConfirm,
}: CreateAlarmEventModalProps) {
  const [selectedSeverity, setSelectedSeverity] = useState('Select');
  const [description, setDescription] = useState('');
  const [severityError, setSeverityError] = useState<string | null>(null);
  const [descError, setDescError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedSeverity(initialSeverity || 'Select');
      setDescription(initialDescription || '');
      setSeverityError(null);
      setDescError(null);
    }
  }, [open, initialSeverity, initialDescription]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let hasErr = false;
    if (!selectedSeverity || selectedSeverity === 'Select') {
      setSeverityError('Please select a Severity before releasing to Event Manager.');
      hasErr = true;
    }
    if (!description.trim()) {
      setDescError('Please provide an event description to complete the release.');
      hasErr = true;
    }
    if (hasErr) return;

    onConfirm(generatedEventRef, selectedSeverity, description.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#111827] border border-[#1E293B] rounded-2xl p-6 shadow-2xl text-white"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3.5 border-b border-[#1E293B]">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-semibold text-white">Create Event</h3>
            <span className="px-2 py-0.5 rounded bg-[#1E293B] border border-[#334155]/50 text-[11px] font-mono text-white">
              {alarm.tag}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#64748B] hover:text-white transition-colors cursor-pointer p-1"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Event Ref. */}
          <div>
            <span className="text-xs text-[#94A3B8] block mb-1">Event Ref.:</span>
            <span className="font-mono text-xs text-[#60A5FA] flex items-center gap-1.5 font-medium">
              <ExternalLink size={12} />
              <span>{generatedEventRef}</span>
            </span>
          </div>

          {/* Severity * */}
          <div className="space-y-1.5">
            <label className="text-xs text-[#94A3B8] block">
              Severity <span className="text-[#60A5FA]">*</span>
            </label>
            <div className="relative">
              <select
                value={selectedSeverity}
                onChange={e => {
                  setSelectedSeverity(e.target.value);
                  if (e.target.value !== 'Select') setSeverityError(null);
                }}
                className={`w-full bg-[#0B0F19] border rounded-lg px-3 py-2 text-xs text-white outline-none appearance-none transition-colors cursor-pointer ${
                  severityError
                    ? 'border-red-500'
                    : 'border-[#1E293B] hover:border-[#3B82F6] focus:border-[#3B82F6]'
                }`}
              >
                <option value="Select" disabled className="bg-[#111827] text-[#64748B]">
                  Select
                </option>
                <option value="Low" className="bg-[#111827] text-white">
                  Low
                </option>
                <option value="Medium" className="bg-[#111827] text-white">
                  Medium
                </option>
                <option value="High" className="bg-[#111827] text-white">
                  High
                </option>
              </select>
              <ChevronDown
                size={14}
                className="absolute right-3 top-2.5 text-[#94A3B8] pointer-events-none"
              />
            </div>
            {severityError && (
              <span className="text-[11px] text-red-400 block">{severityError}</span>
            )}
          </div>

          {/* Event Description * */}
          <div className="space-y-1.5">
            <label className="text-xs text-[#94A3B8] block">
              Event Description<span className="text-[#60A5FA]">*</span>
            </label>
            <textarea
              value={description}
              onChange={e => {
                setDescription(e.target.value);
                if (descError) setDescError(null);
              }}
              rows={4}
              placeholder="Provide a detailed description or root cause justification for grouping these validatd alerts..."
              className={`w-full bg-[#0B0F19] border rounded-lg p-3 text-xs text-white placeholder-[#64748B] outline-none transition-colors resize-none ${
                descError ? 'border-red-500' : 'border-[#1E293B] focus:border-[#3B82F6]'
              }`}
            />
            {descError && <span className="text-[11px] text-red-400 block">{descError}</span>}
          </div>

          {/* Footer Actions matching screenshot */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1E293B]">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs rounded-full border border-[#1E293B] text-white hover:border-[#3B82F6] hover:text-[#3B82F6] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs rounded-full bg-[#60A5FA] hover:bg-[#3B82F6] text-[#0B0F19] font-medium transition-all shadow-sm cursor-pointer"
            >
              Release to Event Manager
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const SLB_CHART_VALUES = [
  50, 54, 58, 63, 98, 35, 40, 45, 16, 43, 38, 60, 64, 78, 52, 58,
  66, 51, 55, 62, 93, 39, 44, 49, 19, 41, 47, 59, 63, 74, 50, 56,
];

function formatDateTimeSecond(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(
    d.getUTCHours()
  )}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

interface TrackerHistoryReadModalProps {
  item: {
    alarm: MostFrequentAlarmRow;
    entry?: TrackerEntry;
  } | null;
  onClose: () => void;
}

function TrackerHistoryReadModal({ item, onClose }: TrackerHistoryReadModalProps) {
  if (!item) return null;
  const { alarm: histAlarm, entry: histEntry } = item;
  const statusLabel = histEntry?.acknowledgement || 'New';
  const weekLabel = histAlarm.week || 'Nov-W4';

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#111827] border border-[#1E293B] rounded-2xl shadow-2xl overflow-hidden text-white"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1E293B] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-sm font-semibold text-white">
              Tracker History: {histAlarm.tag} - {histAlarm.identifier}
            </h3>
            <span className="px-2 py-0.5 rounded bg-[#1E293B] border border-[#334155]/50 text-[11px] font-mono text-[#38BDF8] font-medium">
              {weekLabel}
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#283046] border border-[#3B4664]/60 text-[#E2E8F0] text-[11px] font-semibold whitespace-nowrap">
              {statusLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#64748B] hover:text-white transition-colors cursor-pointer p-1"
          >
            <X size={16} />
          </button>
        </div>

        {/* Read-only Fields */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-white">
                Probable Cause of Alarm
              </span>
              <span className="text-[11px] text-[#64748B]">1st Initial Analysis</span>
            </div>
            <div className="w-full rounded-lg bg-[#0B0F19] border border-[#1E293B] px-3.5 py-2.5 text-xs text-[#E2E8F0] min-h-[64px] whitespace-pre-wrap leading-relaxed select-text">
              {histEntry?.probableCause ? (
                histEntry.probableCause
              ) : (
                <span className="text-[#64748B] italic">No probable cause recorded for this week.</span>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-white">
                Solution / Recommendation
              </span>
              <span className="text-[11px] text-[#64748B]">1st Recommendation</span>
            </div>
            <div className="w-full rounded-lg bg-[#0B0F19] border border-[#1E293B] px-3.5 py-2.5 text-xs text-[#E2E8F0] min-h-[64px] whitespace-pre-wrap leading-relaxed select-text">
              {histEntry?.recommendation ? (
                histEntry.recommendation
              ) : (
                <span className="text-[#64748B] italic">No recommendation recorded for this week.</span>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-white">
                Further Support / Info (Comments)
              </span>
              <span className="text-[11px] text-[#64748B]">
                Onshore/Offshore feedback, WO #, MOCs
              </span>
            </div>
            <div className="w-full rounded-lg bg-[#0B0F19] border border-[#1E293B] px-3.5 py-2.5 text-xs text-[#E2E8F0] min-h-[64px] whitespace-pre-wrap leading-relaxed select-text">
              {histEntry?.furtherSupport ? (
                histEntry.furtherSupport
              ) : (
                <span className="text-[#64748B] italic">No further support notes recorded for this week.</span>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#1E293B] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded-full border border-[#334155] text-xs text-[#CBD5E1] hover:text-white hover:border-[#3B82F6] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AlarmDetailsView({
  alarm,
  initialEntry,
  trackerHistory,
  onBack,
  onSaveTrackerFields,
  onRequestAcknowledge,
}: AlarmDetailsViewProps) {
  const [probableCause, setProbableCause] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [furtherSupport, setFurtherSupport] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  const [viewingHistoryItem, setViewingHistoryItem] = useState<{
    alarm: MostFrequentAlarmRow;
    entry?: TrackerEntry;
  } | null>(null);

  // Timeseries panning & range state (matching Alert Review)
  const [panOffset, setPanOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStartX, setDragStartX] = useState<number>(0);
  const [isTimeRangeOpen, setIsTimeRangeOpen] = useState<boolean>(false);
  const [customRangeStart, setCustomRangeStart] = useState<string>('2026-11-02T00:00');
  const [customRangeEnd, setCustomRangeEnd] = useState<string>('2026-11-06T23:59');
  const [appliedRangeStart, setAppliedRangeStart] = useState<number | null>(null);
  const [appliedRangeEnd, setAppliedRangeEnd] = useState<number | null>(null);
  const timeRangeRef = useRef<HTMLDivElement>(null);

  const defaultStartMs = useMemo(() => new Date('2026-11-02T00:00:00Z').getTime(), []);
  const defaultEndMs = useMemo(() => new Date('2026-11-06T23:59:59Z').getTime(), []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (timeRangeRef.current && !timeRangeRef.current.contains(e.target as Node)) {
        setIsTimeRangeOpen(false);
      }
    }
    if (isTimeRangeOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isTimeRangeOpen]);

  const { rangeStartMs, rangeEndMs, rangeDurationMs, rangeLabel } = useMemo(() => {
    const s = appliedRangeStart !== null ? appliedRangeStart : defaultStartMs;
    const e = appliedRangeEnd !== null ? appliedRangeEnd : defaultEndMs;
    const duration = Math.max(e - s, 3600000);
    const label = `${formatDateTimeSecond(s)} - ${formatDateTimeSecond(e)}`;
    return { rangeStartMs: s, rangeEndMs: e, rangeDurationMs: duration, rangeLabel: label };
  }, [appliedRangeStart, appliedRangeEnd, defaultStartMs, defaultEndMs]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStartX(e.clientX - panOffset);
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const newOffset = e.clientX - dragStartX;
    setPanOffset(Math.max(0, Math.min(600, newOffset)));
  };
  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const shiftMs = (panOffset / 600) * rangeDurationMs;
  const shiftedStartMs = rangeStartMs - shiftMs;
  const shiftedEndMs = rangeEndMs - shiftMs;
  const startDateLabel = new Date(shiftedStartMs).toISOString().slice(0, 10);
  const endDateLabel = new Date(shiftedEndMs).toISOString().slice(0, 10);

  const svgWidth = 650;
  const numPoints = 16;
  const chartPoints: [number, number][] = [];
  const shift = Math.round(panOffset / 15) + (alarm.id % 5);
  const masterLen = SLB_CHART_VALUES.length;
  for (let i = 0; i < numPoints; i++) {
    const x = (i / (numPoints - 1)) * svgWidth;
    const shiftedIdx = ((i - shift) % masterLen + masterLen) % masterLen;
    const baseVal = SLB_CHART_VALUES[shiftedIdx] || 50;
    const y = Math.max(4, Math.min(96, 100 - baseVal));
    chartPoints.push([x, y]);
  }
  const pathD = chartPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(' ');
  const timeseriesTag = `pi:${alarm.fpso}:FPSO:${alarm.tag}`;

  useEffect(() => {
    setProbableCause(initialEntry?.probableCause ?? '');
    setRecommendation(initialEntry?.recommendation ?? '');
    setFurtherSupport(initialEntry?.furtherSupport ?? '');
    setSavedToast(false);
  }, [alarm.id, initialEntry?.probableCause, initialEntry?.recommendation, initialEntry?.furtherSupport]);

  const currentStatusLabel = initialEntry?.acknowledgement || 'New';
  const currentComment = initialEntry?.acknowledgementComment || '—';
  const generatedEventRef = initialEntry?.eventRef || `${alarm.fpso}26-EVT-${alarm.id}`;
  const weekLabel = alarm.week || 'Nov-W4';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveTrackerFields(alarm.id, {
      probableCause: probableCause.trim(),
      recommendation: recommendation.trim(),
      furtherSupport: furtherSupport.trim(),
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleConfirmCreateEvent = (
    eventRef: string,
    eventSeverity: string,
    eventDescription: string
  ) => {
    onSaveTrackerFields(alarm.id, {
      eventRef,
      eventSeverity,
      eventDescription,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Navigation & Header Bar: I (Tag) - II (Identifier) + III (Week) */}
      <div className="flex items-center justify-between gap-4 flex-wrap pb-3 border-b border-[#1E293B]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 text-white hover:text-[#38BDF8] transition-colors cursor-pointer group"
            title="Back to Most Frequent Alarms"
          >
            <ArrowLeft
              size={16}
              className="text-[#94A3B8] group-hover:text-[#38BDF8] transition-colors"
            />
            <h1 className="text-sm md:text-base font-semibold text-white tracking-tight flex items-center gap-2">
              <span>
                Alarm Details: {alarm.tag} - {alarm.identifier} ({weekLabel})
              </span>
            </h1>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs text-[#94A3B8]">{alarm.asset}</span>
          <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#1E293B] text-[#94A3B8] border border-[#334155]/40 font-semibold">
            {alarm.fpso}
          </span>
          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#283046] border border-[#3B4664]/60 text-[#E2E8F0] text-xs font-semibold whitespace-nowrap">
            {currentStatusLabel}
          </span>
        </div>
      </div>

      {/* 2-Column Layout matching Alert Review */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ── Left Column (cols 1-4): Workflow & Review + Tracker History ── */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
              <h3 className="text-xs font-semibold text-white">Workflow & Review</h3>
              <div
                title="Alarm status, acknowledgement & metadata"
                className="text-[#64748B] hover:text-[#94A3B8]"
              >
                <Info size={14} />
              </div>
            </div>

            <div className="space-y-3 text-xs">
              {/* Status Dropdown Row (enabled only when Status is New) */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Status:</span>
                {initialEntry?.acknowledgement ? (
                  <button
                    type="button"
                    disabled
                    title="Alarm already acknowledged"
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0B0F19] border border-[#1E293B] text-[#64748B] text-xs font-normal opacity-50 cursor-not-allowed min-w-[150px]"
                  >
                    <span className="truncate">{currentStatusLabel}</span>
                    <ChevronDown size={13} className="text-[#64748B] shrink-0" />
                  </button>
                ) : (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0B0F19] border border-[#1E293B] text-white text-xs font-normal hover:border-[#3B82F6] transition-colors cursor-pointer min-w-[150px]"
                      >
                        <span className="truncate">{currentStatusLabel}</span>
                        <ChevronDown size={13} className="text-[#94A3B8] shrink-0" />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        sideOffset={4}
                        className="z-[110] bg-[#111827] border border-[#1E293B] rounded-2xl shadow-2xl p-1.5 min-w-[215px] select-none text-xs"
                      >
                        {ACKNOWLEDGEMENT_OPTIONS.map(opt => (
                          <DropdownMenu.Item
                            key={opt}
                            onSelect={() => onRequestAcknowledge(alarm, opt)}
                            className="flex items-center justify-between px-3 py-2 rounded-xl text-xs outline-none transition-colors cursor-pointer text-[#E2E8F0] hover:bg-[#1E293B]"
                          >
                            <span>{opt}</span>
                          </DropdownMenu.Item>
                        ))}
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Tag:</span>
                <span className="font-mono text-white font-medium text-xs">{alarm.tag}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Identifier:</span>
                <span className="text-[#E2E8F0] text-xs text-right">{alarm.identifier}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Week:</span>
                <span className="font-mono text-white text-xs">{weekLabel}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Count:</span>
                <span className="font-mono text-white text-xs">
                  {alarm.count} ({alarm.percentage.toFixed(2)}%)
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Repeated:</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#E2E8F0]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor:
                        alarm.repeated === 'Repeated' || alarm.repeated === 'Yes'
                          ? '#FF4D4F'
                          : '#38BDF8',
                    }}
                  />
                  <span>
                    {alarm.repeated === 'Repeated' || alarm.repeated === 'Yes'
                      ? 'Repeated'
                      : 'Current Analysis'}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Priority:</span>
                <PriorityDot priority={alarm.priority} />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Asset:</span>
                <span className="font-mono text-[#E2E8F0] text-xs">{alarm.asset || '—'}</span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Description:</span>
                <span className="text-[#E2E8F0] text-xs text-right max-w-[210px] leading-relaxed">
                  {alarm.description || '—'}
                </span>
              </div>

              {initialEntry?.eventRef && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8] text-xs">Event Ref.:</span>
                    <span className="font-mono text-xs text-[#60A5FA] flex items-center gap-1 font-medium">
                      <ExternalLink size={11} />
                      <span>{initialEntry.eventRef}</span>
                    </span>
                  </div>
                  {initialEntry.eventSeverity && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#94A3B8] text-xs">Severity:</span>
                      <SeverityBadge severity={initialEntry.eventSeverity} />
                    </div>
                  )}
                </>
              )}

              <div className="flex items-start justify-between gap-2">
                <span className="text-[#94A3B8] text-xs">Comment:</span>
                <span className="text-[#E2E8F0] text-xs text-right max-w-[210px] leading-relaxed select-text">
                  {currentComment}
                </span>
              </div>
            </div>

            {/* Open Workbench & Create Event Buttons */}
            <div className="pt-2 border-t border-[#1E293B] grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => alert('Opening Workbench...')}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0B0F19] border border-[#1E293B] text-white text-xs font-normal hover:border-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ExternalLink size={13} />
                <span>Open Workbench</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCreateEventOpen(true)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0B0F19] border border-[#1E293B] text-white text-xs font-normal hover:border-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <PlusCircle size={13} />
                <span>{initialEntry?.eventRef ? 'Edit Event' : 'Create Event'}</span>
              </button>
            </div>
          </div>

          {/* Tracker History Card (Tag + Identifier instances across weeks) */}
          <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#1E293B]">
              <h3 className="text-xs font-semibold text-white">Tracker History</h3>
              <div
                title={`Weekly tracker history for instance ${alarm.tag} — ${alarm.identifier}`}
                className="text-[#64748B] hover:text-[#94A3B8] cursor-pointer"
              >
                <Info size={14} />
              </div>
            </div>

            {trackerHistory.length === 0 ? (
              <div className="text-xs text-[#64748B] italic py-2">
                No previous tracker records for {alarm.tag} ({alarm.identifier}).
              </div>
            ) : (
              <div className="divide-y divide-[#1E293B]/70">
                {trackerHistory.map(({ alarm: histAlarm, entry: histEntry }) => {
                  const isRep =
                    histAlarm.repeated === 'Repeated' || histAlarm.repeated === 'Yes';
                  const statusText = histEntry?.acknowledgement || 'New';

                  return (
                    <div
                      key={histAlarm.id}
                      onClick={() =>
                        setViewingHistoryItem({ alarm: histAlarm, entry: histEntry })
                      }
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 rounded-lg px-2 -mx-2 transition-colors cursor-pointer hover:bg-[#1E293B]/35"
                    >
                      {/* Left: Tag + Identifier + Repeated dot */}
                      <div className="space-y-1 min-w-0">
                        <div className="font-mono text-xs font-bold text-white truncate">
                          {histAlarm.tag}
                        </div>
                        <div className="text-xs text-[#CBD5E1] truncate">
                          {histAlarm.identifier}
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-[#E2E8F0]">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: isRep ? '#FF4D4F' : '#38BDF8',
                            }}
                          />
                          <span>{isRep ? 'Repeated' : 'Current Analysis'}</span>
                        </div>
                      </div>

                      {/* Right: Week label + Status badge */}
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="font-mono text-xs font-medium text-[#94A3B8]">
                          {histAlarm.week || 'Nov-W4'}
                        </span>
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#283046] border border-[#3B4664]/60 text-[#E2E8F0] text-[11px] font-semibold whitespace-nowrap">
                          {statusText}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Right Column (cols 5-12): Probable Cause, Solution/Recommendation, Further Support + Alert Timeseries ── */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-6 shadow-sm">
            <div className="pb-3 mb-5 border-b border-[#1E293B] flex items-center justify-between">
              <div>
                <h2 className="text-xs font-semibold text-white">
                  Alarm Tracker / Modification Register (AMR)
                </h2>
                <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
                  Engineering root-cause analysis, recommendations & support log
                </span>
              </div>
              {savedToast && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium">
                  <Check size={12} />
                  Saved
                </span>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* 1. Probable Cause of Alarm */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-white">
                    Probable Cause of Alarm
                  </label>
                  <span className="text-[11px] text-[#64748B]">1st Initial Analysis</span>
                </div>
                <textarea
                  rows={4}
                  value={probableCause}
                  onChange={e => setProbableCause(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0F19] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none px-3.5 py-2.5 text-xs text-white resize-y"
                />
              </div>

              {/* 2. Solution / Recommendation */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-white">
                    Solution / Recommendation
                  </label>
                  <span className="text-[11px] text-[#64748B]">1st Recommendation</span>
                </div>
                <textarea
                  rows={4}
                  value={recommendation}
                  onChange={e => setRecommendation(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0F19] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none px-3.5 py-2.5 text-xs text-white resize-y"
                />
              </div>

              {/* 3. Further Support / Info (Comments) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-white">
                    Further Support / Info (Comments)
                  </label>
                  <span className="text-[11px] text-[#64748B]">
                    Onshore/Offshore feedback, WO #, MOCs
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={furtherSupport}
                  onChange={e => setFurtherSupport(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0F19] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none px-3.5 py-2.5 text-xs text-white resize-y"
                />
              </div>

              {/* Save Footer */}
              <div className="pt-3 border-t border-[#1E293B] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onBack}
                  className="px-4 py-1.5 rounded-full border border-[#334155] text-xs text-[#CBD5E1] hover:text-white hover:border-[#475569] transition-colors cursor-pointer"
                >
                  Back to Table
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Tracker Entry</span>
                </button>
              </div>
            </form>
          </div>

          {/* Alert Timeseries Chart Card (matching Alert Review design) */}
          <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#1E293B] flex-wrap gap-2">
              <div>
                <h3 className="text-xs font-semibold text-white">Alert Timeseries</h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[11px] font-mono text-[#94A3B8]">{timeseriesTag}</span>
                  <Info size={12} className="text-[#64748B] cursor-pointer" />
                  <div className="flex items-center gap-2 text-[10px] font-mono pl-2 border-l border-[#1E293B]">
                    <span className="flex items-center gap-1 text-[#EF4444]">
                      <span className="w-2 h-0.5 bg-[#EF4444] inline-block" /> Critical Threshold
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 relative flex-wrap">
                {panOffset > 0 && (
                  <button
                    type="button"
                    onClick={() => setPanOffset(0)}
                    className="text-xs text-[#0284C7] hover:underline cursor-pointer font-medium"
                  >
                    Reset to Trigger
                  </button>
                )}
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  Latest: <span className="text-white">-0,36</span>
                </span>

                {/* Time Range Selector Button & Popover */}
                <div className="relative" ref={timeRangeRef}>
                  <button
                    type="button"
                    onClick={() => setIsTimeRangeOpen(prev => !prev)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#070A10] border border-[#1E293B] hover:border-[#334155] text-[11px] font-mono text-[#E2E8F0] shadow-sm transition-colors cursor-pointer"
                  >
                    <span className="truncate max-w-[210px]">{rangeLabel}</span>
                    <ChevronDown size={12} className="text-[#64748B]" />
                  </button>

                  {isTimeRangeOpen && (
                    <div className="absolute right-0 top-full mt-1.5 z-40 w-72 bg-[#0B0F19] border border-[#1E293B] rounded-xl p-3.5 shadow-2xl space-y-3 text-xs">
                      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
                        <span className="font-semibold text-white">Select Time Range</span>
                        <button
                          type="button"
                          onClick={() => setIsTimeRangeOpen(false)}
                          className="text-[#64748B] hover:text-white cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      <div className="space-y-3 pt-1">
                        <div className="space-y-2">
                          <div>
                            <label className="text-[10px] text-[#94A3B8] block mb-1">
                              Start Date & Time
                            </label>
                            <input
                              type="datetime-local"
                              value={customRangeStart}
                              onChange={e => setCustomRangeStart(e.target.value)}
                              className="w-full bg-[#070A10] border border-[#1E293B] focus:border-[#0284C7] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-white outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-[#94A3B8] block mb-1">
                              End Date & Time
                            </label>
                            <input
                              type="datetime-local"
                              value={customRangeEnd}
                              onChange={e => setCustomRangeEnd(e.target.value)}
                              className="w-full bg-[#070A10] border border-[#1E293B] focus:border-[#0284C7] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-white outline-none"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (customRangeStart && customRangeEnd) {
                              const parsedS = new Date(customRangeStart).getTime();
                              const parsedE = new Date(customRangeEnd).getTime();
                              if (!isNaN(parsedS) && !isNaN(parsedE) && parsedE > parsedS) {
                                setAppliedRangeStart(parsedS);
                                setAppliedRangeEnd(parsedE);
                                setPanOffset(0);
                                setIsTimeRangeOpen(false);
                              }
                            }
                          }}
                          className="w-full mt-1 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 text-white font-medium text-xs shadow-md transition-colors cursor-pointer"
                        >
                          Apply Range
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Chart Plot Area */}
            <div
              className="bg-[#0B0F19] border border-[#1E293B] rounded-xl p-4 select-none cursor-ew-resize"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
            >
              <div className="flex items-stretch">
                {/* Y-Axis Ticks */}
                <div className="w-12 flex flex-col justify-between text-[10px] font-mono text-[#64748B] text-right pr-2 py-0 select-none">
                  <span className="text-[9px] text-[#475569]">MSCF/d</span>
                  <span>100</span>
                  <span>80</span>
                  <span>60</span>
                  <span>40</span>
                  <span>20</span>
                  <span>0</span>
                </div>

                {/* SVG Plot Canvas */}
                <div className="flex-1 pl-2 relative flex flex-col">
                  <svg
                    className="w-full h-44 overflow-visible"
                    viewBox="0 0 650 100"
                    preserveAspectRatio="none"
                  >
                    {/* Horizontal Grid lines */}
                    <line x1="0" y1="20" x2="650" y2="20" stroke="#1E293B" strokeWidth="1" />
                    <line x1="0" y1="40" x2="650" y2="40" stroke="#1E293B" strokeWidth="1" />
                    <line x1="0" y1="60" x2="650" y2="60" stroke="#1E293B" strokeWidth="1" />
                    <line x1="0" y1="80" x2="650" y2="80" stroke="#1E293B" strokeWidth="1" />

                    {/* Vertical Grid lines */}
                    <line x1="162" y1="0" x2="162" y2="100" stroke="#1E293B" strokeWidth="1" />
                    <line x1="325" y1="0" x2="325" y2="100" stroke="#1E293B" strokeWidth="1" />
                    <line x1="487" y1="0" x2="487" y2="100" stroke="#1E293B" strokeWidth="1" />

                    {/* Upper Critical Threshold Shaded Zone (>= 90) */}
                    <rect x="0" y="0" width="650" height="10" fill="rgba(239, 68, 68, 0.09)" />
                    <line
                      x1="0"
                      y1="10"
                      x2="650"
                      y2="10"
                      stroke="#EF4444"
                      strokeWidth="1.25"
                      strokeDasharray="4 4"
                    />

                    {/* Lower Critical Threshold Shaded Zone (<= 14) */}
                    <rect x="0" y="86" width="650" height="14" fill="rgba(239, 68, 68, 0.09)" />
                    <line
                      x1="0"
                      y1="86"
                      x2="650"
                      y2="86"
                      stroke="#EF4444"
                      strokeWidth="1.25"
                      strokeDasharray="4 4"
                    />

                    {/* Signal Plot Line */}
                    <path d={pathD} fill="none" stroke="#0284C7" strokeWidth="2" />
                  </svg>

                  {/* X-Axis Labels */}
                  <div className="flex justify-between items-center text-[10px] font-mono text-[#94A3B8] pt-2 border-t border-[#1E293B]">
                    <span>{startDateLabel}</span>
                    <span>{endDateLabel}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end items-center text-[10px] text-[#64748B] pt-2">
                <span>Drag chart horizontally to explore past timeseries</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create Event Confirmation Modal (Event Ref, Severity *, Event Description *) */}
      <CreateAlarmEventModal
        open={isCreateEventOpen}
        alarm={alarm}
        generatedEventRef={generatedEventRef}
        initialSeverity={initialEntry?.eventSeverity}
        initialDescription={initialEntry?.eventDescription}
        onClose={() => setIsCreateEventOpen(false)}
        onConfirm={handleConfirmCreateEvent}
      />

      {/* Simplified Read-Only Modal for Tracker History Entries */}
      <TrackerHistoryReadModal
        item={viewingHistoryItem}
        onClose={() => setViewingHistoryItem(null)}
      />
    </div>
  );
}
