# Prepara las fotos del museo (Atraco): recorta, reduce y escribe el catálogo.
# Uso: python3 tools/preparar_museo.py  (lee /home/claude/fotos_museo)
import json, os
from PIL import Image, ImageOps
ORI = '/home/claude/fotos_museo/rec/'
EST = '/home/claude/fotos_museo/est/'
U = '/mnt/user-data/uploads/'
DST = os.path.join(os.path.dirname(__file__), '..', 'public', 'museo')
CUADROS = [  # (id, archivo, título, valor)
 ('mona', '01_mona', 'La Gioconda Malota', 1500),
 ('musa', '02_chica_gafas', 'La Musa del Selfie', 700),
 ('caidos', '03_estatua_suelo', 'Pol y los caídos', 900),
 ('tobogan', '05_tobogan', 'Pol desciende a los infiernos', 750),
 ('bosqui', '06_sudadera_espejo', 'Bosquillo no está impresionado', 700),
 ('edubosqui', '07_selfie_rojo', 'Eduardinho y la sombra de Bosquillo', 650),
 ('ministro', '09_traje_pulgares', 'Bosquillo, ministro de Economía', 850),
 ('pensador', '10_cara_sol', 'Millergo, el pensador', 700),
 ('tren', '11_tren', 'El Durmiente del Tren', 1100),
 ('balaustrada', '12_cinco_trajes', 'Los cinco de la balaustrada', 1200),
 ('acecho', '13_selfie_dos', 'Millergo acecha a Pol', 750),
 ('macarrones', '15_macarrones', 'Millergo tras los macarrones', 650),
 ('pozino', '16_lengua', 'Pozino saluda a su manera', 600),
 ('cartas', '18_cartas', 'Eduardinho no tiene buena mano', 750),
 ('suelo', '19_contrapicado', 'Eduardinho visto desde el suelo', 550),
 ('acero', '20_brackets', 'Eduardinho, sonrisa de acero', 650),
 ('online', '21_videollamada', 'Eduardinho en clase online', 600),
 ('catador', '23_comedor', 'El catador del comedor', 650),
 ('noche', '24_noche_dos', 'Yayo y DieGoat de madrugada', 700),
 ('rizos', '25_rizos', 'Yayo, el de los rizos', 700),
 ('pizarra', '26_tres_clase', 'La pandilla de la pizarra', 750),
 ('movido', '27_borroso', 'Retrato movido', 500),
 ('ojo', '28_ojo', 'El ojo que todo lo ve', 550),
 ('bereal', '29_bereal', 'Pol y Nako en el BeReal', 700),
 ('avion', '30_avion', 'Rumbo a ninguna parte', 600),
 ('paris', '31_paris', 'Los Pesoles conquistan París', 1500),
 ('rosa', '32_rosa', 'DieGoat y el sediento', 700),
 ('galan', '33_columna', 'Nako, galán de época', 850),
 ('verde', '34_discoteca', 'La noche verde', 900),
 ('europa', '35_llamada_cuatro', 'Pesoles por Europa', 800),
 ('naufrago', U + '9a18a7df', 'Eduardinho, náufrago de la bañera', 950),
 ('banera', U + '666423e4', 'Yago sigue en la bañera', 1000),
]
ESTATUAS = [
 ('muro', 'm_04_portero', 'San Pol, patrón de los porteros', 2200, 'bronce'),
 ('rave', 'm_08_gafas_verdes', 'Bosquillo en modo rave', 2000, 'marmol'),
 ('gnomo', 'm_14_gorro_amarillo', 'Millergo y el gorro infinito', 2400, 'marmol'),
 ('pasarela', 'm_17_campo', 'Pozino, modelo de pasarela', 1800, 'bronce'),
 ('enano', 'm_22_saludo', 'El Enano te saluda', 1600, 'marmol'),
]
RECORTE = {'cartas': (0, 0.06, 1, 1)}   # quitar el aviso de Google Fotos
def busca(p):
    if p.startswith('/'):
        d, b = os.path.split(p)
        return next(os.path.join(d, f) for f in os.listdir(d) if f.startswith(b))
    return ORI + p + '.jpg'
cat = []
for id_, f, t, v in CUADROS:
    im = ImageOps.exif_transpose(Image.open(busca(f))).convert('RGB')
    if id_ in RECORTE:
        a = RECORTE[id_]; W, H = im.size; im = im.crop((int(a[0]*W), int(a[1]*H), int(a[2]*W), int(a[3]*H)))
    im.thumbnail((640, 640)); im.save(f'{DST}/{id_}.jpg', quality=80)
    cat.append({'id': id_, 'nombre': t, 'tipo': 'cuadro', 'valor': v, 'img': id_ + '.jpg', 'ar': round(im.width / im.height, 3)})
for id_, f, t, v, mat in ESTATUAS:
    im = Image.open(EST + f + '.png'); im.save(f'{DST}/{id_}.png')
    cat.append({'id': id_, 'nombre': t, 'tipo': 'estatua', 'valor': v, 'img': id_ + '.png', 'ar': round(im.width / im.height, 3), 'mat': mat})
json.dump(cat, open(f'{DST}/catalogo.json', 'w'), ensure_ascii=False, indent=1)
print(len(cat), 'obras')
