import Vue from 'vue';
import { CharacterImage } from '../interfaces';
import { methods } from '../site/character_page/data_store';
import * as Utils from '../site/utils';
import core, { GLOBAL_SETTINGS_CHARACTER } from './core';
import { Portraits } from './interfaces';

export const defaultPanelLayout: Portraits.PanelLayout = {
  visible: true,
  side: 'right',
  width: 320,
  split: 0.5
};

export const PANEL_MIN_WIDTH = 140;
export const PANEL_MAX_WIDTH = 1200;

interface PortraitState {
  loaded: boolean;
  choices: { [key: string]: Portraits.Choice | undefined };
  layout: Portraits.PanelLayout;
}

/**
 * Large-portrait settings, shared by every character you log in with.
 * Stored on this computer only; nobody else sees your picks.
 */
export const portraitState: PortraitState = Vue.observable({
  loaded: false,
  choices: {},
  layout: { ...defaultPanelLayout }
});

let loading: Promise<void> | undefined;

export function loadPortraitSettings(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      const [choices, layout] = await Promise.all([
        core.settingsStore.get('portraitChoices', GLOBAL_SETTINGS_CHARACTER),
        core.settingsStore.get('portraitPanel', GLOBAL_SETTINGS_CHARACTER)
      ]);
      portraitState.choices = choices || {};
      portraitState.layout = { ...defaultPanelLayout, ...(layout || {}) };
    } catch (e) {
      console.error('portraits.load.failed', e);
    }
    portraitState.loaded = true;
  })();
  return loading;
}

function key(name: string): string {
  return name.toLowerCase();
}

export function getPortraitChoice(name: string): Portraits.Choice {
  return portraitState.choices[key(name)] || { source: 'auto' };
}

export async function setPortraitChoice(
  name: string,
  choice: Portraits.Choice
): Promise<void> {
  const next = { ...portraitState.choices };
  if (
    choice.source === 'auto' &&
    choice.focusX === undefined &&
    choice.focusY === undefined &&
    choice.zoom === undefined
  )
    delete next[key(name)];
  else next[key(name)] = choice;
  portraitState.choices = next;
  await core.settingsStore.set(
    'portraitChoices',
    next,
    GLOBAL_SETTINGS_CHARACTER
  );
}

export async function updatePanelLayout(
  patch: Partial<Portraits.PanelLayout>
): Promise<void> {
  portraitState.layout = { ...portraitState.layout, ...patch };
  await core.settingsStore.set(
    'portraitPanel',
    portraitState.layout,
    GLOBAL_SETTINGS_CHARACTER
  );
}

export const PORTRAIT_MAX_ZOOM = 4;

/** How a portrait image is framed: focus point plus zoom around it. */
export function portraitImageStyle(crop: {
  focusX?: number;
  focusY?: number;
  zoom?: number;
}): Record<string, string> {
  const x = crop.focusX === undefined ? 50 : crop.focusX;
  const y = crop.focusY === undefined ? 50 : crop.focusY;
  const zoom = crop.zoom === undefined ? 1 : crop.zoom;
  return {
    objectPosition: `${x}% ${y}%`,
    transformOrigin: `${x}% ${y}%`,
    transform: zoom === 1 ? '' : `scale(${zoom})`
  };
}

export function galleryImageUrl(id: number, extension: string): string {
  return `${Utils.staticDomain}images/charimage/${id}.${extension}`;
}

export function galleryThumbUrl(image: CharacterImage): string {
  return `${Utils.staticDomain}images/charthumb/${image.id}.${image.extension}`;
}

/** The character's Horizon Portrait, if their profile has one. */
export function horizonPortraitUrl(name: string): string | undefined {
  return core.characters.get(name).overrides.avatarUrl || undefined;
}

/** The image URL the large portrait should show for a character. */
export function resolvePortraitUrl(name: string): string {
  const choice = getPortraitChoice(name);
  switch (choice.source) {
    case 'url':
      if (choice.url) return choice.url;
      break;
    case 'gallery':
      if (choice.imageId !== undefined && choice.extension)
        return galleryImageUrl(choice.imageId, choice.extension);
      break;
    case 'default':
      return Utils.avatarURL(name);
  }
  return horizonPortraitUrl(name) || Utils.avatarURL(name);
}

/**
 * Makes sure the character's Horizon Portrait is known: applies it from the
 * stored profile, or queues a profile fetch if we have never seen them.
 */
export async function ensureProfileOverrides(name: string): Promise<void> {
  if (horizonPortraitUrl(name)) return;
  try {
    await core.cache.profileCache.applyOverridesFromStore(name);
    if (!horizonPortraitUrl(name)) await core.cache.addProfile(name);
  } catch (e) {
    console.warn('portraits.profile.failed', { name, e });
  }
}

/** Lists a character's F-List gallery. */
export async function fetchGallery(name: string): Promise<CharacterImage[]> {
  let id = (await core.cache.profileCache.get(name))?.character.character.id;
  if (id === undefined)
    id = (await methods.characterData(name, -1, true)).character.id;
  return methods.imagesGet(id);
}
