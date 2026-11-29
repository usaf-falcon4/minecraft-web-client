# Design patterns (review guide)

Canonical catalog: [Refactoring.Guru — Design Patterns](https://refactoring.guru/design-patterns) and the [pattern catalog](https://refactoring.guru/design-patterns/catalog). Use patterns to **recognize intent and misfit**, not to demand GoF names in every PR.

## Creational

| Pattern | Good fit | Smell / reject |
|---|---|---|
| Factory Method | Subclasses decide concrete type; shared creation lifecycle | Factory that only `new`s one type forever |
| Abstract Factory | Families of related products must stay consistent | Abstract factory for a single product family with one implementation |
| Builder | Many optional fields; telescoping constructors hurt | Builder for 2–3 required fields |
| Prototype | Cheap clone of expensive/configured objects | Clone of mutable graphs without deep-copy rules |
| Singleton | True process-wide capability (logging config) with explicit lifecycle | Hidden global state, untestable singletons, service locator abuse |

## Structural

| Pattern | Good fit | Smell / reject |
|---|---|---|
| Adapter | Integrate foreign API without poisoning domain types | Adapter that leaks foreign types everywhere |
| Bridge | Independent dimensions of abstraction/implementation | Premature bridge with one implementation |
| Composite | Uniform tree of leaf/node (UI, scene graph) | Composite that breaks Liskov for “leaf” |
| Decorator | Stackable behaviors without subclass explosion | Deep decorator stacks that obscure the core type |
| Facade | Stabilize a messy subsystem behind a small API | God facade that knows every detail |
| Flyweight | Huge numbers of similar objects; intrinsic/extrinsic split clear | Flyweight for a handful of instances |
| Proxy | Lazy, remote, access-control, or virtual stand-in | Proxy that adds latency with no benefit |

## Behavioral

| Pattern | Good fit | Smell / reject |
|---|---|---|
| Chain of Responsibility | Ordered handlers with optional pass-along | Chain used instead of a plain `if`/`switch` |
| Command | Undo/redo, queues, audit of actions | Command object per trivial setter |
| Iterator | Traverse without exposing representation | Custom iterator where language `for`/`range` suffices |
| Mediator | Many-to-many colleague coupling needs a hub | Mediator that becomes a god object |
| Memento | Snapshots for undo without breaking encapsulation | Memento that exposes private fields widely |
| Observer | Fan-out events; UI/store subscriptions | Unbounded listeners, missing unsubscribe (leaks) |
| State | Behavior changes with explicit states | State pattern for two booleans |
| Strategy | Interchangeable algorithms behind one interface | Strategy explosion for one-call sites |
| Template Method | Shared algorithm skeleton, varying steps | Template method + fragile base class |
| Visitor | Operations over stable object structures | Visitor when the structure changes often (churn) |

## Modern / app-web complements (not classical GoF, still review)

- **Dependency injection / composition root** — wire at edges; avoid service locators.
- **Repository / port-adapter** — keep IO out of domain cores.
- **CQRS (light)** — separate read/write only when they truly diverge.
- **Circuit breaker / retry with backoff** — at network edges, with jitter and caps.
- **Feature flags** — for release control; not as permanent dead-code archives.

## Review questions

1. Does this pattern remove a real duplication or coupling cost?
2. Would a simpler function/module boundary do the same job?
3. Is the pattern idiomatic in this language (e.g. Go interfaces vs Java class hierarchies)?
4. Are lifecycle and cleanup defined (especially Observer, Singleton, Proxy)?

If the answer to (1) is no, prefer **simpler code** over named patterns.
