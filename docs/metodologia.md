# Metodología y limitaciones

**Intensidad.** `acumulado_15min × 4` da el promedio en mm/h de los últimos 15 minutos. No es intensidad instantánea.

| Clase | mm/h |
| --- | --- |
| Seco | 0 |
| Leve | menos de 2,5 |
| Moderada | 2,5 a 10 |
| Fuerte | 10 a 50 |
| Muy fuerte | 50 o más |

El corte de 2,5 está pendiente de confirmar.

**Mancha de color.** La estación dice qué tan duro llueve y el radar, hasta dónde.

- Hasta 1 km de una estación con lluvia, color pleno. De 1 a 3 km el color es un cálculo por distancia inversa y se desvanece.
- Si el radar filtrado difiere 12 minutos o menos de los pluviómetros y también ve lluvia sobre la estación, recorta la mancha. Donde su eco es más débil que sobre la estación, la clase baja un paso por cada paso del color del radar. Es una comparación relativa, no una conversión del radar a mm/h.
- Si el radar falta, está atrasado o no ve esa lluvia, queda solo el color desvanecido.
- Más allá de 3 km se muestran rayas, aunque la tormenta siga: «sin medir» no significa «seco».

Se revisó con dos aguaceros del 1 de enero de 2027 (La Ceja y la parte alta de Envigado). Falta compararlo con más lluvias.

**Zonas.** Se usa la estación con más lluvia de cada zona. Una comuna grande puede tener lluvia fuerte en un extremo y estar seca en el otro.

**Lectura dudosa.** Una estación en cero con al menos 3 vecinas a menos de 2,5 km y mediana de 2 mm o más se excluye del color y de las zonas.

**Radar.** Se retiran el fondo y los anillos grises, y cada píxel se contrasta con los pluviómetros a menos de 3 km:

| Situación | Resultado |
| --- | --- |
| Algún pluviómetro cercano mide lluvia | Confirmada |
| Todos en cero y el eco es fuerte (rojo) | Posible |
| Todos en cero y aparece un grupo denso que no estaba (15 de 25 píxeles vecinos) | Posible |
| Todos en cero y el eco es fijo (35 % o más de los cuadros) o ruido suelto | Se oculta |
| No hay pluviómetros cerca o sus datos tienen más de 20 min de diferencia | Sin confirmar |

Se comparan los cuadros de las últimas 6 horas; con menos de 6 cuadros, los ecos débiles quedan sin confirmar. El 31/12/2026, con 12 cuadros, el 94 % de los ecos sobre la zona medida aparecía en al menos el 60 % de los cuadros y todos los pluviómetros marcaban cero.

**Riesgo del filtro.** Puede ocultar una llovizna que los pluviómetros todavía no miden. La imagen sin filtrar se guarda siempre para compararla. Falta validarlo con lluvia real. El terreno que refleja fuera de la zona medida sigue apareciendo como «sin confirmar».

**Lo que no hace.** No pronostica, no describe el estado de las vías y no sirve para decidir sobre crecientes o deslizamientos.
