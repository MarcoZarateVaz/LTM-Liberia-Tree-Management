# LTM · Liberia Tree Management

Prototipo interactivo de una PWA para supervisar una inversión forestal. Incluye un inventario inicial de 1,800 árboles ficticios de Liberia Plantation, desde `LIB-0001` hasta `LIB-1800`, y espacios de ejemplo para presentar el producto a otras organizaciones. La interfaz abre en inglés y ofrece español, temas claro y oscuro y una vista de campo adaptada al teléfono.

## Versión 0.2

**Platform Owner** pide una contraseña en la bienvenida, en el selector de perfiles y al abrir el enlace directo `#/owner`. El acceso se vuelve a bloquear al recargar, cambiar de perfil o volver a la bienvenida. **Investor / Administrator** y **Field Worker** siguen disponibles desde la bienvenida. La contraseña se comprueba en el navegador y sirve para evitar accesos casuales en la demo. Puedes confirmar la versión en **Settings**.

### Actualizar la copia local

Detén la copia anterior con **Ctrl + C** y descomprime el ZIP de la 0.2 en una carpeta nueva. En el Explorador de Windows, abre la carpeta donde está `package.json`, escribe `cmd` en la barra de direcciones y pulsa **Enter**. Ejecuta `npm ci` y después `npm run dev`.

Usa la misma dirección local y el mismo perfil de navegador que usabas antes para conservar los árboles e inspecciones de la demo. Normalmente es `http://localhost:5173/`. Esta actualización conserva la base de datos existente.

### Actualizar el sitio de GitHub Pages

1. Abre el repositorio actual en GitHub. En **Code → Add file → Upload files**, arrastra la carpeta `src` y los archivos `package.json`, `package-lock.json` y `README.md` desde el ZIP descomprimido. Guarda el cambio en `main` con **Commit changes**.
2. Abre **Actions → Deploy LTM to GitHub Pages → Run workflow** y ejecuta el flujo en `main`.
3. Cuando la ejecución termine en verde, abre el mismo enlace de Pages. En Windows, **Ctrl + F5** refresca la página si aún ves la versión anterior. Comprueba que **Settings** muestra `0.2.0` y que **Platform Owner** pide la contraseña.

## Ejecutar localmente

Se requiere Node.js **22.12 o posterior** y npm.

```bash
npm ci
npm run dev
```

Abre la dirección que muestra Vite, normalmente `http://localhost:5173/`. La pantalla inicial permite elegir **Investor / Administrator**, **Field Worker** o **Platform Owner**. El selector de perfil de la cabecera permite alternar entre ellos durante la demo.

| Comando | Resultado |
| --- | --- |
| `npm run dev` | Servidor local con recarga al editar |
| `npm run check` | Comprobación de tipos de TypeScript |
| `npm run build` | Comprobación de tipos y compilación estática en `dist/` |
| `npm run preview` | Vista local de la compilación de producción |

## Recorrido de demostración

1. Entra como **Investor / Administrator**. En **Overview**, revisa cobertura, distribución de salud, crecimiento, actividad y fotos. Las métricas se derivan del inventario y las inspecciones de la organización activa.
2. Abre **Tree inventory** y busca `LIB-0001`. Combina filtros de especie, sector, salud o verificación, ordena y cambia de página. En el expediente, compara dos fechas de medición y descarga la etiqueta QR en PNG. Desde la selección del inventario o **QR labels** puedes preparar varias etiquetas para imprimir en una misma hoja.
3. En **Plantation map**, acerca la vista, selecciona un sector y busca el identificador. El mapa lleva del marcador al expediente. Prueba el terreno local y la capa de OpenStreetMap cuando haya conexión.
4. Cambia a **Field Worker** y escanea la etiqueta o usa la búsqueda manual. Inicia una inspección, confirma el árbol y usa la evidencia de demostración para rellenar una ubicación simulada y una foto ilustrativa. Introduce las mediciones, selecciona un estado de salud, escribe una observación y revisa el resumen antes de guardar. Recarga la página y comprueba el historial del árbol y la actividad de campo.
5. Vuelve al perfil de inversionista. En **Verification**, abre el árbol y revisa la evidencia, la fuente de la ubicación y la distancia entre coordenadas. Aprueba la evidencia o solicita otra inspección. **Random audit** permite elegir el tamaño de una muestra para pedir nuevas evidencias. En **Field workers** y **Tasks** puedes incorporar personal, asignar sectores y árboles y completar tareas. En **Alerts** puedes abrir los registros vinculados y marcar avisos como leídos.
6. En **Reports**, elige un reporte y expórtalo como CSV. Abre el resumen ejecutivo imprimible y elige **Guardar como PDF** en el cuadro de impresión del navegador.
7. Selecciona **Platform Owner** e ingresa la contraseña de demostración para consultar las métricas globales, el directorio de clientes y el uso de almacenamiento simulado. Crea o edita una organización y abre su espacio de inversionista. Entre demostraciones, utiliza **Settings → Reset demo data** para recuperar el conjunto inicial. La segunda confirmación elimina los cambios locales de la demo.

El selector de idioma de la bienvenida y **Settings → Language** permiten alternar entre inglés y español. Los identificadores, los nombres propios y el texto que introduces conservan su valor original.

## PWA, cámara y modo sin conexión

Para probar el service worker usa una compilación de producción. En la primera visita, mantén la conexión hasta que se activen el service worker y su caché. La pestaña **Application → Service Workers** de Chromium permite comprobarlo.

```bash
npm run build
npm run preview
```

- **Instalación.** En Chrome o Edge de escritorio y en navegadores compatibles de Android, abre el menú del navegador y elige la opción de instalación. Si el navegador ofrece el aviso, aparece también **Settings → Install app**. En Safari para iOS, usa **Compartir → Agregar a pantalla de inicio**. El navegador decide cuándo ofrece instalación según el dispositivo, la política del sitio y el contexto.
- **Prueba offline.** Abre la compilación, espera a que el service worker controle la página y activa **Offline** en las herramientas de desarrollo. Recarga y verifica que puedes abrir el inventario, el terreno local y el expediente, y que una inspección de demostración se conserva tras recargar. El indicador de conexión refleja el estado que comunica el navegador. IndexedDB guarda los cambios en ese perfil del navegador y origen web.
- **Mapa.** El terreno, los sectores y las coordenadas registradas son ficticios. El esquema se dibuja localmente. Al seleccionar OpenStreetMap, el navegador solicita los mosaicos visibles a su servicio público, con atribución en el mapa. La PWA retorna al esquema si se cae la conexión o falla la carga de la cartografía. El service worker precarga la aplicación y sus recursos locales. La capa de mosaicos requiere red. [Condiciones de uso de mosaicos de OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/)
- **Cámara y ubicación.** La lectura del QR utiliza la cámara con tu permiso. La inspección puede solicitar GPS y abrir el selector de fotos o la cámara del dispositivo, según el navegador. Usa HTTPS en el teléfono o `localhost` en el equipo donde corre el navegador. Ante permisos denegados o hardware incompatible, puedes buscar el ID de forma manual, elegir un archivo de imagen, usar evidencia simulada o continuar sin ubicación ni foto. La interfaz muestra la fuente de cada evidencia.
- **Etiquetas entre dispositivos.** Cada QR contiene la URL del expediente y su identificador, con la ruta de publicación de LTM. Para abrirlo con la cámara normal de otro teléfono, genera e imprime las etiquetas desde la URL HTTPS definitiva. Un QR que apunta a `localhost` solo sirve como enlace web en el equipo que ejecuta la app. Las operaciones locales de un dispositivo se conservan en ese dispositivo.

## Publicar en GitHub Pages

1. Crea un repositorio de GitHub que admita Pages y sube el código fuente y `package-lock.json`, incluida la carpeta `.github/workflows/`.
2. Abre **Settings → Pages → Build and deployment** y selecciona **GitHub Actions** como fuente.
3. Cuando autorices la publicación, abre **Actions → Deploy LTM to GitHub Pages → Run workflow** y elige la rama que contiene el prototipo. El flujo requiere ese lanzamiento manual.
4. Abre la URL del entorno **github-pages** que devuelve la ejecución. Repite la comprobación del enlace directo y genera las etiquetas desde esa URL.

El workflow usa Node.js 22, instala las dependencias con el lockfile, comprueba tipos, construye el proyecto y publica `dist/`. Obtiene la ruta base de la configuración de Pages. HashRouter conserva la parte `#/trees/LIB-0001` en el cliente y el manifiesto, el service worker y los recursos se resuelven dentro de la ruta publicada. El mismo flujo sirve tanto para repositorios de proyecto como para sitios en la raíz.

### Probar una ruta de repositorio antes de publicar

En macOS o Linux, usa estos comandos.

```bash
PAGES_BASE=/mi-repositorio/ npm run build
PAGES_BASE=/mi-repositorio/ npm run preview -- --host localhost --port 4173 --strictPort
```

En PowerShell, establece `$env:PAGES_BASE = "/mi-repositorio/"` antes de ejecutar la compilación y la vista previa.

Abre `http://localhost:4173/mi-repositorio/` y después `http://localhost:4173/mi-repositorio/#/trees/LIB-0001`. Comprueba que cargan las imágenes y la ficha al recargar, y que se registran el manifiesto y el service worker bajo `/mi-repositorio/`. Verifica que el QR generado conserva ese prefijo al decodificarlo. Detén la vista previa y ejecuta una compilación sin `PAGES_BASE` para regresar a una salida para la raíz. En PowerShell, elimina la variable de la sesión con `Remove-Item Env:PAGES_BASE`.

## Verificación del prototipo

- Para la versión 0.2, la prueba de interfaz simulada comprobó la contraseña correcta e incorrecta, el acceso directo a `#/owner`, el bloqueo al recargar o cambiar de perfil y el indicador de versión. También pasaron las compilaciones para raíz y para la ruta de GitHub Pages.
- Pasaron `npm run check` y las compilaciones de producción para raíz y para una ruta de repositorio. La compilación de subdirectorio se comprobó revisando sus recursos, el alcance del service worker, el precaché y los iconos.
- Las pruebas con DOM e IndexedDB simulados recorrieron perfiles e idioma, búsqueda de inventario, expediente, mapa, módulos administrativos y guardado de una inspección. La nueva inspección actualizó el estado del árbol y las cifras del dashboard. También se probaron escrituras concurrentes, adjuntos y aislamiento entre organizaciones.
- Se decodificaron los QR de `LIB-0001` y `LIB-1800` y se comprobaron los enlaces de expediente con el prefijo de GitHub Pages.
- La vista previa compartida agotó su tiempo de espera. Quedan pendientes la revisión visual en un navegador real y las pruebas de instalación, funcionamiento offline en el dispositivo, cámara y GPS físicos.

## Datos y alcance

- El generador usa una semilla fija para identificadores, estados, mediciones y coordenadas. Las fechas se calculan a partir del día de la primera carga o del restablecimiento, así que las tareas e inspecciones se mantienen cerca del día de la demostración.
- Las personas y entidades del conjunto inicial son ficticias. Las fotos y la vista aérea son imágenes originales generadas para ilustrar el producto y representan escenas ficticias. Se sirven como archivos WebP locales. La cartografía opcional conserva el crédito de sus colaboradores. [Atribución de OpenStreetMap](https://www.openstreetmap.org/copyright)
- Dexie gestiona inventario, inspecciones, organizaciones, alertas, personal, tareas y evidencias en IndexedDB. LocalStorage conserva únicamente preferencias de la app. Cada origen web, ruta base y perfil de navegador tiene su propia copia. El espacio disponible depende de la cuota del navegador. Borrar su almacenamiento elimina los cambios locales.
- Los perfiles y la separación entre organizaciones sirven para demostrar la navegación y el alcance de los datos. El sitio estático comprueba la contraseña de **Platform Owner** en el navegador. Usa únicamente evidencia de prueba durante una presentación.
- La revisión, las auditorías y el umbral de distancia de 75 m ayudan a explicar el posible flujo de verificación. La distancia se calcula contra un punto de registro simulado y cualquier estado requiere interpretación humana. Las capacidades de cámara, GPS e instalación deben comprobarse en los teléfonos y navegadores de la presentación.
- Los CSV y el resumen imprimible son exportaciones del estado local actual. Las fotos elegidas en el flujo de campo se conservan en el navegador que guardó la inspección.

## Estructura y evolución

| Ruta | Responsabilidad |
| --- | --- |
| `src/app/` | Navegación, perfiles de demo y preferencias |
| `src/pages/` y `src/features/` | Páginas, flujos y componentes específicos de cada módulo |
| `src/models.ts` y `src/data/` | Modelos TypeScript, generación de datos simulados y utilidades |
| `src/repository/` y `src/hooks/` | Operaciones sobre IndexedDB y consultas reactivas |
| `src/i18n.ts` y `src/styles/` | Etiquetas bilingües y sistema visual |
| `public/`, `vite.config.ts` y `.github/workflows/` | Recursos locales, compilación, PWA y despliegue |

Una versión comercial necesitaría autenticación, autorización por organización y rol, API y base de datos compartida, almacenamiento de fotos con permisos, sincronización con resolución de conflictos, respaldo y trazabilidad de cambios. También requeriría vincular etiquetas con registros de campo levantados y validados, definir políticas de retención y consentimiento y probar los criterios de revisión con datos autorizados. La capa de repositorio permite conectar posteriormente esas operaciones a una API.
