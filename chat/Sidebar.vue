<template>
  <div
    class="sidebar-wrapper"
    :class="{ open: expanded, collapsed: isCollapsed }"
  >
    <div :class="'sidebar sidebar-' + (right ? 'right' : 'left')">
      <button
        @click="expanded = !expanded"
        class="btn btn-secondary btn-xs expander"
        :aria-label="label"
      >
        <span :class="'fa fa-fw fa-rotate-270 ' + icon" v-if="right"></span>
        <span
          class="fa"
          :class="{ 'fa-chevron-down': !expanded, 'fa-chevron-up': expanded }"
        ></span>
        <span :class="'fa fa-fw fa-rotate-90 ' + icon" v-if="!right"></span>
      </button>
      <button
        v-if="collapsible && isCollapsed"
        class="btn btn-link sidebar-collapsed-strip"
        :title="label"
        :aria-label="label"
        @click="setCollapsed(false)"
      >
        <span
          class="fas"
          :class="right ? 'fa-chevron-left' : 'fa-chevron-right'"
        ></span>
        <slot name="collapsed"></slot>
      </button>
      <div class="body" :style="bodyStyle" ref="body">
        <slot></slot>
        <button
          v-if="collapsible"
          class="btn btn-sm btn-link sidebar-collapse-button"
          :class="right ? 'collapse-left' : 'collapse-right'"
          @click="setCollapsed(true)"
        >
          <span
            class="fas"
            :class="right ? 'fa-chevron-right' : 'fa-chevron-left'"
          ></span>
        </button>
        <div
          class="resize-handle"
          :class="right ? 'resize-handle-left' : 'resize-handle-right'"
          @mousedown="startResize"
          @dblclick="resetWidth"
        ></div>
      </div>
    </div>
    <div class="modal-backdrop show" @click="expanded = false"></div>
  </div>
</template>

<script lang="ts">
  import Vue from 'vue';
  import { EventBus } from './preview/event-bus';
  import {
    loadSidebarLayouts,
    SIDEBAR_DEFAULT_WIDTH,
    SIDEBAR_MIN_WIDTH,
    sidebarLayouts,
    updateSidebarLayout
  } from './sidebar-layout';

  export default Vue.extend({
    props: {
      right: { type: Boolean, default: false },
      label: { type: String, required: true },
      icon: { type: String, required: true },
      open: { type: Boolean, default: false },
      // Saves this sidebar's width (and collapsed state) under this name
      storageKey: { type: String, default: '' },
      // Adds a button that folds the docked sidebar down to a thin strip
      collapsible: { type: Boolean, default: false },
      // Closes while RP focus mode is on, and reopens after if it was open
      hideInRpFocus: { type: Boolean, default: false }
    },
    data() {
      return {
        expanded: this.open,
        bodyWidth: 0,
        bodyElement: null as HTMLElement | null,
        isResizing: false,
        startX: 0,
        startWidth: 0,
        layouts: sidebarLayouts,
        openBeforeFocus: false
      };
    },
    computed: {
      bodyStyle(): Record<string, string> {
        return this.bodyWidth > 0 ? { width: this.bodyWidth + 'px' } : {};
      },
      isCollapsed(): boolean {
        if (!this.collapsible || !this.storageKey) return false;
        return !!this.layouts.layouts[this.storageKey]?.collapsed;
      }
    },
    watch: {
      open(): void {
        this.expanded = this.open;
      }
    },
    mounted(): void {
      this.bodyElement = this.$refs.body as HTMLElement;
      this.bodyWidth = this.bodyElement.offsetWidth;
      if (this.storageKey) {
        void loadSidebarLayouts().then(() => {
          const saved = this.layouts.layouts[this.storageKey]?.width;
          if (saved && !this.isResizing) this.bodyWidth = this.clamp(saved);
        });
      }
    },
    created(): void {
      EventBus.$on('rp-focus', this.onRpFocus);
    },
    beforeDestroy(): void {
      EventBus.$off('rp-focus', this.onRpFocus);
      this.stopResize();
    },
    methods: {
      maxWidth(): number {
        return Math.max(SIDEBAR_MIN_WIDTH, window.innerWidth * 0.6);
      },
      clamp(width: number): number {
        return Math.round(
          Math.min(this.maxWidth(), Math.max(SIDEBAR_MIN_WIDTH, width))
        );
      },
      startResize(e: MouseEvent): void {
        this.isResizing = true;
        this.startX = e.clientX;
        this.startWidth = this.bodyElement
          ? this.bodyElement.offsetWidth
          : this.bodyWidth;
        document.addEventListener('mousemove', this.onResize);
        document.addEventListener('mouseup', this.stopResize);
        document.body.style.cursor = 'ew-resize';
        document.body.style.userSelect = 'none';
        e.preventDefault();
      },
      onResize(e: MouseEvent): void {
        if (!this.isResizing) return;
        const delta = e.clientX - this.startX;
        this.bodyWidth = this.clamp(
          this.right ? this.startWidth - delta : this.startWidth + delta
        );
      },
      stopResize(): void {
        const wasResizing = this.isResizing;
        this.isResizing = false;
        document.removeEventListener('mousemove', this.onResize);
        document.removeEventListener('mouseup', this.stopResize);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        if (wasResizing && this.storageKey)
          void updateSidebarLayout(this.storageKey, { width: this.bodyWidth });
      },
      resetWidth(): void {
        this.bodyWidth = SIDEBAR_DEFAULT_WIDTH;
        if (this.storageKey)
          void updateSidebarLayout(this.storageKey, {
            width: SIDEBAR_DEFAULT_WIDTH
          });
      },
      onRpFocus({ on }: { on: boolean }): void {
        if (!this.hideInRpFocus) return;
        if (on) {
          this.openBeforeFocus = this.expanded;
          this.expanded = false;
        } else if (this.openBeforeFocus) {
          this.expanded = true;
        }
      },
      setCollapsed(collapsed: boolean): void {
        if (this.storageKey)
          void updateSidebarLayout(this.storageKey, { collapsed });
      }
    }
  });
</script>
