"""Lay the screens cut's narration and music bed under the whiteboard video. Reads ../workshop-training-generator
(timing.json, vo-<lang>/sNN-pJ.wav, bed-<lang>.wav) read-only; writes only into ./out.

  python mux.py en      -> out/salis-workshop-wb-en.mp4   (from out/_silent-wb-en.mp4)
"""
import json
import os
import subprocess
import sys

import imageio_ffmpeg

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.normpath(os.path.join(HERE, '..', 'workshop-training-generator'))
FF = imageio_ffmpeg.get_ffmpeg_exe()


def ff(*args: str) -> None:
    subprocess.run([FF, '-y', '-loglevel', 'error', *args], check=True)


def mux(lang: str) -> str:
    tm = json.load(open(os.path.join(SRC, 'timing.json'), encoding='utf-8'))[lang]
    inputs, parts, labels = ['-i', os.path.join(SRC, f'bed-{lang}.wav')], ['[0:a]volume=0.6[bed]'], ['[bed]']
    n = 0
    for si, sc in enumerate(tm['scenes']):
        for pj, pt in enumerate(sc['points']):
            n += 1
            ms = int(pt['start'] * 1000)
            inputs += ['-i', os.path.join(SRC, f'vo-{lang}', f's{si:02d}-p{pj}.wav')]
            parts.append(f'[{n}:a]adelay={ms}|{ms}[v{n}]')
            labels.append(f'[v{n}]')
    parts.append(''.join(labels) + f'amix=inputs={len(labels)}:duration=first:normalize=0,alimiter=limit=0.95[out]')
    tmp = os.path.join(HERE, 'out', f'_mix-{os.getpid()}-{lang}.m4a')
    video = os.path.join(HERE, 'out', f'_silent-wb-{lang}.mp4')
    out = os.path.join(HERE, 'out', f'salis-workshop-wb-{lang}.mp4')
    ff(*inputs, '-filter_complex', ';'.join(parts), '-map', '[out]', '-c:a', 'aac', '-b:a', '160k', tmp)
    ff('-i', video, '-i', tmp, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', out)
    os.remove(tmp)
    return out


if __name__ == '__main__':
    for lang in sys.argv[1:] or ['en', 'ar']:
        print('mux ->', mux(lang))
