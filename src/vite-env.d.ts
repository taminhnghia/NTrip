/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __BUILD_ID__: string;
declare const __BUILD_TIME__: string;

declare module 'maplibre-gl/dist/maplibre-gl-worker.mjs?url' {
  const workerUrl: string;
  export default workerUrl;
}
