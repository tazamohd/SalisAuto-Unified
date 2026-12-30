/**
 * Demo front-end for the verify API.
 *
 * It holds no secrets and makes no decisions: the server owns validation and
 * the verdict, so a tampered client can only get itself a 400.
 */

const el = (id) => document.getElementById(id);

const ui = {
  badge: el('step-badge'),
  title: el('step-title'),
  sub: el('step-sub'),
  sendForm: el('send-form'),
  checkForm: el('check-form'),
  donePanel: el('done-panel'),
  to: el('to'),
  toLabel: el('to-label'),
  toHint: el('to-hint'),
  code: el('code'),
  sendBtn: el('send-btn'),
  checkBtn: el('check-btn'),
  resendBtn: el('resend-btn'),
  restartBtn: el('restart-btn'),
  againBtn: el('again-btn'),
  sentTo: el('sent-to-value'),
  status: el('status'),
};

/** @type {{ to: string, channel: 'sms' | 'email' }} */
let pending = { to: '', channel: 'sms' };

const CHANNEL_COPY = {
  sms: {
    label: 'Phone number',
    hint: 'Include your country code.',
    placeholder: '+1 415 555 2671',
    type: 'tel',
    autocomplete: 'tel',
    inputmode: 'tel',
  },
  email: {
    label: 'Email address',
    hint: 'We’ll send the code to this inbox.',
    placeholder: 'you@example.com',
    type: 'email',
    autocomplete: 'email',
    inputmode: 'email',
  },
};

/**
 * @param {string | null} message
 * @param {'error' | 'info'} [tone]
 * @returns {void}
 */
function setStatus(message, tone = 'error') {
  if (!message) {
    ui.status.className = 'status status--hidden';
    ui.status.textContent = '';
    return;
  }
  ui.status.className = tone === 'info' ? 'status status--info' : 'status';
  ui.status.textContent = message;
}

/**
 * @param {HTMLButtonElement} button
 * @param {boolean} busy
 * @returns {void}
 */
function setBusy(button, busy) {
  button.dataset.busy = String(busy);
  button.disabled = busy;
}

/**
 * @param {'send' | 'check' | 'done'} step
 * @returns {void}
 */
function showStep(step) {
  ui.sendForm.classList.toggle('panel--hidden', step !== 'send');
  ui.checkForm.classList.toggle('panel--hidden', step !== 'check');
  ui.donePanel.classList.toggle('panel--hidden', step !== 'done');

  if (step === 'send') {
    ui.badge.textContent = 'Step 1 of 2';
    ui.title.textContent = 'Verify it’s you';
    ui.sub.textContent = 'We’ll send a 6-digit code to confirm your identity.';
  } else if (step === 'check') {
    ui.badge.textContent = 'Step 2 of 2';
    ui.title.textContent = 'Enter your code';
    ui.sub.textContent = 'Check your messages for the 6-digit code.';
    ui.code.focus();
  } else {
    ui.badge.textContent = 'Done';
    ui.title.textContent = 'All set';
    ui.sub.textContent = 'Nothing further is needed.';
  }
}

/**
 * @param {string} path
 * @param {Record<string, unknown>} body
 * @returns {Promise<{ ok: boolean, status: number, data: Record<string, any> }>}
 */
async function post(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    // Non-JSON response (proxy error page, etc.) — fall through to a generic message.
  }
  return { ok: response.ok, status: response.status, data };
}

function currentChannel() {
  const checked = ui.sendForm.querySelector('input[name="channel"]:checked');
  return checked?.value === 'email' ? 'email' : 'sms';
}

function applyChannelCopy() {
  const copy = CHANNEL_COPY[currentChannel()];
  ui.toLabel.textContent = copy.label;
  ui.toHint.textContent = copy.hint;
  ui.to.placeholder = copy.placeholder;
  ui.to.type = copy.type;
  ui.to.autocomplete = copy.autocomplete;
  ui.to.inputMode = copy.inputmode;
  ui.to.removeAttribute('aria-invalid');
  setStatus(null);
}

/**
 * @param {{ to: string, channel: string }} params
 * @param {HTMLButtonElement} button
 * @returns {Promise<boolean>}
 */
async function sendCode({ to, channel }, button) {
  setBusy(button, true);
  setStatus(null);
  try {
    const { ok, data } = await post('/api/verify/start', { to, channel });
    if (!ok) {
      ui.to.setAttribute('aria-invalid', 'true');
      setStatus(data?.error?.message ?? 'Could not send a code. Try again.');
      return false;
    }
    pending = { to, channel };
    ui.sentTo.textContent = data.to ?? to;
    return true;
  } catch {
    setStatus('Network error. Check your connection and try again.');
    return false;
  } finally {
    setBusy(button, false);
  }
}

for (const radio of ui.sendForm.querySelectorAll('input[name="channel"]')) {
  radio.addEventListener('change', applyChannelCopy);
}

ui.sendForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const to = ui.to.value.trim();
  if (!to) {
    ui.to.setAttribute('aria-invalid', 'true');
    setStatus('Enter a destination first.');
    return;
  }
  ui.to.removeAttribute('aria-invalid');

  if (await sendCode({ to, channel: currentChannel() }, ui.sendBtn)) {
    ui.code.value = '';
    showStep('check');
  }
});

ui.checkForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const code = ui.code.value.trim();
  if (!code) {
    ui.code.setAttribute('aria-invalid', 'true');
    setStatus('Enter the code we sent you.');
    return;
  }

  setBusy(ui.checkBtn, true);
  setStatus(null);
  try {
    const { ok, data } = await post('/api/verify/check', {
      to: pending.to,
      channel: pending.channel,
      code,
    });

    if (!ok) {
      ui.code.setAttribute('aria-invalid', 'true');
      setStatus(data?.error?.message ?? 'Could not verify that code.');
      return;
    }

    if (data.valid) {
      ui.code.removeAttribute('aria-invalid');
      showStep('done');
      setStatus(null);
      return;
    }

    ui.code.setAttribute('aria-invalid', 'true');
    ui.code.select();
    setStatus('That code is not right. Check it and try again.');
  } catch {
    setStatus('Network error. Check your connection and try again.');
  } finally {
    setBusy(ui.checkBtn, false);
  }
});

ui.resendBtn.addEventListener('click', async () => {
  if (await sendCode(pending, ui.resendBtn)) {
    ui.code.value = '';
    ui.code.removeAttribute('aria-invalid');
    ui.code.focus();
    setStatus('A new code is on its way.', 'info');
  }
});

for (const button of [ui.restartBtn, ui.againBtn]) {
  button.addEventListener('click', () => {
    pending = { to: '', channel: currentChannel() };
    ui.code.value = '';
    ui.to.removeAttribute('aria-invalid');
    ui.code.removeAttribute('aria-invalid');
    setStatus(null);
    showStep('send');
    ui.to.focus();
  });
}

// Keep only digits in the code box, and auto-submit a complete 6-digit code.
ui.code.addEventListener('input', () => {
  const digits = ui.code.value.replace(/\D/g, '').slice(0, 10);
  if (digits !== ui.code.value) ui.code.value = digits;
  ui.code.removeAttribute('aria-invalid');
  if (digits.length === 6) {
    ui.checkForm.requestSubmit();
  }
});

applyChannelCopy();
showStep('send');
