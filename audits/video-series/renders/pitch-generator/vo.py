"""Pitch animatic audio.

  python vo.py synth            -> vo-<lang>/sNN.wav + timing.json (scene durations fitted to the voice)
  python vo.py bed              -> bed-<lang>.wav (ambient pad, one chord per scene, lift on the reveal)
  python vo.py mix <lang>       -> vo-<lang>.m4a (voice over bed, for the animatic page)
  python vo.py mux <lang> <video.mp4> <out.mp4>
  python vo.py social            -> timing-social.json + bed-social-<lang>.wav (9:16 cut, reuses the voice clips)
  python vo.py muxsocial <lang> <video.mp4> <out.mp4>
"""
import asyncio, contextlib, json, math, os, struct, subprocess, sys, wave

import edge_tts
import imageio_ffmpeg

HERE = os.path.dirname(os.path.abspath(__file__))
FF = imageio_ffmpeg.get_ffmpeg_exe()
VOICES = {'en': 'en-US-AndrewNeural', 'ar': 'ar-SA-HamedNeural'}
RATES = {'en': '+5%', 'ar': '+28%'}   # tuned so both cuts land near 90 s with the trimmed script
LEAD, LEAD_FIRST, TAIL = 0.3, 0.8, 0.5
TARGET = 90.0                          # a cut that comes in short spends the slack as holds:
HOLDS = {3: 0.3, 7: 0.3, 11: 0.4}      # on the reveal, the market numbers and the closing card
SCENES = json.load(open(os.path.join(HERE, 'scenes.json'), encoding='utf-8'))


def p(*a):
    return os.path.join(HERE, *a)


def wav_dur(path):
    with contextlib.closing(wave.open(path, 'rb')) as w:
        return w.getnframes() / w.getframerate()


def ff(*args):
    subprocess.run([FF, '-y', '-loglevel', 'error', *args], check=True)


async def synth(langs=('en', 'ar')):
    timing = json.load(open(p('timing.json'))) if os.path.exists(p('timing.json')) else {}   # other language kept as-is
    for li, lang in enumerate(('en', 'ar')):
        if lang not in langs:
            continue
        os.makedirs(p(f'vo-{lang}'), exist_ok=True)
        durs, starts, vo = [], [], []
        t = 0.0
        for i, sc in enumerate(SCENES['scenes']):
            mp3, wv = p(f'vo-{lang}', f's{i:02d}.mp3'), p(f'vo-{lang}', f's{i:02d}.wav')
            for attempt in range(6):                     # the TTS endpoint drops connections on slow links
                try:
                    await edge_tts.Communicate(sc['vo'][li], voice=VOICES[lang], rate=RATES[lang]).save(mp3)
                    break
                except Exception as e:
                    if attempt == 5:
                        raise
                    print(f'  retry {attempt + 1} ({type(e).__name__})')
                    await asyncio.sleep(3 * (attempt + 1))
            ff('-i', mp3, '-ar', '44100', '-ac', '2', wv)
            d = wav_dur(wv)
            lead = LEAD_FIRST if i == 0 else LEAD
            dur = round(max(SCENES['base'][i], lead + d + TAIL), 2)
            starts.append(round(t, 2)); durs.append(dur); vo.append(round(d, 2))
            print(f'[{lang}] scene {i + 1:2d}: voice {d:5.2f}s -> scene {dur:5.2f}s')
            t += dur
        if t < TARGET:
            slack = TARGET - t
            for j, w in HOLDS.items():
                durs[j] = round(durs[j] + slack * w, 2)
            starts = [round(sum(durs[:j]), 2) for j in range(len(durs))]
            t = sum(durs)
            print(f'[{lang}] +{slack:.2f}s of holds on scenes {[j + 1 for j in HOLDS]}')
        timing[lang] = dict(durs=durs, starts=starts, vo=vo, lead=LEAD, leadFirst=LEAD_FIRST, total=round(t, 2))
        print(f'[{lang}] total {t:.2f}s')
    json.dump(timing, open(p('timing.json'), 'w'), indent=1)


def bed(lang, tm=None, idx=None, dest=None):
    """Quiet pad: tense/sparse minor chords for the problem, lift to major on the reveal, warm resolve."""
    tm = tm or json.load(open(p('timing.json')))[lang]
    idx = idx or list(range(len(tm['durs'])))
    SR = 22050
    total = tm['total']
    n = int(SR * total)
    A2, C3, D3, E3, F3, G3, A3, B3, C4, D4, E4 = 110.0, 130.81, 146.83, 164.81, 174.61, 196.0, 220.0, 246.94, 261.63, 293.66, 329.63
    chords = [[A2, C3, E3], [A2, C3, E3], [F3 / 2, A2, C3], [C3, E3, G3], [C3, E3, G3], [F3 / 2, A2, C3],
              [A2, C3, E3], [F3 / 2, A2, C3], [G3 / 2, B3 / 2, D3], [C3, E3, G3], [F3 / 2, A2, C3], [C3, E3, G3]]
    buf = [0.0] * n
    for pos, si in enumerate(idx):
        chord = chords[si]
        t0, seg = tm['starts'][pos], tm['durs'][pos]
        bright = 0.0 if si < 3 else 0.28
        i0, i1 = int(t0 * SR), min(int((t0 + seg + 2.0) * SR), n)
        for freq, amp in zip(chord + [chord[0] / 2], [0.3, 0.25, 0.22, 0.2]):
            w1 = 2 * math.pi * freq / SR
            w2 = 2 * w1
            for i in range(i0, i1):
                tt = (i - i0) / SR
                env = min(tt / 1.6, 1.0) * min(((i1 - i) / SR) / 2.0, 1.0)
                buf[i] += amp * env * (math.sin(w1 * i) + bright * math.sin(w2 * i))
    out = bytearray()
    for i in range(n):
        t = i / SR
        m = 0.11 * (1 + 0.08 * math.sin(2 * math.pi * 0.25 * t))
        m *= min(t / 2.0, 1.0) * min(max(total - t, 0) / 3.0, 1.0)
        v = int(max(-0.95, min(0.95, buf[i] * m)) * 32767)
        out += struct.pack('<hh', v, v)
    dest = dest or p(f'bed-{lang}.wav')
    raw = dest[:-4] + '-raw.wav'
    with wave.open(raw, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(bytes(out))
    ff('-i', raw, '-ar', '44100', dest)
    os.remove(raw)
    print('bed ->', dest)


def mix(lang, out, tm=None, idx=None, bedf=None):
    tm = tm or json.load(open(p('timing.json')))[lang]
    idx = idx or list(range(len(tm['durs'])))
    inputs = ['-i', bedf or p(f'bed-{lang}.wav')]
    parts, labels = ['[0:a]volume=0.55[bed]'], ['[bed]']
    for i, t0 in enumerate(tm['starts']):
        ms = int((t0 + (tm['leadFirst'] if i == 0 else tm['lead'])) * 1000)
        inputs += ['-i', p(f'vo-{lang}', f's{idx[i]:02d}.wav')]
        parts.append(f'[{i + 1}:a]adelay={ms}|{ms}[v{i}]')
        labels.append(f'[v{i}]')
    parts.append(''.join(labels) + f'amix=inputs={len(labels)}:duration=first:normalize=0,alimiter=limit=0.95[out]')
    ff(*inputs, '-filter_complex', ';'.join(parts), '-map', '[out]', '-c:a', 'aac', '-b:a', '128k', out)
    print('mix ->', out)


SOCIAL_CUT = [0, 2, 3, 4, 6, 7, 11]      # hook, why now, reveal, workflow, SAHEL, market, close — no ask, no moat claim
SOCIAL_MIN, SOCIAL_END_HOLD = 5.0, 1.2


def social():
    full = json.load(open(p('timing.json')))
    out = {'cut': SOCIAL_CUT, 'timing': {}}
    for lang, tm in full.items():
        durs, vo = [], []
        for j, i in enumerate(SOCIAL_CUT):
            lead = LEAD_FIRST if j == 0 else LEAD
            durs.append(round(max(SOCIAL_MIN, lead + tm['vo'][i] + TAIL), 2)); vo.append(tm['vo'][i])
        durs[-1] = round(durs[-1] + SOCIAL_END_HOLD, 2)
        starts = [round(sum(durs[:j]), 2) for j in range(len(durs))]
        out['timing'][lang] = dict(durs=durs, starts=starts, vo=vo, lead=LEAD, leadFirst=LEAD_FIRST, total=round(sum(durs), 2))
        bed(lang, out['timing'][lang], SOCIAL_CUT, p(f'bed-social-{lang}.wav'))
        print(f'[{lang}] social cut {sum(durs):.2f}s')
    json.dump(out, open(p('timing-social.json'), 'w'), indent=1)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'synth':
        asyncio.run(synth(tuple(sys.argv[2:]) or ('en', 'ar')))
    elif cmd == 'wav':                           # rebuild the voice WAVs from the committed mp3s, no TTS call
        for lang in sys.argv[2:] or ['en', 'ar']:
            for i in range(len(SCENES['scenes'])):
                ff('-i', p(f'vo-{lang}', f's{i:02d}.mp3'), '-ar', '44100', '-ac', '2', p(f'vo-{lang}', f's{i:02d}.wav'))
        print('wav -> vo-*/sNN.wav')
    elif cmd == 'bed':
        for lang in sys.argv[2:] or ['en', 'ar']:
            bed(lang)
    elif cmd == 'mix':
        mix(sys.argv[2], p(f'vo-{sys.argv[2]}.m4a'))
    elif cmd == 'social':
        social()
    elif cmd == 'muxsocial':
        lang, video, outf = sys.argv[2:5]
        sm = json.load(open(p('timing-social.json')))
        tmp = p(f'_mix-{os.getpid()}-social-{lang}.m4a')
        mix(lang, tmp, sm['timing'][lang], sm['cut'], p(f'bed-social-{lang}.wav'))
        ff('-i', video, '-i', tmp, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', outf)
        os.remove(tmp)
        print('mux ->', outf)
    elif cmd == 'mux':
        lang, video, out = sys.argv[2:5]
        tmp = p(f'_mix-{os.getpid()}-{lang}.m4a')   # unique per process: parallel renders must not share a mix file
        mix(lang, tmp)
        ff('-i', video, '-i', tmp, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', out)
        os.remove(tmp)
        print('mux ->', out)
