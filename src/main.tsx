/**
 * نقطة البداية: أول ملف يعمل في المتصفح.
 * 1) يسجّل Service Worker الخاص بالـ PWA (للتثبيت والعمل بدون إنترنت والتحديث التلقائي).
 * 2) يرسم المكوّن الجذري App داخل العنصر #root في index.html.
 */
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
