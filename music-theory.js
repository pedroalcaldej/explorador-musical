(function (root) {
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NOTES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const TONIC_OPTIONS = [
  { pitchClass: 0, spelling: "C" },
  { pitchClass: 1, spelling: "C#" },
  { pitchClass: 1, spelling: "Db" },
  { pitchClass: 2, spelling: "D" },
  { pitchClass: 3, spelling: "D#" },
  { pitchClass: 3, spelling: "Eb" },
  { pitchClass: 4, spelling: "E" },
  { pitchClass: 5, spelling: "F" },
  { pitchClass: 6, spelling: "F#" },
  { pitchClass: 6, spelling: "Gb" },
  { pitchClass: 7, spelling: "G" },
  { pitchClass: 8, spelling: "G#" },
  { pitchClass: 8, spelling: "Ab" },
  { pitchClass: 9, spelling: "A" },
  { pitchClass: 10, spelling: "A#" },
  { pitchClass: 10, spelling: "Bb" },
  { pitchClass: 11, spelling: "B" }
];
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_PITCH_CLASSES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORD_DEGREE_STEPS = [0, 2, 4, 6];
const STRING_TUNING = [4, 9, 2, 7, 11, 4]; // E2, A2, D3, G3, B3, E4 (grave a aguda)
const STRING_NAMES = ["E", "A", "D", "G", "B", "E"];
const DIST_LABEL = { 1: "ST", 2: "T", 3: "T+ST" };
const INTERVAL_LABELS = {
  0: "R",
  1: "b2",
  2: "2",
  3: "b3",
  4: "3",
  5: "4",
  6: "b5",
  7: "5",
  8: "b6",
  9: "6",
  10: "b7",
  11: "7"
};

const SCALES = {
  harmonic_minor: {
    name: "Menor Armónica",
    intervals: [0, 2, 3, 5, 7, 8, 11],
    degrees: ["I", "II", "bIII", "IV", "V", "bVI", "VII"],
    triads: ["min", "dim", "aug", "min", "maj", "maj", "dim"],
    sevenths: ["mMaj7", "m7b5", "maj7#5", "m7", "7", "maj7", "dim7"]
  },
  major: {
    name: "Mayor (Jónico)",
    intervals: [0, 2, 4, 5, 7, 9, 11],
    degrees: ["I", "II", "III", "IV", "V", "VI", "VII"],
    triads: ["maj", "min", "min", "maj", "maj", "min", "dim"],
    sevenths: ["maj7", "m7", "m7", "maj7", "7", "m7", "m7b5"]
  },
  natural_minor: {
    name: "Menor (Eólico)",
    intervals: [0, 2, 3, 5, 7, 8, 10],
    degrees: ["I", "II", "bIII", "IV", "V", "bVI", "bVII"],
    triads: ["min", "dim", "maj", "min", "min", "maj", "maj"],
    sevenths: ["m7", "m7b5", "maj7", "m7", "m7", "maj7", "7"]
  },
  melodic_minor: {
    name: "Menor Melódica",
    intervals: [0, 2, 3, 5, 7, 9, 11],
    degrees: ["I", "II", "bIII", "IV", "V", "VI", "VII"],
    triads: ["min", "min", "aug", "maj", "maj", "dim", "dim"],
    sevenths: ["mMaj7", "m7", "maj7#5", "7", "7", "m7b5", "m7b5"]
  }
};

const CHORD_TYPES = {
  maj: { suffix: "", qualityName: "mayor", intervals: [0, 4, 7], formula: "1 - 3 - 5" },
  min: { suffix: "-", qualityName: "menor", intervals: [0, 3, 7], formula: "1 - b3 - 5" },
  dim: { suffix: "°", qualityName: "disminuido", intervals: [0, 3, 6], formula: "1 - b3 - b5" },
  aug: { suffix: "+", qualityName: "aumentado", intervals: [0, 4, 8], formula: "1 - 3 - #5" },
  maj7: { suffix: "Δ", qualityName: "séptima mayor", intervals: [0, 4, 7, 11], formula: "1 - 3 - 5 - 7" },
  m7: { suffix: "-7", qualityName: "menor séptima", intervals: [0, 3, 7, 10], formula: "1 - b3 - 5 - b7" },
  "7": { suffix: "7", qualityName: "séptima de dominante", intervals: [0, 4, 7, 10], formula: "1 - 3 - 5 - b7" },
  m7b5: { suffix: "ø7", qualityName: "semidisminuido", intervals: [0, 3, 6, 10], formula: "1 - b3 - b5 - b7" },
  mMaj7: { suffix: "-Δ", qualityName: "menor con séptima mayor", intervals: [0, 3, 7, 11], formula: "1 - b3 - 5 - 7" },
  "maj7#5": { suffix: "Δ+", qualityName: "aumentado con séptima mayor", intervals: [0, 4, 8, 11], formula: "1 - 3 - #5 - 7" },
  dim7: { suffix: "°7", qualityName: "disminuido con séptima disminuida", intervals: [0, 3, 6, 9], formula: "1 - b3 - b5 - 7°" }
};

// Cantidad de grados consecutivos por cuerda, de la 6.ª a la 1.ª.
const SCALE_PATTERN_LAYOUTS = {
  harmonic_minor: [
    [3, 3, 2, 3, 2, 4],
    [3, 2, 4, 3, 2, 3],
    [3, 2, 3, 2, 4, 3],
    [2, 4, 3, 2, 3, 3],
    [2, 3, 2, 4, 3, 2]
  ],
  natural_minor: [
    [3, 3, 2, 3, 3, 3],
    [3, 3, 3, 3, 2, 3],
    [3, 2, 3, 3, 3, 3],
    [3, 3, 3, 2, 3, 3],
    [2, 3, 3, 3, 3, 2]
  ],
  major: [
    [3, 3, 2, 3, 3, 3],
    [3, 3, 3, 3, 2, 3],
    [3, 2, 3, 3, 3, 3],
    [3, 3, 3, 2, 3, 3],
    [2, 3, 3, 3, 3, 2]
  ],
  melodic_minor: [
    [3, 2, 3, 3, 2, 4],
    [3, 2, 4, 2, 3, 3],
    [2, 3, 3, 2, 4, 2],
    [2, 4, 2, 3, 3, 2],
    [3, 3, 2, 4, 2, 3]
  ]
};

const SCALE_PATTERN_START_DEGREES = {
  harmonic_minor: [0, 1, 3, 4, 6],
  natural_minor: [0, 1, 3, 4, 6],
  major: [5, 6, 1, 2, 4],
  melodic_minor: [0, 1, 3, 4, 5]
};
const SCALE_PATTERN_OCTAVE_OFFSETS = [0, 0, -12, -12, -12];
const STRING_SEMITONE_OFFSETS = [0, 5, 10, 15, 19, 24];

function getScaleNotes(tonic, scaleKey) {
  const scale = SCALES[scaleKey];
  return scale.intervals.map((iv) => (tonic + iv) % 12);
}

function getTonicSpelling(tonic, spelling = "sharps") {
  return (spelling === "flats" ? FLAT_NOTES : NOTES)[tonic];
}

function spellPitchClass(pitchClass, letterIndex) {
  const letter = LETTERS[letterIndex % LETTERS.length];
  const difference = (pitchClass - NATURAL_PITCH_CLASSES[letter] + 12) % 12;
  const accidentalCount = difference > 6 ? difference - 12 : difference;
  const accidental = accidentalCount > 0
    ? "#".repeat(accidentalCount)
    : "b".repeat(-accidentalCount);
  return letter + accidental;
}

function getScaleNoteSpellings(tonic, scaleKey, tonicSpelling = getTonicSpelling(tonic)) {
  const scale = SCALES[scaleKey];
  const rootLetterIndex = LETTERS.indexOf(tonicSpelling[0]);
  return scale.intervals.map((interval, index) =>
    spellPitchClass((tonic + interval) % 12, rootLetterIndex + index)
  );
}

function formatNoteName(spelling, pitchClass) {
  const soundingName = NOTES[pitchClass];
  return spelling === soundingName ? spelling : `${spelling} (${soundingName})`;
}

function getSpanishNoteName(spelling) {
  const noteNames = { C: "Do", D: "Re", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
  const noteName = noteNames[spelling[0]];
  const accidental = spelling.slice(1);
  const accidentalNames = {
    "#": "sostenido",
    "##": "doble sostenido",
    b: "bemol",
    bb: "doble bemol"
  };
  const accidentalName =
    accidentalNames[accidental] ||
    [...accidental].map((sign) => (sign === "#" ? "sostenido" : "bemol")).join(" ");
  return [noteName, accidentalName].filter(Boolean).join(" ");
}

function getScaleBoxes(tonic, scaleKey) {
  const rootFret = (tonic - STRING_TUNING[0] + 12) % 12; // Tónica en 6ta cuerda
  const patternLayouts = SCALE_PATTERN_LAYOUTS[scaleKey];
  if (patternLayouts) {
    const scale = SCALES[scaleKey];
    return patternLayouts.map((stringNoteCounts, i) => {
      const fretSet = new Set();
      const degreePath = [];
      let degree = SCALE_PATTERN_START_DEGREES[scaleKey][i];
      const octaveOffset = SCALE_PATTERN_OCTAVE_OFFSETS[i];

      stringNoteCounts.forEach((noteCount, stringIndex) => {
        for (let noteIndex = 0; noteIndex < noteCount; noteIndex++) {
          degreePath.push(degree);
          const semitones = scale.intervals[degree % scale.intervals.length]
            + 12 * Math.floor(degree / scale.intervals.length)
            + octaveOffset;
          const fretOffset = semitones - STRING_SEMITONE_OFFSETS[stringIndex];

          let fret = rootFret + fretOffset;
          while (fret < 0) fret += 12;
          while (fret > 12) fret -= 12;
          fretSet.add(`${stringIndex}-${fret}`);
          degree++;
        }
      });
      return {
        index: i,
        label: `Patrón ${i + 1}`,
        sub: "",
        patternSet: fretSet,
        degreePath,
        notesPerString: stringNoteCounts
      };
    });
  }

  const offsets = [0, 2, 5, 7, 9];
  const boxes = [];
  for (let i = 0; i < offsets.length; i++) {
    let start = (rootFret + offsets[i]) % 12;
    if (start > 8) start = start - 12;
    const rawStart = start < 0 ? 0 : start;
    const rawEnd = Math.min(12, rawStart + 4);
    boxes.push({
      index: i,
      label: `Caja ${i + 1}`,
      sub: rawStart === 0 ? `0–${rawEnd}` : `${rawStart}–${rawEnd}`,
      start: rawStart,
      end: rawEnd
    });
  }
  boxes.sort((a, b) => a.start - b.start);
  return boxes.map((b, i) => ({ ...b, index: i, label: `Caja ${i + 1}` }));
}


function getChordInfo(tonic, scaleKey, selectedChord, tonicSpelling = getTonicSpelling(tonic)) {
  if (!selectedChord) return null;
  const scale = SCALES[scaleKey];
  const scaleNotes = getScaleNotes(tonic, scaleKey);
  const scaleSpellings = getScaleNoteSpellings(tonic, scaleKey, tonicSpelling);
  const idx = selectedChord.degreeIndex;
  const root = scaleNotes[idx];
  const rootName = scaleSpellings[idx];
  const typeKey =
    selectedChord.group === "triads"
      ? scale.triads[idx]
      : scale.sevenths[idx];
  const typeInfo = CHORD_TYPES[typeKey];
  const chordNotes = typeInfo.intervals.map((iv) => (root + iv) % 12);
  const rootLetterIndex = LETTERS.indexOf(rootName[0]);
  const noteSpellings = typeInfo.intervals.map((interval, index) =>
    spellPitchClass(
      (root + interval) % 12,
      rootLetterIndex + CHORD_DEGREE_STEPS[index]
    )
  );
  return {
    root,
    rootName,
    typeKey,
    name: rootName + typeInfo.suffix,
    nameInWords: `${getSpanishNoteName(rootName)} ${typeInfo.qualityName}`,
    degree: scale.degrees[idx],
    groupLabel: selectedChord.group === "triads" ? "Tríada" : "Cuatríada",
    formula: typeInfo.formula,
    intervalLabels: typeInfo.formula.split(" - "),
    notes: chordNotes,
    noteSpellings
  };
}

function getSeventhChordSuffix(intervals) {
  const third = intervals[1];
  const fifth = intervals[2] % 12;
  const seventh = intervals[3] % 12;

  if (third === 3 && fifth === 6 && seventh === 9) return "°7";
  if (third === 3 && fifth === 6) return "ø7";
  if (third === 3 && seventh === 11) return "-maj7";
  if (third === 3) return "-7";
  if (fifth === 8 && seventh === 11) return "maj7#5";
  if (seventh === 11) return "maj7";
  return "7";
}

function getJazzSeventhSuffix(suffix) {
  return {
    "maj7": "Δ",
    "-maj7": "-Δ",
    "maj7#5": "Δ+"
  }[suffix] || suffix;
}

function getDiatonicExtensionChords(
  tonic,
  scaleKey,
  extension,
  tonicSpelling = getTonicSpelling(tonic)
) {
  const extensionIndex = { 9: 4, 11: 5, 13: 6 }[extension];
  if (extensionIndex === undefined) {
    throw new Error(`Extensión de acorde no compatible: ${extension}`);
  }

  const scale = SCALES[scaleKey];
  const spellings = getScaleNoteSpellings(tonic, scaleKey, tonicSpelling);
  const extensionNumbers = [9, 11, 13];
  const naturalExtensionIntervals = [14, 17, 21];

  return scale.degrees.map((degree, degreeIndex) => {
    const rootInterval = scale.intervals[degreeIndex];
    const intervals = Array.from({ length: extensionIndex + 1 }, (_, toneIndex) => {
      const scaleDegree = degreeIndex + toneIndex * 2;
      const scaleIndex = scaleDegree % scale.intervals.length;
      const octave = Math.floor(scaleDegree / scale.intervals.length);
      return scale.intervals[scaleIndex] + octave * 12 - rootInterval;
    });
    const seventhSuffix = getSeventhChordSuffix(intervals);
    const naturalSuffix = {
      "°7": `°${extension}`,
      "ø7": `ø${extension}`,
      "-7": `-${extension}`,
      "-maj7": `-Δ${extension}`,
      "7": String(extension),
      "maj7": `Δ${extension}`,
      "maj7#5": `Δ${extension}+`
    }[seventhSuffix];

    const alterations = intervals.slice(4).map((interval, index) => ({
      number: extensionNumbers[index],
      amount: interval - naturalExtensionIntervals[index]
    }));
    const requestedAlteration = alterations.find(({ number }) => number === extension);
    const baseSuffix =
      requestedAlteration.amount === 0
        ? naturalSuffix
        : getJazzSeventhSuffix(seventhSuffix);
    const alteredSuffix = alterations
      .filter(({ amount }) => amount !== 0)
      .map(({ number, amount }) =>
        `${amount < 0 ? "b".repeat(-amount) : "#".repeat(amount)}${number}`
      )
      .join("");

    return {
      degree,
      isMinor: intervals[1] === 3,
      symbol: spellings[degreeIndex] + baseSuffix + alteredSuffix
    };
  });
}

// Generar voicings de guitarra a lo largo del mástil (0..12)

function generateGuitarVoicings(root, typeKey) {
  const typeInfo = CHORD_TYPES[typeKey];
  const targetSet = new Set(typeInfo.intervals.map((iv) => (root + iv) % 12));
  const results = [];
  const seen = new Set();

  const windows = [{ start: 0, end: 4 }];
  for (let s = 1; s <= 9; s++) {
    windows.push({ start: s, end: s + 3 });
  }

  for (const win of windows) {
    for (let bassStr = 0; bassStr <= 2; bassStr++) {
      const frets = [-1, -1, -1, -1, -1, -1];
      const usedNotes = new Set();

      let bassFret = -1;
      for (let f = win.start; f <= win.end; f++) {
        const n = (STRING_TUNING[bassStr] + f) % 12;
        if (n === root) {
          bassFret = f;
          break;
        }
      }
      if (bassFret === -1) continue;

      frets[bassStr] = bassFret;
      usedNotes.add(root);

      let valid = true;
      for (let s = bassStr + 1; s < 6; s++) {
        let bestFret = -1;
        let bestScore = -1;
        for (let f = win.start; f <= win.end; f++) {
          const n = (STRING_TUNING[s] + f) % 12;
          if (targetSet.has(n)) {
            const score = (usedNotes.has(n) ? 1 : 5) + (f === 0 ? 1 : 0);
            if (score > bestScore) {
              bestScore = score;
              bestFret = f;
            }
          }
        }
        if (bestFret !== -1) {
          frets[s] = bestFret;
          usedNotes.add((STRING_TUNING[s] + bestFret) % 12);
        } else {
          if (s < 5) {
            valid = false;
            break;
          }
        }
      }

      if (!valid || usedNotes.size < targetSet.size) continue;

      const activeFrets = frets.filter((f) => f > 0);
      const minF = activeFrets.length ? Math.min(...activeFrets) : 0;
      const maxF = activeFrets.length ? Math.max(...activeFrets) : 0;
      if (maxF - minF > 4) continue;

      const sig = frets.join(",");
      if (!seen.has(sig)) {
        seen.add(sig);
        const label =
          minF <= 1 && frets.includes(0)
            ? "Posición abierta"
            : `Traste ${minF}`;
        results.push({ frets, label, minF });
      }
    }
  }

  results.sort((a, b) => a.minF - b.minF);
  return results.slice(0, 8);
}

// Generar inversiones para piano

function generatePianoVoicings(chordNotes) {
  const names = ["Estado fundamental", "1.ª inversión", "2.ª inversión", "3.ª inversión"];
  const voicings = [];
  const base = 0;

  for (let inv = 0; inv < chordNotes.length; inv++) {
    const ordered = chordNotes.slice(inv).concat(chordNotes.slice(0, inv));
    const midis = [];
    let last = -1;
    for (const pc of ordered) {
      let m = base + pc;
      while (m <= last) m += 12;
      midis.push(m);
      last = m;
    }
    if (midis[midis.length - 1] > 23) {
      for (let i = 0; i < midis.length; i++) midis[i] -= 12;
    }
    voicings.push({ midis, label: names[inv] || `Inversión ${inv}` });
  }
  return voicings;
}


root.MusicTheory = Object.freeze({
  NOTES,
  STRING_TUNING,
  STRING_NAMES,
  DIST_LABEL,
  INTERVAL_LABELS,
  TONIC_OPTIONS,
  SCALES,
  CHORD_TYPES,
  getScaleNotes,
  getTonicSpelling,
  getScaleNoteSpellings,
  formatNoteName,
  getScaleBoxes,
  getChordInfo,
  getDiatonicExtensionChords,
  generateGuitarVoicings,
  generatePianoVoicings
});
})(globalThis);
