/**
 * AccessibilityEnhancer - A self‑adapting, real‑time accessibility layer.
 */
class AccessibilityEnhancer {
  constructor(config = {}) {
    this.config = {
      autoFix: true,
      useAI: false,
      reportToConsole: false,
      showOverlay: false,
      contrastThreshold: 4.5,
      ...config
    };

    this.rules = [];
    this.issues = new Map();
    this.userProfile = {
      usesKeyboard: false,
      prefersHighContrast: window.matchMedia('(prefers-contrast: more)').matches,
      screenReaderDetected: false
    };
    this.observer = null;
    this.styleElement = null;
    this.overlayActive = false;
    this.overlayElements = new Set();

    this.init();
  }

  init() {
    this.loadRules();
    this.setupMutationObserver();
    this.attachEventListeners();
    this.injectFocusStyles();
    this.runInitialAudit();
    if (this.config.showOverlay) {
      this.enableOverlay();
    }
  }

  loadRules() {
    this.rules = [
      {
        name: 'missing-alt',
        check: (el) => {
          if (el.tagName === 'IMG' && !el.hasAttribute('alt')) {
            return { type: 'missing-alt', element: el, severity: 'error', fix: 'add-empty-alt' };
          }
          return null;
        }
      },
      {
        name: 'missing-lang',
        check: (el) => {
          if (el === document.documentElement && !el.hasAttribute('lang')) {
            return { type: 'missing-lang', element: el, severity: 'error', fix: 'add-lang' };
          }
          return null;
        }
      },
      {
        name: 'non-keyboard-clickable',
        check: (el) => {
          if (el.hasAttribute('onclick') && !this.isKeyboardFocusable(el)) {
            return { type: 'non-keyboard-clickable', element: el, severity: 'warning', fix: 'make-focusable' };
          }
          return null;
        }
      },
      {
        name: 'low-contrast',
        check: (el) => {
          if (el.nodeType === Node.ELEMENT_NODE && el.innerText?.trim()) {
            const bg = window.getComputedStyle(el).backgroundColor;
            const text = window.getComputedStyle(el).color;
            if (bg && text && bg !== 'rgba(0, 0, 0, 0)' && text !== 'rgba(0, 0, 0, 0)') {
              const ratio = this.getContrastRatio(text, bg);
              if (ratio < this.config.contrastThreshold) {
                return { type: 'low-contrast', element: el, severity: 'warning', fix: 'adjust-contrast', ratio };
              }
            }
          }
          return null;
        }
      },
      {
        name: 'missing-form-label',
        check: (el) => {
          if (el.tagName === 'INPUT' && el.type !== 'hidden' && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
            const id = el.id;
            if (!id || !document.querySelector(`label[for="${id}"]`)) {
              return { type: 'missing-form-label', element: el, severity: 'error', fix: 'add-aria-label' };
            }
          }
          return null;
        }
      },
      {
        name: 'empty-button',
        check: (el) => {
          if (el.tagName === 'BUTTON' && !el.innerText.trim() && !el.hasAttribute('aria-label')) {
            return { type: 'empty-button', element: el, severity: 'error', fix: 'add-aria-label' };
          }
          return null;
        }
      }
    ];
  }

  setupMutationObserver() {
    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            this.auditNode(node);
          }
        }
      }
    });
    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  attachEventListeners() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        this.userProfile.usesKeyboard = true;
        this.enhanceKeyboardFocus();
      }
    });
    window.matchMedia('(prefers-contrast: more)').addEventListener('change', (e) => {
      this.userProfile.prefersHighContrast = e.matches;
      if (e.matches) this.runInitialAudit();
    });
  }

  enhanceKeyboardFocus() {
    if (this.styleElement) return;
    this.styleElement = document.createElement('style');
    this.styleElement.textContent = `
      :focus-visible {
        outline: 3px solid #4a90e2 !important;
        outline-offset: 2px !important;
      }
      *:focus:not(:focus-visible) {
        outline: none !important;
      }
    `;
    document.head.appendChild(this.styleElement);
  }

  runInitialAudit() {
    this.auditNode(document.body);
  }

  auditNode(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    this.checkElement(node);
    node.childNodes.forEach(child => this.auditNode(child));
  }

  checkElement(element) {
    for (const rule of this.rules) {
      const issue = rule.check(element);
      if (issue) {
        this.addIssue(issue);
        if (this.config.autoFix && issue.fix) {
          this.fixIssue(issue);
        }
        if (this.config.reportToConsole) {
          console.warn(`[AccessibilityEnhancer] ${rule.name}:`, element, issue);
        }
        if (this.overlayActive) {
          this.highlightElement(element, issue.severity);
        }
      }
    }
  }

  addIssue(issue) {
    const el = issue.element;
    if (!this.issues.has(el)) {
      this.issues.set(el, []);
    }
    this.issues.get(el).push(issue);
  }

  fixIssue(issue) {
    const { type, element, fix } = issue;
    switch (fix) {
      case 'add-empty-alt':
        element.setAttribute('alt', '');
        break;
      case 'add-lang':
        document.documentElement.setAttribute('lang', 'en');
        break;
      case 'make-focusable':
        if (!element.hasAttribute('tabindex')) {
          element.setAttribute('tabindex', '0');
        }
        if (!element.getAttribute('role') && this.inferRole(element)) {
          element.setAttribute('role', this.inferRole(element));
        }
        break;
      case 'adjust-contrast':
        this.adjustContrast(element);
        break;
      case 'add-aria-label':
        if (!element.hasAttribute('aria-label')) {
          const label = this.suggestLabel(element);
          if (label) element.setAttribute('aria-label', label);
        }
        break;
      default:
        // No fix
    }
  }

  inferRole(element) {
    const tag = element.tagName.toLowerCase();
    if (tag === 'div' || tag === 'span') return 'button';
    if (tag === 'a' && !element.getAttribute('href')) return 'button';
    return null;
  }

  suggestLabel(element) {
    if (element.tagName === 'INPUT') {
      return element.placeholder || element.name || 'input';
    }
    if (element.tagName === 'BUTTON') {
      const img = element.querySelector('img');
      if (img && img.alt) return img.alt;
      return 'button';
    }
    return null;
  }

  adjustContrast(element) {
    const bg = window.getComputedStyle(element).backgroundColor;
    const bgLum = this.getLuminance(bg);
    if (bgLum > 0.5) {
      element.style.color = '#000000';
    } else {
      element.style.color = '#ffffff';
    }
  }

  parseColor(colorStr) {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = colorStr;
    const computed = ctx.fillStyle;
    const match = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      return [parseInt(match[1]), parseInt(match[2]), parseInt(match[3])];
    }
    return [0, 0, 0];
  }

  getLuminance(color) {
    const [r, g, b] = this.parseColor(color).map(c => {
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  getContrastRatio(color1, color2) {
    const l1 = this.getLuminance(color1);
    const l2 = this.getLuminance(color2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  isKeyboardFocusable(el) {
    const focusableTags = ['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'A', 'AREA'];
    if (focusableTags.includes(el.tagName)) return true;
    if (el.hasAttribute('tabindex') && parseInt(el.getAttribute('tabindex')) >= 0) return true;
    if (el.isContentEditable) return true;
    return false;
  }

  enableOverlay() {
    if (this.overlayActive) return;
    this.overlayActive = true;
    this.createOverlayStyles();
    this.highlightAllIssues();
    window.addEventListener('keydown', this.toggleOverlayHandler = (e) => {
      if (e.altKey && e.key === 'a') {
        e.preventDefault();
        this.toggleOverlay();
      }
    });
  }

  disableOverlay() {
    this.overlayActive = false;
    this.removeHighlights();
    window.removeEventListener('keydown', this.toggleOverlayHandler);
  }

  toggleOverlay() {
    if (this.overlayActive) {
      this.disableOverlay();
    } else {
      this.enableOverlay();
    }
  }

  createOverlayStyles() {
    if (document.getElementById('a11y-enhancer-styles')) return;
    const style = document.createElement('style');
    style.id = 'a11y-enhancer-styles';
    style.textContent = `
      .a11y-highlight-error {
        outline: 3px solid #ff4d4d !important;
        outline-offset: 2px !important;
        position: relative;
      }
      .a11y-highlight-warning {
        outline: 3px solid #ffaa00 !important;
        outline-offset: 2px !important;
      }
      .a11y-tooltip {
        position: absolute;
        background: #333;
        color: #fff;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
        z-index: 10000;
        pointer-events: none;
      }
    `;
    document.head.appendChild(style);
  }

  highlightAllIssues() {
    for (const [el, issues] of this.issues.entries()) {
      const severity = issues.some(i => i.severity === 'error') ? 'error' : 'warning';
      this.highlightElement(el, severity);
    }
  }

  highlightElement(el, severity) {
    if (!el || this.overlayElements.has(el)) return;
    const className = severity === 'error' ? 'a11y-highlight-error' : 'a11y-highlight-warning';
    el.classList.add(className);
    this.overlayElements.add(el);

    const tooltip = document.createElement('span');
    tooltip.className = 'a11y-tooltip';
    tooltip.textContent = `A11y: ${severity}`;
    tooltip.style.top = '0';
    tooltip.style.left = '0';
    el.style.position = el.style.position || 'relative';
    el.appendChild(tooltip);
  }

  removeHighlights() {
    for (const el of this.overlayElements) {
      el.classList.remove('a11y-highlight-error', 'a11y-highlight-warning');
      const tooltip = el.querySelector('.a11y-tooltip');
      if (tooltip) tooltip.remove();
    }
    this.overlayElements.clear();
  }

  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      userProfile: { ...this.userProfile },
      issues: []
    };
    for (const [el, issues] of this.issues.entries()) {
      report.issues.push({
        element: this.getElementDescriptor(el),
        issues: issues.map(i => ({ type: i.type, severity: i.severity, fixed: i.fixed }))
      });
    }
    return report;
  }

  getElementDescriptor(el) {
    if (el.id) return `#${el.id}`;
    if (el.className) {
      const classes = typeof el.className === 'string' ? el.className.split(' ').join('.') : '';
      return `${el.tagName.toLowerCase()}.${classes}`;
    }
    return el.tagName.toLowerCase();
  }

  // AI y Shadow DOM (funciones base)
  async generateAltTextAI(imgElement) {
    if (!this.config.useAI) return;
    // Implementar con TensorFlow.js o API externa
  }
}

// Exportación para módulos (opcional)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AccessibilityEnhancer;
}