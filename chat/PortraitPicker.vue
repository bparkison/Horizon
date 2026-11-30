<template>
  <modal
    :action="l('portraits.picker.title', { name: characterName })"
    @submit="save"
    @open="load()"
    dialogClass="w-100 modal-lg"
    :buttonText="l('portraits.picker.save')"
    iconClass="fas fa-image"
  >
    <div class="portrait-picker">
      <div class="portrait-picker-left">
        <div
          class="portrait-picker-preview"
          ref="preview"
          :class="{ panning: pan !== undefined }"
          @mousedown.prevent="startPan"
          @wheel.prevent="onWheel"
          @dblclick="resetCrop"
        >
          <img
            v-if="previewUrl"
            :src="previewUrl"
            :style="previewStyle"
            draggable="false"
            @error="previewFailed = true"
            @load="previewFailed = false"
          />
          <div v-if="previewFailed" class="portrait-picker-error text-danger">
            {{ l('portraits.picker.loadFailed') }}
          </div>
        </div>
        <div class="portrait-picker-hint text-muted">
          {{ l('portraits.picker.cropHint') }}
        </div>
      </div>

      <div class="portrait-picker-options">
        <div class="form-check" v-for="option in options" :key="option.value">
          <input
            class="form-check-input"
            type="radio"
            :id="'portrait-source-' + option.value"
            :value="option.value"
            v-model="source"
            :disabled="option.disabled"
          />
          <label
            class="form-check-label"
            :for="'portrait-source-' + option.value"
          >
            {{ option.label }}
          </label>
        </div>

        <div v-if="source === 'gallery'" class="portrait-picker-gallery">
          <div v-if="galleryLoading" class="text-muted">
            <i class="fas fa-spinner fa-spin"></i>
            {{ l('portraits.picker.galleryLoading') }}
          </div>
          <div v-else-if="galleryError" class="text-danger">
            {{ galleryError }}
          </div>
          <div v-else-if="gallery.length === 0" class="text-muted">
            {{ l('portraits.picker.galleryEmpty') }}
          </div>
          <div v-else class="portrait-picker-thumbs">
            <img
              v-for="image in gallery"
              :key="image.id"
              :src="thumbUrl(image)"
              :title="image.description"
              :class="{ selected: image.id === imageId }"
              @click="selectImage(image)"
            />
          </div>
        </div>

        <div v-if="source === 'url'" class="mt-2">
          <input
            type="url"
            class="form-control"
            v-model.trim="url"
            :placeholder="l('portraits.picker.urlPlaceholder')"
          />
        </div>

        <div class="mt-3">
          <label class="form-label" for="portrait-zoom">{{
            l('portraits.picker.zoom')
          }}</label>
          <div class="d-flex align-items-center gap-2">
            <input
              id="portrait-zoom"
              type="range"
              class="form-range"
              min="1"
              :max="maxZoom"
              step="0.05"
              v-model.number="zoom"
            />
            <button
              type="button"
              class="btn btn-sm btn-outline-secondary text-nowrap"
              @click="resetCrop"
            >
              {{ l('portraits.picker.resetCrop') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </modal>
</template>

<script lang="ts">
  import CustomDialog from '../components/custom_dialog';
  import Modal from '../components/Modal.vue';
  import { CharacterImage } from '../interfaces';
  import * as Utils from '../site/utils';
  import { errorToString } from './common';
  import { Portraits } from './interfaces';
  import l from './localize';
  import {
    fetchGallery,
    galleryImageUrl,
    galleryThumbUrl,
    getPortraitChoice,
    horizonPortraitUrl,
    PORTRAIT_MAX_ZOOM,
    portraitImageStyle,
    setPortraitChoice
  } from './portraits';

  export default CustomDialog.extend({
    components: { modal: Modal },
    data() {
      return {
        l: l,
        characterName: '',
        source: 'auto' as Portraits.Source,
        url: '',
        imageId: undefined as number | undefined,
        extension: undefined as string | undefined,
        focusX: 50,
        focusY: 50,
        zoom: 1,
        maxZoom: PORTRAIT_MAX_ZOOM,
        pan: undefined as
          | undefined
          | { x: number; y: number; focusX: number; focusY: number },
        gallery: [] as CharacterImage[],
        galleryLoadedFor: '',
        galleryLoading: false,
        galleryError: '',
        previewFailed: false
      };
    },
    computed: {
      previewStyle(): Record<string, string> {
        return portraitImageStyle({
          focusX: this.focusX,
          focusY: this.focusY,
          zoom: this.zoom
        });
      },
      horizonUrl(): string | undefined {
        return this.characterName
          ? horizonPortraitUrl(this.characterName)
          : undefined;
      },
      options(): {
        value: Portraits.Source;
        label: string;
        disabled: boolean;
      }[] {
        return [
          {
            value: 'auto',
            label: l('portraits.source.auto'),
            disabled: false
          },
          {
            value: 'horizon',
            label: this.horizonUrl
              ? l('portraits.source.horizon')
              : l('portraits.source.horizonNone'),
            disabled: !this.horizonUrl
          },
          {
            value: 'gallery',
            label: l('portraits.source.gallery'),
            disabled: false
          },
          { value: 'url', label: l('portraits.source.url'), disabled: false },
          {
            value: 'default',
            label: l('portraits.source.default'),
            disabled: false
          }
        ];
      },
      previewUrl(): string {
        const avatar = Utils.avatarURL(this.characterName);
        switch (this.source) {
          case 'url':
            return this.url || '';
          case 'gallery':
            return this.imageId !== undefined && this.extension
              ? galleryImageUrl(this.imageId, this.extension)
              : '';
          case 'default':
            return avatar;
          default:
            return this.horizonUrl || avatar;
        }
      }
    },
    watch: {
      source(value: Portraits.Source): void {
        if (value === 'gallery') void this.loadGallery();
      },
      previewUrl(): void {
        this.previewFailed = false;
      }
    },
    beforeDestroy(): void {
      this.endPan();
    },
    methods: {
      open(name: string): void {
        this.characterName = name;
        this.show();
      },
      load(): void {
        const choice = getPortraitChoice(this.characterName);
        this.source = choice.source;
        this.url = choice.url || '';
        this.imageId = choice.imageId;
        this.extension = choice.extension;
        this.focusX = choice.focusX === undefined ? 50 : choice.focusX;
        this.focusY = choice.focusY === undefined ? 50 : choice.focusY;
        this.zoom = choice.zoom === undefined ? 1 : choice.zoom;
        this.previewFailed = false;
        if (this.galleryLoadedFor !== this.characterName) {
          this.gallery = [];
          this.galleryLoadedFor = '';
          this.galleryError = '';
        }
        if (this.source === 'gallery') void this.loadGallery();
      },
      async loadGallery(): Promise<void> {
        const name = this.characterName;
        if (this.galleryLoading || this.galleryLoadedFor === name) return;
        this.galleryLoading = true;
        this.galleryError = '';
        try {
          const images = await fetchGallery(name);
          if (name !== this.characterName) return;
          this.gallery = images;
          this.galleryLoadedFor = name;
        } catch (e) {
          this.galleryError = errorToString(e);
        } finally {
          this.galleryLoading = false;
        }
      },
      thumbUrl(image: CharacterImage): string {
        return galleryThumbUrl(image);
      },
      selectImage(image: CharacterImage): void {
        if (image.id !== this.imageId) this.resetCrop();
        this.imageId = image.id;
        this.extension = image.extension;
      },
      resetCrop(): void {
        this.focusX = 50;
        this.focusY = 50;
        this.zoom = 1;
      },
      startPan(e: MouseEvent): void {
        if (e.button !== 0) return;
        this.pan = {
          x: e.clientX,
          y: e.clientY,
          focusX: this.focusX,
          focusY: this.focusY
        };
        document.addEventListener('mousemove', this.onPan);
        document.addEventListener('mouseup', this.endPan);
      },
      onPan(e: MouseEvent): void {
        if (!this.pan) return;
        const rect = (
          this.$refs.preview as HTMLElement
        ).getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        // Dragging the picture right shows more of its left side
        const clamp = (v: number) => Math.min(100, Math.max(0, v));
        this.focusX = clamp(
          this.pan.focusX - ((e.clientX - this.pan.x) / rect.width) * 100
        );
        this.focusY = clamp(
          this.pan.focusY - ((e.clientY - this.pan.y) / rect.height) * 100
        );
      },
      endPan(): void {
        this.pan = undefined;
        document.removeEventListener('mousemove', this.onPan);
        document.removeEventListener('mouseup', this.endPan);
      },
      onWheel(e: WheelEvent): void {
        const next = this.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08);
        this.zoom = Math.min(PORTRAIT_MAX_ZOOM, Math.max(1, next));
      },
      save(): void {
        const choice: Portraits.Choice = { source: this.source };
        if (this.source === 'url' && this.url) choice.url = this.url;
        if (this.source === 'gallery' && this.imageId !== undefined) {
          choice.imageId = this.imageId;
          choice.extension = this.extension;
        }
        if (this.focusX !== 50) choice.focusX = Math.round(this.focusX);
        if (this.focusY !== 50) choice.focusY = Math.round(this.focusY);
        if (this.zoom !== 1) choice.zoom = Math.round(this.zoom * 100) / 100;
        void setPortraitChoice(this.characterName, choice);
      }
    }
  });
</script>

<style lang="scss">
  .portrait-picker {
    display: flex;
    gap: 16px;
    align-items: stretch;
  }

  .portrait-picker-left {
    flex: 0 0 240px;
  }

  .portrait-picker-hint {
    font-size: 0.8em;
    margin-top: 6px;
  }

  .portrait-picker-preview {
    position: relative;
    width: 240px;
    height: 320px;
    cursor: grab;
    user-select: none;

    &.panning {
      cursor: grabbing;
    }
    border-radius: 8px;
    overflow: hidden;
    background: rgba(127, 127, 127, 0.15);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .portrait-picker-error {
    position: absolute;
    inset: auto 8px 8px 8px;
    font-size: 0.85em;
  }

  .portrait-picker-options {
    flex: 1;
    min-width: 0;
  }

  .portrait-picker-gallery {
    margin-top: 8px;
  }

  .portrait-picker-thumbs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-height: 220px;
    overflow: auto;

    img {
      width: 72px;
      height: 72px;
      object-fit: cover;
      border-radius: 4px;
      cursor: pointer;
      border: 2px solid transparent;

      &.selected {
        border-color: var(--bs-primary);
      }
    }
  }
</style>
