# -*- coding: utf-8 -*-
"""T15 · El técnico de maíz no puede dar de alta otra parcela con un nombre que el productor ya tiene (con o sin polígono), ni el técnico de maíz ni el de frijol."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from lib import *
import datetime

tm = login(EM('maiz1'))
t1 = login(EM('frijol1'), PASS)   # sesión nueva: t13 abre otra y cierra la guardada

print('--- Preparación: productor de maíz con la parcela "El Llano", sin polígono')
curp = curp_nueva('REN')
st, registro = http('/tecnico/registro-alterno', tm, 'POST', {
    'curp': curp, 'nombres': 'Nombre', 'apellido_paterno': 'Repetido', 'apellido_materno': 'Prueba', 'telefono': '6181112255',
    'state_id': '10', 'municipality_id': '10005', 'sexo': curp[10], 'fecha_nac': fecha_de_curp(curp),
    'estado_up': 'Durango', 'municipio_up': 'Durango', 'nombre_up': 'El Llano'})
ok('alta del productor con su parcela "El Llano"', st == 201, f"{st} {(registro or {}).get('error', '')}")
P = registro['producer_id']
parcelas_el_llano = lambda: val(f"select count(*) from up where productor_id={P} and lower(trim(nombre_up))='el llano'")

print('--- Alta de parcela del técnico: POST /tecnico/productor/:id/ups')
sin_poligono = {'nombre_up': 'El Llano', 'estado_up': 'Durango', 'municipio_up': 'Durango'}
st, r = http(f'/tecnico/productor/{P}/ups', tm, 'POST', sin_poligono)
ok('el mismo nombre otra vez, sin polígono -> 409 UP_NOMBRE_REPETIDO', st == 409 and r.get('codigo') == 'UP_NOMBRE_REPETIDO', f"{st} {r}")
ok('el mensaje nombra la parcela y el campo es nombre_up', 'El Llano' in (r.get('error') or '') and r.get('campo') == 'nombre_up', str(r))
st, r = http(f'/tecnico/productor/{P}/ups', tm, 'POST', dict(sin_poligono, nombre_up='  el llano '))
ok('con otras mayúsculas y espacios en los extremos también -> 409', st == 409 and r.get('codigo') == 'UP_NOMBRE_REPETIDO', f"{st} {r}")
ok('sigue habiendo una sola parcela "El Llano"', parcelas_el_llano() == '1', parcelas_el_llano())

poligono_loma = [[24.05, -104.70], [24.05, -104.699], [24.049, -104.699], [24.049, -104.70]]
st, r = http(f'/tecnico/productor/{P}/ups', tm, 'POST', {'nombre_up': 'La Loma', 'estado_up': 'Durango', 'municipio_up': 'Durango',
                                                       'poligono': poligono_loma, 'lat': 24.0495, 'lng': -104.6995})
ok('un nombre distinto se acepta (201)', st == 201, f"{st} {(r or {}).get('error', '')}")
poligono_lejos = [[24.10, -104.60], [24.10, -104.599], [24.099, -104.599], [24.099, -104.60]]
st, r = http(f'/tecnico/productor/{P}/ups', tm, 'POST', {'nombre_up': 'LA LOMA', 'estado_up': 'Durango', 'municipio_up': 'Durango',
                                                       'poligono': poligono_lejos, 'lat': 24.0995, 'lng': -104.5995})
ok('con polígono en otro lugar pero el mismo nombre -> 409 UP_NOMBRE_REPETIDO', st == 409 and r.get('codigo') == 'UP_NOMBRE_REPETIDO', f"{st} {r}")

print('--- Registro alterno sobre el productor existente')
telefono_actual = val(f"select telefono from productor where productor_id={P}")
st, r = http('/tecnico/registro-alterno', tm, 'POST', {'producer_id_existente': int(P), 'telefono': telefono_actual, 'state_id': '10', 'municipality_id': '10005',
                                                      'estado_up': 'Durango', 'municipio_up': 'Durango', 'nombre_up': 'El Llano'})
ok('registro alterno con un nombre de parcela que ya tiene -> 409 UP_NOMBRE_REPETIDO', st == 409 and r.get('codigo') == 'UP_NOMBRE_REPETIDO', f"{st} {r}")
ok('el registro alterno rechazado no deja parcela nueva', parcelas_el_llano() == '1', parcelas_el_llano())

print('--- Frijol: productor de maíz con la parcela "Mi Parcela" (sin nombre)')
curp_m = curp_nueva('REN')
st, rmz = http('/tecnico/registro-alterno', tm, 'POST', {
    'curp': curp_m, 'nombres': 'Maicero', 'apellido_paterno': 'Mi Parcela', 'apellido_materno': 'Prueba', 'telefono': '6181112266',
    'state_id': '10', 'municipality_id': '10005', 'sexo': curp_m[10], 'fecha_nac': fecha_de_curp(curp_m),
    'estado_up': 'Durango', 'municipio_up': 'Durango'})
ok('productor de maíz con su parcela sin nombre ("Mi Parcela")', st == 201, f"{st} {(rmz or {}).get('error', '')}")
pm = rmz['producer_id']
parcelas_de_pm = lambda: val(f"select count(*) from up where productor_id={pm}")
stc, c = consultar(t1, curp_m)
ok('el técnico de frijol lo ve como EN_SIMAC', stc == 200 and c.get('codigo') == 'EN_SIMAC', str(c.get('codigo')))

def cuerpo_parcela_nueva(nombre, con_poligono=True):
    cuerpo_frijol = cuerpo(curp_m, numero=2, total=2)
    cuerpo_frijol['productor'].update(nombres=c['datos']['nombres'], apellido_paterno=c['datos']['apellido_paterno'], apellido_materno=c['datos']['apellido_materno'],
                                      sexo=c['datos']['sexo'] or 'H', fecha_nacimiento=c['datos']['fecha_nacimiento'] or '1990-01-01', telefono='6181112266')
    cuerpo_frijol['parcela'].update(nombre=nombre)
    if not con_poligono:
        cuerpo_frijol['parcela'].update(poligono=None, area_real_ha=3.0)
        cuerpo_frijol['trazabilidad'].update(capturado_sin_conexion=True, capturado_en=datetime.datetime.now(datetime.timezone.utc).isoformat())
    return cuerpo_frijol

st, r = registrar(t1, cuerpo_parcela_nueva('  mi parcela '))
ok('frijol, parcela nueva con polígono y un nombre que ya tiene -> 409 UP_NOMBRE_REPETIDO', st == 409 and r.get('codigo') == 'UP_NOMBRE_REPETIDO', f"{st} {r}")
ok('el campo es parcela.nombre, para regresar al paso de la parcela', r.get('campo') == 'parcela.nombre', str(r.get('campo')))
st, r = registrar(t1, cuerpo_parcela_nueva('Mi Parcela', con_poligono=False))
ok('frijol, parcela nueva sin polígono y un nombre que ya tiene -> 409 UP_NOMBRE_REPETIDO', st == 409 and r.get('codigo') == 'UP_NOMBRE_REPETIDO', f"{st} {r}")
ok('los registros rechazados no dejan parcela ni programa de frijol', parcelas_de_pm() == '1' and val(f"select count(*) from productor_programa where productor_id={pm} and programa='frijol_afb'") == '0')
st, r = registrar(t1, cuerpo_parcela_nueva('El Mezquite'))
ok('frijol, con un nombre distinto se registra (201)', st == 201, f"{st} {(r or {}).get('error', '')} {(r or {}).get('campo', '')}")
ok('el productor queda con dos parcelas', parcelas_de_pm() == '2', parcelas_de_pm())

resumen('T15 NOMBRE DE PARCELA REPETIDO')
