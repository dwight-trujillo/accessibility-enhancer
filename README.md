AccessibilityEnhancer
<p align="center"> <img src="https://img.shields.io/badge/version-1.0.0-blue.svg" alt="Version 1.0.0"> <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="MIT License"> <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome"> </p>
A self‑adapting, real‑time accessibility layer for the web.

AccessibilityEnhancer is a JavaScript class that you can drop into any web page to automatically detect and fix common WCAG accessibility issues. It watches the DOM in real time, learns from user interactions (keyboard usage, contrast preferences), and adapts its behaviour accordingly. It also provides a developer overlay to visualise issues and can generate compliance reports.

Table of Contents
Features

Installation

Quick Start

Configuration

API Reference

Constructor

Methods

Properties

Advanced Usage

AI‑Powered Alt Text

Shadow DOM Support

Persistent User Profile

Control Panel

Rules and Fixes

Browser Support

Limitations

Contributing

License

Features
Real‑time DOM observation – Automatically audits new content as it appears.

Heuristic rule engine – Checks for missing alt text, missing language, low contrast, non‑keyboard clickables, missing form labels, empty buttons, heading structure, skip links, and invalid ARIA roles.

Auto‑fix mode – Safely applies fixes for many issues (adds empty alt, sets default language, makes elements focusable, adjusts contrast, adds ARIA labels).

User‑adaptive enhancements – Detects keyboard navigation to strengthen focus indicators; respects prefers-contrast media query.

AI‑powered alt text (optional) – Integrates with TensorFlow.js or cloud vision APIs to generate descriptive image captions.

Shadow DOM traversal – Audits web components and custom elements.

Developer overlay – Visually highlights issues on the page; toggle with Alt+A.

Control panel – A minimal UI to toggle settings and generate reports.

Compliance reporting – Exports a JSON summary of all issues found and fixed.

Persistent user profile – Remembers keyboard usage and preferences across page loads via localStorage.

Installation
Direct script include
Download the accessibility-enhancer.js file (or copy the class from the source) and include it in your HTML:

html
<script src="path/to/accessibility-enhancer.js"></script>
npm (future)
If published as an npm package:

bash
npm install accessibility-enhancer
Then import it:

javascript
import AccessibilityEnhancer from 'accessibility-enhancer';
Bookmarklet (for testing)
You can create a bookmarklet that injects the enhancer into any page. (See examples below.)

Quick Start
Once the class is available, simply create an instance:

javascript
const a11y = new AccessibilityEnhancer({
  autoFix: true,
  showOverlay: false,
  reportToConsole: true
});
That’s it! The enhancer will start auditing the page and fixing issues immediately.

To see the overlay, press Alt+A (or set showOverlay: true in the constructor). To open the control panel, press Alt+P (if you’ve enabled it – see Control Panel).

Configuration
The constructor accepts an optional config object with the following properties:

Option	Type	Default	Description
autoFix	boolean	true	Automatically apply safe fixes when issues are detected.
useAI	boolean	false	Enable AI‑based alt text generation (requires external API or TensorFlow.js).
reportToConsole	boolean	false	Log all detected issues to the browser console.
showOverlay	boolean	false	Start with the visual issue overlay enabled.
contrastThreshold	number	4.5	Minimum WCAG contrast ratio (default 4.5:1 for normal text).
Example:

javascript
const a11y = new AccessibilityEnhancer({
  autoFix: false,
  useAI: true,
  contrastThreshold: 3.0
});
API Reference
Constructor
javascript
new AccessibilityEnhancer([config])
Creates a new instance and immediately starts auditing and fixing the page.

Methods
auditNode(node)
Recursively audits a DOM node and its children. Useful if you manually add content after initialisation.

javascript
const newElement = document.createElement('div');
document.body.appendChild(newElement);
a11y.auditNode(newElement);
generateReport()
Returns a JSON object containing a timestamp, the current user profile, and a list of all issues found (grouped by element).

javascript
const report = a11y.generateReport();
console.log(report);
enableOverlay()
Enables the visual issue overlay (highlights elements with errors/warnings).

disableOverlay()
Disables the overlay and removes all highlights.

toggleOverlay()
Toggles the overlay on/off. Bound to Alt+A by default.

toggleControlPanel()
Shows or hides a small floating control panel (if you’ve added it – see Advanced Usage).

saveUserProfile() / loadUserProfile()
Manually save/load the user profile to/from localStorage. Called automatically when profile changes.

addRule(rule)
Extend the enhancer with a custom rule. A rule is an object with a check method:

javascript
a11y.addRule({
  name: 'my-custom-rule',
  check: (element) => {
    if (element.tagName === 'MARQUEE') {
      return { type: 'obsolete-tag', element, severity: 'error' };
    }
    return null;
  }
});
Properties
config
The current configuration (read‑only, but you can modify directly).

userProfile
An object tracking detected user preferences:

javascript
{
  usesKeyboard: boolean,      // true if user has pressed Tab
  prefersHighContrast: boolean, // from prefers-contrast media query
  screenReaderDetected: boolean // simple heuristic detection
}
issues
A Map where keys are DOM elements and values are arrays of issue objects.

Advanced Usage
AI‑Powered Alt Text
To enable AI alt text, set useAI: true in the config. You’ll need to provide a real implementation of the image captioning function. The class includes a stub (mockImageCaptioning) that you should replace.

Option A: TensorFlow.js (client‑side)

Include TensorFlow.js and a model (e.g., MobileNet):

html
<script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs"></script>
<script src="https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet"></script>
Override the generateAltTextAI method:

javascript
a11y.generateAltTextAI = async function(imgElement) {
  const model = await mobilenet.load();
  const predictions = await model.classify(imgElement);
  if (predictions.length > 0) {
    imgElement.alt = predictions[0].className;
  }
};
Option B: Cloud Vision API

Call a backend endpoint that uses Google Cloud Vision or similar. Remember to handle CORS and API keys securely.

Shadow DOM Support
The enhancer automatically traverses open shadow roots. For closed shadow roots, you’ll need to attach a MutationObserver inside them manually or use a utility to pierce them.

Persistent User Profile
The user profile is saved to localStorage under the key a11yEnhancerProfile. You can clear it with:

javascript
localStorage.removeItem('a11yEnhancerProfile');
Control Panel
To enable the minimal UI control panel, call toggleControlPanel() or bind it to a keyboard shortcut:

javascript
window.addEventListener('keydown', (e) => {
  if (e.altKey && e.key === 'p') {
    e.preventDefault();
    a11y.toggleControlPanel();
  }
});
The panel allows you to:

Toggle auto‑fix on/off

Toggle AI alt text on/off

Toggle the overlay

Generate and view a report

You can style the panel by overriding the inline styles or by targeting #a11y-control-panel.

Rules and Fixes
Rule	Description	Auto‑fix applied
missing-alt	Image without alt attribute.	Adds alt="" (empty). If useAI is true, generates descriptive alt.
missing-lang	<html> element missing lang attribute.	Adds lang="en".
non-keyboard-clickable	Element with onclick but not keyboard focusable.	Adds tabindex="0" and an inferred ARIA role (e.g., role="button").
low-contrast	Text colour and background have insufficient contrast.	Adjusts text colour to black or white to meet threshold.
missing-form-label	Form input without an associated <label> or aria-label.	Adds aria-label using placeholder or name attribute.
empty-button	<button> with no text and no aria-label.	Adds aria-label="button".
empty-heading	Heading element (h1–h6) with no text.	No auto‑fix (reports only).
missing-skip-link	Page does not contain a skip link (first link not an anchor).	No auto‑fix.
invalid-aria-role	Element has an ARIA role that is not recognised.	No auto‑fix.
All fixes are applied only when autoFix: true and the fix is marked as safe.

Browser Support
AccessibilityEnhancer uses modern JavaScript features and APIs:

MutationObserver

window.matchMedia and its addEventListener

localStorage

Element.classList

Element.shadowRoot (for shadow DOM)

:focus-visible CSS pseudo‑class (injected styles work in all modern browsers)

It works in all evergreen browsers (Chrome, Firefox, Safari, Edge). Internet Explorer is not supported.

Limitations
Heuristics are not perfect – Some rules may produce false positives or miss edge cases. Always test with real users.

Contrast adjustment – The current implementation forces text to black or white; this may not be ideal for all designs.

AI alt text – Requires a working implementation and may be slow or privacy‑sensitive.

Closed shadow roots – Cannot be traversed without additional libraries.

Iframe content – Not automatically audited due to cross‑origin restrictions.

Contributing
We welcome contributions! If you’d like to add rules, improve the AI integration, or fix bugs, please:

Fork the repository.

Create a feature branch.

Write tests (if applicable).

Submit a pull request.

Please ensure your code follows the existing style and is well‑commented.

License
AccessibilityEnhancer is open‑source software released under the MIT License. You are free to use, modify, and distribute it, even for commercial purposes.

Made with ❤️ to make the web accessible for everyone.