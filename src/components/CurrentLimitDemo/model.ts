const busVolts = 12;
const motorResistanceOhms = 0.05;

export function calculateCurrent(
  requestedVolts: number,
  backEmfVolts: number,
  statorLimitAmps: number,
  supplyLimitAmps: number,
) {
  const requestedStator = Math.max(
    0,
    (requestedVolts - backEmfVolts) / motorResistanceOhms,
  );
  // In the ideal motoring model, Vbus * Isupply = Vmotor * Istator.
  const supplyLimitedStator =
    (Math.sqrt(
      backEmfVolts ** 2 + 4 * motorResistanceOhms * busVolts * supplyLimitAmps,
    ) -
      backEmfVolts) /
    (2 * motorResistanceOhms);
  const statorAmps = Math.min(
    requestedStator,
    statorLimitAmps,
    supplyLimitedStator,
  );
  const motorVolts = Math.min(
    requestedVolts,
    backEmfVolts + motorResistanceOhms * statorAmps,
  );
  const supplyAmps = (motorVolts * statorAmps) / busVolts;
  const limiter =
    statorAmps === requestedStator
      ? "none"
      : statorLimitAmps <= supplyLimitedStator
        ? "stator"
        : "supply";

  return { statorAmps, supplyAmps, motorVolts, limiter };
}
