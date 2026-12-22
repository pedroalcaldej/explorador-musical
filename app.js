const state = {
  instrument: "guitar",
  tonic: 9, // A por defecto
  scaleKey: "harmonic_minor",
  displayMode: "notes",
  selectedBox: null,
  selectedChord: null,
  voicings: [],
  voicingIndex: 0
};

const instrumentSelect = document.getElementById("instrument-select");
const tonicSelect = document.getElementById("tonic-select");
const scaleSelect = document.getElementById("scale-select");
const scaleNotesStrip = document.getElementById("scale-notes-strip");
const triadsDegrees = document.getElementById("triads-degrees");
const triadsChords = document.getElementById("triads-chords");
const seventhsDegrees = document.getElementById("sevenths-degrees");
const seventhsChords = document.getElementById("sevenths-chords");
const boardTitle = document.getElementById("board-title");
const viewNotesBtn = document.getElementById("view-notes-btn");
const viewIntervalsBtn = document.getElementById("view-intervals-btn");
const boxBar = document.getElementById("box-bar");
const boxButtons = document.getElementById("box-buttons");
const fretboardSvg = document.getElementById("fretboard-svg");
const pianoSvg = document.getElementById("piano-svg");
const chordPanel = document.getElementById("chord-panel");
const chordDiagramSvg = document.getElementById("chord-diagram-svg");
const pianoChordSvg = document.getElementById("piano-chord-svg");
const chordDegreeBadge = document.getElementById("chord-degree-badge");
const chordNameDisplay = document.getElementById("chord-name-display");
const chordFormulaDisplay = document.getElementById("chord-formula-display");
const chordNotesDisplay = document.getElementById("chord-notes-display");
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
  SCALES,
  CHORD_TYPES
} = MusicTheory;

function getScaleNotes() {
  return MusicTheory.getScaleNotes(state.tonic, state.scaleKey);
}

function getScaleBoxes() {
  return MusicTheory.getScaleBoxes(state.tonic, state.scaleKey);
}

function getSelectedChordInfo() {
  return MusicTheory.getChordInfo(state.tonic, state.scaleKey, state.selectedChord);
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
  NOTES.forEach((n, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = n;
    if (i === state.tonic) opt.selected = true;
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
  const spellings = MusicTheory.getScaleNoteSpellings(state.tonic, state.scaleKey);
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
  const notes = getScaleNotes();
  const spellings = MusicTheory.getScaleNoteSpellings(state.tonic, state.scaleKey);

  triadsDegrees.innerHTML = "";
  triadsChords.innerHTML = "";
  seventhsDegrees.innerHTML = "";
  seventhsChords.innerHTML = "";

  scale.degrees.forEach((deg, idx) => {
    const root = notes[idx];

    // Tríada
    const thT = document.createElement("th");
    thT.textContent = deg;
    triadsDegrees.appendChild(thT);

    const tdT = document.createElement("td");
    const btnT = document.createElement("button");
    btnT.type = "button";
    btnT.className = "chord-btn";
    btnT.textContent = spellings[idx] + CHORD_TYPES[scale.triads[idx]].suffix;
    if (
      state.selectedChord &&
      state.selectedChord.group === "triads" &&
      state.selectedChord.degreeIndex === idx
    ) {
      btnT.classList.add("active");
    }
    btnT.addEventListener("click", () => selectChord("triads", idx));
    tdT.appendChild(btnT);
    triadsChords.appendChild(tdT);

    // Cuatríada
    const thS = document.createElement("th");
    thS.textContent = deg;
    seventhsDegrees.appendChild(thS);

    const tdS = document.createElement("td");
    const btnS = document.createElement("button");
    btnS.type = "button";
    btnS.className = "chord-btn";
    btnS.textContent = spellings[idx] + CHORD_TYPES[scale.sevenths[idx]].suffix;
    if (
      state.selectedChord &&
      state.selectedChord.group === "sevenths" &&
      state.selectedChord.degreeIndex === idx
    ) {
      btnS.classList.add("active");
    }
    btnS.addEventListener("click", () => selectChord("sevenths", idx));
    tdS.appendChild(btnS);
    seventhsChords.appendChild(tdS);
  });
}

function renderFretboard() {
  const scale = SCALES[state.scaleKey];
  const scaleNotePitches = getScaleNotes();
  const scaleNotes = new Set(scaleNotePitches);
  const scaleSpellings = MusicTheory.getScaleNoteSpellings(state.tonic, state.scaleKey);
  const noteSpellings = new Map(
    scaleNotePitches.map((note, index) => [note, scaleSpellings[index]])
  );
  const chordInfo = getSelectedChordInfo();
  const chordNotes = new Set(chordInfo ? chordInfo.notes : []);
  const boxes = getScaleBoxes();
  const activeBox = state.selectedBox !== null ? boxes[state.selectedBox] : null;

  boardTitle.textContent = `Mástil de guitarra — Escala ${scale.name} en ${NOTES[state.tonic]}`;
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
  const scaleSpellings = MusicTheory.getScaleNoteSpellings(state.tonic, state.scaleKey);
  const noteSpellings = new Map(
    scaleNotePitches.map((note, index) => [note, scaleSpellings[index]])
  );
  const chordInfo = getSelectedChordInfo();
  const chordNotes = new Set(chordInfo ? chordInfo.notes : []);

  boardTitle.textContent = `Teclado de piano — Escala ${scale.name} en ${NOTES[state.tonic]}`;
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

function renderGuitarChordDiagram(voicing, root, chordNotes, chordSpellings) {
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
    } else {
      const row = f - baseFret + 1;
      const cy = startY + (row - 0.5) * fretGap;
      const note = (STRING_TUNING[s] + f) % 12;
      const isRoot = note === root;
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
      nt.textContent = chordSpellings[chordNotes.indexOf(note)] || NOTES[note];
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

  chordDegreeBadge.textContent = `Grado ${info.degree} · ${info.groupLabel}`;
  chordNameDisplay.textContent = info.name;
  chordFormulaDisplay.textContent = info.formula;

  chordNotesDisplay.innerHTML = "";
  info.notes.forEach((n, i) => {
    const span = document.createElement("span");
    span.className = "mini-note" + (i === 0 ? " root" : "");
    span.textContent = MusicTheory.formatNoteName(info.noteSpellings[i], n);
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
    renderGuitarChordDiagram(cur, info.root, info.notes, info.noteSpellings);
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

instrumentSelect.addEventListener("change", (e) => {
  state.instrument = e.target.value;
  rebuildVoicings();
  renderInstrumentBoard();
  updateChordPanel();
});

tonicSelect.addEventListener("change", (e) => {
  state.tonic = Number(e.target.value);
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
