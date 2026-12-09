import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import './index.css';
import App from './App.tsx';
import { GlossaryProvider } from './ui/glossary.tsx';
import { SymHits } from './ui/Tex.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GlossaryProvider>
      <App />
      <SymHits />
    </GlossaryProvider>
  </StrictMode>,
);
