/**
 * مولّد رسالة «ملخص الأسبوع» القابلة للنسخ في لوحة المشرف:
 * يحسب تقييم الحفظ والمراجعة من 5 لكل يوم من أيام الأسبوع الأربعة (الأحد–الأربعاء)
 * وفق هدف الطالب اليومي، مع تقريب النصف فأعلى للأقرب ومجاميع الصفحات الأسبوعية لكل فئة.
 */
import { DailyWirdEntry, StudentProfile, StudentTarget } from '../types';
import { getWeekAllowedDates } from './wirdDeadline';

function roundScoreOutOf5(rawScore: number): number {
  const clamped = Math.max(0, Math.min(5, rawScore));
  return Math.max(0, Math.min(5, Math.floor(clamped + 0.5 + 1e-9)));
}

function formatSummaryPages(pages: number): string {
  const rounded = Math.round(Math.max(0, pages) * 100) / 100;
  return String(rounded).replace('.', '٫');
}

function getEntryPagesByCategory(entry?: DailyWirdEntry) {
  const hifz = entry?.hifz?.completed ? Math.max(0, entry.hifz.pages || 0) : 0;
  const dabt = entry?.dabt?.completed ? Math.max(0, entry.dabt.pages || 0) : 0;
  const major = entry?.majorReview?.completed ? Math.max(0, entry.majorReview.pages || 0) : 0;
  const minor = entry?.minorReview?.completed ? Math.max(0, entry.minorReview.pages || 0) : 0;
  return {
    hifz,
    dabt,
    major,
    minor,
    total: hifz + dabt + major + minor,
  };
}

export function evaluateDailyScoresOutOf5(
  entry: DailyWirdEntry | undefined,
  target: StudentTarget,
): { hifzScore: number; reviewScore: number } {
  const pages = getEntryPagesByCategory(entry);
  if (pages.total <= 0) {
    return { hifzScore: 0, reviewScore: 0 };
  }

  // الحفظ: إذا كان هدف الحفظ صفرًا يأخذ الطالب الدرجة الكاملة فيه (5/5)
  const hifzTarget = Math.max(0, target.totalHifzPages || 0);
  const hifzScore =
    hifzTarget <= 0 ? 5 : roundScoreOutOf5(Math.min(1, pages.hifz / hifzTarget) * 5);

  // المراجعة: تجاهل أي فئة هدفها صفر وتقسيم التقييم بين الفئات التي هدفها أكبر من صفر فقط
  const reviewComponents: { logged: number; target: number }[] = [];
  const dabtTarget = Math.max(0, target.dabtPages ?? 0);
  const majorTarget = Math.max(0, target.majorReviewPages ?? 0);
  const minorTarget = Math.max(0, target.minorReviewPages ?? 0);

  if (dabtTarget > 0) {
    reviewComponents.push({ logged: pages.dabt, target: dabtTarget });
  }
  if (majorTarget > 0) {
    reviewComponents.push({ logged: pages.major, target: majorTarget });
  }
  if (minorTarget > 0) {
    reviewComponents.push({ logged: pages.minor, target: minorTarget });
  }

  let reviewScore: number;
  if (reviewComponents.length > 0) {
    const ratioSum = reviewComponents.reduce(
      (sum, item) => sum + Math.min(1, item.logged / item.target),
      0,
    );
    const avgRatio = ratioSum / reviewComponents.length;
    reviewScore = roundScoreOutOf5(avgRatio * 5);
  } else {
    const fallbackTotalReviewTarget = Math.max(0, target.totalReviewPages || 0);
    if (fallbackTotalReviewTarget > 0) {
      const totalReviewLogged = pages.dabt + pages.major + pages.minor;
      reviewScore = roundScoreOutOf5(
        Math.min(1, totalReviewLogged / fallbackTotalReviewTarget) * 5,
      );
    } else {
      reviewScore = 5;
    }
  }

  return { hifzScore, reviewScore };
}

export function buildWeeklySummaryReport(params: {
  students: StudentProfile[];
  entries: DailyWirdEntry[];
  weekSundayISO: string;
}): string {
  const { students, entries, weekSundayISO } = params;
  const weekDates = getWeekAllowedDates(weekSundayISO); // [الأحد، الإثنين، الثلاثاء، الأربعاء]

  // فهرسة إدخالات الأسبوع فقط للوصول السريع
  const weekDateSet = new Set(weekDates);
  const entryMap = new Map<string, DailyWirdEntry>();
  for (const entry of entries) {
    if (weekDateSet.has(entry.date)) {
      entryMap.set(`${entry.studentId}__${entry.date}`, entry);
    }
  }

  const evaluated = students
    .filter((s) => !s.disabled)
    .map((student) => {
      let weekHifz = 0;
      let weekDabt = 0;
      let weekMajor = 0;
      let weekMinor = 0;
      let totalWeeklyScore = 0;
      let isPerfectWeek = true;

      const dayLines = weekDates.map((dateISO) => {
        const entry = entryMap.get(`${student.id}__${dateISO}`);
        const pages = getEntryPagesByCategory(entry);
        weekHifz += pages.hifz;
        weekDabt += pages.dabt;
        weekMajor += pages.major;
        weekMinor += pages.minor;

        const { hifzScore, reviewScore } = evaluateDailyScoresOutOf5(entry, student.target);
        totalWeeklyScore += hifzScore + reviewScore;
        if (hifzScore < 5 || reviewScore < 5) {
          isPerfectWeek = false;
        }
        return `الحفظ 5/${hifzScore} - المراجعة 5/${reviewScore}`;
      });

      const weekTotalPages = weekHifz + weekDabt + weekMajor + weekMinor;
      const isZeroWeek = weekTotalPages <= 0 && totalWeeklyScore === 0;

      const headerLine = isPerfectWeek
        ? `🔶 {${student.name}} ✅`
        : isZeroWeek
          ? `🔶 {${student.name}} 🚨`
          : `🔶 {${student.name}}`;

      const totalsLine = isZeroWeek
        ? '*لم ينجز شيئًا*'
        : `حفظ: ${formatSummaryPages(weekHifz)} ضبط: ${formatSummaryPages(weekDabt)} كبرى: ${formatSummaryPages(weekMajor)} صغرى: ${formatSummaryPages(weekMinor)}`;

      const block = [headerLine, ...dayLines, totalsLine].join('\n');

      return {
        student,
        totalWeeklyScore,
        weekTotalPages,
        isZeroWeek,
        block,
      };
    });

  evaluated.sort((a, b) => {
    if (b.totalWeeklyScore !== a.totalWeeklyScore) {
      return b.totalWeeklyScore - a.totalWeeklyScore;
    }
    if (a.isZeroWeek !== b.isZeroWeek) {
      return a.isZeroWeek ? 1 : -1;
    }
    if (b.weekTotalPages !== a.weekTotalPages) {
      return b.weekTotalPages - a.weekTotalPages;
    }
    return a.student.name.localeCompare(b.student.name, 'ar');
  });

  return evaluated.map((item) => item.block).join('\n\n');
}
