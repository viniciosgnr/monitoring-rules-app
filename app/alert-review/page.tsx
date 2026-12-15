import { db } from '@/db';
import { alerts, ruleInstances, equipment, monitoringRules, fpsos } from '@/db/schema';
import { eq } from 'drizzle-orm';
import Topbar from '@/components/layout/Topbar';
import NavTabs from '@/components/layout/NavTabs';
import AlertTable from '@/components/alert-review/AlertTable';
import type { Status } from '@/components/ui/StatusBadge';
import { getSystemFromTimeseries, getSubsystem } from '@/lib/systemUtils';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams?: { from?: string; tab?: string };
}

export default async function AlertReviewPage({ searchParams }: PageProps) {
  const initialScope = (searchParams?.from === 'validated_alerts' || searchParams?.tab === 'validated_alerts')
    ? 'validated_alerts'
    : (searchParams?.from === 'rejected_alerts' || searchParams?.tab === 'rejected_alerts')
    ? 'rejected_alerts'
    : 'for_validation';

  const rows = await db
    .select({
      id:              alerts.id,
      fpso:            fpsos.code,
      equipmentCode:   equipment.code,
      ruleName:        monitoringRules.name,
      ruleDescription: monitoringRules.description,
      timeseries:      ruleInstances.timeseries,
      type:            alerts.type,
      endDate:         alerts.endDate,
      triggeredAt:     alerts.triggeredAt,
      reviewedAt:      alerts.reviewedAt,
      reviewedBy:      alerts.reviewedBy,
      status:          alerts.status,
      severity:        alerts.severity,
      tier:            alerts.tier,
      focalPoint:      alerts.focalPoint,
      validationIndicator: alerts.validationIndicator,
      reportedBy:      alerts.reportedBy,
      mainAsset:       alerts.mainAsset,
      eventId:         alerts.eventId,
      eventDescription: alerts.eventDescription,
      comment:         alerts.comment,
      eventRef:        alerts.eventRef,
      processingSteps: monitoringRules.processingSteps,
    })
    .from(alerts)
    .innerJoin(ruleInstances,   eq(alerts.instanceId,      ruleInstances.id))
    .innerJoin(equipment,       eq(ruleInstances.equipmentId, equipment.id))
    .innerJoin(monitoringRules, eq(ruleInstances.ruleId,    monitoringRules.id))
    .innerJoin(fpsos,           eq(equipment.fpsoId,        fpsos.id));

  const serialized = rows.map(r => ({
    ...r,
    system:         getSystemFromTimeseries(r.timeseries || ''),
    subsystem:      getSubsystem(r.timeseries || '', r.equipmentCode),
    endDate:        r.endDate.toLocaleString('pt-BR'),
    endDateRaw:     r.endDate.toISOString(),
    triggeredAt:    r.triggeredAt.toLocaleString('pt-BR'),
    triggeredAtRaw: r.triggeredAt.toISOString(),
    reviewedAt:     r.reviewedAt?.toLocaleString('pt-BR') ?? '',
    reviewedBy:     r.reviewedBy ?? '',
    status:         r.status as Status,
    severity:       r.severity ?? null,
    tier:           r.tier ?? r.severity ?? null,
    focalPoint:     r.focalPoint ?? null,
    validationIndicator: r.validationIndicator ?? null,
    reportedBy:     r.reportedBy ?? null,
    mainAsset:      r.mainAsset ?? null,
    eventId:        r.eventId ?? null,
    eventDescription: r.eventDescription ?? null,
    comment:        r.comment ?? null,
    eventRef:       r.eventRef ?? null,
    processingSteps: (r.processingSteps as Record<string, unknown>) ?? null,
  }));

  return (
    <>
      <Topbar breadcrumb="Alert Review" />
      <NavTabs title="Alert Review" />
      <main className="px-6 py-5 space-y-5">
        <AlertTable rows={serialized} initialScope={initialScope} />
      </main>
    </>
  );
}
