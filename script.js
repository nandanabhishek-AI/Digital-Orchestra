// Wait for Tone.js to load
let isPlaying = false;
let currentSequence = null;
let audioContextStarted = false;
let currentPatternIndex = 0; // Current pattern index for the selected instrument
let metronomeEnabled = false;
let metronomeSequence = null;
let serverTimeOffset = 0; // Offset between client time and server time
let syncInterval = null;

// Master volume control
let masterVolume = new Tone.Volume(0).toDestination();

// Metronome will use a bell-like synth for sharp, loud clicks
function createMetronomeClick() {
    return new Tone.Synth({
        oscillator: { 
            type: 'sine',
            partials: [1, 0.5, 0.25, 0.125] // Rich harmonics for bell-like sound
        },
        envelope: {
            attack: 0.001, // Very sharp attack
            decay: 0.3,    // Quick decay
            sustain: 0,    // No sustain
            release: 0.2   // Short release
        },
        filter: {
            frequency: 3000, // Bright, sharp sound
            Q: 2
        },
        volume: 5 // Loud and clear (5 dB above normal)
    }).connect(masterVolume);
}

// Helper function to get current pattern from instrument
function getCurrentPattern(instrument, patternIndex = 0) {
    if (instrument.patterns && instrument.patterns.length > 0) {
        // New structure with multiple patterns
        const index = patternIndex % instrument.patterns.length;
        return instrument.patterns[index];
    } else if (instrument.arpeggio) {
        // Old structure with single pattern - generate variations
        return generatePatternVariations(instrument, patternIndex);
    }
    return null;
}

// Generate pattern variations for instruments with single pattern
function generatePatternVariations(instrument, variationIndex) {
    const baseArpeggio = instrument.arpeggio;
    const baseName = instrument.arpeggioName || 'Pattern';
    
    switch (variationIndex % 4) {
        case 0:
            // Original
            return {
                arpeggio: [...baseArpeggio],
                arpeggioName: baseName
            };
        case 1:
            // Reversed
            return {
                arpeggio: [...baseArpeggio].reverse(),
                arpeggioName: `${baseName} (Reversed)`
            };
        case 2:
            // Every other note (staggered)
            const staggered = [];
            for (let i = 0; i < baseArpeggio.length; i += 2) {
                staggered.push(baseArpeggio[i]);
            }
            for (let i = 1; i < baseArpeggio.length; i += 2) {
                staggered.push(baseArpeggio[i]);
            }
            return {
                arpeggio: staggered,
                arpeggioName: `${baseName} (Staggered)`
            };
        case 3:
            // Rotated (shifted)
            const rotated = [...baseArpeggio];
            for (let i = 0; i < 4; i++) {
                rotated.push(rotated.shift());
            }
            return {
                arpeggio: rotated,
                arpeggioName: `${baseName} (Rotated)`
            };
        default:
            return {
                arpeggio: [...baseArpeggio],
                arpeggioName: baseName
            };
    }
}

// Get number of available patterns for an instrument
function getPatternCount(instrument) {
    if (instrument.patterns && instrument.patterns.length > 0) {
        return instrument.patterns.length;
    }
    // For instruments with single pattern, we generate 4 variations
    return 4;
}

// Instrument configurations with unique complex arpeggios
const instruments = {
    // String Instruments
    piano: {
        type: 'string',
        patterns: [
            {
                arpeggio: ['D4', 'F#4', 'A4', 'C#5', 'E5', 'A4', 'F#4', 'D5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5', 'A4', 'F#4'],
                arpeggioName: 'D Major 9th Extended'
            },
            {
                arpeggio: ['D4', 'A4', 'F#4', 'D5', 'A4', 'F#4', 'D4', 'F#4', 'A4', 'D5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5'],
                arpeggioName: 'D Major Ascending'
            },
            {
                arpeggio: ['D5', 'A4', 'F#4', 'D4', 'F#4', 'A4', 'D5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5', 'A4', 'F#4', 'D4'],
                arpeggioName: 'D Major Descending'
            },
            {
                arpeggio: ['D4', 'F#4', 'A4', 'D5', 'F#4', 'A4', 'D5', 'F#5', 'A4', 'D5', 'F#5', 'A5', 'D5', 'F#5', 'A5', 'D6'],
                arpeggioName: 'D Major Broken'
            }
        ],
        synth: () => new Tone.Synth({
            oscillator: { 
                type: 'triangle',
                partials: [1, 0.5, 0.25, 0.125] // Rich harmonics for grand piano sound
            },
            envelope: {
                attack: 0.005,
                decay: 0.2,
                sustain: 0.95, // High sustain for grand piano
                release: 2.5 // Longer release for natural decay
            },
            filter: {
                frequency: 4000,
                Q: 1,
                type: 'lowpass'
            }
        })
    },
    guitar: {
        type: 'string',
        patterns: [
            {
                arpeggio: ['D3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'C#4', 'A3', 'F#3', 'D3', 'A3'],
                arpeggioName: 'D Major 7th Complex'
            },
            {
                arpeggio: ['D3', 'A3', 'F#3', 'D4', 'A3', 'F#4', 'D4', 'A4', 'F#4', 'D5', 'A4', 'F#4', 'D4', 'A3', 'F#3', 'D3'],
                arpeggioName: 'D Major Alternating'
            },
            {
                arpeggio: ['D3', 'F#3', 'A3', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'A3', 'F#3', 'D3', 'F#3', 'A3', 'D4'],
                arpeggioName: 'D Major Up Down'
            },
            {
                arpeggio: ['D3', 'C#4', 'A3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'C#5', 'D5', 'C#5', 'A4', 'F#4', 'D4', 'C#4'],
                arpeggioName: 'D Major 7th Wave'
            }
        ],
        synth: () => new Tone.Synth({
            oscillator: { type: 'sawtooth' },
            envelope: {
                attack: 0.01,
                decay: 0.4,
                sustain: 0.85, // Increased sustain
                release: 1.5 // Increased release
            },
            filter: {
                frequency: 2000,
                Q: 2
            }
        })
    },
    violin: {
        type: 'string',
        arpeggio: ['D4', 'F#4', 'A4', 'C#5', 'E5', 'B4', 'A4', 'D5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5', 'A4', 'F#4'],
        arpeggioName: 'D Major 9th Ascending',
        synth: () => new Tone.Synth({
            oscillator: { type: 'sine' },
            envelope: {
                attack: 0.1,
                decay: 0.2,
                sustain: 0.9, // Increased sustain
                release: 1.3 // Increased release
            },
            filter: {
                frequency: 3000,
                Q: 1
            }
        })
    },
    cello: {
        type: 'string',
        arpeggio: ['D3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'C#4', 'A3', 'F#3', 'D3', 'A3'],
        arpeggioName: 'D Major 7th Pattern',
        synth: () => new Tone.Synth({
            oscillator: { type: 'triangle' },
            envelope: {
                attack: 0.15,
                decay: 0.3,
                sustain: 0.9, // Increased sustain
                release: 1.5 // Increased release
            },
            filter: {
                frequency: 1500,
                Q: 1.5
            }
        })
    },
    // Orchestral String Instruments
    viola: {
        type: 'string',
        arpeggio: ['D3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'C#4', 'A3', 'F#3', 'D3', 'A3'],
        arpeggioName: 'D Major Orchestral',
        synth: () => new Tone.Synth({
            oscillator: { type: 'sine' },
            envelope: {
                attack: 0.2,
                decay: 0.3,
                sustain: 0.9, // Increased sustain
                release: 1.3 // Increased release
            },
            filter: {
                frequency: 2000,
                Q: 1.2
            }
        })
    },
    'double-bass': {
        type: 'string',
        arpeggio: ['D2', 'F#2', 'A2', 'C#3', 'D3', 'F#3', 'A3', 'D4', 'A3', 'F#3', 'D3', 'C#3', 'A2', 'F#2', 'D2', 'A2'],
        arpeggioName: 'D Major Deep',
        synth: () => new Tone.Synth({
            oscillator: { type: 'triangle' },
            envelope: {
                attack: 0.25,
                decay: 0.4,
                sustain: 0.85, // Increased sustain
                release: 1.5 // Increased release
            },
            filter: {
                frequency: 800,
                Q: 2
            }
        })
    },
    'string-ensemble': {
        type: 'string',
        arpeggio: ['D4', 'F#4', 'A4', 'C#5', 'E5', 'A4', 'F#4', 'D5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5', 'A4', 'F#4'],
        arpeggioName: 'String Ensemble Rich',
        synth: () => new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'sine' },
            envelope: {
                attack: 0.3,
                decay: 0.4,
                sustain: 0.9,
                release: 1.5
            },
            filter: {
                frequency: 2500,
                Q: 1
            }
        })
    },
    // Pad Instruments
    'warm-pad': {
        type: 'pad',
        arpeggio: ['D3', 'F#3', 'A3', 'C#4', 'E4', 'A3', 'F#3', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'A3', 'F#3'],
        arpeggioName: 'Warm Pad D Major',
        synth: () => new Tone.Synth({
            oscillator: { type: 'sine' },
            envelope: {
                attack: 1.0,
                decay: 0.5,
                sustain: 0.9,
                release: 2.0
            },
            filter: {
                frequency: 1200,
                Q: 1
            }
        })
    },
    'bright-pad': {
        type: 'pad',
        arpeggio: ['D3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'C#4', 'A3', 'F#3', 'D3', 'A3'],
        arpeggioName: 'Bright Pad D Major',
        synth: () => new Tone.Synth({
            oscillator: { type: 'sawtooth' },
            envelope: {
                attack: 0.8,
                decay: 0.4,
                sustain: 0.85,
                release: 1.8
            },
            filter: {
                frequency: 3000,
                Q: 0.8
            }
        })
    },
    'atmospheric-pad': {
        type: 'pad',
        arpeggio: ['D4', 'F#4', 'A4', 'C#5', 'E5', 'B4', 'A4', 'D5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5', 'A4', 'F#4'],
        arpeggioName: 'Atmospheric Pad D Major',
        synth: () => new Tone.Synth({
            oscillator: { type: 'triangle' },
            envelope: {
                attack: 1.5,
                decay: 0.6,
                sustain: 0.95,
                release: 2.5
            },
            filter: {
                frequency: 2000,
                Q: 0.5
            }
        })
    },
    'synth-pad': {
        type: 'pad',
        arpeggio: ['D3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'C#4', 'A3', 'F#3', 'D3', 'A3'],
        arpeggioName: 'Synth Pad D Major',
        synth: () => new Tone.Synth({
            oscillator: { type: 'sawtooth' },
            envelope: {
                attack: 1.2,
                decay: 0.5,
                sustain: 0.9,
                release: 2.2
            },
            filter: {
                frequency: 1800,
                Q: 1.2
            }
        })
    },
    // Melodic Percussion Instruments
    marimba: {
        type: 'percussion',
        arpeggio: ['D3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'C#4', 'A3', 'F#3', 'D3', 'A3'],
        arpeggioName: 'D Major 7th Extended',
        synth: () => new Tone.MetalSynth({
            frequency: 200,
            envelope: {
                attack: 0.001,
                decay: 0.4,
                release: 0.2
            },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
            octaves: 1.5
        })
    },
    xylophone: {
        type: 'percussion',
        arpeggio: ['D4', 'F#4', 'A4', 'C#5', 'D5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5', 'C#5', 'A4', 'F#4', 'D4', 'A4'],
        arpeggioName: 'D Major 7th Complex',
        synth: () => new Tone.MetalSynth({
            frequency: 300,
            envelope: {
                attack: 0.001,
                decay: 0.3,
                release: 0.1
            },
            harmonicity: 5.1,
            modulationIndex: 40,
            resonance: 5000,
            octaves: 2
        })
    },
    vibraphone: {
        type: 'percussion',
        arpeggio: ['D3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4', 'C#4', 'A3', 'F#3', 'D3', 'A3'],
        arpeggioName: 'D Major 9th Pattern',
        synth: () => new Tone.MetalSynth({
            frequency: 250,
            envelope: {
                attack: 0.001,
                decay: 0.5,
                release: 0.3
            },
            harmonicity: 5.1,
            modulationIndex: 35,
            resonance: 4500,
            octaves: 1.8
        })
    },
    'steel-drum': {
        type: 'percussion',
        arpeggio: ['D4', 'F#4', 'A4', 'C#5', 'D5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5', 'C#5', 'A4', 'F#4', 'D4', 'A4'],
        arpeggioName: 'D Major 7th Extended',
        synth: () => new Tone.MetalSynth({
            frequency: 150,
            envelope: {
                attack: 0.001,
                decay: 0.6,
                release: 0.4
            },
            harmonicity: 5.1,
            modulationIndex: 28,
            resonance: 3500,
            octaves: 1.2
        })
    },
    // Rock Drum Instruments
    'kick-drum': {
        type: 'drum',
        arpeggio: ['kick', 'rest', 'kick', 'rest', 'kick', 'rest', 'kick', 'snare', 'kick', 'rest', 'kick', 'rest', 'kick', 'rest', 'kick', 'snare'],
        arpeggioName: 'Rock Kick Pattern',
        synth: () => new Tone.MembraneSynth({
            pitchDecay: 0.05,
            octaves: 10,
            oscillator: { type: 'sine' },
            envelope: {
                attack: 0.001,
                decay: 0.4,
                sustain: 0.01,
                release: 1.4,
                attackCurve: 'exponential'
            }
        })
    },
    'snare-drum': {
        type: 'drum',
        arpeggio: ['rest', 'rest', 'rest', 'snare', 'rest', 'rest', 'rest', 'snare', 'rest', 'rest', 'snare', 'rest', 'rest', 'rest', 'snare', 'snare'],
        arpeggioName: 'Rock Snare Pattern',
        synth: () => new Tone.NoiseSynth({
            noise: { type: 'white' },
            envelope: {
                attack: 0.005,
                decay: 0.1,
                sustain: 0.3,
                release: 0.1
            },
            volume: -5
        })
    },
    'hi-hat': {
        type: 'drum',
        arpeggio: ['hihat', 'hihat', 'rest', 'hihat', 'hihat', 'hihat', 'rest', 'hihat', 'hihat', 'rest', 'hihat', 'hihat', 'rest', 'hihat', 'hihat', 'hihat'],
        arpeggioName: 'Rock Hi-Hat Pattern',
        synth: () => new Tone.NoiseSynth({
            noise: { type: 'white' },
            envelope: {
                attack: 0.001,
                decay: 0.05,
                sustain: 0.01,
                release: 0.05
            },
            volume: -10
        })
    },
    'crash-cymbal': {
        type: 'drum',
        arpeggio: ['crash', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'crash'],
        arpeggioName: 'Crash Accent Pattern',
        synth: () => new Tone.NoiseSynth({
            noise: { type: 'pink' },
            envelope: {
                attack: 0.001,
                decay: 0.5,
                sustain: 0.1,
                release: 1.5
            },
            volume: 0
        })
    },
    'ride-cymbal': {
        type: 'drum',
        arpeggio: ['ride', 'rest', 'ride', 'rest', 'ride', 'rest', 'ride', 'rest', 'ride', 'rest', 'ride', 'rest', 'ride', 'rest', 'ride', 'rest'],
        arpeggioName: 'Ride Cymbal Pattern',
        synth: () => new Tone.MetalSynth({
            frequency: 200,
            envelope: {
                attack: 0.001,
                decay: 0.3,
                release: 0.8
            },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
            octaves: 1.5,
            volume: -8
        })
    },
    'tom-tom': {
        type: 'drum',
        arpeggio: ['rest', 'rest', 'rest', 'rest', 'tom', 'rest', 'rest', 'rest', 'rest', 'rest', 'tom', 'rest', 'rest', 'rest', 'tom', 'rest'],
        arpeggioName: 'Tom Fill Pattern',
        synth: () => new Tone.MembraneSynth({
            pitchDecay: 0.1,
            octaves: 8,
            oscillator: { type: 'sine' },
            envelope: {
                attack: 0.001,
                decay: 0.3,
                sustain: 0.01,
                release: 0.8,
                attackCurve: 'exponential'
            },
            volume: -3
        })
    }
};

// Initialize Tone.js audio context (must be called on user interaction)
async function startAudioContext() {
    if (!audioContextStarted) {
        try {
            await Tone.start();
            audioContextStarted = true;
            console.log('Audio context started');
            // Start time synchronization
            startTimeSync();
        } catch (error) {
            console.error('Error starting audio context:', error);
        }
    }
}

// Synchronize time with server for cross-browser sync
async function syncWithServerTime() {
    try {
        // Get server time from a reliable time API
        const response = await fetch('https://worldtimeapi.org/api/timezone/UTC');
        const data = await response.json();
        const serverTime = new Date(data.utc_datetime).getTime();
        const clientTime = Date.now();
        serverTimeOffset = serverTime - clientTime;
        console.log('Time synchronized with server. Offset:', serverTimeOffset, 'ms');
        return serverTimeOffset;
    } catch (error) {
        console.warn('Could not sync with server time, using local time:', error);
        // Fallback: use local time (won't sync across browsers but will still work)
        serverTimeOffset = 0;
        return 0;
    }
}

// Get synchronized time (server time)
function getSyncedTime() {
    return Date.now() + serverTimeOffset;
}

// Calculate the next beat boundary time for synchronization
async function getNextBeatBoundary() {
    // Ensure time is synchronized
    await syncWithServerTime();
    
    // Calculate when to start based on synchronized time
    // Align to the next beat boundary (every 0.5 seconds at 120 BPM)
    const beatInterval = 60 / 120; // 0.5 seconds per beat
    const syncedTime = getSyncedTime();
    const timeSinceEpoch = syncedTime / 1000; // Convert to seconds
    const nextBeatTime = Math.ceil(timeSinceEpoch / beatInterval) * beatInterval;
    const delayUntilNextBeat = (nextBeatTime - timeSinceEpoch) * 1000; // Convert back to ms
    
    // Return both the delay and the Tone.js start time
    return {
        delayMs: delayUntilNextBeat,
        startTime: Tone.now() + (delayUntilNextBeat / 1000)
    };
}

// Start periodic time synchronization
function startTimeSync() {
    // Sync immediately
    syncWithServerTime();
    
    // Sync every 30 seconds to account for clock drift
    if (syncInterval) {
        clearInterval(syncInterval);
    }
    syncInterval = setInterval(() => {
        syncWithServerTime();
    }, 30000);
}

// Play arpeggio at 120 BPM
async function playArpeggio(instrumentName, changeWhilePlaying = false) {
    // If already playing and not changing, return
    if (isPlaying && !changeWhilePlaying) {
        return;
    }

    // Start audio context on user interaction (required by browsers)
    await startAudioContext();

    // If changing while playing, stop current sequence first
    if (isPlaying && changeWhilePlaying && currentSequence) {
        try {
            currentSequence.sequence.stop();
            currentSequence.sequence.dispose();
            if (currentSequence.chorus) {
                currentSequence.chorus.dispose();
            }
            if (currentSequence.synth) {
                currentSequence.synth.dispose();
            }
        } catch (error) {
            console.error('Error stopping previous sequence:', error);
        }
    }

    if (!changeWhilePlaying) {
        isPlaying = true;
    }

    const playBtn = document.getElementById('playBtn');
    const stopBtn = document.getElementById('stopBtn');
    
    if (!changeWhilePlaying) {
        playBtn.disabled = true;
        stopBtn.disabled = false;
    }

    const instrument = instruments[instrumentName];
    if (!instrument) {
        console.error('Instrument not found:', instrumentName);
        if (!changeWhilePlaying) {
            isPlaying = false;
            playBtn.disabled = false;
            stopBtn.disabled = true;
        }
        return;
    }

    const synth = instrument.synth();
    // Only set volume to 0 if not already set (drums have their own volume settings)
    if (instrument.type !== 'drum' || synth.volume.value === -Infinity) {
        synth.volume.value = 0; // Set volume (0 dB = full volume, negative = quieter)
    }

    // Add chorus effect for all melodic instruments (not drums)
    let chorus = null;
    if (instrument.type !== 'drum') {
        // Enhanced chorus for piano, standard for others
        const isPiano = instrumentName === 'piano';
        chorus = new Tone.Chorus({
            frequency: isPiano ? 2.0 : 1.5, // Slightly faster for piano
            delayTime: isPiano ? 4.5 : 3.5, // Longer delay for piano
            depth: isPiano ? 0.8 : 0.7, // Deeper chorus for piano
            wet: isPiano ? 0.4 : 0.3 // More wet signal for piano
        }).connect(masterVolume).start();
        
        // Connect synth through chorus to master volume
        synth.connect(chorus);
    } else {
        // Connect drums directly to master volume
        synth.connect(masterVolume);
    }

    // Get the current pattern for this instrument
    const pattern = getCurrentPattern(instrument, currentPatternIndex);
    if (!pattern) {
        console.error('No pattern found for instrument:', instrumentName);
        return;
    }
    
    const arpeggioNotes = pattern.arpeggio;
    const arpeggioName = pattern.arpeggioName;
    
    // Update UI to show current arpeggio
    updateArpeggioDisplay(arpeggioName, arpeggioNotes);

    // Set BPM to 120
    Tone.Transport.bpm.value = 120;
    
    // Use 16th notes for more complex patterns (faster, more detailed)
    const noteDuration = '16n';

    // Create a sequence that loops through the arpeggio
    const sequence = new Tone.Sequence((time, note) => {
        try {
            if (instrument.type === 'drum') {
                // Handle drum patterns
                if (note === 'rest') {
                    // Do nothing for rests
                    return;
                }
                
                // Play drum sounds based on pattern
                if (note === 'kick') {
                    // Kick drum uses MembraneSynth with low note
                    synth.triggerAttackRelease('C2', '8n', time);
                } else if (note === 'snare') {
                    // Snare uses NoiseSynth - only duration parameter
                    synth.triggerAttackRelease('8n', time);
                } else if (note === 'hihat') {
                    // Hi-hat uses NoiseSynth - only duration parameter
                    synth.triggerAttackRelease('8n', time);
                } else if (note === 'crash') {
                    // Crash uses NoiseSynth - only duration parameter
                    synth.triggerAttackRelease('8n', time);
                } else if (note === 'ride') {
                    // Ride uses MetalSynth with a note
                    synth.triggerAttackRelease('C5', '8n', time);
                } else if (note === 'tom') {
                    // Tom uses MembraneSynth with mid note
                    synth.triggerAttackRelease('C3', '8n', time);
                }
            } else {
                // Handle melodic instruments
                synth.triggerAttackRelease(note, noteDuration, time);
            }
            console.log(`Playing: ${note} at time: ${time}`);
        } catch (error) {
            console.error('Error playing note:', note, error);
        }
    }, arpeggioNotes, '16n');
    
    // Set sequence to loop
    sequence.loop = true;

    // Test audio with a quick sound first to verify audio works
    try {
        if (instrument.type === 'drum') {
            // Test with appropriate drum sound
            if (instrumentName.includes('kick') || instrumentName.includes('tom')) {
                synth.triggerAttackRelease('C2', '8n', Tone.now());
            } else if (instrumentName.includes('snare') || instrumentName.includes('hi-hat') || instrumentName.includes('crash')) {
                // NoiseSynth only takes duration
                synth.triggerAttackRelease('8n', Tone.now());
            } else {
                // Ride uses MetalSynth
                synth.triggerAttackRelease('C5', '8n', Tone.now());
            }
        } else {
            synth.triggerAttackRelease('C4', '8n', Tone.now());
        }
        console.log('Test sound played successfully');
    } catch (error) {
        console.error('Test sound failed:', error);
    }
    
    // Get the next beat boundary for synchronization
    const beatBoundary = await getNextBeatBoundary();
    
    // Handle Transport start/restart
    if (changeWhilePlaying) {
        // If changing while playing, align to the next beat boundary
        // Transport is already running
        sequence.start(beatBoundary.startTime);
        console.log(`New sequence started at beat boundary (in ${beatBoundary.delayMs.toFixed(0)}ms)`);
        
        // Ensure Transport is running
        if (Tone.Transport.state !== 'started') {
            Tone.Transport.start();
        }
    } else {
        // If starting fresh, reset Transport
        if (Tone.Transport.state === 'started') {
            Tone.Transport.stop();
        }
        Tone.Transport.cancel();
        
        // Start Transport first
        Tone.Transport.start();
        
        // Start the sequence at the next beat boundary to sync with metronome
        sequence.start(beatBoundary.startTime);
        console.log(`Sequence started at beat boundary (in ${beatBoundary.delayMs.toFixed(0)}ms)`);
    }
    
    // If metronome is enabled, make sure it's running with the arpeggio
    if (metronomeEnabled) {
        if (!metronomeSequence) {
            await startMetronome();
        } else {
            // Metronome is already running, just ensure Transport is started
            if (Tone.Transport.state !== 'started') {
                Tone.Transport.start();
            }
        }
    }
    
    console.log(`Playing arpeggio with ${instrumentName}`);
    console.log('Transport state:', Tone.Transport.state);
    console.log('Sequence state:', sequence.state);
    
    // Store reference to stop it later
    currentSequence = { 
        synth, 
        sequence,
        chorus,
        instrumentName,
        stop: () => {
            isPlaying = false;
            try {
                sequence.stop();
                sequence.dispose();
                // Don't stop Transport if metronome is still running
                if (!metronomeEnabled) {
                    Tone.Transport.stop();
                    Tone.Transport.cancel();
                }
                if (chorus) {
                    chorus.dispose();
                }
                synth.dispose();
            } catch (error) {
                console.error('Error stopping sequence:', error);
            }
            playBtn.disabled = false;
            stopBtn.disabled = true;
        }
    };
}

function stopArpeggio() {
    if (currentSequence) {
        currentSequence.stop();
        currentSequence = null;
    }
    // Don't stop metronome - let it continue if enabled
    // Only stop Transport if metronome is also not running
    if (!metronomeEnabled && Tone.Transport.state === 'started') {
        Tone.Transport.stop();
        Tone.Transport.cancel();
    }
}

// Start metronome with synchronization
async function startMetronome() {
    if (metronomeSequence) {
        return; // Already running
    }
    
    // Set BPM to 120
    Tone.Transport.bpm.value = 120;
    
    // Get the next beat boundary for synchronization
    const beatBoundary = await getNextBeatBoundary();
    
    console.log(`Syncing metronome. Starting in ${beatBoundary.delayMs.toFixed(0)}ms`);
    
    // Create metronome click synth
    const metronomeClick = createMetronomeClick();
    
    // Create metronome sequence - click on every quarter note
    metronomeSequence = new Tone.Sequence((time) => {
        // Play sharp bell-like click at G6 (high frequency for sharp sound)
        metronomeClick.triggerAttackRelease('G6', '16n', time);
    }, [0, 1, 2, 3], '4n'); // 4 clicks per measure (quarter notes)
    
    metronomeSequence.loop = true;
    
    // Start Transport if not already started
    if (Tone.Transport.state !== 'started') {
        Tone.Transport.start();
    }
    
    // Schedule the sequence to start at the next beat boundary
    metronomeSequence.start(beatBoundary.startTime);
    
    // Store the click synth for cleanup
    metronomeSequence.clickSynth = metronomeClick;
    metronomeSequence.startTime = beatBoundary.startTime;
    
    metronomeEnabled = true;
    updateMetronomeUI();
    console.log('Metronome started (synchronized)');
}

// Stop metronome
function stopMetronome() {
    if (metronomeSequence) {
        metronomeSequence.stop();
        // Dispose of the click synth if it exists
        if (metronomeSequence.clickSynth) {
            metronomeSequence.clickSynth.dispose();
        }
        metronomeSequence.dispose();
        metronomeSequence = null;
    }
    
    // Only stop Transport if nothing else is playing
    if (!isPlaying && Tone.Transport.state === 'started') {
        Tone.Transport.stop();
        Tone.Transport.cancel();
    }
    
    metronomeEnabled = false;
    updateMetronomeUI();
    console.log('Metronome stopped');
}

// Toggle metronome
async function toggleMetronome() {
    if (metronomeEnabled) {
        stopMetronome();
    } else {
        await startMetronome();
    }
}

// Update metronome UI
function updateMetronomeUI() {
    const metronomeBtn = document.getElementById('metronomeBtn');
    const metronomeText = document.getElementById('metronomeText');
    
    if (metronomeBtn && metronomeText) {
        if (metronomeEnabled) {
            metronomeBtn.classList.add('active');
            metronomeText.textContent = 'Metronome: ON';
        } else {
            metronomeBtn.classList.remove('active');
            metronomeText.textContent = 'Metronome: OFF';
        }
    }
}

// Update the display to show current arpeggio
function updateArpeggioDisplay(arpeggioName, arpeggioNotes) {
    const arpeggioNameEl = document.getElementById('arpeggioName');
    const arpeggioNotesEl = document.getElementById('arpeggioNotes');
    
    if (arpeggioNameEl && arpeggioNotesEl) {
        // For drums, show pattern differently
        if (arpeggioNotes[0] === 'kick' || arpeggioNotes[0] === 'rest' || arpeggioNotes[0] === 'snare') {
            const patternString = arpeggioNotes.join(' • ');
            arpeggioNameEl.innerHTML = `<strong>Pattern: ${arpeggioName}</strong>`;
            arpeggioNotesEl.textContent = `Rhythm: ${patternString}`;
        } else {
            const notesString = arpeggioNotes.join(' - ');
            arpeggioNameEl.innerHTML = `<strong>Arpeggio: ${arpeggioName}</strong>`;
            arpeggioNotesEl.textContent = `Notes: ${notesString}`;
        }
    }
}

// Update master volume based on slider value
function updateVolume(value) {
    // Convert 0-100 to decibels (-60 to 0)
    // 0% = -60dB (silent), 100% = 0dB (full volume)
    const db = (value / 100) * 60 - 60;
    masterVolume.volume.value = db;
    
    // Update display
    const volumeValueEl = document.getElementById('volumeValue');
    if (volumeValueEl) {
        volumeValueEl.textContent = `${value}%`;
    }
}

// Update pattern selector buttons based on current instrument
function updatePatternSelector(instrument) {
    const patternButtonsContainer = document.getElementById('patternButtons');
    if (!patternButtonsContainer || !instrument) return;
    
    const patternCount = getPatternCount(instrument);
    patternButtonsContainer.innerHTML = '';
    
    for (let i = 0; i < patternCount; i++) {
        const pattern = getCurrentPattern(instrument, i);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pattern-button';
        button.dataset.patternIndex = i;
        button.textContent = pattern ? pattern.arpeggioName : `Pattern ${i + 1}`;
        
        // Mark active button
        if (i === currentPatternIndex) {
            button.classList.add('active');
        }
        
        // Add click handler
        button.addEventListener('click', async () => {
            // Remove active class from all buttons
            patternButtonsContainer.querySelectorAll('.pattern-button').forEach(btn => {
                btn.classList.remove('active');
            });
            
            // Add active class to clicked button
            button.classList.add('active');
            
            // Update pattern
            currentPatternIndex = i;
            const selectedInstrument = document.getElementById('instrument').value;
            const currentInstrument = instruments[selectedInstrument];
            
            if (currentInstrument) {
                const selectedPattern = getCurrentPattern(currentInstrument, currentPatternIndex);
                if (selectedPattern) {
                    updateArpeggioDisplay(selectedPattern.arpeggioName, selectedPattern.arpeggio);
                    
                    // If currently playing, change the pattern while playing
                    if (isPlaying && currentSequence) {
                        console.log('Changing pattern while playing...');
                        await playArpeggio(selectedInstrument, true);
                    }
                }
            }
        });
        
        patternButtonsContainer.appendChild(button);
    }
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
    const playBtn = document.getElementById('playBtn');
    const stopBtn = document.getElementById('stopBtn');
    const instrumentSelect = document.getElementById('instrument');
    const volumeSlider = document.getElementById('volumeSlider');
    
    // Initialize volume
    if (volumeSlider) {
        updateVolume(parseInt(volumeSlider.value));
        
        // Update volume when slider changes
        volumeSlider.addEventListener('input', (e) => {
            updateVolume(parseInt(e.target.value));
        });
    }
    
    // Update pattern selector when instrument changes
    instrumentSelect.addEventListener('change', async () => {
        const selectedInstrument = instrumentSelect.value;
        const instrument = instruments[selectedInstrument];
        if (instrument) {
            currentPatternIndex = 0; // Reset to first pattern
            updatePatternSelector(instrument);
            
            const pattern = getCurrentPattern(instrument, currentPatternIndex);
            if (pattern) {
                updateArpeggioDisplay(pattern.arpeggioName, pattern.arpeggio);
            }
            
            // If currently playing, change the arpeggio while playing
            if (isPlaying && currentSequence) {
                console.log('Changing arpeggio while playing...');
                await playArpeggio(selectedInstrument, true);
            }
        }
    });
    
    // Initialize display with first instrument
    const firstInstrument = instruments[instrumentSelect.value];
    if (firstInstrument) {
        updatePatternSelector(firstInstrument);
        const pattern = getCurrentPattern(firstInstrument, currentPatternIndex);
        if (pattern) {
            updateArpeggioDisplay(pattern.arpeggioName, pattern.arpeggio);
        }
    }
    
    playBtn.addEventListener('click', async () => {
        const selectedInstrument = instrumentSelect.value;
        await playArpeggio(selectedInstrument);
    });
    
    stopBtn.addEventListener('click', () => {
        stopArpeggio();
    });
    
    // Metronome toggle
    const metronomeBtn = document.getElementById('metronomeBtn');
    if (metronomeBtn) {
        metronomeBtn.addEventListener('click', async () => {
            await startAudioContext();
            toggleMetronome();
        });
    }
    
    // Also try to start audio context on any click (for browser compatibility)
    document.addEventListener('click', startAudioContext, { once: true });
});

