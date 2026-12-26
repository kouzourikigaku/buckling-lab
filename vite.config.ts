import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base を相対にして、GitHub Pages のサブフォルダでもそのまま動くようにする
export default defineConfig({
  base: './',
  // ほかのページへの行き先の表(src/ui/PlaceSwitch.tsx)。渡さなければ、切りかえのボタンは出ない
  define: { __PLACES__: process.env.PLACES_FILE ? readFileSync(process.env.PLACES_FILE, 'utf8') : '{"list":[]}' },
  plugins: [react(), tailwindcss()],
});
