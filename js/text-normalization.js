import { normalizeText } from './storage.js';

const attributes = ['title', 'aria-label', 'placeholder', 'alt'];
const excluded = 'script, style, textarea, [contenteditable]:not([contenteditable="false"])';

function normalizeNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.parentElement?.closest(excluded)) return;
    const normalized = normalizeText(node.nodeValue);
    if (normalized !== node.nodeValue) node.nodeValue = normalized;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || node.matches(excluded)) return;
  for (const attribute of attributes) {
    if (!node.hasAttribute(attribute)) continue;
    const value = node.getAttribute(attribute);
    const normalized = normalizeText(value);
    if (normalized !== value) node.setAttribute(attribute, normalized);
  }
  for (const child of node.childNodes) normalizeNode(child);
}

export function setupTextNormalization() {
  normalizeNode(document.documentElement);
  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') mutation.addedNodes.forEach(normalizeNode);
      else normalizeNode(mutation.target);
    }
  });
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: attributes
  });
}