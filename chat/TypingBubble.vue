<template>
  <div
    v-if="status !== 'clear'"
    class="typing-bubble"
    :class="{ paused: status === 'paused' }"
  >
    <span></span><span></span><span></span>
  </div>
</template>

<script lang="ts">
  import Vue from 'vue';

  // Texting-app style typing indicator: three bouncing dots while the
  // partner is typing, an empty bubble while they have paused.
  export default Vue.extend({
    props: {
      status: { type: String, required: true }
    }
  });
</script>

<style lang="scss">
  .typing-bubble {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    height: 18px;
    min-width: 34px;
    padding: 0 8px;
    border-radius: 9px 9px 3px 9px;
    background: rgba(20, 20, 24, 0.6);
    pointer-events: none;

    span {
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.85);
      animation: typing-bubble-bounce 1.2s infinite ease-in-out;

      &:nth-child(2) {
        animation-delay: 0.15s;
      }
      &:nth-child(3) {
        animation-delay: 0.3s;
      }
    }

    &.paused span {
      visibility: hidden;
      animation: none;
    }

    @media (prefers-reduced-motion: reduce) {
      span {
        animation: none;
      }
    }
  }

  @keyframes typing-bubble-bounce {
    0%,
    60%,
    100% {
      transform: translateY(0);
      opacity: 0.5;
    }
    30% {
      transform: translateY(-3px);
      opacity: 1;
    }
  }
</style>
