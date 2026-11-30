import Vue from 'vue';
import core, { GLOBAL_SETTINGS_CHARACTER } from './core';
import { Settings } from './interfaces';
import { portraitState, updatePanelLayout } from './portraits';
import { EventBus } from './preview/event-bus';
import { sidebarLayouts, updateSidebarLayout } from './sidebar-layout';

type ViewModes = Settings.Keys['viewModes'];

/**
 * One-click layouts:
 * - RP focus: folds the left sidebar and top bar, hides the user list and
 *   shows the portrait panel; turning it off puts things back as they were.
 * - Incognito: hides every picture (portraits, avatars, icons, previews).
 */
export const viewModes: ViewModes = Vue.observable({
  rpFocus: false,
  incognito: false,
  before: undefined
});

const INCOGNITO_CLASS = 'horizon-incognito';

let loading: Promise<void> | undefined;

export function loadViewModes(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      const saved = await core.settingsStore?.get(
        'viewModes',
        GLOBAL_SETTINGS_CHARACTER
      );
      if (saved) Object.assign(viewModes, saved);
    } catch (e) {
      console.error('viewModes.load.failed', e);
    }
    applyIncognito();
    if (viewModes.rpFocus) EventBus.$emit('rp-focus', { on: true });
  })();
  return loading;
}

function save(): Promise<void> {
  return (
    core.settingsStore?.set(
      'viewModes',
      { ...viewModes },
      GLOBAL_SETTINGS_CHARACTER
    ) || Promise.resolve()
  );
}

function applyIncognito(): void {
  document.body.classList.toggle(INCOGNITO_CLASS, viewModes.incognito);
}

export async function setIncognito(on: boolean): Promise<void> {
  viewModes.incognito = on;
  applyIncognito();
  await save();
}

export async function setRpFocus(on: boolean): Promise<void> {
  if (on === viewModes.rpFocus) return;
  if (on) {
    viewModes.before = {
      leftCollapsed: !!sidebarLayouts.layouts.left?.collapsed,
      headerCollapsed: !!portraitState.layout.headerCollapsed,
      portraitsVisible: portraitState.layout.visible
    };
    await Promise.all([
      updateSidebarLayout('left', { collapsed: true }),
      updatePanelLayout({ headerCollapsed: true, visible: true })
    ]);
  } else if (viewModes.before) {
    const before = viewModes.before;
    await Promise.all([
      updateSidebarLayout('left', { collapsed: before.leftCollapsed }),
      updatePanelLayout({
        headerCollapsed: before.headerCollapsed,
        visible: before.portraitsVisible
      })
    ]);
    viewModes.before = undefined;
  }
  viewModes.rpFocus = on;
  EventBus.$emit('rp-focus', { on });
  await save();
}
