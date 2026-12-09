# Naye Photo

Aplicación Web Progresiva (PWA) ultraligera, 100 % en español y de costo cero en servidores, diseñada para operar con fluidez en 1 o 2 teléfonos móviles (Android en Google Chrome e iOS en Safari) para sesiones fotográficas de mascotas con croma e inteligencia artificial.

## Características principales

- **Arquitectura ultraligera sin dependencias pesadas:** React + Vite + TypeScript + Tailwind CSS puro, iconos SVG inline nativos y cero fuentes externas voluminosas.
- **Costo cero de infraestructura y almacenamiento 100 % local:** Sin base de datos remota ni almacenamiento en la nube. Las campañas, fondos comprimidos y logotipo de marca de agua se guardan localmente en **IndexedDB** y **localStorage** del teléfono.
- **3 campañas precargadas y editables:** *Navidad*, *Halloween* y *Día de la Amistad (30 de julio)*, cada una con edición libre de instrucciones/prompt y botón **"Restablecer prompt por defecto"**.
- **Asistente guiado "+ Otra campaña" en 4 pasos:** Nombre, instrucciones/prompt, carga comprimida de 3 a 5 fondos locales y activación inmediata.
- **Optimización extrema de tokens:** Redimensionamiento y compresión automática en el navegador mediante Canvas API (máximo 1024 px o 1280 px) e instrucciones ultracortas antes de enviar imágenes a la IA.
- **Conexión flexible al plan de IA del usuario:**
  - **Modo 1 (API Key propia / Google AI Studio):** Pega tu API Key en `localStorage` con control local de contador diario para proteger tu cuota gratuita o de pago.
  - **Modo 2 (Flujo Asistido sin costo de API / Gemini Web o App):** Copia la instrucción ultracorta, prepara los archivos comprimidos y abre Gemini directamente para usar tu suscripción personal (gratuita o Pro) sin gastar API.
- **6 relaciones de aspecto exactas y calidad ajustable:** `9:16`, `16:9`, `1:1`, `3:2`, `4:3` y `4:5`, con selección entre calidad *Estándar ligera* y *Alta*.
- **Marca de agua opcional 100 % local (0 tokens de IA):** Activación con interruptor, carga desde archivo PNG/WebP transparente o enlace directo (URL con validación y caché local), esquina configurable, tamaño y opacidad aplicados mediante Canvas API antes de guardar o compartir.
- **Entrega directa al cliente:** Botones destacados **"Guardar en el teléfono"** y **"Compartir"** (hoja nativa del sistema vía Web Share API para WhatsApp, correo, AirDrop o Google Drive, con descarga automática de respaldo si el navegador no admite archivos).
- **Tema claro/oscuro y Guía Rápida de Uso ("?" / "Guía de Uso"):** Adaptación automática al sistema operativo, persistencia local y guía integrada de 4 pasos para capacitar a recepción en 30 segundos.

---

## Estructura del proyecto

```text
ProyectoNayePhoto/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── manifest.json
│   ├── sw.js
│   └── icons/
│       ├── icon.svg
│       ├── icon-192.png
│       ├── icon-512.png
│       └── apple-touch-icon.png
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── types/
    │   └── campaign.ts
    ├── utils/
    │   ├── storage.ts
    │   ├── imageCompressor.ts
    │   ├── watermarkCanvas.ts
    │   └── watermarkRenderer.ts
    ├── services/
    │   └── imageAiService.ts
    └── components/
        ├── Icons.tsx
        ├── HeaderControls.tsx
        ├── UsageGuideModal.tsx
        ├── WatermarkSettingsModal.tsx
        ├── AiPlanModal.tsx
        ├── CampaignInstructionsButton.tsx
        ├── CampaignModal.tsx
        ├── AspectRatioSelector.tsx
        ├── PhotoCaptureFlow.tsx
        └── ResultPreview.tsx
```

---

## Ejecución local

Requisitos previos: Node.js 18 o superior y npm.

1. Instala las dependencias del proyecto:

```bash
cd ProyectoNayePhoto
npm install
```

2. Inicia el servidor de desarrollo (expuesto en tu red local para probar desde el teléfono):

```bash
npm run dev
```

3. Compila la versión de producción optimizada y verifica la vista previa:

```bash
npm run build
npm run preview
```

> Nota: Para que el Service Worker offline, la cámara móvil y la instalación PWA funcionen correctamente en teléfonos reales, la aplicación debe servirse sobre **HTTPS** (o `localhost` en pruebas locales).

---

## Configuración de cuenta / plan de IA

Pulsa el botón **"Conectar Cuenta / Plan IA"** en la barra superior de la aplicación y elige uno de los dos modos:

### Modo 1: API Key propia (Google AI Studio)

1. Ingresa a [Google AI Studio](https://aistudio.google.com/apikey) con tu cuenta de Google.
2. Genera una nueva **API Key** (funciona con tu cuenta gratuita o con facturación activa según los límites del modelo).
3. En **Naye Photo**, abre **"Conectar Cuenta / Plan IA"**, selecciona **Modo 1**, pega tu API Key y define tu **límite diario local** (por ejemplo, 25 generaciones al día) para evitar exceder tu cuota.
4. La clave se guarda **únicamente en el navegador del teléfono (`localStorage`)** y las solicitudes se envían directamente desde el dispositivo sin pasar por servidores propios.

### Modo 2: Flujo Asistido sin costo de API (Gemini Web / App)

1. Selecciona **Modo 2** en **"Conectar Cuenta / Plan IA"**.
2. En la pantalla de generación, pulsa **"Preparar y Abrir en Gemini"**.
3. La app comprime ambas imágenes localmente, copia al portapapeles la instrucción ultracorta, descarga las dos imágenes listas (`1-mascota-croma.jpg` y `2-fondo-campana.jpg`) y abre Gemini.
4. Genera la foto en tu suscripción personal de Gemini, guárdala y pulsa **"Cargar resultado de Gemini"** dentro de Naye Photo para aplicar tu marca de agua local (0 tokens), guardarla en la galería o compartirla con el cliente.

---

## Despliegue estático gratuito (costo cero)

Al ser una aplicación 100 % estática sin backend, puedes alojar la carpeta `dist/` gratis y con HTTPS automático en cualquiera de estos servicios:

- **Cloudflare Pages:** Conecta tu repositorio, usa comando de compilación `npm run build` y directorio de salida `dist`.
- **Vercel:** Importa el proyecto Vite; detecta automáticamente `npm run build` y `dist`.
- **Netlify:** Arrastra la carpeta `dist/` o conecta tu repositorio con `npm run build` y carpeta pública `dist`.
- **GitHub Pages:** Compila con `npm run build` y publica el contenido de `dist/`.

---

## Instalación como PWA paso a paso

### En Android (Google Chrome)

1. Abre la URL HTTPS donde desplegaste **Naye Photo** usando **Google Chrome**.
2. Espera un par de segundos a que cargue la aplicación completa.
3. Toca el botón de menú (tres puntos verticales en la esquina superior derecha de Chrome).
4. Selecciona **"Instalar aplicación"** o **"Agregar a la pantalla principal"**.
5. Confirma pulsando **"Instalar"**.
6. El icono **Naye Photo** aparecerá en la pantalla de inicio del teléfono y se abrirá a pantalla completa sin barras del navegador.

### En iOS / iPhone (Safari)

1. Abre la URL HTTPS de **Naye Photo** obligatoriamente usando **Safari** (en iOS la instalación PWA se realiza desde Safari).
2. Toca el botón **Compartir** (icono de cuadrado con flecha hacia arriba en la barra inferior de Safari).
3. Desliza hacia abajo en el menú y selecciona **"Agregar a inicio"** (o *"Añadir a pantalla de inicio"*).
4. Verifica que el nombre sea **Naye Photo** y pulsa **"Agregar"** en la esquina superior derecha.
5. Abre **Naye Photo** directamente desde el nuevo icono en la pantalla de inicio.

---

## Recomendaciones operativas en recepción

- **Iluminación del croma:** Mantén iluminación frontal uniforme, evita arrugas pronunciadas en el fondo y busca contraste respecto al color del pelaje de la mascota.
- **Respaldo de fotos:** Todas las fotografías generadas se almacenan exclusivamente en el teléfono; realiza respaldos periódicos y elimina archivos antiguos para mantener libre el espacio del dispositivo.
