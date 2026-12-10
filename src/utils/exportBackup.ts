/**
 * أدوات تصدير النسخ الاحتياطي لبيانات تطبيق «ورد» بصيغتي JSON وإكسل (ملف أوراق عمل متعددة).
 * تطبّق تعقيم الصيغ لمنع حقن المعادلات في ملفات إكسل.
 */
import { CircleRecord, DailyWirdEntry, StudentProfile, SupervisorProfile } from '../types';
import {
  formatArabicDateTime,
  formatPages,
  formatWirdCategoryRange,
  getTodayISO,
} from './wirdFormat';
import { getDailyCombinedGoal, getEntryTotalPages, getTargetReviewTotal } from './wirdStats';

export interface SupportBackupPayload {
  students: StudentProfile[];
  supervisors: SupervisorProfile[];
  circles: CircleRecord[];
  entries: DailyWirdEntry[];
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// يعقّم الخلايا النصية ضد حقن صيغ إكسل (=, +, -, @) ويهرب رموز XML
function escapeExcelCell(raw: string | number | boolean | undefined): string {
  const text = raw === undefined || raw === null ? '' : String(raw);
  const safeFormula = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return safeFormula
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildWorksheetXml(
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number>>,
): string {
  const headerCells = headers
    .map(
      (h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeExcelCell(h)}</Data></Cell>`,
    )
    .join('');

  const dataRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          const isNum = typeof cell === 'number' && Number.isFinite(cell);
          const type = isNum ? 'Number' : 'String';
          return `<Cell><Data ss:Type="${type}">${escapeExcelCell(cell)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  return `<Worksheet ss:Name="${escapeExcelCell(sheetName)}"><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><DisplayRightToLeft/></WorksheetOptions><Table><Row>${headerCells}</Row>${dataRows}</Table></Worksheet>`;
}

export function exportBackupAsJSON(data: SupportBackupPayload): void {
  const snapshot = {
    app: 'wird',
    exportedAt: new Date().toISOString(),
    counts: {
      students: data.students.length,
      supervisors: data.supervisors.length,
      circles: data.circles.length,
      entries: data.entries.length,
    },
    students: data.students,
    supervisors: data.supervisors,
    circles: data.circles,
    wird_entries: data.entries,
  };

  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerFileDownload(blob, `wird-backup-${getTodayISO()}.json`);
}

export function exportBackupAsExcel(data: SupportBackupPayload): void {
  const studentNameById = new Map(data.students.map((s) => [s.id, s.name]));
  const supervisorNameById = new Map(data.supervisors.map((s) => [s.id, s.name]));

  const studentRows = data.students.map((s) => [
    s.id,
    s.name,
    s.email,
    s.circle || 'بدون حلقة',
    s.disabled ? 'معطّل' : 'نشط',
    s.target.totalHifzPages,
    s.target.dabtPages ?? 0,
    s.target.majorReviewPages ?? 0,
    s.target.minorReviewPages ?? 0,
    getTargetReviewTotal(s.target),
    getDailyCombinedGoal(s.target),
    formatArabicDateTime(s.lastLoginAt),
  ]);

  const supervisorRows = data.supervisors.map((sup) => [
    sup.id,
    sup.name,
    sup.email,
    sup.title,
    sup.circle || 'بدون حلقة',
    sup.disabled ? 'معطّل' : 'نشط',
    formatArabicDateTime(sup.lastLoginAt),
  ]);

  const circleRows = data.circles.map((c) => {
    const count = data.students.filter((s) => s.circle === c.name).length;
    return [
      c.id,
      c.name,
      supervisorNameById.get(c.supervisorId) ?? 'غير مرتبط بمشرف',
      c.supervisorId || '',
      count,
      c.createdAt ? formatArabicDateTime(c.createdAt) : '',
    ];
  });

  const entryRows = data.entries.map((entry) => [
    entry.id,
    entry.date,
    studentNameById.get(entry.studentId) ?? entry.studentId,
    entry.studentId,
    entry.hifz.completed ? entry.hifz.pages : 0,
    formatWirdCategoryRange(entry.hifz) ?? '',
    entry.dabt.completed ? entry.dabt.pages : 0,
    formatWirdCategoryRange(entry.dabt) ?? '',
    entry.majorReview.completed ? entry.majorReview.pages : 0,
    formatWirdCategoryRange(entry.majorReview) ?? '',
    entry.minorReview.completed ? entry.minorReview.pages : 0,
    formatWirdCategoryRange(entry.minorReview) ?? '',
    Number(formatPages(getEntryTotalPages(entry))),
    formatArabicDateTime(entry.submittedAt),
  ]);

  const sheets = [
    buildWorksheetXml(
      'الطلاب',
      [
        'UID',
        'الاسم',
        'البريد الإلكتروني',
        'الحلقة',
        'الحالة',
        'هدف الحفظ',
        'هدف الضبط',
        'هدف الكبرى',
        'هدف الصغرى',
        'مجموع هدف المراجعة',
        'الإجمالي اليومي',
        'آخر دخول',
      ],
      studentRows,
    ),
    buildWorksheetXml(
      'المشرفون',
      ['UID', 'الاسم', 'البريد الإلكتروني', 'المسمى', 'الحلقة', 'الحالة', 'آخر دخول'],
      supervisorRows,
    ),
    buildWorksheetXml(
      'الحلقات',
      ['معرّف الحلقة', 'اسم الحلقة', 'المشرف', 'UID المشرف', 'عدد الطلاب', 'تاريخ الإنشاء'],
      circleRows,
    ),
    buildWorksheetXml(
      'سجلات الورد',
      [
        'معرّف السجل',
        'التاريخ',
        'الطالب',
        'UID الطالب',
        'صفحات الحفظ',
        'نطاق الحفظ',
        'صفحات الضبط',
        'نطاق الضبط',
        'صفحات الكبرى',
        'نطاق الكبرى',
        'صفحات الصغرى',
        'نطاق الصغرى',
        'إجمالي الصفحات',
        'وقت التسجيل',
      ],
      entryRows,
    ),
  ].join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0D1117" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 ${sheets}
</Workbook>`;

  const blob = new Blob(['\uFEFF', xml], {
    type: 'application/vnd.ms-excel;charset=utf-8',
  });
  triggerFileDownload(blob, `wird-backup-${getTodayISO()}.xls`);
}
