import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { useWird } from '../context/WirdContext';
import { WIRD_LOGO_URL } from '../types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginView() {
  const { login } = useWird();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [logoError, setLogoError] = useState(false);

  const triggerError = (message: string) => {
    setError(message);
    setShakeKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    if (!EMAIL_REGEX.test(trimmedEmail) || !trimmedPassword) {
      triggerError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const result = await login(trimmedEmail, trimmedPassword);
      if (!result.ok) {
        triggerError(
          result.error || 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="relative min-h-dvh w-full overflow-hidden bg-[var(--wird-page-bg)] text-[var(--wird-dark)] font-sans flex items-center justify-center p-4 sm:p-6 lg:p-8"
      style={{ letterSpacing: 0 }}
    >
      {/* Subtle curved decorative background circles in two opposite corners */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-[220px] -right-[130px] w-[540px] h-[540px] rounded-full border border-[var(--wird-page-arc)] opacity-85"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-[220px] -left-[130px] w-[540px] h-[540px] rounded-full border border-[var(--wird-page-arc)] opacity-85"
      />

      {/* Central Split Card (max-width 1120px, ~745px height, 32px radius) */}
      <main
        key={shakeKey > 0 ? `shake-${shakeKey}` : 'static'}
        className={`relative z-10 w-full max-w-[var(--wird-card-max-w)] min-[900px]:min-h-[var(--wird-card-min-h)] rounded-[var(--wird-card-radius)] overflow-hidden bg-[var(--wird-white)] shadow-[0_30px_80px_rgba(20,20,30,0.12)] flex flex-col min-[900px]:flex-row ${
          shakeKey > 0 ? 'animate-wird-shake' : ''
        }`}
      >
        {/* Mobile (<900px) Slim Dark Brand Header Strip with Transparent Logo */}
        <div className="flex min-[900px]:hidden items-center justify-between px-6 py-4 bg-[var(--wird-dark)] text-[var(--wird-white)] animate-wird-panel">
          <div className="flex items-center gap-3">
            {!logoError ? (
              <img
                src={WIRD_LOGO_URL}
                alt="شعار ورد"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-[34px] w-auto object-contain select-none invert hue-rotate-180"
              />
            ) : (
              <span className="font-sans text-[22px] font-extrabold text-[var(--wird-white)]">
                ورد
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-[18px] h-[2px] bg-[var(--wird-orange-text)] inline-block"
            />
            <span className="font-sans text-[13px] font-medium text-[var(--wird-orange-text)]">
              وردك وريدك
            </span>
          </div>
        </div>

        {/* RIGHT PANEL (first in RTL): White Form Panel (52%), vertically centered */}
        <section className="w-full min-[900px]:w-[52%] bg-[var(--wird-white)] px-6 py-8 min-[900px]:px-[56px] xl:px-[90px] min-[900px]:py-[48px] flex flex-col justify-center text-right animate-wird-panel">
          {/* Desktop Logo (+25% => 112px wide, true transparent PNG, 16px gap below) */}
          <div className="hidden min-[900px]:flex mb-[16px] justify-start">
            {!logoError ? (
              <img
                src={WIRD_LOGO_URL}
                alt="شعار ورد"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-[112px] h-auto object-contain select-none"
              />
            ) : (
              <span className="font-sans text-[34px] font-extrabold text-[var(--wird-dark)]">
                ورد
              </span>
            )}
          </div>

          {/* Small orange tagline under logo (13px min) */}
          <p className="font-sans text-[13px] font-medium text-[var(--wird-orange-text)] tracking-normal">
            بوصلتك مع القرآن
          </p>

          {/* Main Heading (44px, 800) */}
          <h1 className="font-sans text-[36px] sm:text-[44px] font-extrabold leading-[1.2] text-[var(--wird-dark)] mt-3.5 tracking-normal">
            أهلًا بك في ورد
          </h1>

          {/* Concise Description */}
          <p className="font-sans text-[15px] font-normal leading-[1.6] text-[var(--wird-muted-light)] mt-4 tracking-normal">
            سجّل دخولك لتكمل وردك اليوم
          </p>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-8" noValidate>
            {/* Email Field */}
            <div>
              <label
                htmlFor="wird-login-email"
                className="block font-sans text-[14px] font-medium text-[var(--wird-dark)] mb-[8px] tracking-normal"
              >
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail
                  size={18}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#737985]"
                />
                <input
                  id="wird-login-email"
                  type="email"
                  dir="ltr"
                  inputMode="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="name@wird.sa"
                  className="w-full h-[var(--wird-input-h)] pr-[46px] pl-4 rounded-[var(--wird-input-radius)] bg-[var(--wird-input-bg)] border border-[var(--wird-input-border)] text-[16px] font-normal text-[var(--wird-dark)] placeholder:text-[#8c929c] text-left focus:border-[var(--wird-orange-text)] focus:bg-[var(--wird-white)] focus:shadow-[0_0_0_1px_#e8590c,0_0_0_5px_rgba(232,89,12,0.14)] focus:outline-none transition-[border-color,box-shadow,background-color] duration-150"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="mt-5">
              <label
                htmlFor="wird-login-password"
                className="block font-sans text-[14px] font-medium text-[var(--wird-dark)] mb-[8px] tracking-normal"
              >
                كلمة المرور
              </label>
              <div className="relative">
                <Lock
                  size={18}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#737985]"
                />
                <input
                  id="wird-login-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="••••••••"
                  className="w-full h-[var(--wird-input-h)] pr-[46px] pl-[50px] rounded-[var(--wird-input-radius)] bg-[var(--wird-input-bg)] border border-[var(--wird-input-border)] text-[16px] font-normal text-[var(--wird-dark)] placeholder:text-[#8c929c] text-left focus:border-[var(--wird-orange-text)] focus:bg-[var(--wird-white)] focus:shadow-[0_0_0_1px_#e8590c,0_0_0_5px_rgba(232,89,12,0.14)] focus:outline-none transition-[border-color,box-shadow,background-color] duration-150"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                  }
                  className="absolute left-1 top-1/2 -translate-y-1/2 w-[44px] h-[44px] rounded-[10px] flex items-center justify-center text-[#6b7280] hover:text-[var(--wird-dark)] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Validation Error */}
            {error && (
              <p
                role="alert"
                className="mt-4 text-[13px] font-medium text-[#c92a2a] bg-[#fff5f5] border border-[#fecaca] rounded-[12px] px-3.5 py-2.5 text-center"
              >
                {error}
              </p>
            )}

            {/* Submit Button (56px height, 14px radius, #12161f, loading & pressed states) */}
            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="w-full h-[var(--wird-input-h)] mt-6 px-5 rounded-[var(--wird-input-radius)] bg-[var(--wird-dark)] hover:bg-[#1c2230] active:scale-[0.985] disabled:opacity-65 disabled:pointer-events-none text-[var(--wird-white)] font-sans text-[16px] font-extrabold tracking-normal shadow-[0_10px_25px_rgba(18,22,31,0.25)] flex items-center justify-center gap-2.5 transition-[transform,background-color,opacity] duration-150 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>جارٍ تسجيل الدخول...</span>
                </>
              ) : (
                <>
                  <span>تسجيل الدخول</span>
                  <ArrowLeft size={18} />
                </>
              )}
            </button>
          </form>
        </section>

        {/* LEFT PANEL (second in RTL): Dark Brand Panel (48%), hidden below 900px */}
        <aside className="hidden min-[900px]:flex min-[900px]:w-[48%] relative overflow-hidden bg-[var(--wird-dark)] text-[var(--wird-white)] flex-col justify-between px-[48px] pt-[56px] pb-[26px] text-right animate-wird-panel">
          {/* Subtle Diagonal Diamond Lattice Pattern (1px white at 4% opacity) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full z-0"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id="wird-dark-diamond-grid"
                width="44"
                height="44"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M22 0 L44 22 L22 44 L0 22 Z"
                  fill="none"
                  stroke="rgba(255,255,255,0.04)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill="url(#wird-dark-diamond-grid)"
            />
          </svg>

          {/* Large Thin White Circle (330px, 1px white 15%, center at 160px from top) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[160px] -translate-y-1/2 -left-[40px] w-[330px] h-[330px] rounded-full border border-white/15 z-[1]"
          />

          {/* Thick Orange Donut Arc (310px outer, 62px border, #d9560f, center at 73% height on edge, gentle breathe motion) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[73%] -right-[155px] w-[310px] h-[310px] rounded-full border-[62px] border-[var(--wird-orange-shape)] z-[1] animate-wird-donut"
          />

          {/* Upper Brand Content — positioned strictly ≥40px above the orange donut */}
          <div className="relative z-10 flex flex-col items-start">
            {/* Eyebrow: short orange line (28px) on right + وردك وريدك */}
            <div className="flex items-center gap-3 mb-4">
              <span
                aria-hidden="true"
                className="w-[28px] h-[2px] bg-[var(--wird-orange-text)] inline-block shrink-0"
              />
              <span className="font-sans text-[14px] font-medium text-[var(--wird-orange-text)] tracking-normal">
                وردك وريدك
              </span>
            </div>

            {/* Giant 2-Line Headline */}
            <h2 className="font-sans text-[50px] xl:text-[60px] font-extrabold leading-[1.18] tracking-normal">
              <span className="block text-[var(--wird-white)]">
                اعرف موضعك،
              </span>
              <span className="block text-[var(--wird-orange-text)]">
                وواصل وردك.
              </span>
            </h2>

            {/* High-Contrast Description Paragraph */}
            <p className="mt-5 font-sans text-[16px] font-normal leading-[1.68] text-[#d3d7df] max-w-[380px] tracking-normal">
              بوصلة قرآنية تعينك على تسجيل أورادك، ومتابعة تقدّمك، والاستمرار في صحبة القرآن كل يوم.
            </p>
          </div>

          {/* Bottom Block: Quranic Verse (Amiri Quran, white/70) + Copyright (13px, #b8bcc4), strictly clear of the orange donut */}
          <div className="relative z-10 flex flex-col items-end text-left">
            <p
              lang="ar"
              className="font-mushaf text-[22px] leading-relaxed text-white/70 mb-4 select-none"
            >
              وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا
            </p>
            <p className="font-sans text-[13px] font-normal text-[var(--wird-muted-dark)] tracking-normal">
              © ٢٠٢٥ ورد — بوصلتك القرآنية
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
