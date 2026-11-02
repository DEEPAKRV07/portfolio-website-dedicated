# Foundry fonts

Space Grotesk and IBM Plex Sans are self-hosted under their included SIL Open Font Licenses. Sources retrieved 30 October 2026:

- https://github.com/google/fonts/tree/main/ofl/spacegrotesk
- https://github.com/google/fonts/tree/main/ofl/ibmplexsans

The binaries are unmodified Latin variable WOFF2 files served by Google Fonts:

- IBM Plex Sans (weights 100–700): https://fonts.gstatic.com/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxeKYY.woff2
- Space Grotesk (weights 300–700): https://fonts.gstatic.com/s/spacegrotesk/v22/V8mDoQDjQSkFtoMM3T6r8E7mPbF4Cw.woff2

Original copyright and license notices are retained beside the binaries and emitted with the isolated build. CSS aliases `Space` and `Plex` are local application names. No runtime font request goes to a third party.
