// Content script - listens for messages from popup to insert text
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'INSERT_TEXT') {
    const el = document.activeElement;
    if (!el) return;

    const tag = el.tagName.toLowerCase();

    if (tag === 'input' || tag === 'textarea') {
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      el.value = el.value.slice(0, start) + msg.text + el.value.slice(end);
      el.selectionStart = el.selectionEnd = start + msg.text.length;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (el.isContentEditable) {
      document.execCommand('insertText', false, msg.text);
    }

    sendResponse({ success: true });
  }
});
