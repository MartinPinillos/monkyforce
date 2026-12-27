# MonkyForce

Proyecto académico de gestión de producción textil.

## Tecnologías

- Backend: NestJS 11.
- Frontend: Angular 21.
- Base de datos: Oracle en Docker.

## Estructura

```text
monkyforce/
├── backend/
├── frontend/
├── docker/
│   └── crear-schema.sh
├── .env.example
└── docker-compose.yml
```

## Requisitos

- Node.js 22, versión 22.12 o superior.
- npm.
- Docker Desktop con el motor iniciado.

En Windows, Docker Desktop necesita virtualización habilitada en BIOS/UEFI
(Intel VT-x o AMD SVM) y el motor WSL 2. Si informa `no virtualization available`,
habilitarla y reiniciar Windows antes de levantar Oracle.

Docker se utiliza para Oracle; backend y frontend se ejecutan con npm.

## Instalación

Clonar el repositorio:

```bash
git clone https://github.com/MartinPinillos/monkyforce.git
cd monkyforce
```

Instalar las dependencias:

```bash
npm install --prefix backend
npx --yes npm@11.6.0 install --prefix frontend
```

Para el frontend se utiliza npm 11.6.0 por un error de instalación con npm 10. Esto no cambia la versión global de npm.

## Base de datos

Copiar `.env.example` como `.env` en la raíz y configurar las contraseñas:

```bash
cp .env.example .env
```

El archivo `.env` es local y no se sube al repositorio.

Configurar también `JWT_SECRET` con un valor aleatorio de al menos 32 bytes
para que el backend pueda arrancar. Se puede generar uno con:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64'))"
```

Validar la configuración sin mostrar contraseñas:

```bash
docker compose config --quiet
```

Levantar Oracle:

```bash
docker compose up -d oracle
```

Ver los logs:

```bash
docker compose logs -f oracle
```

Esperar a que aparezca `MonkyForce schema ready.`. El primer inicio puede tardar varios minutos.

Con `Ctrl+C` se dejan de visualizar los logs; el contenedor continúa funcionando.

Datos de conexión para DBeaver o SQL Developer:

| Campo | Valor |
|---|---|
| Host | localhost |
| Puerto | 1521 |
| Tipo | Service Name |
| Servicio | FREEPDB1 |
| Usuario | Valor de `APP_DB_USERNAME` en `.env` |
| Contraseña | Valor de `APP_DB_PASSWORD` en `.env` |

El script `crear-schema.sh` prepara el usuario/esquema de la aplicación en cada arranque. Los datos se conservan en el volumen `oracle-data`.

## Backend

### Telas y colores

El contrato de P01 está en la [SPEC de telas y colores](docs/specs/telas-colores.md).
La migración crea TELAS, COLORES y TELA_COLOR según el DER v0.2.
Reutiliza la conexión y el historial de TypeORM. No modifica tablas de seguridad.
No se ejecutan migraciones al iniciar el backend.

Desde backend/, con Oracle iniciado y el .env configurado:

~~~bash
npm run migration:show
npm run migration:run
npm run migration:show
~~~

Estos comandos incluyen todas las migraciones pendientes del proyecto.
Para revertir la última migración ejecutada, en un esquema descartable:

~~~bash
npm run migration:revert
~~~

La última migración puede ser de otra funcionalidad: revisar antes el historial.
La reversión de P01 elimina TELA_COLOR, COLORES y TELAS, en ese orden,
incluidos sus datos. Oracle confirma el DDL implícitamente; ante un fallo parcial,
revisar tablas e historial antes de reintentar.

Se rechazan tablas de telas preexistentes, incluidas MF_FABRICS y
MF_FABRIC_COLORS. No se borran ni se convierten automáticamente.
Las entidades Tela, Color y TelaColor están en backend/src/telas/.
TelasModule registra y exporta sus repositorios TypeORM para inyectarlos con
@InjectRepository. Usa la conexión compartida y mantiene synchronize desactivado.

KAN-32 y KAN-33 agregan `/api/telas`, `/api/colores` y
`/api/telas/:idTela/colores`. Requieren sesión; las escrituras también requieren
el origen `WEB_APP`. La baja de telas es lógica y quitar un color de una tela
conserva el catálogo compartido. Rutas, cuerpos y errores están en la SPEC.

Para repetir la validación de P01 y las APIs en Oracle, desde backend/:

```bash
npm run test:telas:oracle
```

Usa APP_DB_CONNECT_STRING y ORACLE_PWD del .env para conectar como SYSTEM,
y JWT_SECRET para probar la autenticación real de las APIs.
Crea un usuario temporal, aplica las migraciones de seguridad y prueba P01
sin modificar el esquema de la aplicación. El usuario se elimina al terminar,
incluso si falla una comprobación. Los cinco mensajes de tablas preexistentes
son rechazos esperados; el resultado final debe indicar OK y salir con código 0.

En una terminal:

```bash
npm --prefix backend run start:dev
```

Disponible en http://localhost:3000.

## Frontend

En otra terminal:

```bash
npm --prefix frontend start
```

Disponible en http://localhost:4200.

## Detener el entorno

Para detener backend y frontend, presionar `Ctrl+C` en sus terminales.

Para detener Oracle:

```bash
docker compose stop oracle
```
