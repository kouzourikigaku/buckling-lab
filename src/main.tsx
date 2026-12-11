import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import './index.css';
import App from './App.tsx';
import { GlossaryProvider } from './ui/glossary.tsx';
import { SymHits } from './ui/Tex.tsx';

// 迎え入れの場面(アドレスに #welcome を付けて開いたときだけ読み込む)。失敗しても、ふだんの画面はそのまま使える
const html = document.documentElement;
if (html.classList.contains('welcome')) {
  const open = () => html.classList.remove('welcome');
  setTimeout(open, 8000);
  import('./welcome/welcome.ts')
    .then((m) => m.startWelcome(location.hash))
    .catch(() => {})
    .finally(open);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GlossaryProvider>
      <App />
      <SymHits />
    </GlossaryProvider>
  </StrictMode>,
);
