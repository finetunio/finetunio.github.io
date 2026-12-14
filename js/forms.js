// Waitlist modal (adapted from the Craftal site's js/forms.js).
//
// Triggers are buttons with data-modal="<dialog id>". The form's action is its Formspree endpoint; the
// fields are POSTed there as JSON (Formspree's AJAX mode: Accept: application/json), with _subject naming
// the request. Formspree's own errors are shown next to the matching field. A hidden _gotcha field catches
// bots: a filled one is dropped before sending.

const SUBJECT = 'Finetunio: waitlist sign-up';
const DONE_TEXT = 'We will email you when Finetunio opens to more people. We only email you about Finetunio.';
const FAILED_TEXT = 'Something went wrong. Please try again in a moment.';

export function initForms() {
  const dialogs = document.querySelectorAll('dialog.modal');
  if (!dialogs.length || typeof HTMLDialogElement !== 'function') return;

  let lastTrigger = null;

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-modal]');
    if (!trigger) return;
    const dialog = document.getElementById(trigger.dataset.modal);
    if (!dialog || typeof dialog.showModal !== 'function') return;
    e.preventDefault();
    lastTrigger = trigger;
    openDialog(dialog);
  });

  dialogs.forEach((dialog) => {
    const form = dialog.querySelector('form');

    dialog.querySelectorAll('[data-modal-close]').forEach((btn) =>
      btn.addEventListener('click', () => dialog.close())
    );

    // Close when the backdrop (outside the panel) is clicked.
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) dialog.close();
    });

    dialog.addEventListener('close', () => {
      if (lastTrigger) lastTrigger.focus();
    });

    form.addEventListener('input', (e) => clearFieldError(e.target));
    form.addEventListener('submit', (e) => handleSubmit(e, dialog, form));
  });
}

function openDialog(dialog) {
  resetDialog(dialog);
  dialog.showModal();
  const first = dialog.querySelector('.field:not(.field--trap) .field__input');
  if (first) first.focus();
}

function resetDialog(dialog) {
  dialog.querySelector('[data-modal-body]').hidden = false;
  dialog.querySelector('[data-modal-done]').hidden = true;
  const form = dialog.querySelector('form');
  form.querySelectorAll('.field__input').forEach(clearFieldError);
  setFormError(form, '');
}

function validate(form) {
  let firstInvalid = null;
  form.querySelectorAll('.field:not(.field--trap) .field__input').forEach((input) => {
    input.value = input.value.trim();
    let message = '';
    if (input.validity.valueMissing) message = 'Please fill this in.';
    else if (input.validity.typeMismatch) message = 'Please enter a valid email address.';
    if (message) {
      setFieldError(input, message);
      if (!firstInvalid) firstInvalid = input;
    } else {
      clearFieldError(input);
    }
  });
  if (firstInvalid) firstInvalid.focus();
  return !firstInvalid;
}

function setFieldError(input, message) {
  const error = document.getElementById(`${input.id}-error`);
  input.setAttribute('aria-invalid', 'true');
  if (error) {
    error.textContent = message;
    error.hidden = false;
    input.setAttribute('aria-describedby', error.id);
  }
}

function clearFieldError(input) {
  if (!input || !input.id) return;
  const error = document.getElementById(`${input.id}-error`);
  input.removeAttribute('aria-invalid');
  if (error) {
    error.textContent = '';
    error.hidden = true;
    input.removeAttribute('aria-describedby');
  }
}

function setFormError(form, message) {
  const el = form.querySelector('.modal__error');
  el.textContent = message;
  el.hidden = !message;
}

async function handleSubmit(e, dialog, form) {
  e.preventDefault();
  setFormError(form, '');
  if (!validate(form)) return;

  // Skip optional fields left empty, so submissions carry only what the visitor wrote.
  const data = Object.fromEntries([...new FormData(form)].filter(([, value]) => String(value).trim() !== ''));
  const isBot = Boolean(data._gotcha);
  delete data._gotcha;
  if (isBot) {
    showDone(dialog);
    return;
  }

  const button = form.querySelector('[type="submit"]');
  const label = button.textContent;
  button.disabled = true;
  button.textContent = 'Sending…';
  try {
    const res = await fetch(form.getAttribute('action'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...data, _subject: SUBJECT }),
    });
    if (res.ok) {
      form.reset();
      showDone(dialog);
      return;
    }
    const body = await res.json().catch(() => ({}));
    showServerErrors(form, body.errors);
  } catch {
    setFormError(form, FAILED_TEXT);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

// Formspree replies to a rejected submission with { errors: [{ field?, message }] }.
function showServerErrors(form, errors) {
  const list = Array.isArray(errors) ? errors : [];
  const general = [];
  let firstField = null;
  list.forEach(({ field, message }) => {
    const input = field ? form.elements.namedItem(field) : null;
    if (input && input.classList && input.classList.contains('field__input')) {
      setFieldError(input, message);
      if (!firstField) firstField = input;
    } else if (message) {
      general.push(message);
    }
  });
  if (general.length || !firstField) setFormError(form, general.join(' ') || FAILED_TEXT);
  if (firstField) firstField.focus();
}

function showDone(dialog) {
  dialog.querySelector('[data-modal-body]').hidden = true;
  const done = dialog.querySelector('[data-modal-done]');
  done.querySelector('[data-done-text]').textContent = DONE_TEXT;
  done.hidden = false;
  const close = done.querySelector('[data-modal-close]');
  if (close) close.focus();
}
