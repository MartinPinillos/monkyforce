export type UnidadMedidaTela = 'M' | 'KG';
export type EstadoTela = 'Y' | 'N';
export type UsoTela = 'principal' | 'complemento' | 'ambas';
export type UnidadConversionTela = 'm/kg' | 'kg/m';
export type ColorAltaDto = { idColor: number } | { nombre: string };

export class CrearTelaDto {
  nombre!: string;
  unidadMedida!: UnidadMedidaTela;
  anchoReferenciaCm?: number | null;
  activa?: EstadoTela;
  uso!: UsoTela;
  factorConversion!: number;
  colores?: ColorAltaDto[];
}

export class ModificarTelaDto {
  nombre?: string;
  unidadMedida?: UnidadMedidaTela;
  anchoReferenciaCm?: number | null;
  activa?: EstadoTela;
  uso?: UsoTela | null;
  factorConversion?: number | null;
}

export class BuscarTelasDto {
  buscar?: string;
  activa?: EstadoTela;
  uso?: UsoTela;
}

export class ConvertirTelaDto {
  kilogramos!: number;
}

export interface TelaDto {
  idTela: number;
  nombre: string;
  unidadMedida: UnidadMedidaTela;
  anchoReferenciaCm: number | null;
  activa: EstadoTela;
  uso: UsoTela | null;
  factorConversion: number | null;
  unidadConversion: UnidadConversionTela;
  fechaAlta: Date | null;
  autorAlta: { id: number; loginName: string } | null;
  informacionCompleta: boolean;
  camposPendientes: ('uso' | 'factorConversion')[];
}

export class CrearColorDto {
  nombre!: string;
}

export class ModificarColorDto {
  nombre!: string;
}
