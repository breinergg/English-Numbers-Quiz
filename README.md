# English Numbers Quiz

Quiz web interactivo para practicar la lectura y escritura de números en inglés, desde cantidades básicas hasta valores cercanos al millón. Pensado para estudiantes de inglés, con interfaz en español y dificultad progresiva.

## Características

- **Tres niveles** (básico e intermedio) con **38 preguntas** y puntuación hasta **42 puntos** (emparejamiento con puntos parciales).
- **Varios tipos de ejercicio:** selección múltiple, completar secuencia, tarjetas conectables, audio con síntesis de voz, traducción inversa, ordenar bloques, contexto con datos reales, verdadero/falso, factura simulada y reto del millón.
- **Diseño responsive** y estilo moderno (gradientes, tarjetas, animaciones suaves).
- **Validación flexible** en respuestas de texto: ignora mayúsculas/minúsculas y trata guiones como espacios opcionales (por ejemplo, *ninety-nine* y *ninety nine*).
- **Números:** acepta variantes con o sin comas como separador de miles donde aplica.
- Pantalla de **resultados** con porcentaje y opciones **Reiniciar** e **Inicio** (recarga completa).

## Tecnologías

- HTML5 semántico  
- CSS3 (variables, grid, flexbox, animaciones)  
- JavaScript (Vanilla, sin frameworks)  
- Fuentes: [Google Fonts](https://fonts.google.com/) (Inter, JetBrains Mono)  
- Audio: **Web Speech API** (`speechSynthesis`) para los ítems de “audio misterioso”

## Cómo usarlo

No requiere instalación ni servidor obligatorio.

1. Clona o descarga el repositorio.
2. Abre `index.html` en un navegador moderno (Chrome, Edge, Firefox, etc.).

Para desarrollo local con recarga estable, puedes servir la carpeta con cualquier servidor estático (por ejemplo, la extensión “Live Server” en VS Code).

## Estructura del proyecto

```
├── index.html      # Maquetado y pantallas (bienvenida, quiz, resultados)
├── styles.css      # Estilos globales y componentes
├── script.js       # Lógica del quiz, renderizado y validación
├── data.js         # Arreglo QUIZ_DATA con todas las preguntas
├── favicon.svg     # Icono de pestaña
└── README.md       # Este archivo
```

## Créditos

Desarrollado por **Breiner Gonzalez Machado**.

---

© English Numbers Quiz. Todos los derechos reservados.
