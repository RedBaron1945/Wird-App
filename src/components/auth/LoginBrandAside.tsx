/**
 * اللوحة الجانبية الداكنة في شاشة الدخول (تظهر على الشاشات الكبيرة فقط): شعار نصي ووصف وآية.
 * عنصر زخرفي بالكامل، بلا أي منطق.
 */

export function LoginBrandAside() {
  return (
    <aside className="hidden min-[900px]:flex min-[900px]:w-[48%] relative overflow-hidden bg-[var(--wird-dark)] text-[var(--wird-white)] flex-col justify-between px-[48px] pt-[56px] pb-[26px] text-right animate-wird-panel">
      {/* خلفية زخرفية: شبكة معيّنات خفيفة */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-0"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="wird-dark-diamond-grid" width="44" height="44" patternUnits="userSpaceOnUse">
            <path
              d="M22 0 L44 22 L22 44 L0 22 Z"
              fill="none"
              stroke="rgba(255,255,255,0.04)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#wird-dark-diamond-grid)" />
      </svg>

      {/* دائرتان زخرفيتان (aria-hidden: تتجاهلهما قارئات الشاشة) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[160px] -translate-y-1/2 -left-[40px] w-[330px] h-[330px] rounded-full border border-white/15 z-[1]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[73%] -right-[155px] w-[310px] h-[310px] rounded-full border-[62px] border-[var(--wird-orange-shape)] z-[1] animate-wird-donut"
      />

      {/* الشعار النصي والعنوان والوصف */}
      <div className="relative z-10 flex flex-col items-start">
        <div className="flex items-center gap-3 mb-4">
          <span
            aria-hidden="true"
            className="w-[28px] h-[2px] bg-[var(--wird-orange-text)] inline-block shrink-0"
          />
          <span className="font-sans text-[14px] font-medium text-[var(--wird-orange-text)] tracking-normal">
            وردك وريدك
          </span>
        </div>

        <h2 className="font-sans text-[50px] xl:text-[60px] font-extrabold leading-[1.18] tracking-normal">
          <span className="block text-[var(--wird-white)]">اعرف موضعك،</span>
          <span className="block text-[var(--wird-orange-text)]">وواصل وردك.</span>
        </h2>

        <p className="mt-5 font-sans text-[16px] font-normal leading-[1.68] text-[#d3d7df] max-w-[380px] tracking-normal">
          بوصلة قرآنية تعينك على تسجيل أورادك، ومتابعة تقدّمك، والاستمرار في صحبة القرآن كل يوم.
        </p>
      </div>

      <div className="relative z-10 flex flex-col items-end text-left">
        {/* الآية وحقوق النشر أسفل اللوحة */}
        <p
          lang="ar"
          className="font-mushaf text-[22px] leading-relaxed text-white/70 mb-4 select-none"
        >
          وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا
        </p>
        <p className="font-sans text-[13px] font-normal text-[var(--wird-muted-dark)] tracking-normal">
          © ٢٠٢٦ ورد — بوصلتك القرآنية
        </p>
      </div>
    </aside>
  );
}
