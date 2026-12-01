/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WirdProvider, useWird } from './context/WirdContext';
import { LoginView } from './components/LoginView';
import { StudentDashboard } from './components/StudentDashboard';
import { SupervisorDashboard } from './components/SupervisorDashboard';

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

  if (currentUser.role === 'student') {
    return <StudentDashboard student={currentUser.profile} />;
  }

  return <SupervisorDashboard supervisor={currentUser.profile} />;
}

export default function App() {
  return (
    <WirdProvider>
      <WirdAppShell />
    </WirdProvider>
  );
}
