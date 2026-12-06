# Telas y colores — KAN-11 / P01

## Alcance

El alcance original P01 fue crear la persistencia de telas y sus colores habilitados mediante una migración
TypeORM reversible, con entidades y repositorios. Ese alcance no incluía endpoints ni pantallas.
KAN-32 y KAN-33 agregan la API sobre esa persistencia.

El contrato toma como referencia el DER v0.2 entregado para esta tarea:
`01_maestros.mmd`, el diccionario de `LEEME_DER.md` y las definiciones de
`TELAS`, `COLORES` y `TELA_COLOR` en `monkyforce_oracle_19c_v02.sql`.
Los archivos originales se conservan localmente en `backend/MonkyForce_DER/`.
Esta SPEC recoge lo necesario para implementar P01 sin subir el paquete completo.

## Contrato físico

| Tabla | Columna | Tipo Oracle | Condición |
|---|---|---|---|
| TELAS | ID_TELA | NUMBER(19) | PK, identity BY DEFAULT ON NULL |
| TELAS | NOMBRE | VARCHAR2(120 CHAR) | Obligatorio, único |
| TELAS | UNIDAD_MEDIDA | VARCHAR2(5 CHAR) | Obligatoria, M o KG |
| TELAS | ANCHO_REFERENCIA_CM | NUMBER(16,3) | Opcional, en centímetros |
| TELAS | ACTIVA | CHAR(1) | Obligatoria, Y o N, predeterminado Y |
| COLORES | ID_COLOR | NUMBER(19) | PK, identity BY DEFAULT ON NULL |
| COLORES | NOMBRE | VARCHAR2(40 CHAR) | Obligatorio, único |
| TELA_COLOR | ID_TELA | NUMBER(19) | PK compuesta, FK a TELAS |
| TELA_COLOR | ID_COLOR | NUMBER(19) | PK compuesta, FK a COLORES |

Los colores forman un catálogo compartido. La presencia de una pareja en
`TELA_COLOR` representa un color habilitado para esa tela. No se agrega un estado
al color ni a la asociación: el DER no los define. La pareja no se puede repetir.

Se conservan los nombres del DDL: `PK_TELAS`, `UQ_TELAS_1`, `CK_TELAS_1`,
`CK_TELAS_2`, `PK_COLORES`, `UQ_COLORES_1`, `PK_TELA_COLOR`,
`FK_TELA_COLOR_1`, `FK_TELA_COLOR_2` e `IX_TELA_COLOR_2`.
El último índice cubre `ID_COLOR`; la PK compuesta ya comienza por `ID_TELA`.
Las FK impiden referencias inexistentes y borrados de telas o colores asociados,
sin borrado en cascada.

La unicidad se aplica directamente sobre `NOMBRE`, como en el DER. No se añaden
normalización de mayúsculas/espacios ni restricciones de ancho positivo que el
contrato de referencia no contiene. Esas reglas requieren una decisión funcional
posterior.

## Integración

Reutilizar `backend/src/database/database.options.ts`, el DataSource, el registro
`migrations` y la instancia Oracle existentes. Mantener `synchronize: false`.
Registrar las entidades con propiedades en español y utilizar los repositorios
TypeORM mediante `TypeOrmModule.forFeature`, siguiendo la arquitectura de `main`.

La referencia describe seguridad con prefijo `MF_`, pero `main` usa `USERS`,
`ROLES` y `PERMISSIONS`. P01 no modifica ni recrea esas tablas, sus asociaciones
o sesiones, ni las variantes `MF_*` si existen en el ambiente.

La migración provisional `1795219200000-create-fabrics.ts` se reemplazó por
`1795219200000-crear-telas-colores.ts`. Antes del cambio se consultó Oracle:
el esquema local no tenía tablas ni historial de migraciones. La nueva migración
rechaza las tablas provisionales `MF_FABRICS` y `MF_FABRIC_COLORS` si existen.
Si otro ambiente ya aplicó la versión anterior, requiere una migración de
transición; no se borran datos ni se cambia el historial para hacerla coincidir.

## Bloques de trabajo

1. Documentar el contrato del DER en esta SPEC.
2. Adecuar la migración y su reversión al contrato, verificando el estado previo.
3. Incorporar entidades y repositorios usando la configuración compartida.
4. Validar en Oracle y documentar los resultados.

## Validación prevista

En un esquema de prueba aislado, ejecutar la migración y comprobar columnas,
PK, FK, restricciones e índices. Probar una tela con varios colores y un color
compartido entre telas. Rechazar nombres duplicados, parejas repetidas,
referencias inexistentes, unidades distintas de M/KG y estados distintos de Y/N.
Comprobar que el ancho nulo es válido.

Revertir primero `TELA_COLOR`, luego `COLORES` y `TELAS`, y volver a ejecutar.
Comparar antes y después la estructura y los datos de seguridad para verificar
que no se alteraron. La reversión elimina los datos de P01; se prueba únicamente
con datos descartables. Oracle confirma el DDL implícitamente, por lo que un fallo
parcial requiere inspección antes de reintentar.

## Resultado del bloque 2 — 30/11/2026

Compilación del backend correcta. En un usuario temporal de Oracle se probó
la migración mediante TypeORM: creación de las tres tablas, inserción con ancho
nulo, asociación válida, rechazo de ambas FK inválidas, pareja duplicada,
unidad y estado inválidos, y borrado de un color asociado.
La reversión eliminó las tres tablas y una segunda ejecución volvió a crearlas.
El usuario temporal y sus objetos se eliminaron al finalizar.

Quedan para el bloque de validación completo los metadatos detallados,
la unicidad de nombres, los colores compartidos, la protección ante tablas
preexistentes y la comparación de seguridad antes y después.

## Resultado del bloque 3 — 30/11/2026

Se agregaron `Tela`, `Color` y `TelaColor` en `backend/src/telas/`, con propiedades
en español, PK compuesta y relaciones a los catálogos. `TelasModule` registra
y exporta sus repositorios con `TypeOrmModule.forFeature`; se inyectan mediante
`@InjectRepository`, como los repositorios de autenticación.
Las entidades usan la conexión compartida y `synchronize` continúa desactivado.

La compilación y el test existente del backend pasaron. En un esquema temporal
de Oracle se resolvieron los tres repositorios desde un módulo Nest y se probaron
IDs generados, estado predeterminado, ancho nulo y decimal, carga de relaciones,
un color compartido entre dos telas, actualización del estado, rechazo de una
pareja duplicada y eliminación de una asociación sin borrar el color compartido.
El esquema temporal se eliminó al finalizar.

Quedan pendientes los metadatos detallados, la unicidad de nombres, la protección
ante tablas preexistentes y la comparación de seguridad antes y después.

## Resultado del bloque 4 — 30/11/2026

Se agregó `backend/test/telas-oracle.cjs`, ejecutable desde `backend/` con
`npm run test:telas:oracle`. Compila y valida contra Oracle en un usuario
temporal independiente del esquema de la aplicación.

La ejecución pasó en Oracle Free 23.26.3.0. Se verificaron tipos, precisión,
longitudes, nulabilidad, identity, PK, FK, restricciones únicas, CHECK e índice
por color. También nombres y parejas duplicados, valores obligatorios,
unidades/estados inválidos, referencias inexistentes, colores compartidos
y borrados restringidos. Las cinco tablas preexistentes contempladas provocan
un rechazo sin perder datos, crear tablas adicionales ni registrar la migración.

Se aplicaron las migraciones reales de seguridad de `main` y se cargaron datos
de prueba en sus seis tablas. Para los nombres `MF_USERS`, `MF_ROLES` y
`MF_PERMISSIONS`, ausentes en `main`, se crearon tablas testigo mínimas;
no representan una validación del esquema histórico completo del DER.
Se compararon datos, columnas, restricciones, índices e historial de seguridad
antes y después de ejecutar, revertir y volver a ejecutar P01: sin diferencias.
Una segunda ejecución sin cambios no aplicó ninguna migración adicional.

El usuario temporal se eliminó al finalizar. La migración no se aplicó al
esquema de la aplicación. La compatibilidad con Oracle 19c no se ejecutó:
la instancia disponible es Oracle Free 23.26.3.0.

## KAN-32 — API de telas

Todas las rutas requieren la sesión existente (`mf_access`). Las escrituras
requieren el origen configurado en `WEB_APP`, igual que autenticación.
No se agregan permisos nuevos al catálogo: se requiere un usuario autenticado.

| Método | Ruta | Resultado |
|---|---|---|
| GET | `/api/telas` | Todas las telas, incluidas inactivas, ordenadas por nombre e ID |
| GET | `/api/telas/:idTela` | Una tela |
| POST | `/api/telas` | Alta, devuelve la tela con ID (201) |
| PATCH | `/api/telas/:idTela` | Modificación parcial, devuelve la tela |
| DELETE | `/api/telas/:idTela` | Baja lógica (`activa: N`), sin contenido (204) |

Alta: `nombre` y `unidadMedida` (M/KG) obligatorios;
`anchoReferenciaCm` opcional, número de hasta tres decimales o null;
`activa` opcional (Y/N, predeterminado Y). PATCH admite esos mismos campos
y exige al menos uno. `activa: Y` permite reactivar. La baja conserva relaciones
y es idempotente. Se conserva la unicidad exacta del DER, sin normalizar nombres.
Los nombres vacíos o compuestos solo de espacios se rechazan.

Errores: 400 para datos/IDs inválidos o campos desconocidos, 401 sin sesión,
403 para origen no autorizado, 404 para tela inexistente y 409 para duplicados.
La base resuelve la unicidad también ante escrituras concurrentes.
`npm run test:telas:oracle` incluye pruebas HTTP de esta API usando la base
temporal y la autenticación real; no modifica el esquema de la aplicación.

## KAN-33 — Colores por tela

Usa la misma autenticación y protección de origen que KAN-32.

| Método | Ruta | Resultado |
|---|---|---|
| GET | `/api/colores` | Catálogo compartido, ordenado por nombre e ID |
| GET | `/api/colores/:idColor` | Un color |
| POST | `/api/colores` | Crea un color con `{ "nombre": "Rojo" }` (201) |
| PATCH | `/api/colores/:idColor` | Cambia el nombre en el catálogo compartido |
| DELETE | `/api/colores/:idColor` | Elimina un color sin asociaciones (204) |
| GET | `/api/telas/:idTela/colores` | Colores habilitados para esa tela |
| POST | `/api/telas/:idTela/colores/:idColor` | Asigna un color existente, sin cuerpo (201) |
| DELETE | `/api/telas/:idTela/colores/:idColor` | Quita solo la asociación (204) |

Nombre obligatorio, no vacío, hasta 40 caracteres, único según el DER.
Renombrar un color actualiza su nombre para todas las telas que lo comparten.
Quitar una asociación conserva el catálogo y las asociaciones de otras telas.
Una asociación duplicada o un color aún asociado devuelve 409. Una tela,
color o asociación inexistente devuelve 404; un ID o cuerpo inválido, 400.
Las telas inactivas conservan sus colores y permiten gestionar asociaciones.
No hay estado propio en colores ni asociaciones, conforme al DER.

Las pruebas HTTP de `npm run test:telas:oracle` cubren catálogo, nombres
duplicados, validación, asociación concurrente, colores compartidos, cambio
de nombre, baja de tela con asociaciones y eliminación restringida de colores.

Validación del 06/12/2026: compilación, ESLint del módulo, test unitario existente
y suite Oracle con ambas APIs correctos. Se probó con autenticación real en
un esquema temporal, eliminado al finalizar. No se aplicaron migraciones al
esquema de la aplicación. Continúa sin verificarse Oracle 19c.
