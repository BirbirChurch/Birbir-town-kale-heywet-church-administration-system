import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { LanguageProvider } from './context/LanguageContext';
import { TextWeightProvider } from './context/TextWeightContext';
import { HoverInfoReaderProvider } from './components/HoverInfoReader';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Ignore registration errors in restricted preview iframes
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <TextWeightProvider>
    <LanguageProvider>
      <HoverInfoReaderProvider>
        <App />
      </HoverInfoReaderProvider>
    </LanguageProvider>
  </TextWeightProvider>
);

