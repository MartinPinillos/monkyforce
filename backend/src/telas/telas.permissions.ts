export const PERMISOS_TELAS = {
  consultar: 'telas:consultar',
  crear: 'telas:crear',
  modificar: 'telas:modificar',
  desactivar: 'telas:desactivar',
  reactivar: 'telas:reactivar',
  asignarColor: 'telas:colores:asignar',
  quitarColor: 'telas:colores:quitar',
} as const;

export const PERMISOS_COLORES = {
  consultar: 'colores:consultar',
  crear: 'colores:crear',
  modificar: 'colores:modificar',
  eliminar: 'colores:eliminar',
} as const;
