/**
 * Progressive enhancement for the CMS.
 *
 * The panel is server-rendered and every action works without JavaScript —
 * this file only adds conveniences. Written as plain ES2020 with no build
 * step and no dependencies, so it is served from the same origin and the
 * Content-Security-Policy can stay strict.
 */
(function () {
  'use strict';

  /** Dismiss flash messages. */
  document.addEventListener('click', function (event) {
    if (event.target.matches('[data-dismiss]')) {
      const alert = event.target.closest('.alert');
      if (alert) alert.remove();
    }
  });

  /**
   * Confirm destructive submissions.
   *
   * Using the submit event (rather than a click handler on the button) means
   * the guard also covers keyboard submission.
   */
  document.addEventListener('submit', function (event) {
    const message = event.target.getAttribute('data-confirm');
    if (message && !window.confirm(message)) {
      event.preventDefault();
    }
  });

  /** Copy-to-clipboard for media URLs. */
  document.addEventListener('click', async function (event) {
    const button = event.target.closest('[data-copy]');
    if (!button) return;

    const value = button.getAttribute('data-copy');
    try {
      await navigator.clipboard.writeText(value);
      const original = button.textContent;
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = original; }, 1200);
    } catch {
      // Clipboard access can be denied; the input next to the button still
      // holds the URL for manual selection, so fail quietly.
    }
  });

  /** Auto-submit filter dropdowns, so changing a filter needs no extra click. */
  document.querySelectorAll('[data-autosubmit]').forEach(function (element) {
    element.addEventListener('change', function () {
      element.form?.submit();
    });
  });

  /**
   * Derive a URL slug from a title as it is typed.
   *
   * Only while the slug field is untouched: once an admin edits it by hand,
   * their value is never overwritten.
   */
  const titleInput = document.querySelector('[data-slug-source]');
  const slugInput = document.querySelector('[data-slug-target]');
  if (titleInput && slugInput) {
    let slugTouched = slugInput.value.trim().length > 0;
    slugInput.addEventListener('input', function () { slugTouched = true; });

    titleInput.addEventListener('input', function () {
      if (slugTouched) return;
      slugInput.value = titleInput.value
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80);
    });
  }

  /** Warn before leaving a form with unsaved edits. */
  document.querySelectorAll('form[data-dirty-check]').forEach(function (form) {
    let dirty = false;
    form.addEventListener('input', function () { dirty = true; });
    form.addEventListener('submit', function () { dirty = false; });
    window.addEventListener('beforeunload', function (event) {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    });
  });
})();
