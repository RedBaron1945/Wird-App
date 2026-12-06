/**
 * نقطة البداية: تسجيل Service Worker (لعمل التطبيق كـ PWA وبدون إنترنت) ثم رسم التطبيق.
 */
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
