# -*- coding: utf-8 -*-
"""T14 · Con varias parcelas, las pantallas del productor de maíz usan siempre la misma: la principal (la parcela de maíz más antigua)."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from lib import *

tm = login(EM('maiz1'))

print('--- Preparación: productor de maíz con tres parcelas')
curp = curp_nueva('REN')
st, registro = http('/tecnico/registro-alterno', tm, 'POST', {
    'curp': curp, 'nombres': 'Varias', 'apellido_paterno': 'Parcelas', 'apellido_materno': 'Prueba', 'telefono': '6181112233',
    'state_id': '10', 'municipality_id': '10005', 'sexo': curp[10], 'fecha_nac': fecha_de_curp(curp),
    'estado_up': 'Durango', 'municipio_up': 'Durango', 'nombre_up': 'Parcela nueva'})
ok('el técnico de maíz registra al productor con su parcela', st in (200, 201) and registro.get('up_id'), f"{st} {(registro or {}).get('error', '')}")
productor_id, parcela_nueva = registro['producer_id'], registro['up_id']
# La parcela principal es la de maíz más antigua: se agrega una de maíz anterior y una de frijol todavía más antigua (que no cuenta en maíz)
_COLUMNAS_UP = [c for c in sql("select column_name from information_schema.columns where table_name='up' and column_name <> 'up_id' and is_generated = 'NEVER' order by ordinal_position").split()
                if c.isidentifier() and c not in ('column_name',)]

def agregar_parcela(nombre, estado, municipio, programa, dias_antes):
    """Copia la parcela registrada (así cumple todas las columnas obligatorias) con otro nombre, ubicación, origen y fecha de alta."""
    cambios = {'nombre_up': f"'{nombre}'", 'nombre_estado': f"'{estado}'", 'nombre_municipio': f"'{municipio}'", 'programa_origen': f"'{programa}'",
               'creado_en': f"now() - interval '{dias_antes} days'", 'geometria': 'NULL', 'centroide': 'NULL'}
    columnas = ', '.join(_COLUMNAS_UP)
    valores = ', '.join(cambios.get(columna, columna) for columna in _COLUMNAS_UP)
    return val(f"insert into up ({columnas}) select {valores} from up where up_id = {parcela_nueva} returning up_id")
parcela_principal = agregar_parcela('Parcela principal', 'Zacatecas', 'Fresnillo', 'simac_maiz', 30)
parcela_frijol = agregar_parcela('Parcela de frijol', 'Sinaloa', 'Culiacán', 'frijol_afb', 60)
ok('quedan tres parcelas (dos de maíz y una de frijol)', parcela_principal and parcela_frijol and val(f"select count(*) from up where productor_id={productor_id}") == '3')
http('/productor/auth/activar-cuenta', None, 'POST', {'producer_id': productor_id, 'pin': '5826'})
st, acceso = http('/productor/auth/login-pin', None, 'POST', {'curp': curp, 'pin': '5826'})
ok('el productor entra con CURP + NIP', st == 200 and acceso.get('token'))
tp = acceso['token']

print('--- Todas las consultas usan la parcela principal')
st, ciclo = http('/productor/ciclo', tp, 'POST', {'cycle_year': 2026, 'cycle_type': 'PV', 'hectareas_sembradas': 1.5, 'fecha_siembra': '2026-07-05', 'variedad_nombre': 'SB-101'})
ok('el ciclo declarado queda en la parcela principal', st == 201 and val(f"select count(*) from ciclo where up_id={parcela_principal} and cultivo='maiz'") == '1', f"{st} {(ciclo or {}).get('error', '')}")
# POST /productor/ciclo solo crea el encabezado del ciclo; el cultivo se completa aquí para que el registro quede completo
ciclo_id = val(f"select ciclo_id from ciclo where up_id={parcela_principal} and cultivo='maiz' order by ciclo_id desc limit 1")
sql(f"""insert into ciclo_cultivo (ciclo_id, cultivo, variedad_id, superficie_sembrada_ha, fecha_siembra) values ({ciclo_id}, 'maiz', 'SB-101', 1.5, '2026-07-05')""")
st, estado = http('/productor/estado-registro', tp)
ok('con el ciclo completo el registro queda completo', st == 200 and estado.get('siguiente_paso') == 'ninguno', str(estado))
st, mi_ciclo = http('/productor/mi-ciclo', tp)
ok('mi-ciclo lee el ciclo de la parcela principal', st == 200 and mi_ciclo and mi_ciclo.get('cycle_type') == 'PV' and mi_ciclo.get('hectareas_sembradas') is not None, str(mi_ciclo)[:120])

st, tablero = http('/productor/dashboard', tp)
ok('el tablero muestra la ubicación de la parcela principal', st == 200 and tablero.get('estado') == 'Zacatecas', f"{st} {tablero.get('estado')}")
st, precios = http('/productor/precios', tp)
ok('los precios usan el estado de la parcela principal', st == 200 and precios.get('estado') == 'Zacatecas', f"{st} {precios.get('estado')}")
st, mi_up = http('/productor/mi-up', tp)
up_de_mi_up = (mi_up or {}).get('up_id') if isinstance(mi_up, dict) else None
ok('mi-up devuelve la parcela principal', st == 200 and str(up_de_mi_up or (mi_up or {}).get('up', {}).get('up_id')) == str(parcela_principal), f'{st} {str(mi_up)[:120]}')

st, r = http('/productor/perfil/ubicacion', tp, 'PATCH', {'state_name': 'Zacatecas', 'municipality_name': 'Jerez'})
ok('actualizar la ubicación del perfil cambia la parcela principal (la que muestra el tablero)', st == 200 and val(f"select nombre_municipio from up where up_id={parcela_principal}") == 'Jerez'
   and val(f"select nombre_municipio from up where up_id={parcela_nueva}") == 'Durango', f"{st} {(r or {}).get('error', '')}")
st, tablero = http('/productor/dashboard', tp)
ok('el tablero muestra la ubicación recién actualizada', tablero.get('municipio') == 'Jerez', str(tablero.get('municipio')))

print('--- Disponibilidad sin indicar parcela')
st, disponibilidad = http('/productor/disponibilidad', tp, 'POST', {'tipo_maiz': 'blanco', 'variedad_code': 'SB-101', 'volumen_estimado_ton': 5, 'ventana_venta': 'mes'})
up_disponibilidad = (disponibilidad or {}).get('up_id') or val(f"select up_id from disponibilidad_productor where productor_id={productor_id} order by 1 desc limit 1")
ok('se declara en la parcela principal de maíz, nunca en la de frijol', st in (200, 201) and str(up_disponibilidad) == str(parcela_principal), f"{st} up {up_disponibilidad} {(disponibilidad or {}).get('error', '')}")
st, r = http('/productor/disponibilidad', tp, 'POST', {'up_id': parcela_nueva, 'tipo_maiz': 'blanco', 'variedad_code': 'SB-104', 'volumen_estimado_ton': 3, 'ventana_venta': 'mes'})
ok('si indica la parcela, se usa esa', st in (200, 201) and val(f"select count(*) from disponibilidad_productor where up_id={parcela_nueva}") == '1', str(st))
resumen('T14 PARCELA PRINCIPAL')
