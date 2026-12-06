/**
 * المكوّن الجذري: يختار الشاشة المناسبة حسب حالة المستخدم.
 *
 *   جارٍ التحقق من الجلسة  → مؤشر تحميل
 *   لا يوجد مستخدم         → شاشة الدخول
 *   طالب                   → لوحة الطالب
 *   مشرف                   → لوحة المشرف
 *
 * لا نستخدم مكتبة توجيه (Router) لأن التطبيق شاشة واحدة لكل دور مع تبويبات داخلية.
 */
import { WirdProvider, useWird } from './context/WirdContext';
import { LoginView } from './components/auth/LoginView';
import { StudentDashboard } from './components/student/StudentDashboard';
import { SupervisorDashboard } from './components/supervisor/SupervisorDashboard';

function WirdAppShell() {
  const { currentUser, authLoading } = useWird();

  if (authLoading) {
    return (
      <div className="min-h-screen w-full bg-[#f1eeea] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#12161f]/20 border-t-[#12161f] animate-spin" />
      </div>
    );
  }

  if (!currentUser) return <LoginView />;

  return currentUser.role === 'student' ? (
    <StudentDashboard student={currentUser.profile} />
  ) : (
    <SupervisorDashboard supervisor={currentUser.profile} />
  );
}

export default function App() {
  return (
    <WirdProvider>
      <WirdAppShell />
    </WirdProvider>
  );
}
