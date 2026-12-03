import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { handleDirectoryContactsMessage } from '@/utils/church/directoryContactsUtils';

// Event page on Firefox/Safari (MV2): it wakes only to answer Directory contact requests
export default defineBackground({
  persistent: false,
  main() {
    browser.runtime.onMessage.addListener(handleDirectoryContactsMessage);
  },
});
