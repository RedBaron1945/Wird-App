/**
 * بطاقة تحفيزية متحركة تعرض نصوصًا قرآنية ونبوية وآثارًا بالتتابع في لوحة الطالب.
 * تعمل محليًا بالكامل مع دعم التبديل التلقائي الذكي، والسحب على الجوال، وإمكانية الوصول.
 */
import {
  KeyboardEvent,
  TouchEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  MOTIVATIONAL_QUOTE_LABELS,
  MOTIVATIONAL_QUOTES,
  MotivationalQuote,
} from '../../data/motivationalQuotes';

const DAILY_STORAGE_KEY = 'wird_motivation_daily_index_v1';
const MANUAL_PAUSE_MS = 15000;
const SWIPE_THRESHOLD_PX = 40;

/** يحسب مدة عرض النص بحسب نوعه وطوله (5 ثوانٍ قصير، 8 متوسط، 11 طويل/حديث). */
function getQuoteDurationMs(quote: MotivationalQuote): 5000 | 8000 | 11000 {
  if (quote.type === 'hadith') return 11000;
  if (quote.text.length < 60) return 5000;
  return 8000;
}

/** يقسّم نص الآية لإبقاء علامتي ﴿ ﴾ ملتصقتين بأول كلمة وآخر كلمة دون انفصال في سطر مستقل. */
function splitAyahEndpoints(text: string): {
  firstWord: string;
  middleText: string;
  lastWord: string;
} {
  const words = text.trim().split(/\s+/);
  if (words.length <= 1) {
    return { firstWord: words[0] ?? '', middleText: '', lastWord: '' };
  }
  return {
    firstWord: words[0],
    middleText: words.slice(1, -1).join(' '),
    lastWord: words[words.length - 1],
  };
}

/** يختار فهرس البداية عشوائيًا مرة واحدة يوميًا ويحفظه مع تاريخ اليوم في localStorage. */
function getDailyStartIndex(): number {
  const total = MOTIVATIONAL_QUOTES.length;
  if (total === 0) return 0;

  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0',
  )}-${String(now.getDate()).padStart(2, '0')}`;

  try {
    const raw = window.localStorage.getItem(DAILY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { date?: unknown; index?: unknown };
      if (
        parsed.date === todayKey &&
        typeof parsed.index === 'number' &&
        Number.isInteger(parsed.index) &&
        parsed.index >= 0 &&
        parsed.index < total
      ) {
        return parsed.index;
      }
    }
  } catch {
    // تجاهل تعذّر القراءة من localStorage
  }

  const randomIndex = Math.floor(Math.random() * total);
  try {
    window.localStorage.setItem(
      DAILY_STORAGE_KEY,
      JSON.stringify({ date: todayKey, index: randomIndex }),
    );
  } catch {
    // تجاهل تعذّر الكتابة إلى localStorage
  }
  return randomIndex;
}

export function MotivationCarousel() {
  const total = MOTIVATIONAL_QUOTES.length;
  const [activeIndex, setActiveIndex] = useState<number>(getDailyStartIndex);
  // عدّاد يعيد تشغيل شريط التقدّم والانتقال عند التغيير اليدوي أو التلقائي
  const [slideNonce, setSlideNonce] = useState<number>(0);

  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isTouching, setIsTouching] = useState<boolean>(false);
  const [isManualPaused, setIsManualPaused] = useState<boolean>(false);
  const [isPageHidden, setIsPageHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const currentQuote = MOTIVATIONAL_QUOTES[activeIndex];
  const durationMs = getQuoteDurationMs(currentQuote);

  const remainingMsRef = useRef<number>(durationMs);
  const manualPauseTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const heightWrapperRef = useRef<HTMLDivElement>(null);
  const contentMeasureRef = useRef<HTMLDivElement>(null);

  // ضبط ارتفاع منطقة المحتوى بانتقال ناعم ليتمدد فقط عند النصوص الطويلة دون حجز فراغ دائم
  useLayoutEffect(() => {
    const wrapper = heightWrapperRef.current;
    const inner = contentMeasureRef.current;
    if (!wrapper || !inner) return;

    const syncHeight = () => {
      const nextHeight = inner.scrollHeight;
      if (nextHeight > 0) {
        wrapper.style.height = `${nextHeight}px`;
      }
    };

    syncHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncHeight);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [activeIndex, slideNonce]);

  // إعادة ضبط الوقت المتبقي عند تغيّر الشريحة الحالية
  useEffect(() => {
    remainingMsRef.current = durationMs;
  }, [activeIndex, slideNonce, durationMs]);

  // متابعة إخفاء الصفحة وتفضيل تقليل الحركة
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsPageHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };
    if (mediaQuery) {
      setPrefersReducedMotion(mediaQuery.matches);
      mediaQuery.addEventListener('change', handleMotionChange);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      mediaQuery?.removeEventListener('change', handleMotionChange);
      if (manualPauseTimerRef.current !== null) {
        window.clearTimeout(manualPauseTimerRef.current);
      }
    };
  }, []);

  const triggerManualPause = useCallback(() => {
    setIsManualPaused(true);
    if (manualPauseTimerRef.current !== null) {
      window.clearTimeout(manualPauseTimerRef.current);
    }
    manualPauseTimerRef.current = window.setTimeout(() => {
      setIsManualPaused(false);
      manualPauseTimerRef.current = null;
    }, MANUAL_PAUSE_MS);
  }, []);

  const goToIndexManual = useCallback(
    (nextIdx: number) => {
      const normalized = ((nextIdx % total) + total) % total;
      setActiveIndex(normalized);
      setSlideNonce((n) => n + 1);
      triggerManualPause();
    },
    [total, triggerManualPause],
  );

  const goPrevManual = useCallback(() => {
    goToIndexManual(activeIndex - 1);
  }, [activeIndex, goToIndexManual]);

  const goNextManual = useCallback(() => {
    goToIndexManual(activeIndex + 1);
  }, [activeIndex, goToIndexManual]);

  const isPaused =
    isHovered || isTouching || isManualPaused || isPageHidden || prefersReducedMotion;

  // التبديل التلقائي مع حفظ الوقت المتبقي عند الإيقاف المؤقت لاستئنافه بسلاسة
  useEffect(() => {
    if (isPaused || total <= 1) return;

    const startedAt = Date.now();
    const waitMs = Math.max(50, remainingMsRef.current);
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % total);
      setSlideNonce((n) => n + 1);
    }, waitMs);

    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - startedAt;
      remainingMsRef.current = Math.max(50, waitMs - elapsed);
    };
  }, [isPaused, activeIndex, slideNonce, total]);

  // دعم أسهم لوحة المفاتيح (في RTL: السهم الأيمن للسابق والأيسر للتالي)
  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goPrevManual();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goNextManual();
    }
  };

  // دعم السحب الأفقي على الجوال
  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    setIsTouching(true);
    const touch = e.touches[0];
    if (touch) {
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    setIsTouching(false);
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      // في RTL: السحب لليسار ينتقل للنص التالي، ولليمين يعود للنص السابق
      if (dx < 0) {
        goNextManual();
      } else {
        goPrevManual();
      }
    }
  };

  const handleTouchCancel = () => {
    setIsTouching(false);
    touchStartRef.current = null;
  };

  const progressDurationClass =
    durationMs === 5000
      ? 'wird-motivation-progress-5s'
      : durationMs === 8000
        ? 'wird-motivation-progress-8s'
        : 'wird-motivation-progress-11s';

  const poemParts =
    currentQuote.type === 'poem' ? currentQuote.text.split('‖').map((part) => part.trim()) : null;

  const ayahParts = currentQuote.type === 'ayah' ? splitAyahEndpoints(currentQuote.text) : null;

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="واجهة تحفيزية"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      className="relative py-2 sm:py-3 px-1 sm:px-2 select-none"
    >
      {/* زر السابق على الشاشات الأكبر — السهم الأيمن في RTL */}
      <button
        type="button"
        onClick={goPrevManual}
        aria-label="النص السابق"
        className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full text-[#4b5563] hover:bg-[#fdeee3]/70 hover:text-[#e8590c] items-center justify-center transition-colors cursor-pointer"
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>

      {/* زر التالي على الشاشات الأكبر — السهم الأيسر في RTL */}
      <button
        type="button"
        onClick={goNextManual}
        aria-label="النص التالي"
        className="hidden sm:flex absolute left-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full text-[#4b5563] hover:bg-[#fdeee3]/70 hover:text-[#e8590c] items-center justify-center transition-colors cursor-pointer"
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>

      {/* منطقة العرض الرئيسية بارتفاع متكيّف بانتقال ناعم */}
      <div
        ref={heightWrapperRef}
        aria-live="polite"
        aria-atomic="true"
        className="relative overflow-hidden sm:px-10 transition-[height] duration-300 ease-out"
      >
        <div
          ref={contentMeasureRef}
          className="min-h-[124px] sm:min-h-[144px] flex flex-col items-center justify-center text-center"
        >
          <div
            key={`${currentQuote.id}-${slideNonce}`}
            className={`w-full flex flex-col items-center justify-center ${
              prefersReducedMotion ? '' : 'wird-motivation-enter'
            }`}
          >
            {/* وسم نوع النص */}
            <span className="mb-2 inline-flex items-center rounded-full bg-[#fdeee3] px-2.5 py-0.5 text-[11px] font-bold text-[#e8590c]">
              {MOTIVATIONAL_QUOTE_LABELS[currentQuote.type]}
            </span>

            {/* المقدمة الاختيارية للأحاديث */}
            {currentQuote.intro && (
              <p className="mb-1 text-sm text-[#4b5563] font-medium">{currentQuote.intro}</p>
            )}

            {/* نص الآية أو الحديث أو الأثر أو بيت الشعر */}
            {currentQuote.type === 'ayah' && ayahParts ? (
              <p className="font-mushaf text-xl sm:text-2xl md:text-3xl text-[#12161f] text-center leading-[2.1] text-balance max-w-xl">
                {ayahParts.lastWord ? (
                  <>
                    <span className="whitespace-nowrap">
                      <span className="text-[#e8590c] me-1" aria-hidden="true">
                        ﴿
                      </span>
                      {ayahParts.firstWord}
                    </span>
                    {ayahParts.middleText ? ` ${ayahParts.middleText} ` : ' '}
                    <span className="whitespace-nowrap">
                      {ayahParts.lastWord}
                      <span className="text-[#e8590c] ms-1" aria-hidden="true">
                        ﴾
                      </span>
                    </span>
                  </>
                ) : (
                  <span className="whitespace-nowrap">
                    <span className="text-[#e8590c] me-1" aria-hidden="true">
                      ﴿
                    </span>
                    {ayahParts.firstWord}
                    <span className="text-[#e8590c] ms-1" aria-hidden="true">
                      ﴾
                    </span>
                  </span>
                )}
              </p>
            ) : currentQuote.type === 'poem' && poemParts && poemParts.length === 2 ? (
              <div className="font-display text-lg sm:text-xl font-semibold leading-loose text-[#12161f] w-full max-w-xl flex flex-col sm:flex-row sm:items-center sm:justify-center sm:gap-6">
                <span className="block text-right sm:text-center">{poemParts[0]}</span>
                <span className="block text-left sm:text-center ps-6 sm:ps-0">{poemParts[1]}</span>
              </div>
            ) : (
              <p className="font-display text-lg sm:text-xl font-semibold leading-loose text-[#12161f] max-w-xl">
                {currentQuote.text}
              </p>
            )}

            {/* السطر المنفصل الإضافي (مثل قول أبي عبد الرحمن السُّلَمي) */}
            {currentQuote.footnote && (
              <p className="mt-2 text-xs sm:text-sm text-[#4b5563] leading-relaxed max-w-lg">
                {currentQuote.footnote}
              </p>
            )}

            {/* المصدر */}
            {currentQuote.source && (
              <p className="mt-2 text-xs text-[#6b7280]">— {currentQuote.source}</p>
            )}
          </div>
        </div>
      </div>

      {/* شريط التحكم السفلي: [سهم السابق] [النقاط] [سهم التالي] على الجوال، والنقاط فقط على الشاشات الأكبر */}
      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-0">
        <button
          type="button"
          onClick={goPrevManual}
          aria-label="النص السابق"
          className="flex sm:hidden w-8 h-8 rounded-full text-[#4b5563] hover:bg-[#fdeee3]/70 hover:text-[#e8590c] items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>

        <div
          role="tablist"
          aria-label="اختيار النص التحفيزي"
          className="flex items-center justify-center gap-0.5 sm:gap-1"
        >
          {MOTIVATIONAL_QUOTES.map((quote, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={quote.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`الانتقال إلى النص ${idx + 1} من ${total}`}
                onClick={() => goToIndexManual(idx)}
                className="py-1.5 px-[3px] sm:px-1 flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-4 sm:w-5 bg-[#e8590c]'
                      : 'w-1.5 bg-[#d6cec0] hover:bg-[#e8590c]/50'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={goNextManual}
          aria-label="النص التالي"
          className="flex sm:hidden w-8 h-8 rounded-full text-[#4b5563] hover:bg-[#fdeee3]/70 hover:text-[#e8590c] items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      </div>

      {/* شريط التقدّم الرفيع المتوسّط أسفل المؤشر (يتوقف مع الإيقاف المؤقت) */}
      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto mt-2.5 w-28 sm:w-36 h-[2px] rounded-full bg-[#e8590c]/15 overflow-hidden"
        >
          <div
            key={`${currentQuote.id}-${slideNonce}`}
            className={`h-full w-full bg-[#e8590c] wird-motivation-progress ${progressDurationClass} ${
              isPaused ? 'wird-motivation-progress-paused' : ''
            }`}
          />
        </div>
      )}
    </section>
  );
}
