# Digital Orchestra - Arpeggio Player

A web application that plays a C Major arpeggio (C - E - G - C) at 120 BPM with various musical instruments.

## Features

- **Play C Major Arpeggio**: Plays the arpeggio at 120 BPM
- **Multiple Instruments**: Choose from 8 different instruments
  - **String Instruments**: Piano, Guitar, Violin, Cello
  - **Percussion Instruments**: Marimba, Xylophone, Vibraphone, Steel Drum
- **Modern UI**: Beautiful gradient design with smooth animations
- **Real-time Audio**: Uses Tone.js for high-quality web audio synthesis

## How to Use

1. Open `index.html` in a modern web browser (Chrome, Firefox, Safari, Edge)
2. Select an instrument from the dropdown menu
3. Click the "Play Arpeggio" button to start playing
4. Click the "Stop" button to stop the playback

## Technical Details

- **Arpeggio**: C4 - E4 - G4 - C5 (C Major scale)
- **Tempo**: 120 BPM (Beats Per Minute)
- **Note Duration**: Quarter notes (0.5 seconds per note)
- **Audio Library**: Tone.js v14.7.77 (loaded via CDN)

## Files

- `index.html` - Main HTML structure
- `style.css` - Styling and layout
- `script.js` - Audio logic and instrument configurations

## Browser Compatibility

Works best in modern browsers that support Web Audio API:
- Chrome/Edge (recommended)
- Firefox
- Safari

Note: Some browsers may require user interaction before playing audio (click anywhere on the page first).

