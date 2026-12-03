# -*- coding: utf-8 -*-
"""T13 · Registro de frijol marcado por diferencias con RENAPO: motivo visible, "usar los datos de RENAPO" y salida al corregir."""
import sys, os, pathlib, subprocess, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from lib import *

# Con el servidor de pruebas en esta misma máquina (TEST_REMOTE_SHELL vacío) la bandera y la tarea se manejan aquí, también en Windows
LOCAL = not REMOTE_SHELL
BANDERA_CAIDA = pathlib.Path('/tmp/identidad_caida')  # Node y Python la resuelven igual: en Windows queda en la raíz de la unidad

def servicios_caidos(activos):
    if not LOCAL: identidad_caida(activos); return
    if activos: BANDERA_CAIDA.parent.mkdir(exist_ok=True); BANDERA_CAIDA.touch()
    elif BANDERA_CAIDA.exists(): BANDERA_CAIDA.unlink()

def reverificar():
    if not LOCAL: return correr_job_verificacion()
    # La tarea se conecta a la base de pruebas de TEST_DATABASE_URL, nunca a la de backend/.env
    url = urllib.parse.urlparse(os.environ['TEST_DATABASE_URL'])
    entorno = dict(os.environ, DB_HOST=url.hostname or 'localhost', DB_PORT=str(url.port or 5432), DB_USER=urllib.parse.unquote(url.username or ''),
                   DB_PASSWORD=urllib.parse.unquote(url.password or ''), DB_NAME=url.path.lstrip('/'), IDENTIDAD_SIMULADA='true', NODE_ENV='development')
    salida = subprocess.run(['node', '-r', 'ts-node/register/transpile-only', 'src/jobs/frijolVerificacion.ts'], cwd=BACKEND, env=entorno,
                            capture_output=True, text=True, encoding='utf-8', errors='replace')
    return (salida.stdout + salida.stderr).strip().splitlines()[-1:]

def estado_de(productor_id):
    return val(f"select verificacion_identidad||'|'||estatus_registro from productor_programa where productor_id={productor_id} and programa='frijol_afb'")

def registro_con_datos_distintos(token):
    """Registra con los servicios caídos (captura 'Frijolero De Prueba Uno'); al volver, el simulador responde 'PERSONA SIMULADA CAI'."""
    for _ in range(5):  # el polígono es al azar: si se encima con uno de corridas anteriores (409) se prueba otro
        st, registro = registrar(token, cuerpo(curp_nueva('CAI'), token=None))
        if st != 409: return st, registro
    return st, registro

t1 = login(EM('frijol1')); t2 = login(EM('frijol2'))

print('--- A. Registros marcados por diferencias con RENAPO')
servicios_caidos(True)
st, ra = registro_con_datos_distintos(t1)
ok('registro A pendiente de verificación', st == 201 and ra.get('verificacion_identidad') == 'pendiente', f"{st} {(ra or {}).get('error', '')}")
st, rb = registro_con_datos_distintos(t1)
ok('registro B pendiente de verificación', st == 201 and rb.get('verificacion_identidad') == 'pendiente', f"{st} {(rb or {}).get('error', '')}")
servicios_caidos(False)
print('   ', reverificar())
A, B = ra['producer_id'], rb['producer_id']
ok('A queda verificada | requiere_correccion', estado_de(A) == 'verificada|requiere_correccion', estado_de(A))

st, lista = http('/frijol/mis-registros', t1)
ok('el contador separa los registros con datos distintos a RENAPO', st == 200 and lista['contadores'].get('datos_distintos_renapo', 0) >= 2, str(lista.get('contadores')))
st, detalle = http(f'/frijol/productores/{A}', t1)
diferencias = {x['campo']: x for x in detalle.get('diferencias_identidad', [])}
ok('el detalle dice qué difiere (nombre y apellidos)', set(diferencias) == {'nombres', 'apellido_paterno', 'apellido_materno'}, str(list(diferencias)))
ok('cada diferencia trae lo capturado y lo oficial', diferencias.get('nombres', {}).get('capturado') == 'Frijolero' and diferencias.get('nombres', {}).get('oficial') == 'PERSONA')

print('--- B. Usar los datos de RENAPO')
st, r = http(f'/frijol/productores/{A}/usar-datos-oficiales', t2, 'POST')
ok('otro técnico no puede (403)', st == 403)
servicios_caidos(True)
st, r = http(f'/frijol/productores/{A}/usar-datos-oficiales', t1, 'POST')
servicios_caidos(False)
ok('con RENAPO caído responde 503 y no cambia nada', st == 503 and r.get('codigo') == 'IDENTIDAD_NO_DISPONIBLE' and estado_de(A) == 'verificada|requiere_correccion', f'{st} {estado_de(A)}')
st, r = http(f'/frijol/productores/{A}/usar-datos-oficiales', t1, 'POST')
ok('aplica los datos oficiales y el registro vuelve a enviado', st == 200 and sorted(r.get('aplicados', [])) == ['apellido_materno', 'apellido_paterno', 'nombres'] and estado_de(A) == 'verificada|enviado', f"{st} {r.get('aplicados')} {estado_de(A)}")
ok('el productor queda con el nombre de RENAPO', val(f"select nombres||' '||apellido_paterno||' '||apellido_materno from productor where productor_id={A}") == 'PERSONA SIMULADA CAI')
ok('deja historial sin gastar la corrección única', val(f"select count(*) from productor_cambios where productor_id={A} and campo in ('nombres','apellido_paterno','apellido_materno') and not consume_edicion") == '3'
   and val(f"select count(*) from productor_cambios where productor_id={A} and consume_edicion") == '0')
st, detalle = http(f'/frijol/productores/{A}', t1)
ok('ya no muestra diferencias', st == 200 and detalle.get('diferencias_identidad') == [])
st, r = http(f'/frijol/productores/{A}/usar-datos-oficiales', t1, 'POST')
ok('repetirlo responde 409 SIN_DIFERENCIAS', st == 409 and r.get('codigo') == 'SIN_DIFERENCIAS')

print('--- C. Corregir a mano hasta que coincida')
st, r = http(f'/frijol/productores/{B}', t1, 'PATCH', {'productor': {'nombres': 'PERSONA'}})
ok('corregir solo el nombre: sigue en requiere_correccion', st == 200 and estado_de(B) == 'verificada|requiere_correccion', f'{st} {estado_de(B)}')
st, detalle = http(f'/frijol/productores/{B}', t1)
ok('quedan dos diferencias (apellidos)', sorted(x['campo'] for x in detalle.get('diferencias_identidad', [])) == ['apellido_materno', 'apellido_paterno'])
st, r = http(f'/frijol/productores/{B}', t1, 'PATCH', {'productor': {'apellido_paterno': 'Simulada', 'apellido_materno': 'Caí'}})
ok('al coincidir todo (sin importar acentos ni mayúsculas) vuelve a enviado', st == 200 and estado_de(B) == 'verificada|enviado', f'{st} {estado_de(B)}')

print('--- D. CURP no válida: sigue su propio flujo')
servicios_caidos(True)
st, rc = registrar(t1, cuerpo(curp_nueva('CAD'), token=None))
servicios_caidos(False)
print('   ', reverificar())
C = rc['producer_id']
ok('C queda no_valida | requiere_correccion', estado_de(C) == 'no_valida|requiere_correccion', estado_de(C))
st, r = http(f'/frijol/productores/{C}/usar-datos-oficiales', t1, 'POST')
ok('usar datos de RENAPO no aplica a una CURP no válida (409)', st == 409 and r.get('codigo') == 'SIN_DIFERENCIAS')
st, detalle = http(f'/frijol/productores/{C}', t1)
ok('su detalle no trae diferencias de datos', detalle.get('diferencias_identidad') == [])
resumen('T13 DIFERENCIAS CON RENAPO')
