import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { msUntilMidnight } from './dates';
import { atualizarHoje } from './state';

/**
 * Mantém `state.hoje` em dia:
 * - timer para a próxima meia-noite local;
 * - checagem periódica (timers atrasam em segundo plano);
 * - recálculo quando o app volta ao primeiro plano.
 */
export function iniciarDayWatch() {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const agendar = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      atualizarHoje();
      agendar();
    }, msUntilMidnight() + 250);
  };

  const checar = () => {
    atualizarHoje();
    agendar();
  };

  agendar();
  setInterval(atualizarHoje, 30_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checar();
  });
  if (Capacitor.isNativePlatform()) {
    App.addListener('resume', checar);
  }
}
