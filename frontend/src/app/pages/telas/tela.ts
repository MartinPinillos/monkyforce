export type UsoTela = 'principal' | 'complemento' | 'ambas';
export type ColorAlta = { idColor: number } | { nombre: string };

export interface Tela {
  idTela: number;
  nombre: string;
  unidadMedida: 'M' | 'KG';
  anchoReferenciaCm: number | null;
  activa: 'Y' | 'N';
  uso: UsoTela | null;
  factorConversion: number | null;
  unidadConversion: 'm/kg' | 'kg/m';
  fechaAlta: string | null;
  autorAlta: { id: number; loginName: string } | null;
  informacionCompleta: boolean;
  camposPendientes: ('uso' | 'factorConversion')[];
}

export type DatosTela = Pick<
  Tela,
  'nombre' | 'unidadMedida' | 'anchoReferenciaCm' | 'uso' | 'factorConversion'
>;
export type CrearTela = DatosTela & {
  uso: UsoTela;
  factorConversion: number;
  colores?: ColorAlta[];
};

export interface ConversionTela {
  idTela: number;
  kilogramos: number;
  metros: number;
  factorConversion: number;
  unidadConversion: 'm/kg' | 'kg/m';
}

export interface FiltrosTelas {
  buscar?: string;
  activa?: 'Y' | 'N';
  uso?: UsoTela;
}
