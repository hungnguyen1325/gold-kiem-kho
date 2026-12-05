/** Staggered entrance: each block rises in a little after the previous one. */
export const rise = (step: number, base = 120) => ({
  className: "animate-login-rise",
  style: { animationDelay: `${base + step * 70}ms` },
});
