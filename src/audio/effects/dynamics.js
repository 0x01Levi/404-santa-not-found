/**
 * Master dynamics chain: mix bus → glue compressor → brick-wall-ish limiter
 * → master volume → destination. The limiter sits before the volume control so
 * the mix ceiling is guaranteed no matter where the listener sets the volume.
 */
export function buildMasterChain(ctx, destination, { volume = 0.8 } = {}) {
  const input = ctx.createGain();
  input.gain.value = 1;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -17;
  comp.knee.value = 16;
  comp.ratio.value = 3;
  comp.attack.value = 0.012;
  comp.release.value = 0.28;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3.2;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.11;

  const master = ctx.createGain();
  master.gain.value = volume;

  input.connect(comp);
  comp.connect(limiter);
  limiter.connect(master);
  master.connect(destination);

  return { input, comp, limiter, master };
}
