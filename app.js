const state = {
  instrument: "guitar",
  tonic: 9, // A por defecto
  tonicSpelling: "A",
  scaleKey: "harmonic_minor",
  displayMode: "notes",
  chordDisplayMode: "notes",
  selectedBox: null,
  selectedChord: null,
  voicings: [],
  voicingIndex: 0
};

const instrumentSelect = document.getElementById("instrument-select");
const tonicSelect = document.getElementById("tonic-select");
const scaleSelect = document.getElementById("scale-select");
const scaleNotesStrip = document.getElementById("scale-notes-strip");
const harmonizationHead = document.getElementById("harmonization-head");
const harmonizationRows = document.getElementById("harmonization-rows");
const intervalInfoToggle = document.getElementById("interval-info-toggle");
const intervalInfoPanel = document.getElementById("interval-info-panel");
const boardTitle = document.getElementById("board-title");
const viewNotesBtn = document.getElementById("view-notes-btn");
const viewIntervalsBtn = document.getElementById("view-intervals-btn");
const explorerTab = document.getElementById("explorer-tab");
const tunerTab = document.getElementById("tuner-tab");
const explorerView = document.getElementById("explorer-view");
const tunerView = document.getElementById("tuner-view");
const tunerStatus = document.getElementById("tuner-status");
const tunerNote = document.getElementById("tuner-note");
const tunerNoteLine = tunerNote.parentElement;
const tunerOctave = document.getElementById("tuner-octave");
const tunerFrequency = document.getElementById("tuner-frequency");
const tunerCents = document.getElementById("tuner-cents");
const tunerNeedle = document.getElementById("tuner-needle");
const tunerToggleBtn = document.getElementById("tuner-toggle-btn");
const tunerMessage = document.getElementById("tuner-message");
const boxBar = document.getElementById("box-bar");
const boxButtons = document.getElementById("box-buttons");
const fretboardSvg = document.getElementById("fretboard-svg");
const pianoSvg = document.getElementById("piano-svg");
const chordPanel = document.getElementById("chord-panel");
const chordDiagramSvg = document.getElementById("chord-diagram-svg");
const pianoChordSvg = document.getElementById("piano-chord-svg");
const chordNameWordsDisplay = document.getElementById("chord-name-words-display");
const chordNameDisplay = document.getElementById("chord-name-display");
const chordFormulaDisplay = document.getElementById("chord-formula-display");
const chordNotesLabel = document.getElementById("chord-notes-label");
const chordNotesDisplay = document.getElementById("chord-notes-display");
const chordViewNotesBtn = document.getElementById("chord-view-notes-btn");
const chordViewIntervalsBtn = document.getElementById("chord-view-intervals-btn");
const voicingStatus = document.getElementById("voicing-status");
const voicingDots = document.getElementById("voicing-dots");
const prevVoicingBtn = document.getElementById("prev-voicing-btn");
const nextVoicingBtn = document.getElementById("next-voicing-btn");

const {
  NOTES,
  STRING_TUNING,
  STRING_NAMES,
  DIST_LABEL,
  INTERVAL_LABELS,
  TONIC_OPTIONS,
  SCALES,
  CHORD_TYPES
} = MusicTheory;

let tunerStream = null;
let tunerAudioContext = null;
let tunerAnalyser = null;
let tunerSource = null;
let tunerSamples = null;
let tunerAnimationFrame = null;
let tunerRequestId = 0;
let tunerLastFrame = 0;
let tunerLastMidi = null;
let tunerSmoothedCents = null;

function getScaleNotes() {
  return MusicTheory.getScaleNotes(state.tonic, state.scaleKey);
}

function getScaleBoxes() {
  return MusicTheory.getScaleBoxes(state.tonic, state.scaleKey);
}

function getSelectedChordInfo() {
  return MusicTheory.getChordInfo(
    state.tonic,
    state.scaleKey,
    state.selectedChord,
    state.tonicSpelling
  );
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

function initTonicSelect() {
  tonicSelect.innerHTML = "";
  TONIC_OPTIONS.forEach(({ spelling }) => {
    const opt = document.createElement("option");
    opt.value = spelling;
    opt.textContent = spelling;
    if (spelling === state.tonicSpelling) opt.selected = true;
    tonicSelect.appendChild(opt);
  });
}

function getNoteLabel(notePc, noteSpellings) {
  if (state.displayMode === "intervals") {
    const diff = (notePc - state.tonic + 12) % 12;
    return INTERVAL_LABELS[diff];
  }
  return noteSpellings.get(notePc) || NOTES[notePc];
}

function getChordToneLabel(note, chordInfo) {
  const noteIndex = chordInfo.notes.indexOf(note);
  if (noteIndex < 0) return NOTES[note];
  if (state.chordDisplayMode === "intervals") {
    return chordInfo.intervalLabels[noteIndex];
  }
  return chordInfo.noteSpellings[noteIndex] || NOTES[note];
}

function setTunerStatus(label, stateName) {
  tunerStatus.textContent = label;
  tunerStatus.dataset.state = stateName;
}

function resetTunerReading() {
  tunerNote.textContent = "—";
  tunerNoteLine.classList.remove("has-note");
  tunerOctave.textContent = "";
  tunerFrequency.textContent = "— Hz";
  tunerCents.textContent = "Toca una nota para comenzar";
  tunerNeedle.style.left = "50%";
  tunerNeedle.classList.remove("in-tune");
  tunerLastMidi = null;
  tunerSmoothedCents = null;
}

function releaseTunerResources() {
  tunerRequestId++;

  if (tunerAnimationFrame !== null) {
    cancelAnimationFrame(tunerAnimationFrame);
    tunerAnimationFrame = null;
  }
  if (tunerSource) {
    tunerSource.disconnect();
    tunerSource = null;
  }
  if (tunerStream) {
    tunerStream.getTracks().forEach((track) => track.stop());
    tunerStream = null;
  }

  const audioContext = tunerAudioContext;
  tunerAudioContext = null;
  tunerAnalyser = null;
  tunerSamples = null;
  if (audioContext && audioContext.state !== "closed") {
    audioContext.close().catch((error) => {
      console.error("No se pudo cerrar el contexto de audio del afinador.", error);
    });
  }
}

function stopTuner(message = "Micrófono apagado.") {
  releaseTunerResources();
  tunerToggleBtn.disabled = false;
  tunerToggleBtn.textContent = "Iniciar afinador";
  setTunerStatus("Micrófono apagado", "idle");
  tunerMessage.textContent = message;
  resetTunerReading();
}

function estimateFrequency(samples, sampleRate) {
  const sampleCount = Math.floor(samples.length / 2);
  const downsampled = new Float32Array(sampleCount);
  let mean = 0;

  for (let i = 0; i < sampleCount; i++) {
    const sample = (samples[i * 2] + samples[i * 2 + 1]) / 2;
    downsampled[i] = sample;
    mean += sample;
  }
  mean /= sampleCount;

  let energy = 0;
  for (let i = 0; i < sampleCount; i++) {
    downsampled[i] -= mean;
    energy += downsampled[i] * downsampled[i];
  }
  if (Math.sqrt(energy / sampleCount) < 0.008) return null;

  const effectiveSampleRate = sampleRate / 2;
  const minPeriod = Math.max(2, Math.floor(effectiveSampleRate / 1200));
  const maxPeriod = Math.min(
    Math.floor(effectiveSampleRate / 40),
    Math.floor(sampleCount / 2)
  );
  const comparisonLength = sampleCount - maxPeriod;
  const differences = new Float32Array(maxPeriod + 1);
  const normalizedDifferences = new Float32Array(maxPeriod + 1);

  for (let period = 1; period <= maxPeriod; period++) {
    let difference = 0;
    for (let i = 0; i < comparisonLength; i++) {
      const delta = downsampled[i] - downsampled[i + period];
      difference += delta * delta;
    }
    differences[period] = difference;
  }

  let cumulativeDifference = 0;
  for (let period = 1; period <= maxPeriod; period++) {
    cumulativeDifference += differences[period];
    normalizedDifferences[period] = cumulativeDifference
      ? (differences[period] * period) / cumulativeDifference
      : 1;
  }

  let bestPeriod = -1;
  for (let period = minPeriod; period <= maxPeriod; period++) {
    if (normalizedDifferences[period] < 0.18) {
      while (
        period < maxPeriod &&
        normalizedDifferences[period + 1] < normalizedDifferences[period]
      ) {
        period++;
      }
      bestPeriod = period;
      break;
    }
  }
  if (bestPeriod === -1) return null;

  const left = normalizedDifferences[bestPeriod - 1];
  const center = normalizedDifferences[bestPeriod];
  const right = normalizedDifferences[bestPeriod + 1];
  const denominator = left - 2 * center + right;
  const adjustment = denominator
    ? Math.max(-1, Math.min(1, 0.5 * (left - right) / denominator))
    : 0;
  const period = bestPeriod + adjustment;
  return effectiveSampleRate / period;
}

function updateTunerReading(frequency) {
  const midiValue = 69 + 12 * Math.log2(frequency / 440);
  const midiNote = Math.round(midiValue);
  const targetFrequency = 440 * 2 ** ((midiNote - 69) / 12);
  const measuredCents = 1200 * Math.log2(frequency / targetFrequency);

  if (midiNote !== tunerLastMidi) {
    tunerLastMidi = midiNote;
    tunerSmoothedCents = measuredCents;
  } else {
    tunerSmoothedCents = tunerSmoothedCents * 0.7 + measuredCents * 0.3;
  }

  const cents = tunerSmoothedCents;
  const noteIndex = ((midiNote % 12) + 12) % 12;
  const octave = Math.floor(midiNote / 12) - 1;
  const inTune = Math.abs(cents) <= 5;
  const meterCents = Math.max(-50, Math.min(50, cents));

  tunerNote.textContent = NOTES[noteIndex];
  tunerNoteLine.classList.add("has-note");
  tunerOctave.textContent = String(octave);
  tunerFrequency.textContent = `${frequency.toFixed(1)} Hz`;
  tunerCents.textContent = inTune
    ? `Afinada · ${Math.round(cents)} cents`
    : `${cents > 0 ? "+" : ""}${Math.round(cents)} cents · ${cents < 0 ? "grave" : "aguda"}`;
  tunerNeedle.style.left = `${50 + meterCents}%`;
  tunerNeedle.classList.toggle("in-tune", inTune);
  setTunerStatus(inTune ? "Afinada" : "Escuchando", inTune ? "tuned" : "listening");
}

function updateTuner(timestamp) {
  if (!tunerAnalyser || !tunerSamples) return;

  if (timestamp - tunerLastFrame >= 80) {
    tunerLastFrame = timestamp;
    tunerAnalyser.getFloatTimeDomainData(tunerSamples);
    const frequency = estimateFrequency(tunerSamples, tunerAudioContext.sampleRate);
    if (frequency) {
      updateTunerReading(frequency);
    } else {
      resetTunerReading();
      setTunerStatus("Escuchando", "listening");
      tunerCents.textContent = "Toca una cuerda cerca del micrófono";
      tunerLastFrame = timestamp;
    }
  }

  tunerAnimationFrame = requestAnimationFrame(updateTuner);
}

function tunerErrorMessage(error) {
  if (error.name === "NotAllowedError" || error.name === "SecurityError") {
    return "No hay permiso para usar el micrófono. Autorízalo en el navegador e inténtalo de nuevo.";
  }
  if (error.name === "NotFoundError") {
    return "No se encontró un micrófono disponible en este dispositivo.";
  }
  if (error.name === "NotReadableError") {
    return "El micrófono no está disponible; puede que otra aplicación lo esté usando.";
  }
  return `No se pudo iniciar el afinador: ${error.message || error.name}.`;
}

async function startTuner() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (
    !window.isSecureContext ||
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia ||
    !AudioContextConstructor
  ) {
    setTunerStatus("Micrófono no disponible", "error");
    tunerMessage.textContent =
      "Este navegador requiere HTTPS y acceso al micrófono. Abre la versión publicada en GitHub Pages.";
    return;
  }

  const requestId = ++tunerRequestId;
  tunerToggleBtn.disabled = true;
  tunerToggleBtn.textContent = "Conectando…";
  setTunerStatus("Solicitando micrófono", "listening");
  tunerMessage.textContent = "Acepta el permiso del micrófono para comenzar.";

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (requestId !== tunerRequestId) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    tunerStream = stream;
    tunerAudioContext = new AudioContextConstructor();
    tunerAnalyser = tunerAudioContext.createAnalyser();
    tunerAnalyser.fftSize = 4096;
    tunerSource = tunerAudioContext.createMediaStreamSource(tunerStream);
    tunerSource.connect(tunerAnalyser);
    tunerSamples = new Float32Array(tunerAnalyser.fftSize);
    await tunerAudioContext.resume();

    if (requestId !== tunerRequestId) return;

    tunerToggleBtn.textContent = "Detener afinador";
    tunerMessage.textContent = "El audio se procesa localmente y no se guarda.";
    setTunerStatus("Escuchando", "listening");
    tunerLastFrame = 0;
    tunerAnimationFrame = requestAnimationFrame(updateTuner);
  } catch (error) {
    if (requestId !== tunerRequestId) return;
    releaseTunerResources();
    tunerToggleBtn.disabled = false;
    tunerToggleBtn.textContent = "Iniciar afinador";
    setTunerStatus("No se pudo iniciar", "error");
    tunerMessage.textContent = tunerErrorMessage(error);
  } finally {
    if (requestId === tunerRequestId) {
      tunerToggleBtn.disabled = false;
    }
  }
}

function setActiveView(view, focusTab = false) {
  const showTuner = view === "tuner";
  if (
    !showTuner &&
    (tunerStream || tunerAudioContext || tunerToggleBtn.disabled)
  ) {
    stopTuner("Afinador detenido al volver al explorador.");
  }

  explorerView.classList.toggle("hidden", showTuner);
  tunerView.classList.toggle("hidden", !showTuner);
  explorerTab.classList.toggle("active", !showTuner);
  tunerTab.classList.toggle("active", showTuner);
  explorerTab.setAttribute("aria-selected", String(!showTuner));
  tunerTab.setAttribute("aria-selected", String(showTuner));
  explorerTab.tabIndex = showTuner ? -1 : 0;
  tunerTab.tabIndex = showTuner ? 0 : -1;
  if (focusTab) (showTuner ? tunerTab : explorerTab).focus();
}

function renderBoxButtons() {
  if (state.instrument !== "guitar") {
    boxBar.classList.add("hidden");
    return;
  }
  boxBar.classList.remove("hidden");
  const boxes = getScaleBoxes();
  boxButtons.innerHTML = "";

  boxes.forEach((box) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "box-btn" + (state.selectedBox === box.index ? " active" : "");
    btn.textContent = box.sub ? `${box.label} (${box.sub})` : box.label;
    btn.addEventListener("click", () => {
      state.selectedBox = state.selectedBox === box.index ? null : box.index;
      renderBoxButtons();
      renderFretboard();
    });
    boxButtons.appendChild(btn);
  });
}

function rebuildVoicings() {
  const info = getSelectedChordInfo();
  if (!info) {
    state.voicings = [];
    state.voicingIndex = 0;
    return;
  }
  state.voicings =
    state.instrument === "piano"
      ? MusicTheory.generatePianoVoicings(info.notes)
      : MusicTheory.generateGuitarVoicings(info.root, info.typeKey);
  state.voicingIndex = 0;
}

function selectChord(group, degreeIndex) {
  if (
    state.selectedChord &&
    state.selectedChord.group === group &&
    state.selectedChord.degreeIndex === degreeIndex
  ) {
    state.selectedChord = null;
    state.voicings = [];
    state.voicingIndex = 0;
  } else {
    state.selectedChord = { group, degreeIndex };
    rebuildVoicings();
  }
  updateChordPanel();
  renderTables();
  renderInstrumentBoard();
}

function renderScaleNotes() {
  const scale = SCALES[state.scaleKey];
  const notes = getScaleNotes();
  const spellings = MusicTheory.getScaleNoteSpellings(
    state.tonic,
    state.scaleKey,
    state.tonicSpelling
  );
  scaleNotesStrip.innerHTML = "";

  const lbl = document.createElement("span");
  lbl.className = "scale-strip-label";
  lbl.textContent = "Notas:";
  scaleNotesStrip.appendChild(lbl);

  for (let i = 0; i < notes.length; i++) {
    const pill = document.createElement("span");
    pill.className = "note-pill" + (i === 0 ? " tonic" : "");
    pill.textContent = MusicTheory.formatNoteName(spellings[i], notes[i]);
    scaleNotesStrip.appendChild(pill);

    const nextIv = i < notes.length - 1 ? scale.intervals[i + 1] : 12;
    const step = nextIv - scale.intervals[i];
    const dist = document.createElement("span");
    dist.className = "interval-dist";
    dist.textContent = DIST_LABEL[step] || `${step}st`;
    scaleNotesStrip.appendChild(dist);
  }

  const oct = document.createElement("span");
  oct.className = "note-pill octave";
  oct.textContent = MusicTheory.formatNoteName(spellings[0], notes[0]);
  scaleNotesStrip.appendChild(oct);
}

function renderTables() {
  const scale = SCALES[state.scaleKey];
  const spellings = MusicTheory.getScaleNoteSpellings(
    state.tonic,
    state.scaleKey,
    state.tonicSpelling
  );
  harmonizationHead.innerHTML = "";
  harmonizationRows.innerHTML = "";

  const degreeRow = document.createElement("tr");
  degreeRow.className = "degree-row";
  const typeHeading = document.createElement("th");
  typeHeading.scope = "col";
  typeHeading.textContent = "Tipo";
  degreeRow.appendChild(typeHeading);

  scale.degrees.forEach((degree, idx) => {
    const triadType = CHORD_TYPES[scale.triads[idx]];
    const isDiminished = scale.triads[idx] === "dim";
    const heading = document.createElement("th");
    heading.scope = "col";
    const degreeName = triadType.intervals[1] === 3 ? degree.toLowerCase() : degree;
    heading.textContent = `${degreeName}${isDiminished ? "°" : ""}`;
    degreeRow.appendChild(heading);
  });
  harmonizationHead.appendChild(degreeRow);

  [
    { label: "Tríada", group: "triads", types: scale.triads },
    { label: "Cuatríada", group: "sevenths", types: scale.sevenths }
  ].forEach(({ label, group, types }) => {
    const row = document.createElement("tr");
    const typeCell = document.createElement("th");
    typeCell.scope = "row";
    typeCell.textContent = label;
    row.appendChild(typeCell);

    types.forEach((typeKey, idx) => {
      const type = CHORD_TYPES[typeKey];
      const cell = document.createElement("td");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chord-btn";
      button.textContent = spellings[idx] + type.suffix;
      if (
        state.selectedChord &&
        state.selectedChord.group === group &&
        state.selectedChord.degreeIndex === idx
      ) {
        button.classList.add("active");
      }
      button.addEventListener("click", () => selectChord(group, idx));
      cell.appendChild(button);
      row.appendChild(cell);
    });
    harmonizationRows.appendChild(row);
  });
}

function renderFretboard() {
  const scale = SCALES[state.scaleKey];
  const scaleNotePitches = getScaleNotes();
  const scaleNotes = new Set(scaleNotePitches);
  const scaleSpellings = MusicTheory.getScaleNoteSpellings(
    state.tonic,
    state.scaleKey,
    state.tonicSpelling
  );
  const noteSpellings = new Map(
    scaleNotePitches.map((note, index) => [note, scaleSpellings[index]])
  );
  const chordInfo = getSelectedChordInfo();
  const chordNotes = new Set(chordInfo ? chordInfo.notes : []);
  const boxes = getScaleBoxes();
  const activeBox = state.selectedBox !== null ? boxes[state.selectedBox] : null;

  boardTitle.textContent =
    `Mástil de guitarra — Escala ${scale.name} en ` +
    state.tonicSpelling;
  fretboardSvg.innerHTML = "";

  const startX = 48;
  const fretW = 70;
  const startY = 24;
  const strGap = 32;
  const numFrets = 12;

  // Fondo de madera
  fretboardSvg.appendChild(
    svgEl("rect", {
      x: startX,
      y: startY - 12,
      width: fretW * numFrets,
      height: strGap * 5 + 24,
      rx: 6,
      fill: "#1f1814"
    })
  );

  // Zona sombreada para resaltar la caja activa (solo cuando es rango de trastes)
  if (activeBox && !activeBox.patternSet) {
    const x1 = activeBox.start === 0 ? startX - 40 : startX + (activeBox.start - 1) * fretW;
    const x2 = startX + activeBox.end * fretW;
    fretboardSvg.appendChild(
      svgEl("rect", {
        x: x1,
        y: startY - 12,
        width: x2 - x1,
        height: strGap * 5 + 24,
        rx: 6,
        fill: "rgba(245, 158, 11, 0.14)",
        stroke: "rgba(245, 158, 11, 0.55)",
        "stroke-width": 1.5
      })
    );
  }

  // Cejuela (traste 0)
  fretboardSvg.appendChild(
    svgEl("rect", {
      x: startX - 6,
      y: startY - 12,
      width: 8,
      height: strGap * 5 + 24,
      fill: "#f3f4f6"
    })
  );

  // Marcadores de traste
  [3, 5, 7, 9, 12].forEach((f) => {
    const cx = startX + (f - 0.5) * fretW;
    if (f === 12) {
      fretboardSvg.appendChild(svgEl("circle", { cx, cy: startY + strGap * 1.5, r: 6, fill: "#8c6d46" }));
      fretboardSvg.appendChild(svgEl("circle", { cx, cy: startY + strGap * 3.5, r: 6, fill: "#8c6d46" }));
    } else {
      fretboardSvg.appendChild(svgEl("circle", { cx, cy: startY + strGap * 2.5, r: 6, fill: "#8c6d46" }));
    }
  });

  // Trastes verticales y números
  for (let f = 1; f <= numFrets; f++) {
    const x = startX + f * fretW;
    fretboardSvg.appendChild(
      svgEl("line", {
        x1: x,
        y1: startY - 12,
        x2: x,
        y2: startY + strGap * 5 + 12,
        stroke: "#9ca3af",
        "stroke-width": 2.5
      })
    );
    const num = svgEl("text", {
      x: x - fretW / 2,
      y: startY + strGap * 5 + 32,
      "text-anchor": "middle",
      fill: "#6b7280",
      "font-size": 12,
      "font-weight": 600
    });
    num.textContent = f;
    fretboardSvg.appendChild(num);
  }

  // Cuerdas (E aguda arriba, E grave abajo)
  for (let row = 0; row < 6; row++) {
    const strIdx = 5 - row;
    const y = startY + row * strGap;
    fretboardSvg.appendChild(
      svgEl("line", {
        x1: startX,
        y1: y,
        x2: startX + fretW * numFrets,
        y2: y,
        stroke: "#d1d5db",
        "stroke-width": 1.2 + (5 - row) * 0.35
      })
    );

    for (let f = 0; f <= numFrets; f++) {
      const note = (STRING_TUNING[strIdx] + f) % 12;
      if (!scaleNotes.has(note)) continue;

      const cx = f === 0 ? startX - 24 : startX + (f - 0.5) * fretW;
      const isTonic = note === state.tonic;
      const isChord = chordNotes.has(note);
      const inBox = !activeBox
        ? true
        : activeBox.patternSet
          ? activeBox.patternSet.has(`${strIdx}-${f}`)
          : f >= activeBox.start && f <= activeBox.end;

      const group = svgEl("g", {
        opacity: inBox ? "1" : "0.22"
      });

      if (isChord) {
        group.appendChild(
          svgEl("circle", {
            cx,
            cy: y,
            r: 14.5,
            fill: "none",
            stroke: "#f59e0b",
            "stroke-width": 3
          })
        );
      }

      group.appendChild(
        svgEl("circle", {
          cx,
          cy: y,
          r: 12,
          fill: isTonic ? "#b80000" : "#2f89ad",
          stroke: "#ffffff",
          "stroke-width": 1.5
        })
      );

      const txt = svgEl("text", {
        x: cx,
        y: y + 4,
        "text-anchor": "middle",
        fill: "#ffffff",
        "font-size": 10.5,
        "font-weight": 700
      });
      txt.textContent = getNoteLabel(note, noteSpellings);
      group.appendChild(txt);

      fretboardSvg.appendChild(group);
    }
  }
}

function renderPiano() {
  const scale = SCALES[state.scaleKey];
  const scaleNotePitches = getScaleNotes();
  const scaleNotes = new Set(scaleNotePitches);
  const scaleSpellings = MusicTheory.getScaleNoteSpellings(
    state.tonic,
    state.scaleKey,
    state.tonicSpelling
  );
  const noteSpellings = new Map(
    scaleNotePitches.map((note, index) => [note, scaleSpellings[index]])
  );
  const chordInfo = getSelectedChordInfo();
  const chordNotes = new Set(chordInfo ? chordInfo.notes : []);

  boardTitle.textContent =
    `Teclado de piano — Escala ${scale.name} en ` +
    state.tonicSpelling;
  pianoSvg.innerHTML = "";

  const whitePCs = [0, 2, 4, 5, 7, 9, 11];
  const blackMap = { 0: 1, 1: 3, 3: 6, 4: 8, 5: 10 };
  const keyW = 50;
  const keyH = 150;
  const bW = 30;
  const bH = 92;

  // Teclas blancas (2 octavas)
  for (let w = 0; w < 14; w++) {
    const pc = whitePCs[w % 7];
    const x = w * keyW;
    const isScale = scaleNotes.has(pc);
    const isTonic = pc === state.tonic;
    const isChord = chordNotes.has(pc);

    pianoSvg.appendChild(
      svgEl("rect", {
        x,
        y: 6,
        width: keyW - 1,
        height: keyH,
        rx: 4,
        fill: isChord ? "#fef3c7" : "#ffffff",
        stroke: isChord ? "#f59e0b" : "#94a3b8",
        "stroke-width": isChord ? 2.5 : 1.2
      })
    );

    if (isScale) {
      pianoSvg.appendChild(
        svgEl("circle", {
          cx: x + keyW / 2,
          cy: keyH - 22,
          r: 12,
          fill: isTonic ? "#b80000" : "#2f89ad",
          stroke: isChord ? "#f59e0b" : "#fff",
          "stroke-width": isChord ? 2.5 : 1.5
        })
      );
      const t = svgEl("text", {
        x: x + keyW / 2,
        y: keyH - 18,
        "text-anchor": "middle",
        fill: "#fff",
        "font-size": 10.5,
        "font-weight": 700
      });
      t.textContent = getNoteLabel(pc, noteSpellings);
      pianoSvg.appendChild(t);
    }
  }

  // Teclas negras
  for (let w = 0; w < 14; w++) {
    const idxInOct = w % 7;
    if (!(idxInOct in blackMap)) continue;
    const pc = blackMap[idxInOct];
    const x = (w + 1) * keyW - bW / 2;
    const isScale = scaleNotes.has(pc);
    const isTonic = pc === state.tonic;
    const isChord = chordNotes.has(pc);

    pianoSvg.appendChild(
      svgEl("rect", {
        x,
        y: 6,
        width: bW,
        height: bH,
        rx: 3,
        fill: isChord ? "#78350f" : "#1f2937",
        stroke: isChord ? "#f59e0b" : "#0f172a",
        "stroke-width": isChord ? 2.2 : 1
      })
    );

    if (isScale) {
      pianoSvg.appendChild(
        svgEl("circle", {
          cx: x + bW / 2,
          cy: bH - 14,
          r: 10.5,
          fill: isTonic ? "#b80000" : "#2f89ad",
          stroke: isChord ? "#f59e0b" : "#fff",
          "stroke-width": isChord ? 2 : 1.2
        })
      );
      const t = svgEl("text", {
        x: x + bW / 2,
        y: bH - 10,
        "text-anchor": "middle",
        fill: "#fff",
        "font-size": 9,
        "font-weight": 700
      });
      t.textContent = getNoteLabel(pc, noteSpellings);
      pianoSvg.appendChild(t);
    }
  }
}

function renderInstrumentBoard() {
  renderBoxButtons();
  if (state.instrument === "piano") {
    fretboardSvg.classList.add("hidden");
    pianoSvg.classList.remove("hidden");
    renderPiano();
  } else {
    pianoSvg.classList.add("hidden");
    fretboardSvg.classList.remove("hidden");
    renderFretboard();
  }
}

function renderGuitarChordDiagram(voicing, chordInfo) {
  chordDiagramSvg.innerHTML = "";
  if (!voicing) return;

  const frets = voicing.frets;
  const positive = frets.filter((f) => f > 0);
  const minF = positive.length ? Math.min(...positive) : 1;
  const baseFret = minF <= 2 && frets.includes(0) ? 1 : minF;

  const startX = 36;
  const startY = 38;
  const strGap = 28;
  const fretGap = 32;
  const numRows = 4;

  if (baseFret === 1) {
    chordDiagramSvg.appendChild(
      svgEl("line", {
        x1: startX,
        y1: startY,
        x2: startX + strGap * 5,
        y2: startY,
        stroke: "#111827",
        "stroke-width": 5
      })
    );
  } else {
    const lbl = svgEl("text", {
      x: startX - 18,
      y: startY + fretGap / 2 + 4,
      "text-anchor": "middle",
      fill: "#374151",
      "font-size": 12,
      "font-weight": 700
    });
    lbl.textContent = `${baseFret}fr`;
    chordDiagramSvg.appendChild(lbl);
  }

  for (let r = 0; r <= numRows; r++) {
    chordDiagramSvg.appendChild(
      svgEl("line", {
        x1: startX,
        y1: startY + r * fretGap,
        x2: startX + strGap * 5,
        y2: startY + r * fretGap,
        stroke: "#94a3b8",
        "stroke-width": 1.6
      })
    );
  }

  for (let s = 0; s < 6; s++) {
    const x = startX + s * strGap;
    chordDiagramSvg.appendChild(
      svgEl("line", {
        x1: x,
        y1: startY,
        x2: x,
        y2: startY + fretGap * numRows,
        stroke: "#475569",
        "stroke-width": 1.8
      })
    );

    const sn = svgEl("text", {
      x,
      y: startY + fretGap * numRows + 20,
      "text-anchor": "middle",
      fill: "#64748b",
      "font-size": 11,
      "font-weight": 700
    });
    sn.textContent = STRING_NAMES[s];
    chordDiagramSvg.appendChild(sn);

    const f = frets[s];
    if (f === -1) {
      const xTxt = svgEl("text", {
        x,
        y: startY - 10,
        "text-anchor": "middle",
        fill: "#ef4444",
        "font-size": 13,
        "font-weight": 800
      });
      xTxt.textContent = "×";
      chordDiagramSvg.appendChild(xTxt);
    } else if (f === 0) {
      chordDiagramSvg.appendChild(
        svgEl("circle", {
          cx: x,
          cy: startY - 14,
          r: 6,
          fill: "none",
          stroke: "#111827",
          "stroke-width": 2
        })
      );
      const openNote = (STRING_TUNING[s] + f) % 12;
      const noteLabel = svgEl("text", {
        x,
        y: startY - 25,
        "text-anchor": "middle",
        fill: "#334155",
        "font-size": 9,
        "font-weight": 700
      });
      noteLabel.textContent = getChordToneLabel(openNote, chordInfo);
      chordDiagramSvg.appendChild(noteLabel);
    } else {
      const row = f - baseFret + 1;
      const cy = startY + (row - 0.5) * fretGap;
      const note = (STRING_TUNING[s] + f) % 12;
      const isRoot = note === chordInfo.root;
      chordDiagramSvg.appendChild(
        svgEl("circle", {
          cx: x,
          cy,
          r: 10.5,
          fill: isRoot ? "#b80000" : "#2f89ad"
        })
      );
      const nt = svgEl("text", {
        x,
        y: cy + 4,
        "text-anchor": "middle",
        fill: "#fff",
        "font-size": 9.5,
        "font-weight": 700
      });
      nt.textContent = getChordToneLabel(note, chordInfo);
      chordDiagramSvg.appendChild(nt);
    }
  }
}

function renderPianoChordDiagram(voicing, root) {
  pianoChordSvg.innerHTML = "";
  if (!voicing || !voicing.midis) return;

  const active = new Set(voicing.midis);
  const whitePCs = [0, 2, 4, 5, 7, 9, 11];
  const blackMap = { 0: 1, 1: 3, 3: 6, 4: 8, 5: 10 };
  const keyW = 18;
  const keyH = 104;
  const bW = 12;
  const bH = 62;

  for (let w = 0; w < 14; w++) {
    const oct = Math.floor(w / 7);
    const pc = whitePCs[w % 7];
    const midi = oct * 12 + pc;
    const x = 4 + w * keyW;
    const isActive = active.has(midi);
    const isRoot = pc === root;

    pianoChordSvg.appendChild(
      svgEl("rect", {
        x,
        y: 8,
        width: keyW - 1,
        height: keyH,
        rx: 2,
        fill: isActive ? (isRoot ? "#b80000" : "#2f89ad") : "#fff",
        stroke: "#94a3b8",
        "stroke-width": 1
      })
    );
  }

  for (let w = 0; w < 14; w++) {
    const idx = w % 7;
    if (!(idx in blackMap)) continue;
    const oct = Math.floor(w / 7);
    const pc = blackMap[idx];
    const midi = oct * 12 + pc;
    const x = 4 + (w + 1) * keyW - bW / 2;
    const isActive = active.has(midi);
    const isRoot = pc === root;

    pianoChordSvg.appendChild(
      svgEl("rect", {
        x,
        y: 8,
        width: bW,
        height: bH,
        rx: 2,
        fill: isActive ? (isRoot ? "#b80000" : "#2f89ad") : "#1f2937",
        stroke: "#0f172a",
        "stroke-width": 1
      })
    );
  }
}

function updateChordPanel() {
  const info = getSelectedChordInfo();
  if (!info) {
    chordPanel.classList.add("hidden");
    return;
  }
  chordPanel.classList.remove("hidden");

  chordNameWordsDisplay.textContent = info.nameInWords;
  chordNameDisplay.textContent = info.name;
  chordFormulaDisplay.textContent = info.formula;
  const showIntervals = state.chordDisplayMode === "intervals";
  chordNotesLabel.textContent = showIntervals ? "Intervalos:" : "Notas:";
  chordViewNotesBtn.classList.toggle("active", !showIntervals);
  chordViewNotesBtn.setAttribute("aria-pressed", String(!showIntervals));
  chordViewIntervalsBtn.classList.toggle("active", showIntervals);
  chordViewIntervalsBtn.setAttribute("aria-pressed", String(showIntervals));

  chordNotesDisplay.innerHTML = "";
  info.notes.forEach((n, i) => {
    const span = document.createElement("span");
    span.className = "mini-note" + (i === 0 ? " root" : "");
    span.textContent = showIntervals
      ? info.intervalLabels[i]
      : MusicTheory.formatNoteName(info.noteSpellings[i], n);
    chordNotesDisplay.appendChild(span);
  });

  const total = state.voicings.length;
  const cur = state.voicings[state.voicingIndex];

  voicingStatus.textContent = total
    ? `Posición ${state.voicingIndex + 1} de ${total} · ${cur.label}`
    : "Sin digitaciones disponibles";

  voicingDots.innerHTML = "";
  state.voicings.forEach((v, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "voicing-dot" + (i === state.voicingIndex ? " active" : "");
    dot.title = v.label;
    dot.setAttribute("aria-label", `Posición ${i + 1}: ${v.label}`);
    dot.addEventListener("click", () => {
      state.voicingIndex = i;
      updateChordPanel();
    });
    voicingDots.appendChild(dot);
  });

  prevVoicingBtn.disabled = state.voicingIndex <= 0;
  nextVoicingBtn.disabled = state.voicingIndex >= total - 1;

  if (state.instrument === "piano") {
    chordDiagramSvg.classList.add("hidden");
    pianoChordSvg.classList.remove("hidden");
    renderPianoChordDiagram(cur, info.root);
  } else {
    pianoChordSvg.classList.add("hidden");
    chordDiagramSvg.classList.remove("hidden");
    renderGuitarChordDiagram(cur, info);
  }
}

function refreshAll() {
  renderScaleNotes();
  renderTables();
  rebuildVoicings();
  renderInstrumentBoard();
  updateChordPanel();
}

// Eventos
explorerTab.addEventListener("click", () => setActiveView("explorer"));
tunerTab.addEventListener("click", () => setActiveView("tuner"));

[explorerTab, tunerTab].forEach((tab, index, tabs) => {
  tab.addEventListener("keydown", (event) => {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    if (event.key === "ArrowLeft") nextIndex = (index + tabs.length - 1) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === index) return;

    event.preventDefault();
    setActiveView(nextIndex === 0 ? "explorer" : "tuner", true);
  });
});

tunerToggleBtn.addEventListener("click", () => {
  if (tunerStream || tunerAudioContext) {
    stopTuner();
  } else {
    startTuner();
  }
});

document.addEventListener("visibilitychange", () => {
  if (
    document.hidden &&
    (tunerStream || tunerAudioContext || tunerToggleBtn.disabled)
  ) {
    stopTuner("Afinador detenido al salir de esta pestaña.");
  }
});

window.addEventListener("pagehide", releaseTunerResources);

viewNotesBtn.addEventListener("click", () => {
  state.displayMode = "notes";
  viewNotesBtn.classList.add("active");
  viewIntervalsBtn.classList.remove("active");
  renderInstrumentBoard();
});

viewIntervalsBtn.addEventListener("click", () => {
  state.displayMode = "intervals";
  viewIntervalsBtn.classList.add("active");
  viewNotesBtn.classList.remove("active");
  renderInstrumentBoard();
});

intervalInfoToggle.addEventListener("click", () => {
  const expanded = intervalInfoToggle.getAttribute("aria-expanded") === "true";
  intervalInfoToggle.setAttribute("aria-expanded", String(!expanded));
  intervalInfoPanel.classList.toggle("hidden", expanded);
});

chordViewNotesBtn.addEventListener("click", () => {
  state.chordDisplayMode = "notes";
  updateChordPanel();
});

chordViewIntervalsBtn.addEventListener("click", () => {
  state.chordDisplayMode = "intervals";
  updateChordPanel();
});

instrumentSelect.addEventListener("change", (e) => {
  state.instrument = e.target.value;
  rebuildVoicings();
  renderInstrumentBoard();
  updateChordPanel();
});

tonicSelect.addEventListener("change", (e) => {
  const selectedTonic = TONIC_OPTIONS.find(({ spelling }) => spelling === e.target.value);
  if (!selectedTonic) {
    throw new Error(`Tónica no compatible: ${e.target.value}`);
  }
  state.tonic = selectedTonic.pitchClass;
  state.tonicSpelling = selectedTonic.spelling;
  state.selectedBox = null;
  refreshAll();
});

scaleSelect.addEventListener("change", (e) => {
  state.scaleKey = e.target.value;
  state.selectedBox = null;
  refreshAll();
});

prevVoicingBtn.addEventListener("click", () => {
  if (state.voicingIndex > 0) {
    state.voicingIndex--;
    updateChordPanel();
  }
});

nextVoicingBtn.addEventListener("click", () => {
  if (state.voicingIndex < state.voicings.length - 1) {
    state.voicingIndex++;
    updateChordPanel();
  }
});

// Inicialización
initTonicSelect();
refreshAll();
