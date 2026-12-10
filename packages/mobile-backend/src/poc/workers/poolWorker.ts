import workerpool from 'workerpool';

/**
 * workerpool bootstrap file — mirrors the production worker shape used by
 * t3Drpy / t3Catopen (workerpool.worker() with exported task functions),
 * but running with `workerType: 'thread'` on the pool side.
 */
const ping = (msg: string): string => `pong:${msg}`;

const echoObject = <T>(obj: T): T => obj;

const addNumbers = (a: number, b: number): number => a + b;

workerpool.worker({ ping, echoObject, addNumbers });
