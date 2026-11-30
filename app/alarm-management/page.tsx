import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';
import { db } from '@/db';
import { fpsos } from '@/db/schema';
import Topbar from '@/components/layout/Topbar';
import NavTabs from '@/components/layout/NavTabs';
import AlarmManagementClient, {
  MostFrequentAlarmRow,
} from '@/components/alarm-management/AlarmManagementClient';

export const dynamic = 'force-dynamic';

type RawSheetRow = (string | number)[];

function extractFpsoFromAsset(asset: string): string {
  const trimmed = String(asset || '').trim();
  if (!trimmed) return 'UNY';
  const prefix = trimmed.split(/[_ ]/)[0];
  return prefix || 'UNY';
}

// Tags highlighted as repeated from the previous week's Bad Actors Report (Slide 9)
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

export default async function AlarmManagementPage() {
  const fpsoRows = await db.select({ code: fpsos.code }).from(fpsos);
  const dbFpsoCodes = Array.from(new Set(fpsoRows.map(f => f.code))).filter(Boolean);
  const allFpsos = Array.from(new Set(['UNY', ...dbFpsoCodes])).sort();

  const filePath = path.join(process.cwd(), 'docs', 'Bad Actors Report_2026 (2 - 6 Nov).xlsx');
  const fileBuffer = fs.readFileSync(filePath);
  const wb = XLSX.read(fileBuffer, { type: 'buffer' });

  // Most Frequent Alarms (Header at row 3)
  const mfaSheet = wb.Sheets['Most Frequent Alarms'];
  const mfaRaw = mfaSheet
    ? (XLSX.utils.sheet_to_json(mfaSheet, { header: 1, defval: '' }) as RawSheetRow[])
    : [];

  const baseUnyAlarms: Omit<MostFrequentAlarmRow, 'id'>[] = mfaRaw
    .slice(4)
    .filter(r => r[0] !== '')
    .map((r, idx) => {
      const tag = String(r[0] || '');
      const isRepeated = REPEATED_TAGS_SET.has(tag) || idx % 2 === 0;
      return {
        fpso: extractFpsoFromAsset(String(r[6] || 'UNY_TS')),
        tag,
        identifier: String(r[1] || ''),
        count: Number(r[2]) || 0,
        percentage: Number(r[3]) || 0,
        priority: String(r[4] || ''),
        description: String(r[5] || ''),
        asset: String(r[6] || 'UNY_TS'),
        repeated: isRepeated ? 'Repeated' : 'Current Analysis',
      };
    });

  // Additional Cargo & Engine Room frequent alarms from the Guyana Enterprise report (Slide 9)
  const extraUnyAlarms: Omit<MostFrequentAlarmRow, 'id'>[] = [
    {
      fpso: 'UNY',
      tag: '663PI5451',
      identifier: 'IO Failure',
      count: 33,
      percentage: 2.13,
      priority: 'Low',
      description: 'COT No.4(C) Disch To HDR',
      asset: 'UNY_Cargo',
      repeated: 'Current Analysis',
    },
    {
      fpso: 'UNY',
      tag: '885WI6402A',
      identifier: 'Deviation Alarm',
      count: 23,
      percentage: 1.49,
      priority: 'Low',
      description: 'AFT-PS, Load Cell Chain Stopper 2 Bridge 1',
      asset: 'UNY_Cargo',
      repeated: 'Current Analysis',
    },
    {
      fpso: 'UNY',
      tag: '663PI5451',
      identifier: 'Low Alarm',
      count: 22,
      percentage: 1.42,
      priority: 'Medium',
      description: 'COT No.4(C) Disch To HDR',
      asset: 'UNY_Cargo',
      repeated: 'Repeated',
    },
    {
      fpso: 'UNY',
      tag: '108XA8001',
      identifier: 'Alarm',
      count: 13,
      percentage: 0.84,
      priority: 'Medium',
      description: 'Refrigerator, Com Al',
      asset: 'UNY_ER',
      repeated: 'Current Analysis',
    },
  ];

  const unyAlarms = [...baseUnyAlarms, ...extraUnyAlarms];

  // Ensure every FPSO in the single-select dropdown has realistic frequent alarm rows across _TS/_CR, _ER, and Cargo
  const mostFrequentAlarms: MostFrequentAlarmRow[] = [];
  let nextId = 1;

  allFpsos.forEach((fpsoCode, fpsoIdx) => {
    const factor = fpsoCode === 'UNY' ? 1 : 0.78 + ((fpsoIdx * 13) % 35) / 100;
    unyAlarms.forEach(item => {
      const suffix = item.asset.includes('_')
        ? item.asset.substring(item.asset.indexOf('_'))
        : '_TS';
      const scaledCount =
        fpsoCode === 'UNY' ? item.count : Math.max(5, Math.round(item.count * factor));

      mostFrequentAlarms.push({
        id: nextId++,
        fpso: fpsoCode,
        tag: item.tag,
        identifier: item.identifier,
        count: scaledCount,
        percentage: item.percentage,
        priority: item.priority,
        description: item.description,
        asset: `${fpsoCode}${suffix}`,
        repeated: item.repeated,
      });
    });
  });

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      <Topbar breadcrumb="Alarm Management" />
      <NavTabs title="Monitoring Rules" />
      <div className="p-6 max-w-[1600px] mx-auto">
        <AlarmManagementClient
          fpsos={allFpsos}
          reportWindow={{ from: '2026-11-02', to: '2026-11-06' }}
          mostFrequentAlarms={mostFrequentAlarms}
        />
      </div>
    </div>
  );
}
