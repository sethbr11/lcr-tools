import { Dom, Types } from '../types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Safely parses an HTML string and replaces all child nodes of the target element.
 * Complies with Firefox AMO security requirements without triggering UNSAFE_VAR_ASSIGNMENT.
 * Table contexts (`tr`, `tbody`/`thead`/`tfoot`, `table`) are parsed inside a matching wrapper so
 * `td`/`th`/`tr` tags are not dropped by the HTML parser.
 *
 * @param target - The DOM element whose contents will be replaced.
 * @param html - The HTML string to parse and insert safely.
 */
export function setHtml(target: Element, html: string): void {
  const { markup, selector } = getParseContext(target, html);
  const doc = new DOMParser().parseFromString(markup, 'text/html');
  const container = doc.querySelector(selector) ?? doc.body;
  target.replaceChildren(...Array.from(container.childNodes));
}

/**
 * Clears all child nodes from the target element safely.
 *
 * @param target - The DOM element whose children will be removed.
 */
export function clearElement(target: Element): void {
  target.replaceChildren();
}

/**
 * Creates a full-screen, centered modal backdrop with the shared backdrop class.
 *
 * @param style - Extra or overriding styles (background color, z-index, alignment, font).
 * @param id - Optional element ID.
 * @returns The unattached backdrop element.
 */
export function createBackdrop(style: Partial<CSSStyleDeclaration>, id?: string): HTMLElement {
  const backdrop = document.createElement('div');
  if (id) backdrop.id = id;
  backdrop.className = Dom.MODAL_BACKDROP_CLASS;
  Object.assign(backdrop.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '100vw',
    height: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    ...style,
  });
  return backdrop;
}

/**
 * Creates an element styled through CSSOM (element.style), which page Content Security Policies
 * allow, unlike inline style attributes in parsed HTML.
 *
 * @param tag - Tag name.
 * @param style - Inline styles to apply.
 * @param text - Optional text content.
 * @returns The unattached element.
 */
export function createStyledElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style: Partial<CSSStyleDeclaration>,
  text: string = ''
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  Object.assign(element.style, style);
  if (text) element.textContent = text;
  return element;
}

/**
 * Creates a styled button whose clicks run onClick without reaching the page's own handlers.
 *
 * @param text - Button label.
 * @param style - Inline styles to apply.
 * @param onClick - Click handler receiving the button.
 * @returns The unattached button.
 */
export function createStyledButton(
  text: string,
  style: Partial<CSSStyleDeclaration>,
  onClick: (button: HTMLButtonElement) => void
): HTMLButtonElement {
  const button = createStyledElement('button', style, text);
  button.type = 'button';
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick(button);
  });
  return button;
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/**
 * Chooses the wrapper markup and selector used to parse html for the given target.
 *
 * @param target - The element that will receive the parsed nodes.
 * @param html - The raw HTML string.
 * @returns The markup to parse and the selector locating the element holding the result.
 */
function getParseContext(target: Element, html: string): Types.HtmlParseContext {
  switch (target.tagName) {
    case 'TR':
      return { markup: `<table><tbody><tr>${html}</tr></tbody></table>`, selector: 'tr' };
    case 'TBODY':
    case 'THEAD':
    case 'TFOOT':
      return { markup: `<table><tbody>${html}</tbody></table>`, selector: 'tbody' };
    case 'TABLE':
      return { markup: `<table>${html}</table>`, selector: 'table' };
    default:
      return { markup: html, selector: 'body' };
  }
}
