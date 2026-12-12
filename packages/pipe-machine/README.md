# @bemedev/pipe-machine

## Features

- **2-Step Builder** - Define input parameters and starting context directly via an
  initializer function in `createPipe`, then provide implementations in `.define()`.
- **Type Inference** - Automatic inference of inputs, context, and steps from your
  initializer function and configuration. No manual type specifications needed.
- **Strongly-Typed Pipes** - Full TypeScript type inference and validation throughout
  the pipeline.
- **Declarative Configurations** - Chain named actions, conditional branches
  (`Condition[]`), delayed steps (`Delayed`) and asynchronous steps (`Asynk`).
- **Guard Composition** - Combine named guards with `and` / `or` operators, nested to
  any depth.
- **Async Support** - Handle both synchronous and asynchronous function pipelines
  seamlessly; a delay or any async action makes the whole pipeline return a
  `Promise`.
- **Descriptions** - Attach human-readable descriptions to actions, guards and delays
  with `.describe()`.
- **Named-Step Support** - Create named pipeline steps for better code clarity and
  partial overrides.
- **Duplicate Key Support** - Reuse an action name to run the same function multiple
  times in the pipeline.

## Installation

```bash
npm install @bemedev/pipe-machine
# or
pnpm add @bemedev/pipe-machine
```

## Quick Start

```typescript
import { createPipe } from '@bemedev/pipe-machine';

const pipe = createPipe((x: number) => ({ value: x }), 'double', 'add10')
  .define({
    actions: {
      double: ctx => ({ value: ctx.value * 2 }),
      add10: ctx => ({ value: ctx.value + 10 }),
    },
  })
  .build(ctx => ctx.value);

pipe(5); // 20
```

## The 2-Step Flow

### Step 1 — `createPipe(initializer, ...configs)`

Declares the entry point function (which determines the inputs and initial context)
and the ordered list of named steps or configurations in the pipeline.

```typescript
const builder = createPipe(
  (input: string) => ({ text: input, count: 0 }),
  'parse',
  'validate',
);
```

### Step 2 — `.define(impl)`

Provides the function implementations for actions, guards, and delays. Types are
automatically inferred from the initializer function and the configuration array.

```typescript
const runner = builder.define({
  actions: {
    parse: ctx => ({ ...ctx, count: parseInt(ctx.text, 10) }),
    validate: ctx => ({ ...ctx, count: Math.abs(ctx.count) }),
  },
});

runner('−42'); // { text: '−42', count: 42 }
```

## Advanced Usage

### Duplicate keys

Repeat a key name to run that function more than once:

```typescript
const fn = createPipe(
  (x: number) => ({ value: x }),
  'add1',
  'double',
  'add1',
  'double',
  'add1',
)
  .define({
    actions: {
      add1: ctx => ({ value: ctx.value + 1 }),
      double: ctx => ({ value: ctx.value * 2 }),
    },
  })
  .build(ctx => ctx.value);

fn(2); // ((((2+1)*2)+1)*2)+1 = 15
```

All actions operate on the unified context type returned by the initializer, mapping
`Context` to `Context | Promise<Context>`.

### Multi-argument first step

The initializer function can accept any number of parameters, which defines the
inputs of the completed pipeline:

```typescript
const fn = createPipe(
  (a: number, b: number) => ({ value: Math.hypot(a, b) }),
  'double',
)
  .define({ actions: { double: ctx => ({ value: ctx.value * 2 }) } })
  .build(ctx => ctx.value);

fn(3, 4); // 10
```

### Async pipelines

The initializer function must be synchronous (it only establishes the initial
context), but any step action may return a `Promise`. A single async action — or any
delay — makes the entire pipeline async (returns a `Promise`):

```typescript
const fn = createPipe(
  (url: string) => ({ url, text: '', value: 0 }),
  'fetchText',
  'parse',
)
  .define({
    actions: {
      fetchText: async ctx => ({
        ...ctx,
        text: await (await fetch(ctx.url)).text(),
      }),
      parse: ctx => ({ ...ctx, value: parseInt(ctx.text, 10) }),
    },
  })
  .build(ctx => ctx.value);

await fn('https://example.com/value/42'); // 42 (number)
```

### Conditional branches

A `Condition[]` config runs the first branch whose guard passes. Guards can be a
single name, an array (all must pass), or nested `and` / `or` compositions:

```typescript
const fn = createPipe(
  (x: number) => ({ value: x }),
  [
    { guard: 'isPositive', fn: 'increment' },
    { guard: { or: ['isZero', { and: ['isNegative', 'isOdd'] }] }, fn: 'decrement' },
  ],
).define({
  actions: {
    increment: ctx => ({ value: ctx.value + 1 }),
    decrement: ctx => ({ value: ctx.value - 1 }),
  },
  guards: {
    isPositive: ctx => ctx.value > 0,
    isZero: ctx => ctx.value === 0,
    isNegative: ctx => ctx.value < 0,
    isOdd: ctx => ctx.value % 2 !== 0,
  },
});

fn(5); // { value: 6 }
fn(0); // { value: -1 }
```

When no branch matches, the context is returned unchanged.

### Delays

A `Delayed` config waits for a named delay before running its configs. A delay can be
a fixed number or a function of the context. Delays always make the pipeline async:

```typescript
const fn = createPipe((x: number) => ({ value: x }), {
  delay: 'shortDelay',
  fn: 'increment',
}).define({
  actions: { increment: ctx => ({ value: ctx.value + 1 }) },
  delays: { shortDelay: 100 },
});

await fn(7); // { value: 8 }
```

### Async steps (`Asynk`)

An `Asynk` config runs the action named by `name`. On success it optionally runs
`then`; when the action throws, the first `catch` guard that passes selects the
recovery configs. Unmatched errors are rethrown.

```typescript
const fn = createPipe((x: number) => ({ value: x }), {
  name: 'maybeThrow',
  catch: { onError: 'recover' },
  then: 'after',
}).define({
  actions: {
    maybeThrow: async ctx => ({ value: ctx.value + 1 }),
    after: ctx => ({ value: ctx.value * 2 }),
    recover: () => ({ value: -1 }),
  },
  guards: { onError: () => false },
});

await fn(3); // { value: 8 }
```

### Descriptions

Attach descriptions to any action, guard or delay name with `.describe()`. It is
chainable before or after `.define()`:

```typescript
const fn = createPipe((x: number) => ({ value: x }), 'increment')
  .describe({ actions: { increment: ['Adds one to the current value'] } })
  .define({ actions: { increment: ctx => ({ value: ctx.value + 1 }) } });
```

### Partial overrides

After building a pipeline, create variants by overriding specific steps:

```typescript
const base = createPipe((x: number) => ({ value: x }), 'add1', 'double').define({
  actions: {
    add1: ctx => ({ value: ctx.value + 1 }),
    double: ctx => ({ value: ctx.value * 2 }),
  },
});

base(5); // { value: 12 }

const tripled = base.define({
  actions: { double: ctx => ({ value: ctx.value * 3 }) },
});
tripled(5); // { value: 18 }
```

## API

### `createPipe(initializer: (...params) => Context, ...configs: Config[]): MachineTyped`

Creates a pipeline builder. The `initializer` function defines the parameter inputs
and initial context. The `configs` are an ordered sequence of configurations, which
can be plain actions (strings), conditional branches (`Condition[]`), delayed actions
(`Delayed`), or asynchronous steps (`Asynk`).

### `.define(impl: MachineDefineInput): MachinePipeline`

Provides implementations for the required actions, guards, and delays. Returns the
completed, callable pipeline. The pipeline is typed as async when it contains a delay
or an async action; otherwise it is synchronous.

### `.describe(descriptions: MachineDescribeInput): MachinePipeline`

Attaches descriptions to the pipeline tokens. Each action, guard, and delay name maps
to a `string[]` of description lines. Returns the pipeline so calls can be chained
before or after `.define()`.

```typescript
const fn = createPipe((x: number) => ({ value: x }), 'increment')
  .describe({ actions: { increment: ['Adds one to the current value'] } })
  .define({ actions: { increment: ctx => ({ value: ctx.value + 1 }) } });
```

### `pipeline(...params): Context | Promise<Context>`

Calls the composed pipeline. Returns a `Promise` if any action is async or the
pipeline contains a delay, otherwise returns synchronously.

### `pipeline.define(overrides: Partial<MachineDefineInput>): MachinePipeline`

Creates a new pipeline with some actions, guards, or delays replaced. Original
pipeline is unchanged.

### `pipeline.build<T>(select: (ctx: Context) => T): (...params) => T`

Transforms the output of the pipeline using a selector function. Returns a
Promise-based function if the pipeline is async.

## Helpers

### `assign(key, action)`

Creates an immutable context updater. `key` may be a simple property or a nested path
(dot / bracket notation); sibling keys are preserved at every level.

```typescript
import { assign } from '@bemedev/pipe-machine';

const bump = assign('user.profile.score', ctx => ctx.user.profile.score + 1);
bump({ user: { profile: { score: 10, rank: 'gold' } } });
// { user: { profile: { score: 11, rank: 'gold' } } }
```

### `toPredicate(guardConfig, guardsMap)`

Compiles a guard configuration (name, `and` / `or` composition) into a predicate
function over the context.

### `toSoA(value)`

Normalizes a single value or an array into a new mutable array.

## Exported Types

| Type                       | Description                                                         |
| -------------------------- | ------------------------------------------------------------------- |
| `MachineTyped`             | Builder returned by `createPipe(...)`                               |
| `MachinePipeline`          | Completed callable pipeline                                         |
| `MachineDefineInput`       | Shape of the `.define(impl)` argument                               |
| `MachineDescribeInput`     | Shape of the `.describe(descriptions)` argument                     |
| `AllGuardsFromConfigs<C>`  | Union of guard names used by a config tuple                         |
| `AllActionsFromConfigs<C>` | Union of action names used by a config tuple                        |
| `AllDelaysFromConfigs<C>`  | Union of delay names used by a config tuple                         |
| `Config`                   | Any pipeline configuration (action, condition, delay or async step) |
| `Condition`                | Conditional branch: `{ guard, fn }`                                 |
| `Delayed`                  | Delayed step: `{ delay, fn }`                                       |
| `Asynk`                    | Async step with action, optional `then` and guard-keyed `catch`     |
| `GuardConfig`              | A guard name, `and` composition or `or` composition                 |
| `GuardAnd`                 | Conjunction of guard configurations                                 |
| `GuardOr`                  | Disjunction of guard configurations                                 |
| `ReduceGuards<G>`          | Flattens a guard configuration into guard names                     |
| `ReduceArray<T>`           | Element type of a single-or-array value                             |
| `ExtractActions<C>`        | Extracts action names from a config                                 |
| `ExtractGuards<C>`         | Extracts guard names from a config                                  |
| `ExtractDelays<C>`         | Extracts delay names from a config                                  |
| `SoA`                      | Single-or-Array utility type                                        |

## Licence

MIT

## CHANGE_LOG

Read [CHANGELOG.md](CHANGELOG.md) for more details about the changes.

<br/>

## Author

chlbri (bri_lvi@icloud.com)

[My github](https://github.com/chlbri?tab=repositories)

[<svg width="98" height="96" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M48.854 0C21.839 0 0 22 0 49.217c0 21.756 13.993 40.172 33.405 46.69 2.427.49 3.316-1.059 3.316-2.362 0-1.141-.08-5.052-.08-9.127-13.59 2.934-16.42-5.867-16.42-5.867-2.184-5.704-5.42-7.17-5.42-7.17-4.448-3.015.324-3.015.324-3.015 4.934.326 7.523 5.052 7.523 5.052 4.367 7.496 11.404 5.378 14.235 4.074.404-3.178 1.699-5.378 3.074-6.6-10.839-1.141-22.243-5.378-22.243-24.283 0-5.378 1.94-9.778 5.014-13.2-.485-1.222-2.184-6.275.486-13.038 0 0 4.125-1.304 13.426 5.052a46.97 46.97 0 0 1 12.214-1.63c4.125 0 8.33.571 12.213 1.63 9.302-6.356 13.427-5.052 13.427-5.052 2.67 6.763.97 11.816.485 13.038 3.155 3.422 5.015 7.822 5.015 13.2 0 18.905-11.404 23.06-22.324 24.283 1.78 1.548 3.316 4.481 3.316 9.126 0 6.6-.08 11.897-.08 13.526 0 1.304.89 2.853 3.316 2.364 19.412-6.52 33.405-24.935 33.405-46.691C97.707 22 75.788 0 48.854 0z" fill="#24292f"/></svg>](https://github.com/chlbri?tab=repositories)

<br/>

## Links

- [Repository](https://github.com/chlbri/pipe-machine)
- [npm Package](https://www.npmjs.com/package/@bemedev/pipe-machine)
