"""Workshop training film audio.

  python vo.py synth [en|ar]      -> vo-<lang>/sNN-pJ.wav + timing.json (every point fitted to its voice)
  python vo.py bed [en|ar]        -> bed-<lang>.wav (quiet warm pad under the whole film)
  python vo.py mux <lang> <video.mp4> <out.mp4>   -> voice + bed muxed onto the silent picture
"""
import asyncio, contextlib, json, math, os, struct, subprocess, sys, wave

import edge_tts
import imageio_ffmpeg

HERE = os.path.dirname(os.path.abspath(__file__))
FF = imageio_ffmpeg.get_ffmpeg_exe()
VOICES = {'en': 'en-US-AndrewNeural', 'ar': 'ar-SA-HamedNeural'}
RATES = {'en': '-4%', 'ar': '+6%'}          # a teaching pace: slower than the pitch
HEAD = {'intro': 1.4, 'shot': 1.6, 'outro': 1.2}   # time for the step card before the first line
GAP, TAIL = 0.55, 1.0                       # pause after each line; extra hold at the end of a scene
SCENES = json.load(open(os.path.join(HERE, 'scenes.json'), encoding='utf-8'))


def p(*a):
    return os.path.join(HERE, *a)


def wav_dur(path):
    with contextlib.closing(wave.open(path, 'rb')) as w:
        return w.getnframes() / w.getframerate()


def ff(*args):
    subprocess.run([FF, '-y', '-loglevel', 'error', *args], check=True)


async def say(text, voice, rate, mp3):
    for attempt in range(6):                      # the TTS endpoint drops connections on slow links
        try:
            await edge_tts.Communicate(text, voice=voice, rate=rate).save(mp3)
            return
        except Exception as e:
            if attempt == 5:
                raise
            print(f'  retry {attempt + 1} ({type(e).__name__})')
            await asyncio.sleep(3 * (attempt + 1))


async def synth(langs):
    timing = json.load(open(p('timing.json'))) if os.path.exists(p('timing.json')) else {}
    for lang in langs:
        li = 0 if lang == 'en' else 1
        os.makedirs(p(f'vo-{lang}'), exist_ok=True)
        t, scenes = 0.0, []
        for si, sc in enumerate(SCENES['scenes']):
            s0, pts = t, []
            t += HEAD[sc['kind']]
            for pj, pt in enumerate(sc['points']):
                base = p(f'vo-{lang}', f's{si:02d}-p{pj}')
                if not os.path.exists(base + '.mp3') or os.path.getsize(base + '.mp3') < 1000 or os.environ.get('FRESH'):
                    await say(pt['vo'][li], VOICES[lang], RATES[lang], base + '.mp3')
                ff('-i', base + '.mp3', '-ar', '44100', '-ac', '2', base + '.wav')
                d = wav_dur(base + '.wav')
                pts.append(dict(start=round(t, 2), voice=round(d, 2), dur=round(d + GAP, 2)))
                t += d + GAP
            t += TAIL
            scenes.append(dict(start=round(s0, 2), dur=round(t - s0, 2), points=pts))
            print(f'[{lang}] scene {si:2d}: {t - s0:5.1f}s  ({len(pts)} lines)')
        timing[lang] = dict(scenes=scenes, total=round(t + 0.5, 2))
        print(f'[{lang}] total {t / 60:.1f} min')
    json.dump(timing, open(p('timing.json'), 'w'), indent=1)


def bed(lang):
    """A soft, slowly moving major-key pad: calm, never in the way of the voice."""
    tm = json.load(open(p('timing.json')))[lang]
    SR, total = 22050, tm['total']
    n = int(SR * total)
    C3, D3, E3, F3, G3, A3, B3 = 130.81, 146.83, 164.81, 174.61, 196.0, 220.0, 246.94
    prog = [[C3, E3, G3], [A3 / 2, C3, E3], [F3 / 2, A3 / 2, C3], [G3 / 2, B3 / 2, D3]]
    buf = [0.0] * n
    seg = 8.0
    for ci in range(int(total // seg) + 1):
        chord = prog[ci % len(prog)]
        i0, i1 = int(ci * seg * SR), min(int((ci * seg + seg + 3.0) * SR), n)
        for freq, amp in zip(chord, [0.3, 0.24, 0.2]):
            w = 2 * math.pi * freq / SR
            for i in range(i0, i1):
                tt = (i - i0) / SR
                env = min(tt / 2.5, 1.0) * min(((i1 - i) / SR) / 3.0, 1.0)
                buf[i] += amp * env * (math.sin(w * i) + 0.2 * math.sin(2 * w * i))
    out = bytearray()
    for i in range(n):
        t = i / SR
        m = 0.075 * min(t / 2.0, 1.0) * min(max(total - t, 0) / 3.0, 1.0)
        v = int(max(-0.95, min(0.95, buf[i] * m)) * 32767)
        out += struct.pack('<hh', v, v)
    raw = p(f'bed-{lang}-raw.wav')
    with wave.open(raw, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(bytes(out))
    ff('-i', raw, '-ar', '44100', p(f'bed-{lang}.wav'))
    os.remove(raw)
    print('bed ->', p(f'bed-{lang}.wav'))


def mux(lang, video, out):
    tm = json.load(open(p('timing.json')))[lang]
    inputs, parts, labels = ['-i', p(f'bed-{lang}.wav')], ['[0:a]volume=0.6[bed]'], ['[bed]']
    k = 0
    for si, sc in enumerate(tm['scenes']):
        for pj, pt in enumerate(sc['points']):
            k += 1
            ms = int(pt['start'] * 1000)
            inputs += ['-i', p(f'vo-{lang}', f's{si:02d}-p{pj}.wav')]
            parts.append(f'[{k}:a]adelay={ms}|{ms}[v{k}]')
            labels.append(f'[v{k}]')
    parts.append(''.join(labels) + f'amix=inputs={len(labels)}:duration=first:normalize=0,alimiter=limit=0.95[out]')
    tmp = p(f'_mix-{os.getpid()}-{lang}.m4a')
    ff(*inputs, '-filter_complex', ';'.join(parts), '-map', '[out]', '-c:a', 'aac', '-b:a', '160k', tmp)
    ff('-i', video, '-i', tmp, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', out)
    os.remove(tmp)
    print('mux ->', out)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'synth':
        asyncio.run(synth(sys.argv[2:] or ['en', 'ar']))
    elif cmd == 'bed':
        for lang in sys.argv[2:] or ['en', 'ar']:
            bed(lang)
    elif cmd == 'mux':
        mux(*sys.argv[2:5])
