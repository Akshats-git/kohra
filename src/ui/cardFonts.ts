// A navigator can join by QR without ever rendering the driver's gauge.
// Wait for all three canvas typefaces so both seats export the same card.
export async function loadCardFonts() {
  await Promise.all([
    document.fonts.load('700 48px "Barlow Condensed"'),
    document.fonts.load('italic 800 54px "Barlow Condensed"'),
    document.fonts.load('500 26px "IBM Plex Mono"'),
  ]).catch(() => {})
}
