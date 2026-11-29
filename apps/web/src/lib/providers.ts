import "server-only";
import { MockImageProvider, MockMusicProvider, type ImageProvider, type MusicProvider } from "@music-creator/core";

/**
 * Picks the music backend from MUSIC_PROVIDER. Only "mock" exists today; add a
 * class implementing MusicProvider (e.g. a Suno gateway) and register it here.
 */
export function getMusicProvider(): MusicProvider {
  switch (process.env.MUSIC_PROVIDER ?? "mock") {
    case "mock":
      return new MockMusicProvider(Number(process.env.MOCK_DELAY_MS ?? 4000));
    default:
      throw new Error(`Unknown MUSIC_PROVIDER "${process.env.MUSIC_PROVIDER}"`);
  }
}

/** Picks the cover-art backend from IMAGE_PROVIDER. */
export function getImageProvider(): ImageProvider {
  switch (process.env.IMAGE_PROVIDER ?? "mock") {
    case "mock":
      return new MockImageProvider();
    default:
      throw new Error(`Unknown IMAGE_PROVIDER "${process.env.IMAGE_PROVIDER}"`);
  }
}
