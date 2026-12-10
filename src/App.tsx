/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WirdProvider, useWird } from './context/WirdContext';
import { LoginView } from './components/auth/LoginView';
import { StudentDashboard } from './components/student/StudentDashboard';
import { SupervisorDashboard } from './components/supervisor/SupervisorDashboard';
import { SupportDashboard } from './components/support/SupportDashboard';

/**
 * يختار الشاشة المناسبة حسب حالة المستخدم:
 * تحميل ← دائرة انتظار، غير مسجّل ← تسجيل الدخول، ثم لوحة الدعم أو الطالب أو المشرف.
 */
function WirdAppShell() {
  const { currentUser, authLoading } = useWird();

  if (authLoading) {
    return (
      <div className="min-h-screen w-full bg-[#f1eeea] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#12161f]/20 border-t-[#12161f] animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView />;
  }

  if (currentUser.role === 'support') {
    return <SupportDashboard support={currentUser.profile} />;
  }

  if (currentUser.role === 'student') {
    return <StudentDashboard student={currentUser.profile} />;
  }

  return <SupervisorDashboard supervisor={currentUser.profile} />;
}

// المكوّن الجذري: يغلّف التطبيق بمزوّد البيانات WirdProvider
export default function App() {
  return (
    <WirdProvider>
      <WirdAppShell />
    </WirdProvider>
  );
}
