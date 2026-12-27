// Deterministic runner for the one-time honest binary opening flow.
// Data: site/data/opening_flow.json (pure JSON FSM — no fetch, no LLM, no network).
// One-time discipline: dismissal is persisted under STORAGE_KEY; a dismissed
// flow never re-prompts — there is no re-ask, nag, or re-prompt scheduling
// logic anywhere in this module. Zero framework, zero bundler.
//
// Anti-Coercion Covenant: exit is free. "Leave quietly" and "See how missions
// work" both dismiss permanently, with no guilt framing and no comeback.

export const STORAGE_KEY = 'ghow-opening-v1';

function isDismissedRecord(value) {
  return Boolean(value) && typeof value === 'object' && value.dismissed === true;
}

export function loadRecord(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { dismissed: false };
    return isDismissedRecord(JSON.parse(raw)) ? { dismissed: true } : { dismissed: false };
  } catch {
    // Corrupt or unavailable storage: fail open into showing the flow once.
    return { dismissed: false };
  }
}

export function dismissOpening(storage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ dismissed: true }));
  } catch {
    // Private mode: dismissal is session-only; never nag about it.
  }
}

export function shouldShowOpening(storage) {
  return !loadRecord(storage).dismissed;
}

// Pure FSM step: the next state for a button with an explicit target, or null
// when the button is action-only (reshuffle / dismiss / href).
export function transitionTarget(flow, stateName, button) {
  if (!button || typeof button.target !== 'string') return null;
  if (!Object.prototype.hasOwnProperty.call(flow.states, button.target)) return null;
  return button.target;
}

// Pure renderer input: a plain descriptor for one FSM state.
export function renderOpeningState(flow, stateName) {
  const state = flow.states[stateName];
  if (!state) throw new Error('Unknown opening flow state: ' + String(stateName));
  return {
    name: stateName,
    heading: typeof state.heading === 'string' ? state.heading : '',
    subline: typeof state.subline === 'string' ? state.subline : '',
    proof: typeof state.proof === 'string' ? state.proof : '',
    showMissionCard: state.showMissionCard === true,
    buttons: (state.buttons ?? []).map((b) => ({ ...b })),
  };
}

// DOM glue (thin): render the current state, dispatch button actions through a
// host context, persist dismissal. Host supplies pickMission (the phone
// picker), onLog (the existing tap-to-log ledger path) and the storage backend.
export function mountOpening(options) {
  const { root, flow, storage, pickMission, onLog, onDismiss, documentRef = document } = options;
  // One-time discipline: a dismissed flow never re-prompts on reload.
  if (!shouldShowOpening(storage)) return null;

  let stateName = flow.initialState;
  let finished = false;
  let currentMission = null;

  function finish() {
    if (finished) return;
    finished = true;
    dismissOpening(storage);
    root.textContent = '';
    if (typeof onDismiss === 'function') onDismiss();
  }

  // Dispatch one button press. Returns the next state name (null = flow is
  // finished; same state = re-render, e.g. reshuffle picks a new mission).
  function dispatch(button, ctx) {
    // href first: leaving through a shipped surface also dismisses, so the
    // flow never re-prompts after engagement.
    if (typeof button.href === 'string') {
      finish();
      window.location.assign(button.href);
      return null;
    }
    if (button.action === 'dismiss') {
      finish();
      return null;
    }
    if (button.action === 'log_selected') {
      if (ctx.mission && typeof ctx.onLog === 'function') ctx.onLog(ctx.mission);
      finish();
      return null;
    }
    if (button.action === 'reshuffle') {
      return stateName;
    }
    const next = transitionTarget(flow, stateName, button);
    if (next === null) {
      finish();
      return null;
    }
    return next;
  }

  function render() {
    if (finished) return;
    const view = renderOpeningState(flow, stateName);
    root.textContent = '';

    const card = document.createElement('section');
    card.className = 'opening';

    const h = document.createElement('h2');
    h.className = 'opening-heading';
    h.textContent = view.heading;
    card.appendChild(h);

    if (view.subline) {
      const p = document.createElement('p');
      p.className = 'opening-subline';
      p.textContent = view.subline;
      card.appendChild(p);
    }

    if (view.showMissionCard) {
      currentMission = typeof pickMission === 'function' ? pickMission() : null;
      if (currentMission) {
        const m = document.createElement('p');
        m.className = 'opening-mission';
        m.textContent =
          currentMission.title + ' (' + currentMission.points + ' pts, ' + currentMission.effortLabel + ')';
        card.appendChild(m);
      }
    }

    if (view.proof) {
      const p = document.createElement('p');
      p.className = 'opening-proof';
      p.textContent = view.proof;
      card.appendChild(p);
    }

    for (const button of view.buttons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opening-btn';
      b.textContent = button.label;
      b.addEventListener('click', () => {
        const ctx = { mission: currentMission, onLog, onDismiss };
        const next = dispatch(button, ctx);
        if (next === null || finished) return;
        stateName = next;
        render();
      });
      card.appendChild(b);
    }

    root.appendChild(card);
  }

  render();
  return {
    get stateName() {
      return stateName;
    },
    get finished() {
      return finished;
    },
  };
}
