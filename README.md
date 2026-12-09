# Sistema de Gestión de Voluntarios
### Fundación Casa Amandita del Adulto Mayor

Aplicación web full-stack diseñada para digitalizar y centralizar la administración de voluntarios y pasantes del comedor comunitario **Fundación Casa Amandita del Adulto Mayor**, ubicado en La Paz, Bolivia.

El sistema permite gestionar integralmente el ciclo de participación de los voluntarios, desde su registro e incorporación hasta la finalización de sus actividades, manteniendo un historial organizado de su información, horarios y asistencias.

Entre sus principales capacidades se encuentran la administración de cuentas, el control documental, la planificación de horarios semanales, el seguimiento de asistencias, el registro de observaciones, la visualización de indicadores de gestión y la generación de reportes institucionales y actas de finalización en formatos PDF y Excel.

---

## Tabla de Contenidos

1. [Arquitectura y Tecnologías](#1-arquitectura-y-tecnologías)
2. [Módulos y Funcionalidades](#2-módulos-y-funcionalidades)
3. [Estructura del Proyecto](#3-estructura-del-proyecto)
4. [Modelo de Base de Datos](#4-modelo-de-base-de-datos)
5. [Requisitos Previos](#5-requisitos-previos)
6. [Variables de Entorno](#6-variables-de-entorno)
7. [Instalación y Ejecución](#7-instalación-y-ejecución)
8. [Pruebas Automatizadas](#8-pruebas-automatizadas)
9. [Compilación y Despliegue](#9-compilación-y-despliegue)
10. [Endpoints de la API](#10-endpoints-de-la-api)

---

## 1. Arquitectura y Tecnologías

El proyecto implementa una arquitectura cliente-servidor desacoplada, separando la interfaz de usuario, la lógica de negocio y la persistencia de datos.

La solución utiliza TypeScript para mantener contratos tipados y validaciones consistentes entre sus diferentes componentes.

### Frontend

Desarrollado con tecnologías modernas para la construcción de interfaces web reactivas y modulares.

| Tecnología | Función |
|---|---|
| Vue.js 3 | Framework principal de la interfaz, utilizando Composition API y `<script setup>`. |
| TypeScript | Tipado estático y definición de contratos. |
| Vite | Herramienta de desarrollo y compilación. |
| Pinia | Gestión centralizada del estado de la aplicación. |
| Vue Router 4 | Navegación y protección de rutas. |
| Fetch API | Comunicación HTTP con el backend. |

**Características técnicas:**
- Organización modular de los estados mediante Pinia (`auth`, `voluntario`, `horario`, `asistencia`, `observacion` y `dashboard`).
- Protección de rutas mediante guardas de autenticación (`requiresAuth` y `guestOnly`).
- Cliente HTTP centralizado con gestión de tiempos de espera mediante `AbortController`.
- Incorporación automática del token JWT en las solicitudes protegidas.
- Detección y gestión de sesiones expiradas mediante respuestas HTTP `401`.

### Backend

Desarrollado mediante una arquitectura por capas que separa las responsabilidades de comunicación, procesamiento y lógica de negocio.

| Tecnología | Función |
|---|---|
| Node.js | Entorno de ejecución. |
| Express.js | Framework para la construcción de la API REST. |
| TypeScript | Tipado estático y organización del código. |
| Zod | Validación de datos y variables de entorno. |
| JSON Web Token | Autenticación y autorización mediante tokens. |
| PDFKit | Generación de documentos PDF. |
| ExcelJS | Generación de reportes Excel. |
| pg | Conexión y comunicación con PostgreSQL. |
| bcrypt | Algoritmo de hash para contraseñas. |

**Características técnicas:**
- Arquitectura de tres capas: Rutas → Controladores → Servicios.
- Validación de parámetros, consultas y cuerpos de las peticiones mediante Zod.
- Autenticación basada en JWT con verificación del estado de las cuentas administrativas.
- Manejo centralizado de errores.
- Gestión de conexiones y transacciones con PostgreSQL.
- Generación dinámica de reportes y documentos institucionales.
- Configuración de la zona horaria de Bolivia (`America/La_Paz`, UTC-4).

### Base de Datos

| Tecnología | Función |
|---|---|
| PostgreSQL 18 | Sistema de gestión de base de datos relacional. |
| Neon DB | Servicio de alojamiento de PostgreSQL en la nube. |
| pgcrypto | Funciones criptográficas para el tratamiento de contraseñas. |

**Características técnicas:**
- Restricciones de integridad mediante `CHECK`, claves únicas e índices.
- Triggers para automatizar operaciones y validar reglas de negocio.
- Registro histórico de cambios de estado.
- Protección de la integridad de horarios y asistencias.
- Conexiones seguras mediante SSL.

---

## 2. Módulos y Funcionalidades

El sistema está organizado en módulos funcionales que permiten administrar los diferentes procesos operativos de la institución.

### 2.1. Autenticación y Administración de Usuarios

- Inicio y cierre de sesión mediante autenticación JWT.
- Registro de nuevas cuentas administrativas.
- Consulta y edición de perfiles.
- Cambio de contraseñas.
- Activación y desactivación de cuentas.
- Restricción de autodesactivación de la cuenta autenticada.

**Consideración:** El campo `cargo` tiene carácter informativo. Todos los administradores activos cuentan con los mismos permisos operativos dentro del sistema.

### 2.2. Gestión de Voluntarios y Pasantes

- Registro de nuevos voluntarios y pasantes.
- Diferenciación por tipo de vinculación institucional.
- Validación de unicidad del Carnet de Identidad.
- Consulta y búsqueda por nombre, CI, institución o carrera.
- Filtros combinables por tipo de vinculación y estado.
- Visualización de fichas individuales.
- Edición de información personal y académica.

### 2.3. Control Documental

Permite realizar el seguimiento de los requisitos documentales necesarios para la incorporación de cada integrante.

- Control de entrega de copia del Carnet de Identidad.
- Control de firma del código de conducta.
- Actualización individual del estado de cada requisito.
- Identificación de documentación pendiente.

### 2.4. Gestión de Horarios

Permite organizar y consultar las jornadas semanales de los voluntarios.

- Visualización general de horarios en una cuadrícula semanal.
- Organización de jornadas de lunes a sábado.
- Asignación y modificación de días y rangos horarios.
- Cálculo automático de horas asignadas.
- Conservación del historial de horarios mediante versiones.
- Asociación de cada horario con su respectivo periodo de voluntariado.

### 2.5. Gestión de Estados y Periodos de Voluntariado

Administra el ciclo de participación de cada integrante mediante tres estados:

- **Activo:** Voluntario que participa actualmente en las actividades.
- **Inactivo:** Voluntario temporalmente inhabilitado para realizar modificaciones operativas.
- **Finalizado:** Voluntario cuyo periodo de participación ha concluido.

**Funcionalidades:**
- Actualización del estado de participación.
- Registro de fechas de conclusión.
- Cierre automático de los horarios vigentes al finalizar un periodo.
- Restricción de modificaciones para voluntarios inactivos o finalizados.
- Reactivación mediante la creación de un nuevo periodo independiente.
- Conservación del historial de periodos y horarios anteriores.

### 2.6. Control de Asistencias

Permite registrar y consultar la participación diaria de los voluntarios.

- Identificación automática de voluntarios habilitados según su periodo activo y horario asignado.
- Consulta de asistencias por fecha.
- Registro de estados `Presente` y `Ausente`.
- Modificación de registros existentes.
- Validación de asistencias según los horarios vigentes.
- Consulta histórica por fecha y voluntario.
- Visualización de estadísticas individuales de asistencia y ausencia.

### 2.7. Gestión de Observaciones

Permite mantener un registro de acontecimientos y observaciones relacionados con cada voluntario.

- Registro de nuevas observaciones.
- Consulta del historial individual.
- Edición y eliminación de registros.
- Identificación automática del administrador responsable.
- Registro de fecha y hora de creación.

### 2.8. Dashboard, Reportes y Actas

Centraliza información relevante para facilitar el seguimiento y la administración institucional.

**Dashboard:**
- Total de voluntarios registrados.
- Distribución de voluntarios por estado.
- Asistencias y ausencias del día.
- Próximas jornadas de los siguientes siete días.
- Alertas de documentación pendiente.

**Reportes institucionales:**
- Exportación de nóminas generales.
- Generación de reportes filtrados por estado.
- Descarga de documentos en formatos `.xlsx` y `.pdf`.

**Actas de finalización:**
- Generación de actas individuales por periodo concluido.
- Incorporación del logotipo institucional.
- Inclusión de información personal y académica.
- Espacio destinado a la firma correspondiente.
- Descarga en formato PDF.

---

## 3. Estructura del Proyecto

El repositorio está organizado en dos componentes principales: `backend` y `frontend`.

```text
Sistema-de-Gestion-de-Voluntarios/
│
├── backend/
│   ├── src/
│   │   ├── assets/              # Recursos estáticos institucionales
│   │   ├── config/              # Configuración y conexión a PostgreSQL
│   │   ├── controllers/         # Controladores de los módulos
│   │   ├── middlewares/         # Autenticación y manejo de errores
│   │   ├── routes/              # Definición de endpoints REST
│   │   ├── services/            # Lógica de negocio y operaciones
│   │   ├── app.ts               # Configuración de Express
│   │   └── server.ts            # Punto de entrada del servidor
│   │
│   ├── tests/                   # Pruebas automatizadas
│   ├── .env.example             # Plantilla de variables de entorno
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── public/                  # Recursos públicos
│   ├── src/
│   │   ├── __tests__/           # Pruebas automatizadas
│   │   ├── assets/              # Recursos gráficos y logotipos
│   │   ├── components/          # Componentes reutilizables
│   │   ├── router/              # Configuración de rutas
│   │   ├── services/            # Comunicación con la API
│   │   ├── stores/              # Estados globales con Pinia
│   │   ├── styles/              # Estilos y tema visual
│   │   ├── types/               # Interfaces y tipos TypeScript
│   │   ├── views/               # Vistas principales
│   │   ├── App.vue              # Componente raíz
│   │   └── main.ts              # Inicialización de la aplicación
│   │
│   ├── .env.example             # Plantilla de variables de entorno
│   ├── package.json
│   └── vite.config.ts
│
└── README.md
```

---

## 4. Modelo de Base de Datos

La base de datos está implementada en PostgreSQL y cuenta con siete tablas principales que permiten gestionar la información operativa y conservar el historial de participación de los voluntarios.

| Tabla | Descripción |
|---|---|
| `administrador` | Almacena las cuentas administrativas y sus credenciales de acceso. |
| `voluntario` | Contiene los datos personales, académicos y documentales de cada integrante. |
| `periodo_voluntariado` | Registra los diferentes periodos de participación y sus respectivos estados. |
| `historial_estado_voluntario` | Conserva los cambios de estado de los periodos de voluntariado. |
| `horario` | Almacena los horarios semanales, sus versiones y fechas de vigencia. |
| `asistencia` | Registra la asistencia diaria de los voluntarios. |
| `observacion` | Almacena las observaciones asociadas a cada voluntario y administrador. |

### Reglas de Integridad y Automatización

La base de datos incorpora mecanismos para garantizar la consistencia de la información:

- **Contraseñas:** El trigger `trg_hash_password_administrador` utiliza `pgcrypto` y `crypt()` con `gen_salt('bf', 12)` para generar el hash de las contraseñas.
- **Periodos:** El índice único parcial `uq_periodo_vigente` impide que un voluntario tenga más de un periodo no finalizado simultáneamente.
- **Historial:** El trigger `trg_registrar_historial_estado` registra automáticamente la creación y los cambios de estado de los periodos.
- **Asistencias:** El trigger `trg_asistencia_horario` verifica que exista un horario vigente para el día correspondiente.
- **Horarios:** Se conservan las fechas de vigencia y el número de versión de cada horario.

---

## 5. Requisitos Previos

Para ejecutar el proyecto en un entorno local se necesitan las siguientes herramientas:

| Herramienta | Versión |
|---|---|
| Node.js | v20.x o superior (recomendado v22 LTS) |
| npm | v10.x o superior |
| PostgreSQL | Compatible con PostgreSQL 18 |
| Git | Para clonar y administrar el repositorio |

También se necesita una instancia de PostgreSQL, local o alojada en Neon DB, con el esquema, las funciones, los índices y los triggers correspondientes previamente inicializados.

---

## 6. Variables de Entorno

El proyecto utiliza archivos `.env` independientes para configurar el backend y el frontend.

### 6.1. Backend

Crear el archivo `backend/.env` tomando como referencia `backend/.env.example`.

```env
NODE_ENV=development
PORT=3000

CORS_ORIGIN=http://localhost:5173

DATABASE_URL=postgresql://usuario:password@ep-xxxxx.us-east-2.aws.neon.tech/neondb?sslmode=require

JWT_SECRET=reemplazar_por_una_clave_secreta_segura_de_al_menos_32_caracteres
JWT_EXPIRES_IN=8h
```

**Descripción de las variables:**

| Variable | Descripción |
|---|---|
| `NODE_ENV` | Define el entorno de ejecución. |
| `PORT` | Puerto del servidor backend. |
| `CORS_ORIGIN` | Origen autorizado para las solicitudes del frontend. |
| `DATABASE_URL` | Cadena de conexión a PostgreSQL. |
| `JWT_SECRET` | Clave secreta utilizada para firmar los tokens JWT. |
| `JWT_EXPIRES_IN` | Tiempo de expiración de los tokens. |

**Importante:** El backend valida las variables de entorno mediante Zod durante el inicio de la aplicación. La variable `JWT_SECRET` debe contener al menos 32 caracteres.

### 6.2. Frontend

Crear el archivo `frontend/.env` tomando como referencia `frontend/.env.example`.

```env
VITE_API_BASE_URL=http://localhost:3000/api
```

Esta variable establece la dirección base utilizada por el frontend para comunicarse con la API.

---

## 7. Instalación y Ejecución

Para ejecutar el proyecto en un entorno de desarrollo es necesario iniciar el backend y el frontend por separado.

### 7.1. Obtener el Proyecto

Clonar el repositorio:

```bash
git clone <URL_DEL_REPOSITORIO>
```

Ingresar al directorio:

```bash
cd Sistema-de-Gestion-de-Voluntarios
```

### 7.2. Iniciar el Backend

Abrir una terminal y ejecutar:

```bash
cd backend
npm install
npm run dev
```

El servidor estará disponible en:

```text
http://localhost:3000
```

Para verificar su funcionamiento, consultar el endpoint:

```text
GET http://localhost:3000/api/health
```

### 7.3. Iniciar el Frontend

Abrir una segunda terminal y ejecutar:

```bash
cd frontend
npm install
npm run dev
```

La aplicación web estará disponible en:

```text
http://localhost:5173
```

Una vez iniciados ambos componentes y configurada correctamente la conexión con PostgreSQL, el sistema estará listo para utilizarse en el entorno local.

---

## 8. Pruebas Automatizadas

El proyecto incorpora pruebas automatizadas utilizando **Vitest**, con herramientas complementarias para verificar el comportamiento del backend y frontend.

**Backend:**
- Vitest para la ejecución de pruebas.
- Supertest para pruebas de endpoints y solicitudes HTTP.

**Frontend:**
- Vitest para la ejecución de pruebas.
- Vue Test Utils para pruebas de componentes y vistas.

Las pruebas contemplan diferentes aspectos del sistema, entre ellos autenticación, reglas de negocio, operaciones de datos, generación de archivos, navegación y componentes de interfaz.

### Ejecutar las pruebas del Backend

```bash
cd backend
npm run test
```

### Ejecutar las pruebas del Frontend

```bash
cd frontend
npm run test:unit
```

---

## 9. Compilación y Despliegue

El despliegue del sistema utiliza **Render** para alojar el frontend y backend, mientras que **Neon DB** proporciona el servicio de base de datos PostgreSQL.

### 9.1. Base de Datos (Neon DB)

Antes de desplegar la aplicación, verificar que la base de datos tenga correctamente configurados:

- Las siete tablas principales.
- Las restricciones e índices correspondientes.
- La extensión `pgcrypto`.
- Las funciones y triggers:
  - `trg_hash_password_administrador`
  - `trg_registrar_historial_estado`
  - `trg_asistencia_horario`
- Un registro administrativo activo para permitir el primer inicio de sesión.

También se debe disponer de la cadena de conexión correspondiente, utilizando SSL.

### 9.2. Backend (Render - Web Service)

Crear un servicio de tipo **Web Service** en Render y configurar los siguientes parámetros:

| Configuración | Valor |
|---|---|
| Root Directory | `backend` |
| Build Command | `npm ci && npm run build` |
| Start Command | `npm run start` |

El proceso de compilación genera los archivos JavaScript en `dist/` y copia el recurso institucional `src/assets/logo-documento.jpeg`.

**Variables de entorno:**

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Cadena de conexión de Neon DB con SSL. |
| `JWT_SECRET` | Clave secreta segura de al menos 32 caracteres. |
| `JWT_EXPIRES_IN` | `8h` |
| `CORS_ORIGIN` | URL pública del frontend en Render. |

Ejemplo:

```env
NODE_ENV=production
DATABASE_URL=<CADENA_DE_CONEXION_NEON>
JWT_SECRET=<CLAVE_SECRETA_SEGURA>
JWT_EXPIRES_IN=8h
CORS_ORIGIN=https://<tu-frontend>.onrender.com
```

El backend ejecutará el comando `npm run start`, que inicia el servidor mediante:

```bash
node dist/src/server.js
```

### 9.3. Frontend (Render - Static Site)

Crear un servicio de tipo **Static Site** en Render con la siguiente configuración:

| Configuración | Valor |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |

**Variable de entorno:**

```env
VITE_API_BASE_URL=https://<tu-backend>.onrender.com/api
```

### 9.4. Configuración de Rutas SPA

Debido a que el frontend utiliza Vue Router, es necesario configurar una regla de redireccionamiento para permitir el acceso directo a las rutas internas de la aplicación.

En Render, ingresar a la configuración de **Redirects/Rewrites** y agregar:

| Tipo | Source | Destination |
|---|---|---|
| Rewrite | `/*` | `/index.html` |

Esta configuración permite que las rutas internas sean gestionadas correctamente por Vue Router.

---

## 10. Endpoints de la API

La comunicación entre el frontend y el backend se realiza mediante una API REST.

Todas las rutas requieren autenticación mediante la cabecera `Authorization: Bearer <token>`, excepto los endpoints públicos `/api/health` y `/api/auth/login`.

### 10.1. Sistema y Autenticación

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/health` | Verificación del estado del servicio. |
| POST | `/api/auth/login` | Inicio de sesión y emisión del token JWT. |
| GET | `/api/auth/me` | Consulta del administrador autenticado. |
| POST | `/api/auth/logout` | Cierre de sesión. |
| GET | `/api/auth/administradores` | Listado de administradores. |
| POST | `/api/auth/register` | Registro de administradores. |
| PUT | `/api/auth/administradores/:id` | Edición de administradores. |
| PATCH | `/api/auth/administradores/:id/estado` | Activación o desactivación de cuentas. |

### 10.2. Gestión de Voluntarios

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/voluntarios` | Listado general con filtros. |
| POST | `/api/voluntarios` | Registro de voluntarios y creación de su periodo inicial. |
| GET | `/api/voluntarios/:id` | Consulta de información e historial del voluntario. |
| PUT | `/api/voluntarios/:id` | Edición de información personal. |
| PATCH | `/api/voluntarios/:id/documentacion` | Actualización de requisitos documentales. |
| PATCH | `/api/voluntarios/:id/estado` | Cambio de estado del periodo. |
| POST | `/api/voluntarios/:id/reactivar` | Reactivación mediante un nuevo periodo. |

### 10.3. Gestión de Horarios

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/horarios/general` | Consulta general de horarios semanales. |
| GET | `/api/horarios/:id` | Consulta del horario y su historial versionado. |
| PUT | `/api/horarios/:id` | Actualización del horario. |

### 10.4. Control de Asistencias

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/asistencias/diaria` | Consulta de voluntarios habilitados y asistencias de una fecha (`?fecha=`). |
| GET | `/api/asistencias` | Consulta de asistencias con filtros. |
| POST | `/api/asistencias` | Registro individual de asistencia. |
| GET | `/api/asistencias/voluntario/:voluntarioId` | Consulta del historial y estadísticas individuales. |
| PUT | `/api/asistencias/:id` | Actualización de un registro de asistencia. |
| PATCH | `/api/asistencias/:id` | Modificación del estado de asistencia. |

### 10.5. Gestión de Observaciones

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/observaciones` | Listado de observaciones. |
| POST | `/api/observaciones` | Registro de observaciones. |
| GET | `/api/observaciones/voluntario/:voluntarioId` | Historial de observaciones por voluntario. |
| PUT | `/api/observaciones/:id` | Edición de observaciones. |
| DELETE | `/api/observaciones/:id` | Eliminación de observaciones. |

### 10.6. Dashboard y Reportes

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/dashboard/kpis` | Consulta de indicadores generales (`?fecha=`). |
| GET | `/api/reportes/voluntarios/excel` | Generación y descarga de reportes Excel. |
| GET | `/api/reportes/voluntarios/pdf` | Generación y descarga de reportes PDF. |
| GET | `/api/reportes/actas/:periodoId` | Generación y descarga del acta de finalización de un periodo. |

---

**Fundación Casa Amandita del Adulto Mayor**  
La Paz, Bolivia.

**Sistema de Gestión de Voluntarios** — Plataforma de administración y seguimiento institucional.
