import type { CameraStream } from '../lightnvr-sdk/types';

/**
 * Renderizador de cena arquitetônica sintética exclusivamente para o Modo Demonstração Local.
 * Não substitui nem simula integração real com o LightNVR — exibe marcação "DEMO" explícita.
 */
export function renderDemoCameraFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: CameraStream,
  elapsedSec: number
) {
  // Fundo conforme ambiente da câmera
  const skyMap = {
    gate: ['#10192b', '#1b2b44'],
    garage: ['#141a24', '#222b38'],
    garden: ['#111e24', '#1a3136'],
    corridor: ['#121826', '#1e2638'],
    porch: ['#161d2e', '#26314a'],
    street: ['#0f1522', '#1b2233'],
  } as const;

  const [topColor, bottomColor] = skyMap[camera.demoScene ?? 'gate'];
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, topColor);
  bg.addColorStop(1, bottomColor);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Linhas de perspectiva arquitetônica discretas
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  const horizon = height * 0.56;

  // Horizonte e solo
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.lineTo(width, horizon);
  ctx.stroke();

  const floorGrad = ctx.createLinearGradient(0, horizon, 0, height);
  floorGrad.addColorStop(0, 'rgba(11, 18, 32, 0.35)');
  floorGrad.addColorStop(1, 'rgba(11, 18, 32, 0.72)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizon, width, height - horizon);

  // Desenho minimalista por cena
  ctx.save();
  switch (camera.demoScene) {
    case 'gate': {
      // Muro e portão metálico
      ctx.fillStyle = 'rgba(30, 41, 59, 0.75)';
      ctx.fillRect(0, height * 0.28, width * 0.24, height * 0.28);
      ctx.fillRect(width * 0.76, height * 0.28, width * 0.24, height * 0.28);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      for (let x = width * 0.26; x <= width * 0.74; x += width * 0.04) {
        ctx.beginPath();
        ctx.moveTo(x, height * 0.3);
        ctx.lineTo(x, horizon);
        ctx.stroke();
      }
      // Luz de poste suave
      const glow = ctx.createRadialGradient(width * 0.24, height * 0.24, 4, width * 0.24, height * 0.24, width * 0.22);
      glow.addColorStop(0, 'rgba(191, 219, 254, 0.26)');
      glow.addColorStop(1, 'rgba(191, 219, 254, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'garage': {
      // Linhas de vaga no piso e luminária LED no teto
      ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
      ctx.fillRect(width * 0.28, height * 0.14, width * 0.44, 5);
      const led = ctx.createRadialGradient(width * 0.5, height * 0.14, 10, width * 0.5, height * 0.32, width * 0.45);
      led.addColorStop(0, 'rgba(219, 234, 254, 0.18)');
      led.addColorStop(1, 'rgba(219, 234, 254, 0)');
      ctx.fillStyle = led;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width * 0.32, horizon);
      ctx.lineTo(width * 0.12, height);
      ctx.moveTo(width * 0.68, horizon);
      ctx.lineTo(width * 0.88, height);
      ctx.stroke();

      // Silhueta discreta de veículo estacionado
      ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
      ctx.fillRect(width * 0.35, height * 0.44, width * 0.3, height * 0.26);
      ctx.fillRect(width * 0.4, height * 0.36, width * 0.2, height * 0.1);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.18)';
      ctx.fillRect(width * 0.42, height * 0.38, width * 0.16, height * 0.06);
      break;
    }
    case 'garden': {
      // Muro perimetral e vegetação estilizada
      ctx.fillStyle = 'rgba(22, 46, 48, 0.72)';
      ctx.fillRect(0, height * 0.44, width, height * 0.12);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.09)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(width * (0.1 + i * 0.16), height * 0.47, 26 + (i % 2) * 10, 0, Math.PI * 2);
        ctx.fill();
      }
      // Caminho de pedras
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(width * (0.43 - i * 0.03), horizon + i * height * 0.1, width * (0.14 + i * 0.06), height * 0.055);
      }
      break;
    }
    case 'corridor': {
      // Corredor com ponto de fuga central
      const vpX = width * 0.5;
      const vpY = height * 0.44;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(vpX, vpY);
      ctx.moveTo(width, 0);
      ctx.lineTo(vpX, vpY);
      ctx.moveTo(0, height);
      ctx.lineTo(vpX, vpY);
      ctx.moveTo(width, height);
      ctx.lineTo(vpX, vpY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.fillRect(vpX - width * 0.08, vpY - height * 0.14, width * 0.16, height * 0.34);
      break;
    }
    default: {
      // Varanda / Rua minimalista
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.beginPath();
      ctx.moveTo(width * 0.15, height * 0.22);
      ctx.lineTo(width * 0.15, height * 0.65);
      ctx.moveTo(width * 0.85, height * 0.22);
      ctx.lineTo(width * 0.85, height * 0.65);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();

  // Retícula técnica discreta de enquadramento
  const tick = 10;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width / 2 - tick, height / 2);
  ctx.lineTo(width / 2 + tick, height / 2);
  ctx.moveTo(width / 2, height / 2 - tick);
  ctx.lineTo(width / 2, height / 2 + tick);
  ctx.stroke();

  // Faixa de varredura sutil para demonstrar quadro ativo no canvas demo
  const sweepX = ((elapsedSec * 55) % (width + 120)) - 60;
  const sweep = ctx.createLinearGradient(sweepX - 40, 0, sweepX + 40, 0);
  sweep.addColorStop(0, 'rgba(37, 99, 235, 0)');
  sweep.addColorStop(0.5, 'rgba(37, 99, 235, 0.08)');
  sweep.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = sweep;
  ctx.fillRect(sweepX - 40, 0, 80, height);

  // Scrim superior/inferior para contraste WCAG AA do OSD
  const topScrim = ctx.createLinearGradient(0, 0, 0, 48);
  topScrim.addColorStop(0, 'rgba(7, 12, 22, 0.72)');
  topScrim.addColorStop(1, 'rgba(7, 12, 22, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, 48);

  // Carimbo temporal OSD (canto superior direito)
  const now = new Date();
  const ts = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR')}`;
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.textAlign = 'right';
  ctx.fillText(ts, width - 12, 20);

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(147, 197, 253, 0.88)';
  ctx.fillText('DEMO LOCAL', 12, 20);
}
