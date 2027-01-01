/// <reference types="vite-plugin-pwa/client" />
declare module "*.png" { const src: string; export default src; }

declare const __BUILD_SHA__: string;
declare const __BUILD_TIME__: string;
