import type {
  AllGuardsFromConfigs,
  ExtractActions,
  ExtractDelays,
  ExtractGuards,
} from '@bemedev/pipe-machine';

type _PipeArg1 = [
  { guard: 'guard1'; fn: 'fn1' },
  {
    guard: { and: ['guard2', { or: ['guard3', 'guard4'] }] };
    fn: [
      { delay: 'delay1'; fn: 'fn2' },
      'fn3',

      [
        { guard: 'guard5'; fn: 'fn3' },

        { guard: 'guard6'; fn: { delay: 'delay2'; fn: 'fn4' } },
        { guard: 'guard4'; fn: 'fn5' },
      ],
      'fn6',
    ];
  },
];

type EG1 = ExtractGuards<_PipeArg1>;
type EG2 = AllGuardsFromConfigs<[_PipeArg1]>;

expectTypeOf<EG1>().toEqualTypeOf<
  'guard1' | 'guard2' | 'guard3' | 'guard4' | 'guard5' | 'guard6'
>();

expectTypeOf<EG2>().toEqualTypeOf<
  'guard1' | 'guard2' | 'guard3' | 'guard4' | 'guard5' | 'guard6'
>();

type EA1 = ExtractActions<_PipeArg1>;
expectTypeOf<EA1>().toEqualTypeOf<'fn1' | 'fn2' | 'fn3' | 'fn4' | 'fn5' | 'fn6'>();

type ED1 = ExtractDelays<_PipeArg1>;
expectTypeOf<ED1>().toEqualTypeOf<'delay1' | 'delay2'>();

type _PipeArg2 = {
  name: 'asyncFn';
  catch: { guard7: 'recover1'; guard8: 'recover2' };
  then: { delay: 'delay3'; fn: 'fn7' };
};

type EG3 = ExtractGuards<_PipeArg2>;
expectTypeOf<EG3>().toEqualTypeOf<'guard7' | 'guard8'>();

type EA2 = ExtractActions<_PipeArg2>;
expectTypeOf<EA2>().toEqualTypeOf<'asyncFn' | 'recover1' | 'recover2' | 'fn7'>();

type ED2 = ExtractDelays<_PipeArg2>;
expectTypeOf<ED2>().toEqualTypeOf<'delay3'>();

type _PipeArg3 = {
  name: 'asyncFn';
  catch: {
    guard9: ['recover3', 'recover4'];
    guard10: [{ guard: 'guard11'; fn: 'fn8' }];
  };
  then: ['fn9', { delay: 'delay4'; fn: 'fn10' }];
};

type EG4 = ExtractGuards<_PipeArg3>;
expectTypeOf<EG4>().toEqualTypeOf<'guard9' | 'guard10' | 'guard11'>();

type EA3 = ExtractActions<_PipeArg3>;
expectTypeOf<EA3>().toEqualTypeOf<
  'asyncFn' | 'recover3' | 'recover4' | 'fn8' | 'fn9' | 'fn10'
>();

type ED3 = ExtractDelays<_PipeArg3>;
expectTypeOf<ED3>().toEqualTypeOf<'delay4'>();
