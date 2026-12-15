'use server';
import { db } from '@/db';
import { alerts } from '@/db/schema';
import { eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import type { Status } from '@/components/ui/StatusBadge';

export async function updateAlertStatus(id: number, status: Status, severity?: string, comment?: string) {
  const updateData: {
    status: Status;
    reviewedAt?: Date | null;
    reviewedBy?: string | null;
    severity?: string | null;
    tier?: string | null;
    focalPoint?: string | null;
    validationIndicator?: string | null;
    reportedBy?: string | null;
    mainAsset?: string | null;
    comment?: string | null;
    eventId?: string | null;
    eventRef?: string | null;
    eventDescription?: string | null;
  } = {
    status,
  };
  if (status === 'validation_in_progress' || (status as string) === 'review_in_progress') {
    updateData.reviewedBy = 'Jon Doe';
    updateData.reviewedAt = null;
  } else if (status === 'validated' || (status as string) === 'eligible_for_em') {
    updateData.reviewedBy = 'Jon Doe';
    updateData.reviewedAt = new Date();
  } else if (status === 'rejected') {
    updateData.reviewedBy = 'Jon Doe';
    updateData.reviewedAt = new Date();
    updateData.severity = null;
    updateData.tier = null;
    updateData.focalPoint = null;
    updateData.validationIndicator = null;
    updateData.reportedBy = null;
    updateData.mainAsset = null;
    updateData.eventId = null;
    updateData.eventRef = null;
    updateData.eventDescription = null;
  }
  if (status !== 'rejected' && severity !== undefined) {
    updateData.severity = severity;
  }
  if (comment !== undefined) {
    updateData.comment = comment;
  }
  await db.update(alerts)
    .set(updateData)
    .where(eq(alerts.id, id));
  revalidatePath('/alert-review');
}

export interface ReleaseEventMetadata {
  tier?: string;
  focalPoint?: string;
  validationIndicator?: 'VAL-0001' | 'VALNR-0002' | string;
  reportedBy?: string;
  eventRef?: string;
  mainAsset?: string;
}

export async function groupAlerts(
  alertIds: number[],
  eventId: string,
  eventDescription: string,
  severity?: string,
  eventRef?: string,
  extra?: ReleaseEventMetadata
) {
  if (!alertIds || alertIds.length === 0) return;
  const updateData: {
    eventId: string;
    eventDescription: string;
    severity?: string;
    tier?: string;
    eventRef?: string;
    focalPoint?: string;
    validationIndicator?: string;
    reportedBy?: string;
    mainAsset?: string;
  } = {
    eventId,
    eventDescription,
  };
  if (severity) {
    updateData.severity = severity;
  }
  if (extra?.tier) {
    updateData.tier = extra.tier;
  }
  if (eventRef) {
    updateData.eventRef = eventRef;
  }
  if (extra?.focalPoint) {
    updateData.focalPoint = extra.focalPoint;
  }
  if (extra?.validationIndicator) {
    updateData.validationIndicator = extra.validationIndicator;
  }
  if (extra?.reportedBy) {
    updateData.reportedBy = extra.reportedBy;
  }
  if (extra?.mainAsset) {
    updateData.mainAsset = extra.mainAsset;
  }
  await db.update(alerts)
    .set(updateData)
    .where(inArray(alerts.id, alertIds));
  revalidatePath('/alert-review');
}
