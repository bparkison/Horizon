<template>
  <span class="view-mode-indicators">
    <a
      v-if="modes.incognito"
      href="#"
      class="btn btn-link view-mode-indicator"
      :title="l('viewModes.incognitoOn') + ' - ' + l('viewModes.turnOff')"
      @click.prevent="turnOffIncognito()"
    >
      <span class="fa-solid fa-eye-slash"></span>
    </a>
    <a
      v-if="modes.rpFocus"
      href="#"
      class="btn btn-link view-mode-indicator"
      :title="l('viewModes.rpFocus') + ' - ' + l('viewModes.turnOff')"
      @click.prevent="turnOffRpFocus()"
    >
      <span class="fa-solid fa-book-open"></span>
    </a>
  </span>
</template>

<script lang="ts">
  import Vue from 'vue';
  import l from './localize';
  import { setIncognito, setRpFocus, viewModes } from './view-modes';

  // Small top-bar icons that show while incognito or RP focus is on;
  // clicking one turns that mode off.
  export default Vue.extend({
    data() {
      return { modes: viewModes };
    },
    methods: {
      l,
      turnOffIncognito(): void {
        void setIncognito(false);
      },
      turnOffRpFocus(): void {
        void setRpFocus(false);
      }
    }
  });
</script>

<style lang="scss">
  .view-mode-indicators {
    display: inline-flex;
  }

  .view-mode-indicator {
    opacity: 0.6;

    &:hover {
      opacity: 1;
    }
  }
</style>
