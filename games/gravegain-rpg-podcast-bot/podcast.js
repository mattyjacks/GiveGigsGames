/**
 * Podcast playback over a live session (auto or custom), with Kokoro prefetch.
 */
import { GGG_KOKORO } from '../_shared/kokoro-tts.js';
import { composeSentence, phraseStats } from './phrase-compose.js';
import { createSession, RACES, CLASSES, CHARACTER_NAMES, QUESTS, MAIN_QUEST_ID } from './session.js';
import { RULES_CARD } from './rules.js';
import { listSideQuests } from './quests.js';

const SAVE_KEY = 'gravegain-rpg-podcast-bot:settings';

export function loadSettings() {
  const defaults = {
    mode: 'auto',
    tone: 'funny',
    sideQuestCount: 3,
    manualAll: false,
    custom: {
      dmName: 'Dungeon Master',
      dmVoice: '',
      mainQuestId: MAIN_QUEST_ID,
      sideQuestIds: [],
      party: [
        { name: 'Lisa', raceId: 'human', classId: 'rifleman', voice: '', control: 'auto' },
        { name: 'Borin', raceId: 'dwarf', classId: 'sapper', voice: '', control: 'auto' },
        { name: 'Aelindra', raceId: 'elf', classId: 'mage', voice: '', control: 'auto' },
      ],
    },
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw), custom: { ...defaults.custom, ...(JSON.parse(raw).custom || {}) } };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(settings)); } catch { /* quota */ }
}

export function getQuestCatalog() {
  return {
    main: QUESTS[MAIN_QUEST_ID],
    sides: listSideQuests(),
    all: Object.values(QUESTS),
  };
}

export function getRulesCard() {
  return RULES_CARD;
}

export function getPhraseInfo() {
  return phraseStats();
}

export function getBuilders() {
  return {
    races: RACES,
    classes: CLASSES,
    names: CHARACTER_NAMES,
    voices: GGG_KOKORO?.VOICES || [],
    quests: getQuestCatalog(),
  };
}

function eventToSentence(event, tone) {
  return composeSentence({
    role: event.role || 'dm',
    tone: tone || event.tone || 'neutral',
    kind: event.kind || 'aside',
    ctx: event,
    rng: Math.random,
  });
}

export function createPodcastSession({
  onLine, onStatus, onCast, onQuests, onAwaiting, onDone, onError, onPlayback,
} = {}) {
  let stopped = true;
  let live = null;
  let audioCtx = null;
  let analyser = null;
  let speakQueue = [];
  let speaking = false;
  let settingsRef = null;
  let playbackWatch = null;
  const SPEECH_SPEED = GGG_KOKORO?.DEFAULT_SPEED || 1.18;
  const PREFETCH_DEPTH = 4;

  function lineKey(packet) {
    return `${packet.event.voice}::${SPEECH_SPEED.toFixed(2)}::${packet.text}`;
  }

  function kickPrefetch() {
    const ahead = speakQueue.slice(0, PREFETCH_DEPTH).map((packet) => ({
      text: packet.text,
      voice: packet.event.voice,
      speed: SPEECH_SPEED,
      cacheKey: lineKey(packet),
    }));
    GGG_KOKORO.prefetchAhead?.(ahead, { depth: PREFETCH_DEPTH, speed: SPEECH_SPEED });
  }

  function status(message, detail) {
    onStatus?.({
      message,
      detail,
      phase: live?.state?.phase,
      awaiting: live?.getAwaiting?.() || null,
    });
  }

  async function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      analyser.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    return audioCtx;
  }

  function clearPlaybackWatch() {
    if (playbackWatch) {
      clearInterval(playbackWatch);
      playbackWatch = null;
    }
  }

  function watchPlayback(duration) {
    clearPlaybackWatch();
    const started = performance.now();
    onPlayback?.({
      state: 'playing',
      elapsed: 0,
      duration: duration || 0,
      analyser,
      queueLeft: speakQueue.length,
    });
    playbackWatch = setInterval(() => {
      const elapsed = Math.min(duration || 0, (performance.now() - started) / 1000);
      onPlayback?.({
        state: 'playing',
        elapsed,
        duration: duration || 0,
        analyser,
        queueLeft: speakQueue.length,
      });
      if (duration && elapsed >= duration) clearPlaybackWatch();
    }, 80);
  }

  async function warmTts() {
    status('Loading Kokoro 82M…', 'Preferring WebGPU for fast speech; WASM fallback if needed.');
    await GGG_KOKORO.ensureReady({ device: 'auto' });
    const backend = GGG_KOKORO.getBackend?.();
    const detail = backend
      ? `${backend.device}/${backend.dtype}`
      : (GGG_KOKORO.getStatusDetail?.() || GGG_KOKORO.getStatus());
    status('Kokoro ready', detail);
  }

  function enqueueEvents(events, tone) {
    for (const event of events) {
      const text = eventToSentence(event, tone);
      speakQueue.push({ event, text });
    }
    kickPrefetch();
  }

  async function drainSpeech() {
    if (speaking) return;
    speaking = true;
    try {
      while (!stopped && speakQueue.length) {
        const packet = speakQueue.shift();
        kickPrefetch();

        onLine?.({
          text: packet.text,
          event: packet.event,
          speaker: packet.event.role === 'dm'
            ? live.cast.dm
            : live.cast.party.find((p) => p.id === packet.event.speakerId),
          queueLeft: speakQueue.length,
        });
        status('Speaking', `${speakQueue.length} lines queued`);
        onPlayback?.({
          state: 'buffering',
          elapsed: 0,
          duration: 0,
          analyser,
          queueLeft: speakQueue.length,
        });

        const ctx = await ensureAudio();
        const key = lineKey(packet);
        try {
          const play = await GGG_KOKORO.speak(packet.text, {
            voice: packet.event.voice,
            speed: SPEECH_SPEED,
            cacheKey: key,
            audioContext: ctx,
            destination: analyser || undefined,
            volume: 1,
            prefetchAhead: speakQueue.slice(0, PREFETCH_DEPTH).map((p) => ({
              text: p.text,
              voice: p.event.voice,
              speed: SPEECH_SPEED,
              cacheKey: lineKey(p),
            })),
          });
          watchPlayback(play.duration || 0);
          await play.ended;
          clearPlaybackWatch();
          onPlayback?.({
            state: speakQueue.length ? 'buffering' : 'idle',
            elapsed: play.duration || 0,
            duration: play.duration || 0,
            analyser,
            queueLeft: speakQueue.length,
          });
        } catch (err) {
          clearPlaybackWatch();
          onError?.(err);
          onPlayback?.({ state: 'error', elapsed: 0, duration: 0, analyser, queueLeft: speakQueue.length });
          await new Promise((r) => setTimeout(r, 200));
        }
      }
    } finally {
      speaking = false;
      clearPlaybackWatch();
    }
  }

  async function pump() {
    if (stopped || !live) return;
    if (live.isDone()) {
      status('Episode complete', live.quests.state.mainComplete ? 'Main quest complete' : 'Cliffhanger');
      onDone?.(live);
      stopped = true;
      return;
    }
    if (live.isAwaiting()) {
      onAwaiting?.(live.getAwaiting(), live.cast);
      status('Manual control', 'Choose an action for the highlighted hero');
      await drainSpeech();
      return;
    }

    const fresh = live.advanceUntilPause(6);
    onCast?.(live.cast);
    onQuests?.(live.quests);
    if (fresh.length) enqueueEvents(fresh, settingsRef.tone);
    await drainSpeech();

    if (stopped) return;
    if (live.isAwaiting()) {
      onAwaiting?.(live.getAwaiting(), live.cast);
      status('Manual control', 'Choose an action');
      return;
    }
    if (live.isDone()) {
      status('Episode complete', '');
      onDone?.(live);
      stopped = true;
      return;
    }
    // Continue auto beats
    queueMicrotask(() => { if (!stopped) pump(); });
  }

  return {
    async start(settings) {
      stopped = true;
      GGG_KOKORO.stop?.();
      speakQueue = [];
      speaking = false;
      settingsRef = settings;
      stopped = false;
      try {
        await warmTts();
        if (stopped) return;
        const voices = GGG_KOKORO.listVoices?.() || GGG_KOKORO.VOICES || [];
        live = createSession({
          mode: settings.mode,
          tone: settings.tone,
          voices,
          sideQuestCount: settings.sideQuestCount,
          manualAll: settings.manualAll,
          custom: settings.custom,
          seed: (Date.now() ^ (Math.random() * 0xffffffff)) | 0,
        });
        onCast?.(live.cast);
        onQuests?.(live.quests);
        status(
          settings.mode === 'custom' ? 'Custom episode starting' : 'Automatic episode starting',
          `Tone: ${settings.tone}`,
        );
        await pump();
      } catch (err) {
        onError?.(err);
        status('Error', err?.message || String(err));
      }
    },
    stop() {
      stopped = true;
      clearPlaybackWatch();
      GGG_KOKORO.stop?.();
      speakQueue = [];
      onPlayback?.({ state: 'stopped', elapsed: 0, duration: 0, analyser, queueLeft: 0 });
      status('Stopped', '');
    },
    getAnalyser: () => analyser,
    async manual(action, payload) {
      if (!live || !live.isAwaiting()) return { ok: false };
      const result = live.respondManual(action, payload || {});
      onAwaiting?.(null, live.cast);
      onCast?.(live.cast);
      onQuests?.(live.quests);
      if (!stopped) await pump();
      return result;
    },
    setManualAll(on) {
      live?.setManualAll(on);
      onCast?.(live?.cast);
    },
    setPcControl(pcId, control) {
      live?.setPcControl(pcId, control);
      onCast?.(live?.cast);
    },
    isRunning: () => !stopped,
    getLive: () => live,
  };
}
