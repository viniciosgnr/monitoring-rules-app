'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, Info, ExternalLink, Check } from 'lucide-react';
import SeverityBadge from '@/components/ui/SeverityBadge';
import { formatAlertRef } from '@/lib/systemUtils';

interface AlertRow {
  id: number;
  fpso: string;
  equipmentCode: string;
  ruleName: string;
  source?: string;
  timeseries?: string;
  eventRef?: string | null;
  focalPoint?: string | null;
  validationIndicator?: string | null;
  reportedBy?: string | null;
  [key: string]: unknown;
}

export interface PlatformUser {
  name: string;
  email: string;
}

export const PLATFORM_USERS: PlatformUser[] = [
  { name: 'Raoni Miranda', email: 'rmiranda@slb.com' },
  { name: 'Icaro Maccari Zelioli', email: 'izelioli@slb.com' },
  { name: 'Saket Srivastava', email: 'ssrivastava16@slb.com' },
  { name: 'testUser artemis-automation5', email: 'artemis-automation5@slb.com' },
  { name: 'Yao Tong', email: 'ytong6@slb.com' },
  { name: 'Marcos Rodrigues', email: 'mrodrigues@slb.com' },
  { name: 'Stefan Metzner', email: 'smetzner@slb.com' },
  { name: 'Jon Doe', email: 'jdoe@slb.com' },
];

export const TIER_OPTIONS = ['Tier 1', 'Tier 2', 'Tier 3', 'Tier 4'] as const;

export interface ReleaseConfirmPayload {
  eventId: string;
  description: string;
  tier: string;
  focalPoint: string;
  focalPointEmail: string;
  validationIndicator: 'VAL-0001' | 'VALNR-0002';
  reportedBy: string;
  eventRef?: string;
}

interface GroupAlertsModalProps {
  open: boolean;
  onClose: () => void;
  selectedAlerts: AlertRow[];
  generatedEventId: string;
  generatedEventRef?: string;
  onConfirm?: (
    eventId: string,
    description: string,
    tier: string,
    eventRef?: string,
    extra?: {
      focalPoint: string;
      focalPointEmail: string;
      validationIndicator: 'VAL-0001' | 'VALNR-0002';
      reportedBy: string;
    }
  ) => Promise<void>;
  mode?: 'create' | 'view';
  initialSeverity?: string;
  initialTier?: string;
  initialDescription?: string;
  initialFocalPoint?: string | null;
  initialValidationIndicator?: string | null;
}

export default function GroupAlertsModal({
  open,
  onClose,
  selectedAlerts,
  generatedEventId,
  generatedEventRef,
  onConfirm,
  mode = 'create',
  initialSeverity,
  initialTier,
  initialDescription,
  initialFocalPoint,
  initialValidationIndicator,
}: GroupAlertsModalProps) {
  const [description, setDescription] = useState('');
  const [selectedTier, setSelectedTier] = useState<string>('Select');
  const [tierMenuOpen, setTierMenuOpen] = useState(false);

  // Focal Point searchable combobox state
  const [selectedFocalUser, setSelectedFocalUser] = useState<PlatformUser | null>(null);
  const [focalQuery, setFocalQuery] = useState('');
  const [focalMenuOpen, setFocalMenuOpen] = useState(false);

  // Event Validation Required checkbox (defaults to FALSE / unchecked -> VALNR-0002)
  const [validationRequired, setValidationRequired] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const tierDropdownRef = useRef<HTMLDivElement>(null);
  const focalDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      if (mode === 'view') {
        setDescription(initialDescription || '');
        setSelectedTier(initialTier || initialSeverity || 'Tier 3');
        const fpRaw = initialFocalPoint || selectedAlerts[0]?.focalPoint || '';
        const matched = PLATFORM_USERS.find(
          u => u.name.toLowerCase() === fpRaw.toLowerCase() || u.email.toLowerCase() === fpRaw.toLowerCase() || fpRaw.includes(u.email)
        );
        setSelectedFocalUser(matched || (fpRaw ? { name: fpRaw, email: '' } : null));
        setFocalQuery(matched ? matched.name : fpRaw);
        const valInd = initialValidationIndicator || selectedAlerts[0]?.validationIndicator || 'VALNR-0002';
        setValidationRequired(valInd === 'VAL-0001');
      } else {
        setDescription('');
        setSelectedTier('Select');
        setSelectedFocalUser(null);
        setFocalQuery('');
        setValidationRequired(false); // Unchecked by default per data contract business rule
      }
      setTierMenuOpen(false);
      setFocalMenuOpen(false);
      setError(null);
    }
  }, [
    open,
    mode,
    initialSeverity,
    initialTier,
    initialDescription,
    initialFocalPoint,
    initialValidationIndicator,
    selectedAlerts,
  ]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (tierDropdownRef.current && !tierDropdownRef.current.contains(e.target as Node)) {
        setTierMenuOpen(false);
      }
      if (focalDropdownRef.current && !focalDropdownRef.current.contains(e.target as Node)) {
        setFocalMenuOpen(false);
      }
    }
    if (tierMenuOpen || focalMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [tierMenuOpen, focalMenuOpen]);

  const filteredUsers = useMemo(() => {
    const q = focalQuery.trim().toLowerCase();
    if (!q || (selectedFocalUser && selectedFocalUser.name.toLowerCase() === q)) {
      return PLATFORM_USERS;
    }
    return PLATFORM_USERS.filter(
      u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [focalQuery, selectedFocalUser]);

  const isFormValid =
    selectedTier !== 'Select' &&
    selectedFocalUser !== null &&
    description.trim().length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'view') {
      onClose();
      return;
    }
    if (!onConfirm || !isFormValid || !selectedFocalUser) return;

    setError(null);
    setLoading(true);
    try {
      const validationIndicator: 'VAL-0001' | 'VALNR-0002' = validationRequired
        ? 'VAL-0001'
        : 'VALNR-0002';
      const reportedBy = 'mrodrigues@slb.com';

      await onConfirm(
        generatedEventId,
        description.trim(),
        selectedTier,
        generatedEventRef,
        {
          focalPoint: selectedFocalUser.name,
          focalPointEmail: selectedFocalUser.email,
          validationIndicator,
          reportedBy,
        }
      );
      onClose();
    } catch {
      setError('An error occurred while releasing alerts. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;
    setError(null);
    onClose();
  };

  return (
    <Dialog.Root open={open} onOpenChange={v => !v && handleClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/70 z-50 backdrop-blur-[1px] transition-opacity" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[920px] max-w-[95vw] max-h-[92vh] bg-[#1A1F2E] rounded-xl border border-[#2D3548] px-7 py-6 shadow-2xl select-none text-white outline-none font-sans overflow-visible flex flex-col">
          {/* Header matching OptiSite (Image 4: Title + plain inline alert count, no divider line) */}
          <div className="flex items-center justify-between shrink-0 mb-5">
            <div className="flex items-baseline gap-2.5">
              <Dialog.Title className="text-[19px] font-bold text-white tracking-tight">
                Release to Event Manager
              </Dialog.Title>
              <span className="text-xs text-[#94A3B8] font-normal">
                {selectedAlerts.length} alert{selectedAlerts.length !== 1 ? 's' : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              aria-label="Close"
              className="text-[#CBD5E1] hover:text-white transition-colors cursor-pointer p-1"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            {/* 2-Column Body (no vertical divider line, matching Image 4) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
              {/* Left Column (cols 1-7): Clean Selected Alerts Table */}
              <div className="lg:col-span-7">
                <div className="overflow-x-auto max-h-[340px] overflow-y-auto custom-scrollbar pb-1">
                  <table className="w-full text-xs text-left border-collapse min-w-[480px]">
                    <thead>
                      <tr className="border-b border-[#94A3B8]/60 text-[#CBD5E1]">
                        <th className="py-2.5 pr-4 font-medium whitespace-nowrap">Asset</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">Alert Ref.</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">Timeseries list</th>
                        <th className="py-2.5 pl-3 font-medium whitespace-nowrap">Rules</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedAlerts.map(alert => (
                        <tr
                          key={alert.id}
                          className="border-b border-[#94A3B8]/50 hover:bg-[#232A3D]/50 transition-colors"
                        >
                          <td className="py-3 pr-4 font-semibold text-white text-xs whitespace-nowrap">
                            {alert.equipmentCode}
                          </td>
                          <td className="py-3 px-3 font-semibold text-white text-xs whitespace-nowrap">
                            {formatAlertRef(
                              alert.id,
                              alert.ruleName,
                              alert.source as string | undefined
                            )}
                          </td>
                          <td
                            className="py-3 px-3 text-xs text-[#CBD5E1] max-w-[175px] truncate"
                            title={alert.timeseries}
                          >
                            {alert.timeseries || '—'}
                          </td>
                          <td className="py-3 pl-3 font-semibold text-white text-xs max-w-[130px] truncate" title={alert.ruleName}>
                            {alert.ruleName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column (cols 8-12): OptiSite Form Controls */}
              <div className="lg:col-span-5 space-y-4">
                {mode === 'view' && selectedAlerts[0]?.eventRef && (
                  <div className="flex items-center justify-between text-xs pb-1">
                    <span className="text-[#94A3B8]">Event Ref.</span>
                    <span className="text-[#60A5FA] inline-flex items-center gap-1 font-mono font-semibold">
                      <ExternalLink size={12} />
                      <span>{selectedAlerts[0]?.eventRef}</span>
                    </span>
                  </div>
                )}

                {/* 1. Tier Dropdown (suggestedTierLevel: Tier 1 to Tier 4) */}
                <div className="space-y-1.5" ref={tierDropdownRef}>
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-medium text-[#CBD5E1]">
                      Tier
                    </label>
                    <span
                      title="Suggested Tier Level (Tier 1 to Tier 4) assigned to the created event in Event Manager."
                      className="text-[#CBD5E1] hover:text-white cursor-help inline-flex items-center"
                    >
                      <Info size={14} />
                    </span>
                  </div>

                  {mode === 'view' ? (
                    <div className="py-1">
                      <SeverityBadge
                        severity={
                          selectedTier && selectedTier !== 'Select' ? selectedTier : 'Tier 3'
                        }
                      />
                    </div>
                  ) : (
                    <div className="relative">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setTierMenuOpen(prev => !prev);
                          setFocalMenuOpen(false);
                        }}
                        className={`w-full bg-[#0E121B] border rounded-lg px-3.5 py-2.5 text-sm text-left flex items-center justify-between transition-colors cursor-pointer ${
                          tierMenuOpen
                            ? 'border-[#3B82F6]'
                            : 'border-[#3A4358] hover:border-[#566380]'
                        }`}
                      >
                        <span className={selectedTier === 'Select' ? 'text-[#E2E8F0]' : 'text-white font-medium'}>
                          {selectedTier}
                        </span>
                        {/* Solid downward triangle matching Image 4 */}
                        <svg
                          width="10"
                          height="6"
                          viewBox="0 0 10 6"
                          fill="none"
                          className={`text-[#CBD5E1] transition-transform ${tierMenuOpen ? 'rotate-180' : ''}`}
                        >
                          <path d="M0 0L5 6L10 0H0Z" fill="currentColor" />
                        </svg>
                      </button>

                      {tierMenuOpen && (
                        <div className="absolute left-0 right-0 mt-1 bg-[#222738] border border-[#384158] rounded-lg shadow-2xl py-1 z-[80]">
                          {TIER_OPTIONS.map(tierOpt => {
                            const isSelected = selectedTier === tierOpt;
                            return (
                              <button
                                key={tierOpt}
                                type="button"
                                onClick={() => {
                                  setSelectedTier(tierOpt);
                                  setTierMenuOpen(false);
                                }}
                                className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#3B82F6]/20 text-white font-semibold'
                                    : 'text-[#E2E8F0] hover:bg-[#2C3349]'
                                }`}
                              >
                                <span>{tierOpt}</span>
                                {isSelected && <Check size={13} className="text-[#60A5FA]" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Focal Point * Searchable User Dropdown (matching Image 3) */}
                <div className="space-y-1.5" ref={focalDropdownRef}>
                  <label className="text-xs font-semibold text-[#E2E8F0] block">
                    Focal Point <span className="text-[#EF4444]">*</span>
                  </label>

                  {mode === 'view' ? (
                    <div className="text-xs text-white font-medium py-1">
                      {selectedFocalUser ? (
                        <div>
                          <div>{selectedFocalUser.name}</div>
                          {selectedFocalUser.email && (
                            <div className="text-[#94A3B8] text-[11px]">{selectedFocalUser.email}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="text"
                        value={focalQuery}
                        disabled={loading}
                        placeholder="Select or search user..."
                        onFocus={() => {
                          setFocalMenuOpen(true);
                          setTierMenuOpen(false);
                        }}
                        onChange={e => {
                          const val = e.target.value;
                          setFocalQuery(val);
                          setFocalMenuOpen(true);
                          if (selectedFocalUser && val !== selectedFocalUser.name) {
                            setSelectedFocalUser(null);
                          }
                        }}
                        className={`w-full bg-[#0E121B] border rounded-lg px-3.5 py-2 text-[13px] font-semibold text-white placeholder-[#94A3B8] placeholder:font-normal outline-none transition-colors ${
                          focalMenuOpen
                            ? 'border-[#60A5FA] ring-1 ring-[#60A5FA]/40'
                            : 'border-[#3A4358] hover:border-[#566380]'
                        }`}
                      />

                      {focalMenuOpen && (
                        <div className="absolute left-0 right-0 mt-1 bg-[#222738] border border-[#384158] rounded-lg shadow-2xl max-h-48 overflow-y-auto custom-scrollbar py-1.5 z-[80]">
                          {filteredUsers.length === 0 ? (
                            <div className="px-3.5 py-2.5 text-xs text-[#94A3B8] italic">
                              No matching platform user found
                            </div>
                          ) : (
                            filteredUsers.map(user => {
                              const isSelected = selectedFocalUser?.email === user.email;
                              return (
                                <button
                                  key={user.email}
                                  type="button"
                                  onClick={() => {
                                    setSelectedFocalUser(user);
                                    setFocalQuery(user.name);
                                    setFocalMenuOpen(false);
                                  }}
                                  className={`w-full text-left px-3.5 py-1.5 transition-colors cursor-pointer block ${
                                    isSelected
                                      ? 'bg-[#3B82F6]/20'
                                      : 'hover:bg-[#2D344A]'
                                  }`}
                                >
                                  <div className="text-[13px] font-semibold text-white leading-tight">
                                    {user.name}
                                  </div>
                                  <div className="text-xs text-[#CBD5E1] leading-tight mt-0.5">
                                    {user.email}
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. Event Description */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#CBD5E1] block">
                    Event Description
                  </label>
                  {mode === 'view' ? (
                    <div className="text-xs text-[#E2E8F0] leading-relaxed py-1 whitespace-pre-wrap">
                      {description || '—'}
                    </div>
                  ) : (
                    <textarea
                      value={description}
                      onChange={e => {
                        setDescription(e.target.value);
                        if (error) setError(null);
                      }}
                      disabled={loading}
                      rows={4}
                      placeholder="Provide a detailed description or root cause justification for grouping these validated alerts..."
                      className="w-full bg-[#0E121B] border border-[#3A4358] hover:border-[#566380] focus:border-[#3B82F6] rounded-lg p-3.5 text-[13px] text-white placeholder-[#94A3B8] outline-none transition-colors resize-y min-h-[96px]"
                    />
                  )}
                </div>

                {/* 4. Event Validation Required Checkbox (unchecked by default -> VALNR-0002) */}
                <div className="pt-0.5">
                  {mode === 'view' ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#94A3B8]">Event Validation:</span>
                      <span className="text-white font-medium">
                        {validationRequired
                          ? 'Validation required (VAL-0001)'
                          : 'Validation not required (VALNR-0002)'}
                      </span>
                    </div>
                  ) : (
                    <label className="inline-flex items-center gap-2.5 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={validationRequired}
                        disabled={loading}
                        onChange={e => setValidationRequired(e.target.checked)}
                        className="w-4 h-4 rounded border border-[#566380] bg-[#0E121B] accent-[#2563EB] cursor-pointer"
                      />
                      <span className="text-xs font-medium text-[#E2E8F0] group-hover:text-white transition-colors">
                        Event Validation Required
                      </span>
                      <span
                        title="Checked (VAL-0001): Event requires validation in Event Manager. Unchecked (VALNR-0002): Event is created directly as validated."
                        className="text-[#94A3B8] hover:text-white inline-flex items-center"
                      >
                        <Info size={13} />
                      </span>
                    </label>
                  )}
                </div>

                {error && (
                  <span className="text-[11px] text-red-400 block">{error}</span>
                )}
              </div>
            </div>

            {/* Footer Buttons matching OptiSite (Image 4: no top divider line, outlined dark Cancel + muted/blue Release pill) */}
            <div className="flex items-center justify-end gap-3 pt-6 shrink-0">
              {mode === 'view' ? (
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2 text-xs rounded-full bg-[#0E121B] border border-[#8E98AC] text-white hover:bg-[#232A3D] font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={loading}
                    className="px-5 py-2 text-xs rounded-full bg-[#0E121B] border border-[#8E98AC] text-white font-semibold hover:bg-[#232A3D] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={!isFormValid || loading}
                    className={`px-5 py-2 text-xs rounded-full font-semibold transition-all ${
                      isFormValid && !loading
                        ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm cursor-pointer'
                        : 'bg-[#4B5468] text-[#9BA5B7] cursor-not-allowed'
                    }`}
                  >
                    {loading ? 'Releasing...' : 'Release to Event Manager'}
                  </button>
                </>
              )}
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
