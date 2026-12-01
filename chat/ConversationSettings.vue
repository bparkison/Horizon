<template>
  <modal
    :action="l('conversationSettings.action', { name: conversation.name })"
    @submit="submit"
    ref="dialog"
    @open="load()"
    dialogClass="w-100"
    :buttonText="l('conversationSettings.save')"
    iconClass="fas fa-gear"
  >
    <div class="mb-3">
      <div class="d-flex p-2 justify-content-between align-items-start">
        <div class="w-50">
          <label class="control-label" :for="'notify' + conversation.key">{{
            l('conversationSettings.notify')
          }}</label>
          <div class="text-muted">
            {{ l('conversationSettings.notify.description') }}
          </div>
        </div>
        <settings-radio
          :value="notify"
          @input="notify = $event"
          :name="'notify' + conversation.key"
          :id="'notify' + conversation.key"
        ></settings-radio>
      </div>
      <div
        v-if="isChannel"
        class="d-flex p-2 justify-content-between align-items-start"
      >
        <div class="w-50">
          <label class="control-label" :for="'highlight' + conversation.key">{{
            l('settings.highlight')
          }}</label>
        </div>
        <settings-radio
          :value="highlight"
          @input="highlight = $event"
          :name="'highlight' + conversation.key"
        ></settings-radio>
      </div>
    </div>
    <div v-if="isChannel" class="mb-3">
      <div class="d-flex p-2 justify-content-between align-items-start">
        <div class="w-50">
          <label
            class="control-label"
            :for="'defaultHighlights' + conversation.key"
          >
            {{ l('settings.defaultHighlights') }}
          </label>
          <!--
          <div class="text-muted">
            {{ l('conversationSettings.defaultHighlights.description') }}
          </div>
          -->
        </div>
        <settings-checkbox
          v-model="defaultHighlights"
          :name="'defaultHighlights' + conversation.key"
        ></settings-checkbox>
      </div>
    </div>
    <div v-if="isChannel" class="mb-3 p-2">
      <label class="control-label" :for="'highlightWords' + conversation.key">{{
        l('settings.highlightWords')
      }}</label>
      <input
        :id="'highlightWords' + conversation.key"
        class="form-control"
        v-model="highlightWords"
        autocorrect="off"
      />
    </div>
    <div v-if="isChannel" class="mb-3 p-2">
      <label class="control-label" :for="'highlightUsers' + conversation.key">{{
        l('settings.highlightUsers.conversation')
      }}</label>
      <input
        :id="'highlightUsers' + conversation.key"
        class="form-control"
        v-model="horizonHighlightUsers"
        autocorrect="off"
      />
    </div>

    <div class="mb-3">
      <div class="d-flex p-2 justify-content-between align-items-start">
        <div class="w-50">
          <label class="control-label" :for="'muted' + conversation.key">
            {{ l('conversationSettings.muted') }}
          </label>

          <div class="text-muted">
            {{ l('conversationSettings.muted.description') }}
          </div>
        </div>
        <settings-checkbox
          v-model="muted"
          :name="'muted' + conversation.key"
        ></settings-checkbox>
      </div>
      <div
        v-if="isChannel"
        class="d-flex p-2 justify-content-between align-items-start"
      >
        <div class="w-50">
          <label
            class="control-label"
            :for="'joinMessages' + conversation.key"
            >{{ l('settings.joinMessages') }}</label
          >
        </div>
        <settings-radio
          :value="joinMessages"
          @input="joinMessages = $event"
          :name="'joinMessages' + conversation.key"
        ></settings-radio>
      </div>
      <div class="d-flex p-2 justify-content-between align-items-start">
        <div class="w-50">
          <label
            class="control-label"
            :for="'logMessages' + conversation.key"
            >{{ l('conversationSettings.logMessages') }}</label
          >
        </div>
        <settings-radio
          :value="logMessages"
          @input="logMessages = $event"
          :name="'logMessages' + conversation.key"
        ></settings-radio>
      </div>
    </div>

    <template v-if="isPrivate">
      <h6 class="px-2 pt-2">{{ l('conversationSettings.pmLook') }}</h6>
      <div class="mb-3">
        <div class="d-flex p-2 justify-content-between align-items-start">
          <div class="w-50">
            <label
              class="control-label"
              :for="'dialogueColor' + conversation.key"
              >{{
                l('conversationSettings.dialogueColor', {
                  name: conversation.name
                })
              }}</label
            >
            <div class="text-muted">
              {{ l('conversationSettings.dialogueColor.description') }}
            </div>
          </div>
          <settings-color
            :name="'dialogueColor' + conversation.key"
            :value="dialogueColor"
            :fallback="themeDialogueColor"
            :unsetLabel="l('settings.dialogueColor.themeDefault')"
            :resetLabel="l('settings.dialogueColor.reset')"
            resetTo=""
            @input="dialogueColor = $event || ''"
          />
        </div>

        <div class="d-flex p-2 justify-content-between align-items-start">
          <div class="w-50">
            <label class="control-label" for="portraitPanelVisible">{{
              l('conversationSettings.portraitPanel')
            }}</label>
            <div class="text-muted">
              {{ l('conversationSettings.portraitPanel.description') }}
            </div>
          </div>
          <settings-checkbox
            v-model="portraitVisible"
            name="portraitPanelVisible"
          ></settings-checkbox>
        </div>
        <div class="d-flex p-2 justify-content-between align-items-center">
          <div class="w-50">
            <label class="control-label" for="portraitPanelSide">{{
              l('conversationSettings.portraitSide')
            }}</label>
          </div>
          <select
            id="portraitPanelSide"
            class="form-select w-auto"
            v-model="portraitSide"
          >
            <option value="left">
              {{ l('conversationSettings.portraitSide.left') }}
            </option>
            <option value="right">
              {{ l('conversationSettings.portraitSide.right') }}
            </option>
          </select>
        </div>
        <div class="d-flex p-2 justify-content-between align-items-center">
          <div class="w-50">
            <label class="control-label">{{
              l('conversationSettings.portraitSize')
            }}</label>
            <div class="text-muted">
              {{ l('conversationSettings.portraitSize.description') }}
            </div>
          </div>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            @click="resetPortraitSize"
          >
            {{ l('conversationSettings.portraitSize.reset') }}
          </button>
        </div>
      </div>
    </template>
  </modal>
</template>

<script lang="ts">
  import CustomDialog from '../components/custom_dialog';
  import SettingsRadio from '../components/settings/SettingsRadio.vue';
  import SettingsCheckbox from '../components/settings/SettingsCheckbox.vue';
  import SettingsColor from '../components/settings/SettingsColor.vue';
  import { themeDialogueColor as readThemeDialogueColor } from './dialogue_color';
  import {
    defaultPanelLayout,
    portraitState,
    updatePanelLayout
  } from './portraits';
  import Modal from '../components/Modal.vue';
  import { Conversation } from './interfaces';
  import l from './localize';

  export default CustomDialog.extend({
    components: {
      modal: Modal,
      'settings-radio': SettingsRadio,
      'settings-checkbox': SettingsCheckbox,
      'settings-color': SettingsColor
    },
    props: {
      conversation: { type: Object as () => Conversation, required: true }
    },
    data() {
      return {
        l: l,
        setting: Conversation.Setting,
        notify: Conversation.Setting.Default,
        highlight: Conversation.Setting.Default,
        highlightWords: '',
        horizonHighlightUsers: '',
        joinMessages: Conversation.Setting.Default,
        defaultHighlights: true,
        logMessages: Conversation.Setting.Default,
        muted: false,
        dialogueColor: '',
        themeDialogueColor: '#e8a04e',
        portraitVisible: true,
        portraitSide: 'right' as 'left' | 'right'
      };
    },
    computed: {
      isChannel(): boolean {
        return Conversation.isChannel(this.conversation);
      },
      isPrivate(): boolean {
        return Conversation.isPrivate(this.conversation);
      }
    },
    methods: {
      load(): void {
        const settings = this.conversation.settings;
        this.notify = settings.notify;
        this.highlight = settings.highlight;
        this.highlightWords = settings.highlightWords.join(',');
        this.joinMessages = settings.joinMessages;
        this.defaultHighlights = settings.defaultHighlights;
        this.horizonHighlightUsers = settings.horizonHighlightUsers.join(',');
        this.logMessages = settings.logMessages;
        this.muted = settings.muted;
        this.dialogueColor = settings.dialogueColor || '';
        this.themeDialogueColor = readThemeDialogueColor();
        this.portraitVisible = portraitState.layout.visible;
        this.portraitSide = portraitState.layout.side;
      },
      resetPortraitSize(): void {
        void updatePanelLayout({
          width: defaultPanelLayout.width,
          split: defaultPanelLayout.split
        });
      },
      submit(): void {
        this.conversation.settings = {
          notify: this.notify,
          highlight: this.highlight,
          highlightWords: this.highlightWords
            .split(',')
            .map(x => x.trim())
            .filter(x => x.length > 0),
          horizonHighlightUsers: this.horizonHighlightUsers
            .split(',')
            .map(x => x.trim())
            .filter(x => x.length > 0),

          joinMessages: this.joinMessages,
          defaultHighlights: this.defaultHighlights,
          adSettings: this.conversation.settings.adSettings,
          logMessages: this.logMessages,
          muted: this.muted,
          dialogueColor: this.dialogueColor
        };
        if (
          this.isPrivate &&
          (this.portraitVisible !== portraitState.layout.visible ||
            this.portraitSide !== portraitState.layout.side)
        )
          void updatePanelLayout({
            visible: this.portraitVisible,
            side: this.portraitSide
          });
        this.$emit('saved');
      }
    }
  });
</script>
