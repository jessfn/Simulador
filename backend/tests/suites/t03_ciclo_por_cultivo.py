# -*- coding: utf-8 -*-
"""T03 · Un ciclo por cultivo: maíz y frijol conviven en la misma parcela; borrados protegidos."""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from lib import *

tok = login('qa.maiz1@ejemplo.test')
adm = login_admin()
prod = str(estado_get('productor_maiz'))
up = sql(f"select up_id from up where productor_id={prod} limit 1").split('\n')[2].strip()
print('productor', prod, 'parcela', up)

# --- Ciclo de maiz con su cultivo (flujo normal de maiz)
st, r = http(f'/ups/{up}/cycles', tok, 'POST', {'cycle_year': 2026, 'cycle_type': 'PV', 'tipo_riego': 'temporal'})
ok('maiz: crear ciclo PV 2026', st in (201, 409), f'{st} {(r or {}).get("error", "")}')
st, ciclos = http(f'/ups/{up}/cycles', tok)
maiz_id = [c for c in ciclos['cycles'] if c['cycle_type'] == 'PV' and c['cycle_year'] == 2026][0]['cycle_id']
st, r = http(f'/cycles/{maiz_id}/crops', tok, 'POST', {'crop': 'maiz', 'variety_id': 'SB-101', 'area_sown_ha': 1, 'planting_date': '2026-07-01', 'yield_expected': 6})
ok('maiz: guardar cultivo maiz en su ciclo', st == 201, f'{st} {(r or {}).get("error", "")}')
st, r = http(f'/ups/{up}/cycles', tok, 'POST', {'cycle_year': 2026, 'cycle_type': 'PV'})
ok('segundo ciclo activo de maiz PV 2026 en la misma parcela sigue rechazado (409)', st == 409, str(st))

# --- Insertar a mano un ciclo de frijol PV 2026 activo en esa misma parcela
sql(f"insert into ciclo (up_id, anio_ciclo, tipo_ciclo, estado_ciclo, tipo_riego, cultivo) values ({up}, 2026, 'PV', 'activo', 'temporal', 'frijol')")
fid = sql(f"select ciclo_id from ciclo where up_id={up} and cultivo='frijol'").split('\n')[2].strip()
sql(f"insert into ciclo_cultivo (ciclo_id, cultivo, variedad_id, superficie_sembrada_ha, fecha_siembra) values ({fid}, 'frijol', 'PINTO_SALTILLO', 0.5, '2026-07-10')")
ok('frijol PV 2026 activo conviviendo con maiz PV 2026 en la misma parcela', fid.isdigit(), f'ciclo frijol {fid}')

st, ciclos = http(f'/ups/{up}/cycles', tok)
tipos = [c['cycle_id'] for c in ciclos['cycles']]
ok('el tecnico de maiz NO ve el ciclo de frijol', fid not in [str(t) for t in tipos] and str(maiz_id) in [str(t) for t in tipos], f've {tipos}')
ok('el ciclo de maiz sigue con su cultivo maiz', all(cr['crop'] == 'maiz' for c in ciclos['cycles'] for cr in c['crops']))

# Editar, borrar o cambiar el ciclo de frijol desde el flujo de maíz lo prueba t09a §9.1

# --- Borrados protegidos (409)
sql(f"insert into productor_programa (productor_id, programa) values ({prod}, 'frijol_afb') on conflict do nothing")
st, r = http(f'/admin/productores/{prod}', adm, 'DELETE')
ok('admin no puede borrar un productor que tambien esta en Frijol (409)', st == 409, (r or {}).get('error', ''))
st, r = http(f'/admin/parcelas/{up}', adm, 'DELETE')
ok('admin no puede borrar una parcela con frijol (409)', st == 409, (r or {}).get('error', ''))
sql(f"delete from productor_programa where productor_id={prod} and programa='frijol_afb'")

# --- Limpieza del ciclo de frijol de prueba
sql(f"delete from ciclo_cultivo where ciclo_id={fid}"); sql(f"delete from ciclo where ciclo_id={fid} and cultivo='frijol'")
print('\nRESUMEN T03:', sum(res), '/', len(res))
estado_set('ciclo_maiz', f'{up},{maiz_id}')
