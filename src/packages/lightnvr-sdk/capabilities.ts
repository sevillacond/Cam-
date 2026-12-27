import type { ClientCapabilities, MosaicLayout, StreamProtocol } from './types';

export function detectClientCapabilities(): ClientCapabilities {
  if (typeof window === 'undefined') {
    return {
      hasWebRTC: false,
      hasMSE: false,
      hasNativeHLS: false,
      supportsH264: true,
      supportsH265: false,
      recommendedProtocol: 'hls',
      maxRecommendedMosaic: 4,
      cpuCores: 2,
      isTouchDevice: false,
    };
  }

  const hasWebRTC = typeof window.RTCPeerConnection === 'function';
  const hasMSE = typeof window.MediaSource === 'function';

  const probeVideo = document.createElement('video');
  const hasNativeHLS =
    probeVideo.canPlayType('application/vnd.apple.mpegurl') !== '' ||
    probeVideo.canPlayType('application/x-mpegURL') !== '';

  const supportsH264 =
    probeVideo.canPlayType('video/mp4; codecs="avc1.42E01E"') !== '' ||
    (hasMSE && MediaSource.isTypeSupported('video/mp4; codecs="avc1.42E01E"'));

  const supportsH265 =
    probeVideo.canPlayType('video/mp4; codecs="hev1.1.6.L93.B0"') !== '' ||
    probeVideo.canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"') !== '' ||
    (hasMSE && MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L93.B0"'));

  const cpuCores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  let recommendedProtocol: StreamProtocol = 'hls';
  if (hasWebRTC) {
    recommendedProtocol = 'webrtc';
  } else if (hasMSE) {
    recommendedProtocol = 'mse';
  }

  let maxRecommendedMosaic: MosaicLayout = 4;
  if (cpuCores >= 8) {
    maxRecommendedMosaic = 16;
  } else if (cpuCores >= 6) {
    maxRecommendedMosaic = 9;
  } else if (cpuCores >= 4) {
    maxRecommendedMosaic = 6;
  }

  return {
    hasWebRTC,
    hasMSE,
    hasNativeHLS,
    supportsH264,
    supportsH265,
    recommendedProtocol,
    maxRecommendedMosaic,
    cpuCores,
    isTouchDevice,
  };
}

export function selectPlaybackOrder(
  preferred: StreamProtocol | 'auto',
  clientCaps: ClientCapabilities,
  serverSupports: { webrtc: boolean; mse: boolean; hls: boolean }
): StreamProtocol[] {
  const candidates: StreamProtocol[] = [];
  const push = (proto: StreamProtocol) => {
    if (!candidates.includes(proto)) candidates.push(proto);
  };

  if (preferred !== 'auto') {
    push(preferred);
  }
  push('webrtc');
  push('mse');
  push('hls');

  return candidates.filter((proto) => {
    if (proto === 'webrtc') return clientCaps.hasWebRTC && serverSupports.webrtc;
    if (proto === 'mse') return clientCaps.hasMSE && serverSupports.mse;
    return serverSupports.hls;
  });
}

export function isMosaicSupported(layout: MosaicLayout, maxRecommended: MosaicLayout): boolean {
  if (layout <= 4) return true;
  return layout <= maxRecommended;
}
