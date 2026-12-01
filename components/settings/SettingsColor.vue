<template>
  <div class="settings-color d-flex align-items-center gap-2">
    <input
      type="color"
      class="form-control form-control-color"
      :id="name"
      :name="name"
      :value="shown"
      :title="label"
      :aria-label="label"
      @input="onPick"
    />
    <span class="text-muted small">{{ label }}</span>
    <button
      v-if="value !== undefined && value !== ''"
      type="button"
      class="btn btn-sm btn-link p-0"
      @click="emit('input', resetTo)"
    >
      {{ resetLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';

  // A colour picker whose value can be "unset", so a fallback applies.
  // value: '' or undefined = unset, otherwise '#rrggbb'.
  interface Props {
    value?: string;
    name: string;
    // colour to show in the swatch while unset
    fallback: string;
    // text shown while unset, e.g. "Theme default"
    unsetLabel: string;
    resetLabel: string;
    // what Reset emits: '' for a plain setting, undefined to drop an override
    resetTo?: string;
  }

  const props = defineProps<Props>();
  const emit = defineEmits<{
    (e: 'input', value: string | undefined): void;
  }>();

  const isSet = computed(() => props.value !== undefined && props.value !== '');
  const shown = computed(() => (isSet.value ? props.value : props.fallback));
  const label = computed(() => (isSet.value ? props.value! : props.unsetLabel));

  function onPick(event: Event): void {
    emit('input', (event.target as HTMLInputElement).value);
  }
</script>
