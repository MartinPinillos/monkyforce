export interface Tela {
  idTela: number;
  nombre: string;
  unidadMedida: 'M' | 'KG';
  anchoReferenciaCm: number | null;
  activa: 'Y' | 'N';
}

export type DatosTela = Pick<Tela, 'nombre' | 'unidadMedida' | 'anchoReferenciaCm'>;

export interface FiltrosTelas {
  buscar?: string;
  activa?: 'Y' | 'N';
}
