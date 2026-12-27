export type UnidadMedidaTela = 'M' | 'KG';
export type EstadoTela = 'Y' | 'N';

export class CrearTelaDto {
  nombre!: string;
  unidadMedida!: UnidadMedidaTela;
  anchoReferenciaCm?: number | null;
  activa?: EstadoTela;
}

export class ModificarTelaDto {
  nombre?: string;
  unidadMedida?: UnidadMedidaTela;
  anchoReferenciaCm?: number | null;
  activa?: EstadoTela;
}

export class BuscarTelasDto {
  buscar?: string;
  activa?: EstadoTela;
}

export class CrearColorDto {
  nombre!: string;
}

export class ModificarColorDto {
  nombre!: string;
}
