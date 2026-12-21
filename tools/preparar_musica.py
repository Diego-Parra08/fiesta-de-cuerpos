#!/usr/bin/env python3
"""
preparar_musica.py — Convierte canciones en trozos listos para el juego.

Uso:  python3 tools/preparar_musica.py CARPETA_FUENTES

CARPETA_FUENTES tiene una subcarpeta por modo con los MP3 originales:
    futbol/  nave/  marioneta/  vestibulo/  cuentaAtras/

Para cada canción:
  1. Busca el tramo con más energía (el "momento más épico"): la ventana
     de DURACION segundos con más volumen medio (RMS).
  2. Lo recorta con ffmpeg, iguala el volumen (loudnorm, -16 LUFS) y le
     pone un fundido de entrada y de salida.
  3. Lo guarda en public/musica/<modo>/NN.mp3 y apunta la ruta en
     public/musica/lista.json, que es lo que lee el juego.
"""
import json
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / 'public' / 'musica'
MODOS = ['futbol', 'nave', 'marioneta', 'vestibulo', 'cuentaAtras']
DURACION = {'cuentaAtras': 32}          # el resto: 57 s (~55 s + fundidos)
DURACION_NORMAL = 57
FUNDIDO_ENTRADA = {'cuentaAtras': 0.3}
FUNDIDO_SALIDA = {'cuentaAtras': 1.5}


def mejor_inicio(ruta, dur, margen=True):
    """Segundo en el que empieza la ventana de 'dur' s con más energía."""
    y, sr = librosa.load(ruta, sr=11025, mono=True)
    total = len(y) / sr
    if total <= dur + 1:
        return 0.0, total
    salto = 512
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=salto)[0]
    por_seg = sr / salto
    v = int(dur * por_seg)
    acum = np.concatenate([[0], np.cumsum(rms)])
    medias = (acum[v:] - acum[:-v]) / v
    # en la cuenta atrás queremos el clímax tal cual; en las demás no queremos
    # empezar justo en el silencio del principio
    # empezar justo en el silencio del principio ni acabar en el final de la canción
    # (que suena a "fin" y no a música de fondo)
    if margen:
        lo = int(min(5, (total - dur) / 2) * por_seg)
        hi = max(lo + 1, len(medias) - int(min(10, max(0, total - dur - 5)) * por_seg))
        medias = medias[lo:hi]
    else:
        lo = 0
    i = lo + int(np.argmax(medias))
    return i / por_seg, total


def recortar(origen, destino, inicio, dur, f_in, f_out):
    destino.parent.mkdir(parents=True, exist_ok=True)
    filtros = (f'afade=t=in:st=0:d={f_in},'
               f'afade=t=out:st={dur - f_out:.2f}:d={f_out},'
               'loudnorm=I=-16:TP=-1.5:LRA=11')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
                    '-ss', f'{inicio:.2f}', '-t', str(dur), '-i', str(origen),
                    '-af', filtros, '-ar', '44100', '-ac', '2', '-b:a', '96k', str(destino)],
                   check=True)


def main():
    fuentes = Path(sys.argv[1])
    lista, creditos = {}, []
    for modo in MODOS:
        archivos = sorted((fuentes / modo).glob('*.mp3')) if (fuentes / modo).is_dir() else []
        if not archivos:
            continue
        for viejo in (SALIDA / modo).glob('*.mp3') if (SALIDA / modo).is_dir() else []:
            viejo.unlink()
        dur = DURACION.get(modo, DURACION_NORMAL)
        lista[modo] = []
        for n, a in enumerate(archivos, 1):
            inicio, total = mejor_inicio(a, dur, margen=(modo != "cuentaAtras"))
            d = min(dur, total)
            rel = f'{modo}/{n:02d}.mp3'
            recortar(a, SALIDA / rel, inicio, d, FUNDIDO_ENTRADA.get(modo, 1.0), FUNDIDO_SALIDA.get(modo, 2.5))
            lista[modo].append(rel)
            creditos.append(f'{rel}: {a.stem} (desde {inicio:.0f} s)')
            print(f'{rel:24s} <- {a.name}  [{inicio:.0f}-{inicio + d:.0f} s de {total:.0f}]')
    SALIDA.mkdir(parents=True, exist_ok=True)
    (SALIDA / 'lista.json').write_text(json.dumps(lista, indent=1, ensure_ascii=False))
    (SALIDA / 'CREDITOS.txt').write_text(
        'Música de Pixabay (licencia de contenido de Pixabay, uso libre en juegos).\n\n'
        + '\n'.join(creditos) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
