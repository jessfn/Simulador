// Cuando una consulta necesita UNA parcela de maíz del productor y no recibe cuál, toma la principal: la más antigua.
// Sin este orden, "LIMIT 1" devolvía cualquiera y el tablero, los precios, el ciclo y la disponibilidad podían usar parcelas distintas.
// Uso:  ... WHERE productor_id = $1 AND ${parcelaDeMaiz('up')} ORDER BY ${ordenParcelaPrincipal('up')} LIMIT 1
export function ordenParcelaPrincipal(aliasUp: string): string {
  return `${aliasUp}.creado_en ASC, ${aliasUp}.up_id ASC`;
}
