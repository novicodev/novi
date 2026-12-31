"""Composes and plays "Vals de papel", the song of the XV demos: an original piece, with no samples.

    python3 scripts/xv-muestras/vals.py vals.wav
    ffmpeg -i vals.wav -af loudnorm=I=-18:TP=-2 -ar 44100 -b:a 96k public/invitation-releases/xv-muestras/v1/vals-de-papel.mp3
"""
import sys
import wave

import numpy as np

RATE, BEAT = 44100, 60 / 104
NOTES = {name: i for i, name in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
CHORDS = {"D": ["D3", "A3", "D4", "F#4"], "G": ["G2", "B3", "D4", "G4"], "A": ["A2", "C#4", "E4", "A4"], "Bm": ["B2", "B3", "D4", "F#4"], "Em": ["E3", "B3", "E4", "G4"], "F#m": ["F#2", "A3", "C#4", "F#4"]}
BARS = [
    ("D", "A4 1 D5 1 F#5 1"), ("G", "G5 2 F#5 1"), ("D", "F#5 1.5 E5 .5 D5 1"), ("A", "E5 3"), ("Bm", "F#5 1 E5 1 D5 1"), ("Em", "B4 2 G5 1"), ("A", "F#5 1 E5 1 C#5 1"), ("D", "D5 3"),
    ("G", "B4 1 D5 1 G5 1"), ("D", "A5 2 F#5 1"), ("Em", "G5 1 F#5 1 E5 1"), ("Bm", "F#5 2 B4 1"), ("G", "B5 2 A5 1"), ("A", "G5 1 E5 1 C#5 1"), ("F#m", "A5 1.5 G5 .5 F#5 1"), ("A", "E5 3"),
    ("D", "A4 1 D5 1 F#5 1"), ("G", "B5 2 G5 1"), ("Bm", "F#5 1 D5 1 B4 1"), ("G", "G5 2 F#5 1"), ("Em", "E5 1 F#5 1 G5 1"), ("A", "A5 1 G5 1 E5 1"), ("D", "D5 3"), ("D", "F#5 1 A5 1 D6 1"),
]
total = int(len(BARS) * 3 * BEAT * RATE)
sound = np.zeros((total, 2))


def pitch(note):
    return 440 * 2 ** ((NOTES[note[:-1]] + 12 * (int(note[-1]) + 1) - 69) / 12)


def play(note, at, gain, partials, pan):
    """A plucked tine or string. Its tail goes around the end, so the loop has no seam."""
    f, length = pitch(note), int(3.2 * RATE)
    t = np.arange(length) / RATE
    tone = sum(level * np.exp(-t * decay) * np.sin(2 * np.pi * f * ratio * t) for ratio, level, decay in partials if f * ratio < 15000)
    tone *= np.minimum(1, t / 0.003) * np.minimum(1, (length - np.arange(length)) / 4000) * gain
    index = (int(at * BEAT * RATE) + np.arange(length)) % total
    sound[index, 0] += tone * np.cos(pan * np.pi / 2)
    sound[index, 1] += tone * np.sin(pan * np.pi / 2)


BOX = [(1, 1, 2.1), (2.0, 0.32, 3.2), (3.01, 0.16, 5), (5.4, 0.09, 9), (8.9, 0.03, 16)]
HARP = [(1, 1, 1.9), (2, 0.42, 2.8), (3, 0.2, 4), (4, 0.09, 6)]
beat, chance = 0.0, np.random.default_rng(15)
for bar, (chord, melody) in enumerate(BARS):
    low, *high = CHORDS[chord]
    play(low, beat, 0.3, HARP, 0.45)
    for i, note in enumerate(high[:2] * 2):
        play(note, beat + 1 + i / 2, 0.11 - 0.012 * i + chance.normal(0, 0.004), HARP, 0.35)
    words, at = melody.split(), beat
    for note, beats in zip(words[::2], words[1::2]):
        play(note, at + abs(chance.normal(0, 0.008)), 0.24 + (0.03 if at == beat else 0) + chance.normal(0, 0.012), BOX, 0.6)
        at += float(beats)
    beat += 3

# A small room, also around the end.
size = int(1.6 * RATE)
room = chance.normal(size=(size, 2)) * np.exp(-np.arange(size) / RATE * 4.5)[:, None]
room[: int(0.012 * RATE)] = 0
wet = np.fft.irfft(np.fft.rfft(sound, axis=0) * np.fft.rfft(np.concatenate([room, np.zeros((total - size, 2))]), axis=0), n=total, axis=0)
sound = sound / np.abs(sound).max() + 0.22 * wet / np.abs(wet).max()
sound *= 0.8 / np.abs(sound).max()

with wave.open(sys.argv[1], "wb") as out:
    out.setnchannels(2); out.setsampwidth(2); out.setframerate(RATE)
    out.writeframes((sound * 32767).astype("<i2").tobytes())
