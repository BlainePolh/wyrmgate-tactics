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
  for (const [id, uri] of Object.entries(ITEM_ART)) if (!scene.textures.exists(itemKey(id))) scene.load.image(itemKey(id), uri);
  for (const [id, uri] of Object.entries(SCENE_ART)) if (!scene.textures.exists(sceneKey(id))) scene.load.image(sceneKey(id), uri);
}

/** Call once from Scene.create(): keeps pixels crisp when sprites are scaled up. */
export function sharpenSprites(scene: Phaser.Scene): void {
  for (const id of Object.keys(SPRITES)) {
    if (scene.textures.exists(spriteKey(id))) scene.textures.get(spriteKey(id)).setFilter(0 /* NEAREST */);
  }
  for (const id of Object.keys(ITEM_ART)) if (scene.textures.exists(itemKey(id))) scene.textures.get(itemKey(id)).setFilter(0);
  for (const id of Object.keys(SCENE_ART)) if (scene.textures.exists(sceneKey(id))) scene.textures.get(sceneKey(id)).setFilter(0);
}

export const hasSprite = (scene: Phaser.Scene, unitId: string): boolean => scene.textures.exists(spriteKey(unitId));

/** Item icons: art/items/<item id>.png, inlined the same way. */
const itemFiles = import.meta.glob('../../art/items/*.png', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
const ITEM_ART: Record<string, string> = {};
for (const [path, uri] of Object.entries(itemFiles)) ITEM_ART[path.split('/').pop()!.replace(/\.png$/, '')] = uri;
export const itemKey = (itemId: string): string => `item_${itemId}`;
export const hasItemArt = (scene: Phaser.Scene, itemId: string): boolean => scene.textures.exists(itemKey(itemId));

/** Scenery: art/scene/<name>.png, texture key `scene_<name>`. */
const sceneFiles = import.meta.glob('../../art/scene/*.png', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
const SCENE_ART: Record<string, string> = {};
for (const [path, uri] of Object.entries(sceneFiles)) SCENE_ART[path.split('/').pop()!.replace(/\.png$/, '')] = uri;
export const sceneKey = (name: string): string => `scene_${name}`;
