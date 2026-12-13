/// <reference types="vite/client" />
import type * as Phaser from 'phaser';

/**
 * Pixel art for heroes and monsters. Every PNG in art/sprites/ named after a unit id
 * (see tools/art) is inlined into the bundle as a data URI, so the build stays one
 * self-contained HTML file. Units without a sprite fall back to the drawn token.
 */
const files = import.meta.glob('../../art/sprites/*.png', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;

const SPRITES: Record<string, string> = {};
for (const [path, uri] of Object.entries(files)) SPRITES[path.split('/').pop()!.replace(/\.png$/, '')] = uri;

export const spriteKey = (unitId: string): string => `unit_${unitId}`;
export const spriteCount = (): number => Object.keys(SPRITES).length;

/** Call from Scene.preload(). */
export function preloadSprites(scene: Phaser.Scene): void {
  for (const [id, uri] of Object.entries(SPRITES)) {
    if (!scene.textures.exists(spriteKey(id))) scene.load.image(spriteKey(id), uri);
  }
}

/** Call once from Scene.create(): keeps pixels crisp when sprites are scaled up. */
export function sharpenSprites(scene: Phaser.Scene): void {
  for (const id of Object.keys(SPRITES)) {
    if (scene.textures.exists(spriteKey(id))) scene.textures.get(spriteKey(id)).setFilter(0 /* NEAREST */);
  }
}

export const hasSprite = (scene: Phaser.Scene, unitId: string): boolean => scene.textures.exists(spriteKey(unitId));
