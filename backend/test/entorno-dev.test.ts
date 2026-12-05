/**
 * Prueba unitaria de esEntornoDev() (RONDA SEGURIDAD-2). Sin base de datos,
 * sin dependencias nuevas.
 *
 * Correr con: node -r ts-node/register --test test/entorno-dev.test.ts
 */
import test from 'node:test';
import * as assert from 'node:assert/strict';
import { esEntornoDev } from '../src/core/config/entorno-dev';

function conNodeEnv(valor: string | undefined, fn: () => void) {
  const original = process.env.NODE_ENV;
  if (valor === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = valor;
  }
  try {
    fn();
  } finally {
    if (original === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = original;
    }
  }
}

test('development y test: lista blanca -> true', () => {
  conNodeEnv('development', () => assert.equal(esEntornoDev(), true));
  conNodeEnv('test', () => assert.equal(esEntornoDev(), true));
});

test('production, staging, vacío, undefined, variaciones de mayúsculas: false', () => {
  conNodeEnv('production', () => assert.equal(esEntornoDev(), false));
  conNodeEnv('staging', () => assert.equal(esEntornoDev(), false));
  conNodeEnv('', () => assert.equal(esEntornoDev(), false));
  conNodeEnv(undefined, () => assert.equal(esEntornoDev(), false));
  conNodeEnv('Production', () => assert.equal(esEntornoDev(), false));
  conNodeEnv('prod', () => assert.equal(esEntornoDev(), false));
});
