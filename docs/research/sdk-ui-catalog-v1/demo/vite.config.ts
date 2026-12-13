import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
 base:'./',plugins:[tailwindcss()],
 build:{sourcemap:false,assetsInlineLimit:1048576, modulePreload:false,
  rollupOptions:{output:{inlineDynamicImports:true}}}
});
