/**
 * تذييل الموقع المشترك بعرض علامة حقوق النشر © 2026 ورد بخط هادئ وتباين واضح.
 */
interface AppFooterProps {
  className?: string;
}

// تذييل الصفحة المشترك
export function AppFooter({ className = '' }: AppFooterProps) {
  return (
    <footer
      aria-label="تذييل الموقع"
      className={`w-full py-5 px-4 text-center text-xs font-medium text-[#525866] select-none ${className}`}
    >
      <p dir="rtl" className="tabular-nums inline-flex items-center justify-center gap-1.5">
        <span>ورد</span>
        <span dir="ltr" className="inline-block">
          © 2026
        </span>
      </p>
    </footer>
  );
}
