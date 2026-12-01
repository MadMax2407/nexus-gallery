# Nexus Gallery

Recorrido virtual interactivo en 3D por una galería de arte con una estética futurista, explorable en primera persona desde el navegador. Proyecto final de la asignatura **Graficación por Computadora** para el periodo Agosto-Diciembre 2026.

## Descripción general

Nexus Gallery es una galería virtual de arte con una estética futurista, la cual el usuario puede recorrer de forma libre haciendo uso del teclado y el ratón. El proyecto aplica conceptos como modelado 3D, cámaras y proyecciones, iluminación, texturizado, animación, interacción con el usuario, detección de colisiones, navegación en entornos virtuales y renderizado en tiempo real.

El escenario consta de dos salas cuadradas de 16 × 16 m unidas por un pasillo de 10 × 4 m y cuenta con ocho obras, cada una sobre un pedestal. Todo esto se genera por código sin utilizar imágenes, modelos 3D ni audio externos.

### Estructura del proyecto

```
index.html            Página principal
css/styles.css        Estilos de la interfaz
js/config.js          Parámetros globales como medidas, velocidad, calidad, etc.
js/scene.js           Escena, cámara y renderer
js/textures.js        Texturas procedurales
js/materials.js       Materiales PBR y mapa de entorno para los reflejos
js/environment.js     Salas, pasillo y pedestales
js/lighting.js        Iluminación, incluyendo las tiras de luz, tragaluces, luces de color y aros de piso
js/pieces.js          Figuras y superficies paramétricas de cada obra
js/artworks.js        Datos y ensamblado de las ocho obras
js/plaques.js         Fichas informativas de las obras
js/animation.js       Giro, flotación y pulso de la luz de neón
js/interaction.js     Selección de obras con raycasting y resaltado
js/postprocessing.js  Efecto bloom, exposición y corrección de colores
js/controls.js        Navegación en primera persona y colisiones
js/performance.js     Resolución adaptativa y contador de FPS
js/ui.js              Pantalla de inicio, selector de calidad y pointer lock
js/main.js            Renderizado
```

## Tecnologías utilizadas

- Three.js (r128) sobre WebGL, con sus complementos de postprocesado (EffectComposer, UnrealBloomPass)
- JavaScript, HTML5 y CSS3
- Canvas 2D para las texturas procedurales
- GitHub y carpetas personales para el control de versiones

## Integrantes

- Maximiliano Rojas Peralta

## Instrucciones de instalación

No requiere instalación. Solo necesita un navegador con soporte para WebGL y conexión a internet.

```bash
git clone https://github.com/MadMax2407/nexus-gallery.git
cd nexus-gallery
```

## Instrucciones de ejecución

Abra el archivo `index.html` en su navegador haciendo doble clic. También se puede levantar un servidor local con el comando

```bash
python -m http.server 8000
```

y posteriormente acceder a `http://localhost:8000`.

Si el equipo va lento, eliga la calidad Media o Baja en el menú inicial.

**Controles:** clic en el botón de entrada · `W A S D` para moverse, usar ratón para mirar, apuntar a una obra para ver su ficha informativa, presionar la tecla `F` mostrar los cuadros por segundo y la tecka `Esc` liberar el cursor y pausar.

## Evidencias visuales

Capturas del recorrido:

![Sala A](capturas/SalaA.jpg)
![Pasillo](capturas/Pasillo.jpg)
![Sala B](capturas/SalaB.jpg)
![Obra resaltada con su ficha](capturas/Fichatec.jpg)

## Uso de herramientas de IA

HERRAMIENTAS UTILIZADAS
Se utilizó la herramienta Claude (Anthropic), un asistente de inteligencia artificial generativa a lo largo del desarrollo del proyecto.
PROPÓSITO Y TAREAS APOYADAS
Se utilizó la herramienta de inteligencia artificial para el desarrollo y/o asistencia en las siguientes tareas a lo largo del proyecto:
 	-Lluvia de ideas: Se utilizaron consultas a la herramienta de inteligencia artificial para recaudar posibles aproximaciones a distintos proyectos, las tecnologías que se requerirían y el concepto en el que podría estar basado el proyecto.
 	-Asistencia en la generación de código a lo largo de diversos módulos, especialmente para los apartados de postprocesado, la construcción de las obras, las texturas y las animaciones dentro de la galería.
 	-Redacción de las pruebas automatizadas para la identificación de problemas en el proyecto.
 	-Orientación sobre el uso de tecnologías nuevas como Three.js con las cuales no estaba familiarizado el alumno al inicio del desarrollo del proyecto.
 	-Redacción de autoría de las licencias para las figuras empleadas.

Todo el código generado con asistencia de IA se ejecutó y se probó antes de incorporarse al proyecto mediante la revisión del autor en su entorno de desarrollo y haciendo uso de pruebas manuales. Los errores encontrados, incluidos los que provenían del propio código generado, se documentaron en la sección de errores.

CONTRIBUCIONES ORIGINALES DEL AUTOR
El alumno realizó contribuciones originales a lo largo del proyecto, listando de manera general las más relevantes: 
 	-Documento técnico: La totalidad del documento técnico fue desarrollado por el alumno, a excepción de conceptos muy puntuales en la parte teórica como las animaciones y la construcción de las esculturas.
 	-Desarrollo de los módulos de js, los archivos css y el HTML. Solo se utilizaron herramientas de IA para la sección de animaciones, texturas y de construcción de obras, además de como guía para la corrección de errores puntuales a lo largo del proyecto.
 	-La pruebas manuales fueron realizadas en su totalidad por el alumno, sin recurrir a contenido simulado o generado por inteligencia artificial.
 	-Creación y administración del repositorio de GitHub y del proyecto en el equipo local, realizando los commits al repositorio cuando las correcciones fueran definitivas.
