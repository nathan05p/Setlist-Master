import { parseChord, formatChord, getDiatonicChords } from './src/lib/chordEngine'

console.log("Parse C#m7:", parseChord("C#m7"))
console.log("Parse D/F#:", parseChord("D/F#"))

const chord1 = parseChord("C#m7")
if (chord1) console.log("Format C#m7 + 2 steps (sharp key):", formatChord(chord1, 2, "E"))

const chord2 = parseChord("D/F#")
if (chord2) console.log("Format D/F# + 1 step (flat key):", formatChord(chord2, 1, "Eb"))
if (chord2) console.log("Format D/F# Nashville in D:", formatChord(chord2, 0, "D", "nashville"))

console.log("Diatonic G:", getDiatonicChords("G"))
console.log("Diatonic Am:", getDiatonicChords("Am"))
