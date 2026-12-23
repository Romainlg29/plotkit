/**
 * Fills an element, unless it holds that already. Text stays text: markup in it is not read.
 * @example
 *
 * @internal
 */
export const setContent = (element: HTMLElement, content: string | Node): void => {
  if (typeof content !== 'string') {
    if (element.firstChild !== content || element.childNodes.length > 1) element.replaceChildren(content)
  } else if (element.textContent !== content || element.childElementCount > 0) element.textContent = content
}
