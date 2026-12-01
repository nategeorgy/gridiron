// NFL headshots at the size they are drawn.
//
// The NFL CDN serves headshots as PNGs up to 3,400px wide and 4 MB, and resizes on
// request: every headshot URL carries `f_auto,q_auto`, and adding a width there returns a
// WebP of about 12 kB. The photos are about 1.4:1, so ask for 1.5x the circle's diameter.
const NFL_HEADSHOT = /^(https:\/\/static\.www\.nfl\.com\/image\/(?:upload|private)\/f_auto,q_auto)\//;

/** `url` resized to `width` pixels, or unchanged when it is not an NFL headshot. */
export function sizedHeadshot(url, width) {
  return url ? url.replace(NFL_HEADSHOT, `$1,w_${Math.round(width)}/`) : url;
}
