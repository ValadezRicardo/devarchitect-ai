# DevArchitect AI — Ficha de producto

*Verificado contra el repositorio el 2026-11-29 (v0.2.0, `master` en `ef2dfcf`).*

## En una frase

DevArchitect AI le dice a un equipo de ingeniería qué tan sano está cada
repositorio, por qué, y qué hacer primero. Lo hace con un puntaje
determinista y explicable que se calcula localmente o en su propio CI.

## Cliente objetivo

- **Principal:** equipos de ingeniería pequeños y medianos (5–50
  desarrolladores, de 5 a 50 repositorios) sin un área de plataforma o
  calidad dedicada: startups en crecimiento y áreas de TI de empresas
  medianas.
- **Quién decide:** el tech lead, el engineering manager o el CTO que
  necesita ver el estado de todos los repositorios sin revisarlos uno
  por uno.
- **Secundario:** Centros de Excelencia (COE) y arquitectos que definen
  estándares para varios equipos. Ver
  [personas](../product/personas.md).
- **Validación con clientes reales:** [CONFIRMAR] todavía no hay
  entrevistas, pilotos ni usuarios externos documentados.

## Problema

Saber "qué tan sano está este repositorio" hoy significa una checklist
manual, conocimiento tribal o un mosaico de herramientas especializadas
(SonarQube, Snyk, CodeQL) cuyos resultados no se pueden comparar entre
repositorios. Además, nadie da seguimiento a si los estándares básicos
(pruebas, CI, licencia, política de seguridad, ADRs, guías para agentes
de IA) se mantienen con el tiempo.

## Capacidades actuales (demostrables hoy)

| Capacidad | Estado | Evidencia |
|---|---|---|
| CLI `devarchitect analyze <ruta>` | ✅ Funciona | `go run ./cmd/devarchitect analyze .` |
| 17 reglas deterministas en 7 categorías | ✅ | [README — Rules](../../README.md#rules-and-categories) |
| Overall Score 0–100 y puntaje por categoría, sin ponderaciones ocultas | ✅ | [ADR-005](../adr/ADR-005-transparent-deterministic-scoring.md) |
| Cada hallazgo con evidencia y recomendación | ✅ | Reporte JSON, campo `findings[]` |
| Salida en terminal y JSON | ✅ | `--format terminal\|json`, `--output` |
| Solo lectura, sin red, sin ejecutar código del repositorio | ✅ | [ADR-003](../adr/ADR-003-local-first-read-only.md) |
| CI propio en GitHub Actions (tests, vet, build) | ✅ En verde | Ejecuciones en `master` |
| Reporte en CI (resumen + artifact saneado) | 🟡 Escrito, no ejecutado en GitHub | [`devarchitect-report.yml`](../../.github/workflows/devarchitect-report.yml) |
| Visor web local del reporte | ✅ Probado en navegador | [`demo/viewer`](../../demo/viewer/) |
| Demo reproducible de 2 minutos | ✅ | [`demo/README.md`](../../demo/README.md) |
| Políticas, umbrales y exit codes para CI | ❌ Diseñado ([RFC-001](../rfc/RFC-001-engineering-policies.md)), sin implementar | Milestone 3 |
| Plataforma alojada con historial | ❌ Propuesta ([RFC-002](../rfc/RFC-002-hosted-results-platform.md), Draft) | Milestone 8 |
| Funciones con IA | ❌ No existen | Milestone 6 |

Resultados de referencia: el fixture `sample-go-repo` obtiene 14/100;
DevArchitect AI v0.2.0 analizándose a sí mismo obtiene 76/100.

## Propuesta comercial (hipótesis por validar)

- **Núcleo abierto y gratuito:** el CLI y todas sus reglas siguen bajo
  licencia MIT. Ninguna capacidad de análisis queda detrás de un pago
  (Milestone 9 lo exige de forma explícita).
- **Producto de pago: DevArchitect Cloud.** Historial por repositorio,
  vista de portafolio, alertas cuando un estándar se rompe y comentarios
  en PRs (fase 2). El escaneo sigue ocurriendo en el CI del cliente; la
  plataforma solo recibe un reporte saneado, sin código fuente.
- **Precio:** [CONFIRMAR] sin definir. Hipótesis a probar con pilotos:
  un plan mensual por workspace con un número limitado de repositorios.
- **Costo de infraestructura estimado:** unos USD $150–250 el primer año
  a escala piloto (20 workspaces). Cálculo en
  [RFC-002](../rfc/RFC-002-hosted-results-platform.md#performance-considerations).
- **Relación con iappting:** [CONFIRMAR] si DevArchitect AI se opera
  como línea de producto de iappting (empresa de servicios de software,
  QA, automatización y consultoría en IA en Monterrey) o como una
  entidad separada. Esto afecta la elegibilidad para programas de
  startups.
- **Ingresos, clientes y financiamiento:** [CONFIRMAR] no hay evidencia
  de ninguno todavía. Hasta donde se sabe, el proyecto es autofinanciado.

## Diferenciador

No compite con SonarQube, Snyk o CodeQL; no analiza vulnerabilidades ni
semántica del código. Es una capa de diagnóstico y gobierno sobre
señales que ya están en el repositorio. Es determinista (el mismo
repositorio da el mismo puntaje), explicable (cada punto se rastrea a
una regla y su evidencia) y local-first (el código nunca sale de la
infraestructura del cliente).

## Próximo hito

1. **Milestone 3 — Engineering Policies** (RFC aceptado, listo para
   empezar): `.devarchitect.yml`, umbrales y exit codes. Es lo que
   convierte el puntaje en una regla que un equipo puede exigir en CI, y
   es la base de lo que la versión alojada daría seguimiento.
2. **En paralelo:** aceptar RFC-002 y construir la fase 1 (ingesta +
   historial) con un workspace piloto interno, usando el propio CI de
   DevArchitect AI.
3. **Validación comercial:** [CONFIRMAR] de 3 a 5 equipos piloto
   dispuestos a subir reportes de CI durante 4 semanas.
