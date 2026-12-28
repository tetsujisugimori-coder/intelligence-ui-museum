'use strict';

const {performance} = require('node:perf_hooks');
const {setImmediate: yieldTurn} = require('node:timers/promises');
const now = () => Number(process.hrtime.bigint()) / 1e6;

async function waitForDeadline(method, escapeEndMs, budgetMs) {
  const deadlineMs = escapeEndMs + budgetMs;
  const timers = [];
  const cpuStart = process.cpuUsage();
  const loopStart = performance.eventLoopUtilization();
  let yields = 0;

  async function timer(offsetMs) {
    const registeredMs = now();
    const targetMs = deadlineMs - offsetMs;
    const requestedDelayMs = targetMs - registeredMs;
    if (requestedDelayMs <= 0) return;
    const callbackMs = await new Promise(resolve =>
      setTimeout(() => resolve(now()), requestedDelayMs));
    timers.push({registeredMs, targetMs, requestedDelayMs, callbackMs});
  }

  if (method === 'single') {
    await timer(0);
  } else if (method === 'early') {
    await timer(15);
    await timer(4);
    while (now() < deadlineMs) {
      if (++yields > 10_000) throw new Error('fine-wait safety limit');
      await yieldTurn();
    }
  } else {
    throw new Error('unregistered wait mode');
  }
  const endMs = now();
  const cpu = process.cpuUsage(cpuStart);
  const loop = performance.eventLoopUtilization(loopStart);
  return {
    deadlineMs, endMs, timers, yields,
    cpuMs: (cpu.user + cpu.system) / 1000,
    eventLoopActiveMs: loop.active,
  };
}

module.exports = {waitForDeadline};
