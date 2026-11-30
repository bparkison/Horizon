import Vue from 'vue';
import core, { GLOBAL_SETTINGS_CHARACTER } from './core';
import { Settings } from './interfaces';

type Layouts = Settings.Keys['sidebarLayout'];

export const SIDEBAR_MIN_WIDTH = 150;
export const SIDEBAR_DEFAULT_WIDTH = 210;

/** Saved sidebar sizes, shared by every character you log in with. */
export const sidebarLayouts: { loaded: boolean; layouts: Layouts } =
  Vue.observable({ loaded: false, layouts: {} });

let loading: Promise<void> | undefined;

export function loadSidebarLayouts(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      sidebarLayouts.layouts =
        (await core.settingsStore?.get(
          'sidebarLayout',
          GLOBAL_SETTINGS_CHARACTER
        )) || {};
    } catch (e) {
      console.error('sidebar.layout.load.failed', e);
    }
    sidebarLayouts.loaded = true;
  })();
  return loading;
}

export async function updateSidebarLayout(
  key: string,
  patch: { width?: number; collapsed?: boolean; height?: number }
): Promise<void> {
  sidebarLayouts.layouts = {
    ...sidebarLayouts.layouts,
    [key]: { ...sidebarLayouts.layouts[key], ...patch }
  };
  await core.settingsStore?.set(
    'sidebarLayout',
    sidebarLayouts.layouts,
    GLOBAL_SETTINGS_CHARACTER
  );
}
