# Texto para la página pública / Public page copy

Copy for a single product page. Every capability claim below is
verifiable in the repository as of v0.2.0. Lines marked `[CONFIRMAR]`
need a decision or a real link before publishing.

---

## Español

### DevArchitect AI
**Sabe qué tan sano está cada repositorio, por qué, y qué arreglar primero.**

DevArchitect AI revisa un repositorio y entrega un puntaje de 0 a 100
en siete categorías: documentación, pruebas, DevOps, higiene del
repositorio, bases de seguridad, bases de arquitectura y preparación
para IA. Cada punto se explica: qué regla se evaluó, qué evidencia
encontró y qué recomendación sigue.

**Cómo funciona**

1. Ejecuta `devarchitect analyze .` en tu máquina o en tu CI.
2. Obtén el Overall Score, el puntaje por categoría y una lista
   priorizada de recomendaciones.
3. Cada hallazgo muestra su evidencia, por ejemplo: *"No se encontró
   SECURITY.md"* → *"Agrega un SECURITY.md que explique cómo reportar
   vulnerabilidades"*.

**Por qué es diferente**

- **Determinista:** el mismo repositorio siempre da el mismo puntaje.
  No hay IA en el cálculo.
- **Explicable:** sin ponderaciones ocultas; cada punto se rastrea a una
  regla.
- **Tu código no sale de tu infraestructura:** el análisis es local, de
  solo lectura y sin conexión a internet.
- **Código abierto:** licencia MIT, sin cuenta ni servidor.

**No reemplaza** a SonarQube, Snyk o CodeQL. Es la capa que une las
señales básicas de ingeniería en un diagnóstico comparable entre
repositorios.

**Pruébalo**

```bash
go install github.com/ValadezRicardo/devarchitect-ai/cmd/devarchitect@latest
devarchitect analyze .
```

- Código y demo de 2 minutos: https://github.com/ValadezRicardo/devarchitect-ai
- **Próximamente: DevArchitect Cloud.** Historial de puntajes de CI
  para todos tus repositorios, sin enviar código fuente. Lista de
  espera: [CONFIRMAR enlace o correo]

Un producto de [CONFIRMAR: "iappting" o el nombre de la entidad], Monterrey, México.

---

## English

### DevArchitect AI
**Know how healthy every repository is, why, and what to fix first.**

DevArchitect AI scans a repository and produces a 0–100 score across
seven categories: documentation, testing, DevOps, repository hygiene,
security foundations, architecture foundations, and AI readiness. Every
point is explained: which rule ran, what evidence it found, and what to
do next.

**How it works**

1. Run `devarchitect analyze .` on your machine or in your CI.
2. Get an Overall Score, per-category scores, and a prioritized list of
   recommendations.
3. Every finding shows its evidence, for example: *"No SECURITY.md was
   found"* → *"Add a SECURITY.md file describing how vulnerabilities
   should be reported."*

**Why it's different**

- **Deterministic:** the same repository always gets the same score. No
  AI in the math.
- **Explainable:** no hidden weighting; every point traces to a rule.
- **Your code stays on your infrastructure:** analysis is local,
  read-only, and offline.
- **Open source:** MIT licensed, no account, no server.

**Not a replacement** for SonarQube, Snyk, or CodeQL. It is the layer
that turns basic engineering signals into one diagnostic you can compare
across repositories.

**Try it**

```bash
go install github.com/ValadezRicardo/devarchitect-ai/cmd/devarchitect@latest
devarchitect analyze .
```

- Source and two-minute demo: https://github.com/ValadezRicardo/devarchitect-ai
- **Coming soon: DevArchitect Cloud.** CI score history across all your
  repositories, without sending source code. Waitlist: [CONFIRMAR link or email]

A product by [CONFIRMAR: "iappting" or entity name], Monterrey, Mexico.
