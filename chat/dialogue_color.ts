// Colors "quoted dialogue" in rendered message text, the way SillyTavern does.
// Runs on the DOM the BBCode parser produced, so tags, links and eicons are
// left intact: only text nodes are split and wrapped.

const DIALOGUE_CLASS = 'message-dialogue';

// Text under these keeps its own look and is never wrapped.
const SKIP_SELECTOR = [
  'a',
  '.user-view',
  '.eicon',
  'code',
  'pre',
  '.redText,.blueText,.whiteText,.yellowText,.pinkText,.grayText',
  '.greenText,.orangeText,.purpleText,.blackText,.brownText,.cyanText'
].join(',');

const STRAIGHT = '"';
const OPEN_CURLY = '“'; // “
const CLOSE_CURLY = '”'; // ”
const SPLIT_CHARS = /["“”\n]/;

function isSkipped(node: Node, root: HTMLElement): boolean {
  let el = node.parentElement;
  while (el !== null && el !== root) {
    if (el.matches(SKIP_SELECTOR)) return true;
    el = el.parentElement;
  }
  return false;
}

function wrap(text: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = DIALOGUE_CLASS;
  span.textContent = text;
  return span;
}

/**
 * Wraps every quoted run in `root` in a span.message-dialogue. A quote may
 * cross formatting tags ("like [i]this[/i]"), but never a line break, so a
 * stray unmatched quote only colors to the end of its line.
 */
export function colorDialogue(root: HTMLElement | null): void {
  if (root === null) return;
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  for (let n = walker.nextNode(); n !== null; n = walker.nextNode())
    nodes.push(n as Text);

  let inQuote = false;
  for (const node of nodes) {
    const text = node.nodeValue || '';
    const skipped = isSkipped(node, root);
    if (!SPLIT_CHARS.test(text)) {
      if (inQuote && !skipped && text.length > 0)
        node.parentNode!.replaceChild(wrap(text), node);
      continue;
    }

    const frag = document.createDocumentFragment();
    let buf = '';
    const flush = (quoted: boolean): void => {
      if (buf.length === 0) return;
      frag.appendChild(
        quoted && !skipped ? wrap(buf) : document.createTextNode(buf)
      );
      buf = '';
    };

    for (const c of text) {
      if (c === '\n') {
        flush(inQuote);
        inQuote = false;
        buf = c;
      } else if (c === OPEN_CURLY || (c === STRAIGHT && !inQuote)) {
        flush(inQuote);
        inQuote = true;
        buf = c;
      } else if (c === CLOSE_CURLY || (c === STRAIGHT && inQuote)) {
        buf += c;
        flush(inQuote);
        inQuote = false;
      } else {
        buf += c;
      }
    }
    flush(inQuote);
    node.parentNode!.replaceChild(frag, node);
  }
}

/** Undoes colorDialogue, used when the setting is switched off. */
export function clearDialogue(root: HTMLElement | null): void {
  if (root === null) return;
  const spans = root.querySelectorAll('.' + DIALOGUE_CLASS);
  if (spans.length === 0) return;
  spans.forEach(span => {
    const parent = span.parentNode;
    if (parent === null) return;
    while (span.firstChild !== null) parent.insertBefore(span.firstChild, span);
    parent.removeChild(span);
  });
  root.normalize();
}

/** The theme's built-in dialogue colour as '#rrggbb', for colour pickers. */
export function themeDialogueColor(): string {
  const probe = document.createElement('span');
  probe.className = DIALOGUE_CLASS;
  probe.style.display = 'none';
  document.body.appendChild(probe);
  const rgb = getComputedStyle(probe).color;
  document.body.removeChild(probe);
  const m = rgb.match(/\d+/g);
  if (m === null || m.length < 3) return '#e8a04e';
  return (
    '#' +
    m
      .slice(0, 3)
      .map(n => (+n).toString(16).padStart(2, '0'))
      .join('')
  );
}
