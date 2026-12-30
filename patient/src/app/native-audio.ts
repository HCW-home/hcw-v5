import { registerPlugin } from '@capacitor/core';
import type { NativeAudio as NativeAudioPlugin } from '@capacitor-community/native-audio';

/**
 * Registered here rather than imported from the package: its typings declare
 * NativeAudio both as an interface and as a constant, and TypeScript resolves
 * the import to the interface. The import is then dropped from the build while
 * the calls stay, which fails with "NativeAudio is not defined" at runtime.
 */
export const NativeAudio = registerPlugin<NativeAudioPlugin>('NativeAudio', {
  web: () => import('@capacitor-community/native-audio/dist/esm/web').then(m => new m.NativeAudioWeb()),
});
