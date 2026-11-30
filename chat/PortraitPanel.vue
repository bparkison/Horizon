<template>
  <div
    v-if="shown"
    class="portrait-panel"
    :class="'portrait-panel-' + side"
    :style="{ width: layout.width + 'px' }"
  >
    <div
      class="portrait-width-handle"
      :class="side === 'right' ? 'handle-left' : 'handle-right'"
      @mousedown.prevent="startWidthResize"
      @dblclick="resetWidth"
    ></div>
    <div class="portrait-toolbar">
      <button
        class="btn btn-sm btn-dark"
        :title="l('portraits.panel.moveSide')"
        @click="swapSide"
      >
        <i class="fas fa-arrow-right-arrow-left"></i>
      </button>
      <button
        class="btn btn-sm btn-dark"
        :title="l('portraits.panel.hide')"
        @click="hidePanel"
      >
        <i class="fas fa-times"></i>
      </button>
    </div>
    <div class="portrait-slots" ref="slots">
      <template v-for="(slot, i) in slots">
        <div
          class="portrait-slot"
          :key="'slot-' + slot.name"
          :style="{ flexGrow: i === 0 ? layout.split : 1 - layout.split }"
        >
          <img
            :src="imageFor(slot.name)"
            :style="imageStyle(slot.name)"
            :alt="slot.name"
            :title="slot.name"
            @error="onImageError(slot.name, $event)"
          />
          <typing-bubble
            v-if="i === 0"
            class="portrait-typing"
            :status="partnerTyping"
          ></typing-bubble>
          <button
            class="btn btn-sm btn-dark portrait-change"
            :title="l('portraits.panel.change') + ' (' + slot.name + ')'"
            @click="openPicker(slot.name)"
          >
            <i class="fas fa-image"></i>
          </button>
        </div>
        <div
          v-if="i === 0"
          :key="'split'"
          class="portrait-split-handle"
          @mousedown.prevent="startSplitResize"
          @dblclick="resetSplit"
        ></div>
      </template>
    </div>
    <portrait-picker ref="picker"></portrait-picker>
  </div>
</template>

<script lang="ts">
  import Vue from 'vue';
  import * as Utils from '../site/utils';
  import core from './core';
  import { Character, Conversation, Portraits } from './interfaces';
  import l from './localize';
  import PortraitPicker from './PortraitPicker.vue';
  import TypingBubble from './TypingBubble.vue';
  import {
    defaultPanelLayout,
    ensureProfileOverrides,
    getPortraitChoice,
    loadPortraitSettings,
    PANEL_MAX_WIDTH,
    PANEL_MIN_WIDTH,
    portraitImageStyle,
    portraitState,
    resolvePortraitUrl,
    updatePanelLayout
  } from './portraits';

  export default Vue.extend({
    components: {
      'portrait-picker': PortraitPicker,
      'typing-bubble': TypingBubble
    },
    props: {
      side: { type: String as () => 'left' | 'right', required: true }
    },
    data() {
      return {
        l: l,
        state: portraitState,
        conversations: core.conversations,
        failed: {} as { [url: string]: boolean },
        drag: undefined as
          | undefined
          | {
              kind: 'width' | 'split';
              startX: number;
              startWidth: number;
            }
      };
    },
    computed: {
      layout(): Portraits.PanelLayout {
        return this.state.layout;
      },
      partner(): Character | undefined {
        const c = this.conversations.selectedConversation;
        return Conversation.isPrivate(c) ? c.character : undefined;
      },
      partnerTyping(): string {
        const c = this.conversations.selectedConversation;
        return Conversation.isPrivate(c) ? c.typingStatus : 'clear';
      },
      shown(): boolean {
        return (
          this.state.loaded &&
          this.layout.visible &&
          this.layout.side === this.side &&
          this.partner !== undefined
        );
      },
      slots(): { name: string }[] {
        if (!this.partner) return [];
        return [
          { name: this.partner.name },
          { name: core.characters.ownCharacter.name }
        ];
      }
    },
    watch: {
      partner: {
        immediate: true,
        handler(c: Character | undefined): void {
          if (c) void ensureProfileOverrides(c.name);
        }
      }
    },
    mounted(): void {
      void loadPortraitSettings().then(() => {
        if (core.characters.ownCharacter)
          void ensureProfileOverrides(core.characters.ownCharacter.name);
      });
    },
    beforeDestroy(): void {
      this.stopDrag();
    },
    methods: {
      imageFor(name: string): string {
        const url = resolvePortraitUrl(name);
        return this.failed[url] ? Utils.avatarURL(name) : url;
      },
      imageStyle(name: string): Record<string, string> {
        return portraitImageStyle(getPortraitChoice(name));
      },
      onImageError(name: string, e: Event): void {
        const src = (e.target as HTMLImageElement).getAttribute('src') || '';
        if (src !== Utils.avatarURL(name)) Vue.set(this.failed, src, true);
      },
      openPicker(name: string): void {
        (this.$refs.picker as any).open(name);
      },
      swapSide(): void {
        void updatePanelLayout({
          side: this.layout.side === 'right' ? 'left' : 'right'
        });
      },
      hidePanel(): void {
        void updatePanelLayout({ visible: false });
      },
      resetWidth(): void {
        void updatePanelLayout({ width: defaultPanelLayout.width });
      },
      resetSplit(): void {
        void updatePanelLayout({ split: defaultPanelLayout.split });
      },
      maxWidth(): number {
        return Math.max(
          PANEL_MIN_WIDTH,
          Math.min(PANEL_MAX_WIDTH, window.innerWidth * 0.7)
        );
      },
      startWidthResize(e: MouseEvent): void {
        this.drag = {
          kind: 'width',
          startX: e.clientX,
          startWidth: this.layout.width
        };
        this.startDrag('ew-resize');
      },
      startSplitResize(e: MouseEvent): void {
        this.drag = { kind: 'split', startX: e.clientX, startWidth: 0 };
        this.startDrag('ns-resize');
      },
      startDrag(cursor: string): void {
        document.addEventListener('mousemove', this.onDrag);
        document.addEventListener('mouseup', this.endDrag);
        document.body.style.cursor = cursor;
        document.body.style.userSelect = 'none';
      },
      onDrag(e: MouseEvent): void {
        if (!this.drag) return;
        if (this.drag.kind === 'width') {
          const delta = e.clientX - this.drag.startX;
          const width =
            this.side === 'right'
              ? this.drag.startWidth - delta
              : this.drag.startWidth + delta;
          this.state.layout.width = Math.round(
            Math.min(this.maxWidth(), Math.max(PANEL_MIN_WIDTH, width))
          );
        } else {
          const rect = (
            this.$refs.slots as HTMLElement
          ).getBoundingClientRect();
          if (rect.height <= 0) return;
          const split = (e.clientY - rect.top) / rect.height;
          this.state.layout.split = Math.min(0.85, Math.max(0.15, split));
        }
      },
      endDrag(): void {
        if (this.drag) {
          void updatePanelLayout({
            width: this.layout.width,
            split: this.layout.split
          });
        }
        this.stopDrag();
      },
      stopDrag(): void {
        this.drag = undefined;
        document.removeEventListener('mousemove', this.onDrag);
        document.removeEventListener('mouseup', this.endDrag);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    }
  });
</script>

<style lang="scss">
  .portrait-panel {
    position: relative;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    height: 100%;
    min-width: 140px;
    padding: 0 0 10px 0;

    &.portrait-panel-right {
      border-left: solid 1px var(--bs-border-color);
      padding-left: 5px;
    }

    &.portrait-panel-left {
      border-right: solid 1px var(--bs-border-color);
      padding-right: 5px;
    }

    // Too cramped next to the overlay sidebars on narrow windows
    @media (max-width: 767.98px) {
      display: none;
    }
  }

  .portrait-width-handle {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 6px;
    cursor: ew-resize;
    z-index: 5;

    &.handle-left {
      left: -3px;
    }
    &.handle-right {
      right: -3px;
    }
    &:hover {
      background: rgba(127, 127, 127, 0.4);
    }
  }

  .portrait-toolbar {
    position: absolute;
    top: 6px;
    right: 6px;
    z-index: 4;
    display: flex;
    gap: 4px;
    opacity: 0;
    transition: opacity 0.15s;
  }

  .portrait-panel:hover .portrait-toolbar {
    opacity: 0.85;
  }

  .portrait-slots {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .portrait-slot {
    position: relative;
    flex-basis: 0;
    min-height: 80px;
    overflow: hidden;
    border-radius: 10px;
    background: rgba(127, 127, 127, 0.12);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  .portrait-change {
    position: absolute;
    right: 6px;
    bottom: 6px;
    opacity: 0;
    transition: opacity 0.15s;
  }

  .portrait-slot:hover .portrait-change {
    opacity: 0.85;
  }

  // Partner's typing bubble sits in the corner; the change button takes
  // that spot on hover
  .portrait-typing {
    position: absolute;
    right: 8px;
    bottom: 8px;
    transition: opacity 0.15s;
  }

  .portrait-slot:hover .portrait-typing {
    opacity: 0;
  }

  .portrait-split-handle {
    flex: 0 0 8px;
    cursor: ns-resize;
    border-radius: 4px;

    &:hover {
      background: rgba(127, 127, 127, 0.4);
    }
  }
</style>
