# Dibuja el icono de la app (un personaje gracioso) en varios tamaños
import math, cairocffi as cairo
def icono(tam, ruta, margen=0.0):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, tam, tam); c = cairo.Context(s)
    c.scale(tam / 512, tam / 512)
    # fondo
    g = cairo.LinearGradient(0, 0, 0, 512); g.add_color_stop_rgb(0, .16, .14, .33); g.add_color_stop_rgb(1, .07, .07, .15)
    c.set_source(g); c.paint()
    # confeti
    import random; random.seed(3)
    cols = [(1, .8, .2), (.3, .85, .6), (1, .4, .5), (.4, .7, 1)]
    for i in range(26):
        x, y = random.uniform(30, 482), random.uniform(30, 482)
        if (x - 256) ** 2 + (y - 290) ** 2 < 190 ** 2: continue
        c.save(); c.translate(x, y); c.rotate(random.uniform(0, 6)); c.set_source_rgb(*random.choice(cols))
        c.rectangle(-9, -4, 18, 8); c.fill(); c.restore()
    k = 1 - margen; c.translate(256, 270); c.scale(k, k); c.translate(-256, -270)
    # brazos levantados
    c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_width(30); c.set_source_rgb(.93, .45, .2)
    for sx in (-1, 1):
        c.move_to(256 + sx * 120, 300); c.curve_to(256 + sx * 190, 260, 256 + sx * 200, 170, 256 + sx * 175, 110); c.stroke()
        c.set_source_rgb(1, .85, .7); c.arc(256 + sx * 175, 105, 26, 0, 7); c.fill(); c.set_source_rgb(.93, .45, .2)
    # cuerpo
    c.set_source_rgb(1, .55, .25); c.arc(256, 300, 150, 0, 2 * math.pi); c.fill()
    c.set_source_rgb(.85, .38, .15); c.set_line_width(10); c.arc(256, 300, 150, 0, 2 * math.pi); c.stroke()
    # ojos
    for ox, r in ((-55, 42), (60, 34)):
        c.set_source_rgb(1, 1, 1); c.arc(256 + ox, 265, r, 0, 7); c.fill()
        c.set_source_rgb(.1, .1, .15); c.arc(256 + ox + 8, 270, r * .45, 0, 7); c.fill()
    # boca
    c.set_source_rgb(.35, .08, .1); c.move_to(190, 335); c.curve_to(215, 410, 300, 410, 325, 335); c.close_path(); c.fill()
    c.set_source_rgb(1, .45, .55); c.arc(258, 375, 22, math.pi, 2 * math.pi); c.fill()
    # gorro de fiesta
    c.set_source_rgb(.35, .8, 1); c.move_to(205, 170); c.line_to(256, 40); c.line_to(307, 170); c.close_path(); c.fill()
    c.set_source_rgb(1, .85, .2); c.arc(256, 40, 20, 0, 7); c.fill()
    s.write_to_png(ruta)
for t in (180, 192, 512): icono(t, f'public/iconos/icono-{t}.png')
icono(512, 'public/iconos/icono-mascara-512.png', margen=0.22)
